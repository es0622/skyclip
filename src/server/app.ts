import express from 'express';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: 'v1beta',
      retryOptions: {
        attempts: 1,
      },
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isNonRetryableClientError(err: unknown): boolean {
  const status = (err as { status?: number; code?: number })?.status ??
    (err as { status?: number; code?: number })?.code;
  if (typeof status === 'number' && [400, 401, 403, 404].includes(status)) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(400|401|403|404)\b/.test(msg);
}

async function runWithRetry<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  maxRetries = 2,
  backoffMs: number[] = [1000, 2000],
  maxTotalMs = 40_000
): Promise<T> {
  const startedAt = Date.now();
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const elapsedMs = Date.now() - startedAt;
    const remainingMs = maxTotalMs - elapsedMs;
    if (remainingMs <= 0) {
      break;
    }

    try {
      return await operation(AbortSignal.timeout(remainingMs));
    } catch (err) {
      lastError = err;
      const elapsedAfter = Date.now() - startedAt;
      if (
        attempt >= maxRetries ||
        elapsedAfter >= maxTotalMs ||
        isNonRetryableClientError(err)
      ) {
        break;
      }
      const delayMs = backoffMs[attempt] ?? backoffMs[backoffMs.length - 1];
      if (elapsedAfter + delayMs >= maxTotalMs) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

function getErrorStatus(err: unknown): number | undefined {
  const status =
    (err as { status?: number; code?: number })?.status ??
    (err as { status?: number; code?: number })?.code;
  return typeof status === 'number' ? status : undefined;
}

function isThinkingConfigError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('thinking') &&
    (msg.includes('not supported') ||
      msg.includes('invalid') ||
      msg.includes('unknown') ||
      msg.includes('unsupported') ||
      getErrorStatus(err) === 400)
  );
}

function isUnavailableOrRateLimitError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 503 || status === 429) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(503|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED/i.test(msg);
}

async function generateWithStoryboardModels(
  ai: GoogleGenAI,
  prompt: string,
  baseConfig: {
    responseMimeType: string;
    responseSchema: Record<string, unknown>;
  },
  maxTotalMs = 40_000
) {
  const startedAt = Date.now();

  const callModel = async (model: string, includeThinking: boolean) => {
    const remainingMs = maxTotalMs - (Date.now() - startedAt);
    if (remainingMs <= 0) {
      throw new Error('Request timed out before completing.');
    }
    return ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        ...baseConfig,
        abortSignal: AbortSignal.timeout(remainingMs),
        ...(includeThinking
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });
  };

  const callWithThinkingFallback = async (model: string) => {
    try {
      return await callModel(model, true);
    } catch (err) {
      if (isThinkingConfigError(err) && Date.now() - startedAt < maxTotalMs) {
        return await callModel(model, false);
      }
      throw err;
    }
  };

  try {
    return await callWithThinkingFallback('gemini-3.7-flash');
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    if (isUnavailableOrRateLimitError(err) && elapsedMs + 1000 < maxTotalMs) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return await callWithThinkingFallback('gemini-3.6-flash');
    }
    throw err;
  }
}

const BEAT_TIMES = [
  { beatNumber: 1, label: 'Hook', startSec: 0, endSec: 7 },
  { beatNumber: 2, label: 'Problem', startSec: 7, endSec: 15 },
  { beatNumber: 3, label: 'Turn', startSec: 15, endSec: 23 },
  { beatNumber: 4, label: 'Close', startSec: 23, endSec: 30 },
] as const;

const BEAT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    beatNumber: { type: Type.INTEGER },
    label: { type: Type.STRING },
    sceneDescription: {
      type: Type.STRING,
      description: 'Vivid 1-3 sentence Korean scene description showing character actions and expressions.',
    },
    usedExpressions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exact English expressions from the user list that appear in this beat.',
    },
    sourceMovies: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Movie titles corresponding to the expressions used in this beat.',
    },
    lines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          speaker: { type: Type.STRING, description: 'Exact character name from cast.' },
          stageDirection: { type: Type.STRING, description: 'Optional short action note like sighing, quietly.' },
          text: { type: Type.STRING, description: 'Natural spoken English line for voiceover and subtitles.' },
          koreanText: { type: Type.STRING, description: 'Natural, casual spoken Korean translation of "text".' },
          emotionStyle: { type: Type.STRING, description: 'Voice acting tone direction for TTS.' },
        },
        required: ['speaker', 'text', 'koreanText', 'emotionStyle'],
      },
    },
    choreography: {
      type: Type.OBJECT,
      properties: {
        setting: {
          type: Type.STRING,
          description:
            'One of: cafe_counter, cafe_sofa, back_storage, cafe_exit, campus_hall, street_walk, cozy_room',
        },
        camera: {
          type: Type.STRING,
          description: 'One of: static_gentle, slow_push, pan_right, dramatic_zoom, pull_back',
        },
        prop: {
          type: Type.STRING,
          description: 'One of: latte_cup, mop_bucket, lottery_ticket, apron_drop, coffee_menu, none',
        },
        ambientColor: { type: Type.STRING, description: 'Soft hex background tint like #E9F1F7' },
        characterCues: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              xPercent: { type: Type.INTEGER, description: 'Horizontal position 20 to 80' },
              facing: { type: Type.STRING, description: 'left or right' },
              pose: {
                type: Type.STRING,
                description:
                  'One of: standing_calm, pointing_angry, holding_cup, holding_mop, sitting_couch, jumping_joy, tossing_apron, frozen_shock, sighing',
              },
              mood: {
                type: Type.STRING,
                description:
                  'One of: neutral, annoyed, forced_smile, exhausted, ecstatic, mortified, smug',
              },
            },
            required: ['name', 'xPercent', 'facing', 'pose', 'mood'],
          },
        },
      },
      required: ['setting', 'camera', 'prop', 'ambientColor', 'characterCues'],
    },
  },
  required: ['beatNumber', 'label', 'sceneDescription', 'usedExpressions', 'sourceMovies', 'lines', 'choreography'],
};

interface RawExpressionInput {
  expression: string;
  koreanMeaning: string;
  movie: string;
}

interface RawCharacterInput {
  name: string;
  role: string;
  outfitDescription: string;
  voiceName: string;
}

const validVoices = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'];

function pcmBase64ToWavBase64(base64Data: string): string {
  const audioBytes = Buffer.from(base64Data, 'base64');
  if (
    audioBytes.length >= 12 &&
    audioBytes.toString('ascii', 0, 4) === 'RIFF' &&
    audioBytes.toString('ascii', 8, 12) === 'WAVE'
  ) {
    return base64Data;
  }

  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = audioBytes.length;

  const wavHeader = Buffer.alloc(44);
  wavHeader.write('RIFF', 0);
  wavHeader.writeUInt32LE(36 + dataSize, 4);
  wavHeader.write('WAVE', 8);
  wavHeader.write('fmt ', 12);
  wavHeader.writeUInt32LE(16, 16);
  wavHeader.writeUInt16LE(1, 20);
  wavHeader.writeUInt16LE(numChannels, 22);
  wavHeader.writeUInt32LE(sampleRate, 24);
  wavHeader.writeUInt32LE(byteRate, 28);
  wavHeader.writeUInt16LE(blockAlign, 32);
  wavHeader.writeUInt16LE(bitsPerSample, 34);
  wavHeader.write('data', 36);
  wavHeader.writeUInt32LE(dataSize, 40);

  return Buffer.concat([wavHeader, audioBytes]).toString('base64');
}

async function synthesizeLineWav(
  text: string,
  speaker: string,
  emotionStyle: string | undefined,
  characters: RawCharacterInput[]
): Promise<string> {
  const cleanText = text.trim();
  if (!cleanText) {
    throw new Error('Dialogue line text cannot be empty.');
  }

  const ai = getAiClient();
  const matchedChar = Array.isArray(characters)
    ? characters.find((c) => c.name.toLowerCase() === (speaker || '').toLowerCase())
    : undefined;
  const voiceName =
    matchedChar && validVoices.includes(matchedChar.voiceName)
      ? matchedChar.voiceName
      : 'Kore';
  const style =
    emotionStyle?.trim() || 'Clear, natural everyday English film dialogue';

  const models = [
    'gemini-3.8-flash-tts',
    'gemini-3.8-flash-lite-tts',
    'gemini-3.1-flash-tts-preview',
  ];
  const attemptErrors: string[] = [];

  for (const modelName of models) {
    try {
      const interaction = await ai.interactions.create({
        model: modelName,
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text: cleanText,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style,
                  },
                ],
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice: voiceName }],
        },
      } as Parameters<typeof ai.interactions.create>[0]);

      const audioData =
        'output_audio' in interaction ? interaction.output_audio?.data : undefined;
      if (audioData) {
        return pcmBase64ToWavBase64(audioData);
      }
      attemptErrors.push(`${modelName}: Returned empty audio payload`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      attemptErrors.push(`${modelName}: ${msg}`);
    }
  }

  throw new Error(attemptErrors.join(' | '));
}

const app = express();
app.use(express.json({ limit: '4.5mb' }));

// 1. Generate full 4-beat storyboard
app.post('/api/storyboard/generate', async (req, res) => {
  try {
    const { expressions, sceneConfig } = req.body as {
      expressions: RawExpressionInput[];
      sceneConfig: {
        place: string;
        situation: string;
        style: string;
        characters: RawCharacterInput[];
      };
    };

    if (!Array.isArray(expressions) || expressions.length < 5) {
      res.status(400).json({ error: 'Please provide at least 5 expressions.' });
      return;
    }

    const ai = getAiClient();
    const exprListText = expressions
      .map((e, i) => `${i + 1}. "${e.expression}" (Korean: ${e.koreanMeaning}, Movie: ${e.movie})`)
      .join('\n');

    const charListText = sceneConfig.characters
      .map((c) => `- ${c.name} (${c.role}): ${c.outfitDescription}`)
      .join('\n');

    const prompt = `Write a funny, heartwarming, family-friendly 30-second short film storyboard for Korean university students learning everyday English.

EXPRESSIONS TO INCLUDE (MUST USE EVERY SINGLE ONE EXACTLY AS TYPED):
${exprListText}

SCENE SETUP:
- Place: ${sceneConfig.place}
- Situation: ${sceneConfig.situation}
- Visual Style: ${sceneConfig.style}
- Characters (keep identical names across all 4 beats):
${charListText}

STRICT RULES:
1. Split into exactly 4 beats:
   - Beat 1 (beatNumber: 1, label: "Hook", 0-7s)
   - Beat 2 (beatNumber: 2, label: "Problem", 7-15s)
   - Beat 3 (beatNumber: 3, label: "Turn", 15-23s)
   - Beat 4 (beatNumber: 4, label: "Close", 23-30s)
2. Total English words spoken across ALL lines in all 4 beats MUST be strictly between 60 and 70 words (aim for ~64 words). Count carefully!
3. Every expression listed above must appear verbatim in the English dialogue lines. Do not skip any expression.
4. Write sceneDescription in natural Korean (2-3 crisp sentences describing action and facial emotion).
5. Use only the character names listed above as "speaker".
6. No real celebrities, copyrighted movie characters, or brand logos. Keep it clean and relatable.`;

    const response = await generateWithStoryboardModels(ai, prompt, {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          beats: {
            type: Type.ARRAY,
            items: BEAT_SCHEMA,
          },
        },
        required: ['beats'],
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    if (!Array.isArray(parsed.beats) || parsed.beats.length !== 4) {
      throw new Error('Model returned an invalid beat count.');
    }

    const normalizedBeats = parsed.beats.map((b: Record<string, unknown>, idx: number) => {
      const meta = BEAT_TIMES[idx];
      const lines = Array.isArray(b.lines) ? b.lines : [];
      return {
        id: `beat-${meta.beatNumber}`,
        beatNumber: meta.beatNumber,
        label: meta.label,
        startSec: meta.startSec,
        endSec: meta.endSec,
        sceneDescription: String(b.sceneDescription || ''),
        usedExpressions: Array.isArray(b.usedExpressions) ? b.usedExpressions.map(String) : [],
        sourceMovies: Array.isArray(b.sourceMovies) ? b.sourceMovies.map(String) : [],
        lines: lines.map((l: Record<string, unknown>, lIdx: number) => ({
          id: `b${meta.beatNumber}-l${lIdx + 1}`,
          speaker: String(l.speaker || sceneConfig.characters[0]?.name || 'Speaker'),
          stageDirection: l.stageDirection ? String(l.stageDirection) : undefined,
          text: String(l.text || ''),
          koreanText: String(l.koreanText || ''),
          emotionStyle: String(l.emotionStyle || 'Natural conversational tone'),
        })),
        choreography: b.choreography,
      };
    });

    res.json({ beats: normalizedBeats });
  } catch (error) {
    console.error('Storyboard generation error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate storyboard.';
    res.status(500).json({ error: message });
  }
});

// 2. Regenerate a single beat while preserving story continuity & word budget
app.post('/api/storyboard/regenerate-beat', async (req, res) => {
  try {
    const { beatIndex, currentBeats, expressions, sceneConfig } = req.body as {
      beatIndex: number;
      currentBeats: Array<{
        beatNumber: number;
        label: string;
        sceneDescription: string;
        lines: Array<{ speaker: string; text: string }>;
        usedExpressions: string[];
      }>;
      expressions: RawExpressionInput[];
      sceneConfig: {
        place: string;
        situation: string;
        characters: RawCharacterInput[];
      };
    };

    if (typeof beatIndex !== 'number' || beatIndex < 0 || beatIndex > 3) {
      res.status(400).json({ error: 'Invalid beatIndex (must be 0 to 3).' });
      return;
    }

    const targetMeta = BEAT_TIMES[beatIndex];
    const otherBeatsDialogue = currentBeats
      .filter((_, idx) => idx !== beatIndex)
      .map(
        (b) =>
          `Beat ${b.beatNumber} (${b.label}): ${b.sceneDescription}\nLines: ${b.lines
            .map((l) => `${l.speaker}: "${l.text}"`)
            .join(' / ')}`
      )
      .join('\n\n');

    const otherWordCount = currentBeats
      .filter((_, idx) => idx !== beatIndex)
      .reduce(
        (sum, b) =>
          sum +
          b.lines.reduce((s, l) => s + l.text.trim().split(/\s+/).filter(Boolean).length, 0),
        0
      );

    const targetBeatWords = Math.max(8, Math.min(22, 65 - otherWordCount));
    const targetExprs = currentBeats[beatIndex]?.usedExpressions ?? [];

    const ai = getAiClient();
    const prompt = `Regenerate ONLY Beat ${targetMeta.beatNumber} (${targetMeta.label}, ${targetMeta.startSec}s-${targetMeta.endSec}s) of a 4-beat 30-second short film.

OTHER BEATS FOR CONTEXT (DO NOT CHANGE THESE):
${otherBeatsDialogue}

EXPRESSIONS TO INCLUDE IN THIS BEAT:
${targetExprs.length > 0 ? targetExprs.join(', ') : expressions.slice(0, 2).map((e) => e.expression).join(', ')}

ALL MOVIE SOURCES:
${expressions.map((e) => `${e.expression} -> ${e.movie}`).join('\n')}

CHARACTERS:
${sceneConfig.characters.map((c) => `- ${c.name} (${c.role})`).join('\n')}

PLACE & SITUATION:
${sceneConfig.place} — ${sceneConfig.situation}

REQUIREMENTS:
1. Keep beatNumber: ${targetMeta.beatNumber} and label: "${targetMeta.label}".
2. Write a fresh Korean sceneDescription and fresh English dialogue lines that fit seamlessly between the other beats.
3. Keep the English word count of this beat around ${targetBeatWords} words so the total film stays between 60 and 70 words.
4. Include the target expressions verbatim in the dialogue lines.`;

    const response = await generateWithStoryboardModels(ai, prompt, {
      responseMimeType: 'application/json',
      responseSchema: BEAT_SCHEMA,
    });

    const b = JSON.parse((response.text ?? '{}').trim());
    const lines = Array.isArray(b.lines) ? b.lines : [];

    res.json({
      beat: {
        id: `beat-${targetMeta.beatNumber}`,
        beatNumber: targetMeta.beatNumber,
        label: targetMeta.label,
        startSec: targetMeta.startSec,
        endSec: targetMeta.endSec,
        sceneDescription: String(b.sceneDescription || ''),
        usedExpressions: Array.isArray(b.usedExpressions) ? b.usedExpressions.map(String) : targetExprs,
        sourceMovies: Array.isArray(b.sourceMovies) ? b.sourceMovies.map(String) : [],
        lines: lines.map((l: Record<string, unknown>, lIdx: number) => ({
          id: `b${targetMeta.beatNumber}-l${lIdx + 1}`,
          speaker: String(l.speaker || sceneConfig.characters[0]?.name || 'Speaker'),
          stageDirection: l.stageDirection ? String(l.stageDirection) : undefined,
          text: String(l.text || ''),
          koreanText: String(l.koreanText || ''),
          emotionStyle: String(l.emotionStyle || 'Natural conversational tone'),
        })),
        choreography: b.choreography,
      },
    });
  } catch (error) {
    console.error('Regenerate beat error:', error);
    const message = error instanceof Error ? error.message : 'Failed to regenerate beat.';
    res.status(500).json({ error: message });
  }
});

// 2b. Re-translate a single edited English dialogue line into casual spoken Korean
app.post('/api/storyboard/translate-line', async (req, res) => {
  try {
    const { text, speaker, stageDirection } = req.body as {
      text: string;
      speaker?: string;
      stageDirection?: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'English text is required to translate.' });
      return;
    }

    const ai = getAiClient();
    const response = await runWithRetry((abortSignal) =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Translate this short-film English dialogue line into natural, casual spoken Korean subtitle text (no quotes, just the Korean subtitle).
Speaker: ${speaker || 'Character'}${stageDirection ? ` (${stageDirection})` : ''}
English line: "${text.trim()}"`,
        config: {
          abortSignal,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const koreanText = (response.text ?? '').trim().replace(/^["']|["']$/g, '');
    res.json({ koreanText });
  } catch (error) {
    console.error('Line translation error:', error);
    const message = error instanceof Error ? error.message : 'Failed to re-translate line.';
    res.status(500).json({ error: message });
  }
});

// 3. Synthesize natural English WAV voiceovers for each dialogue line in a single beat (keeps payload < 4.5MB)
app.post('/api/tts/beat', async (req, res) => {
  try {
    const { beat, characters } = req.body as {
      beat: {
        id: string;
        beatNumber: number;
        startSec: number;
        endSec: number;
        lines: Array<{
          id: string;
          speaker: string;
          text: string;
          emotionStyle?: string;
        }>;
      };
      characters: RawCharacterInput[];
    };

    if (!beat || !Array.isArray(beat.lines) || beat.lines.length === 0) {
      res.status(400).json({ error: 'Beat must contain at least one dialogue line.' });
      return;
    }

    const synthesizedLines = await Promise.all(
      beat.lines.map(async (line) => {
        const wavBase64 = await synthesizeLineWav(
          line.text,
          line.speaker,
          line.emotionStyle,
          characters
        );

        return {
          lineId: line.id,
          speaker: line.speaker,
          text: line.text,
          audioBase64: wavBase64,
          mimeType: 'audio/wav',
        };
      })
    );

    res.json({ beatId: beat.id, lines: synthesizedLines });
  } catch (error) {
    console.error('TTS synthesis error:', error);
    const message = error instanceof Error ? error.message : 'Failed to synthesize voiceover.';
    res.status(500).json({ error: message });
  }
});

// 4. Synthesize a single dialogue line for instant preview on Storyboard
app.post('/api/tts/line', async (req, res) => {
  try {
    const { lineId, speaker, text, emotionStyle, characters } = req.body as {
      lineId: string;
      speaker: string;
      text: string;
      emotionStyle?: string;
      characters: RawCharacterInput[];
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Dialogue line text is required.' });
      return;
    }

    const wavBase64 = await synthesizeLineWav(
      text,
      speaker,
      emotionStyle,
      characters
    );

    res.json({
      lineId,
      speaker,
      text: text.trim(),
      audioBase64: wavBase64,
      mimeType: 'audio/wav',
    });
  } catch (error) {
    console.error('Single-line TTS error:', error);
    const message = error instanceof Error ? error.message : 'Failed to synthesize voiceover.';
    res.status(500).json({ error: message });
  }
});

export default app;
