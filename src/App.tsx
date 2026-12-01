import { useCallback, useRef, useState } from 'react';
import {
  SAMPLE_EXPRESSIONS,
  SAMPLE_SCENE_CONFIG,
  SAMPLE_STORYBOARD,
} from './data/sampleStory';
import { ExpressionsStep } from './components/ExpressionsStep';
import { SceneStep } from './components/SceneStep';
import { StoryboardStep } from './components/StoryboardStep';
import { VideoStep } from './components/VideoStep';
import { FinalStep } from './components/FinalStep';
import type {
  DialogueLine,
  ExpressionItem,
  GeneratedBeatClip,
  SceneConfig,
  ScreenStep,
  StoryboardBeat,
  SynthesizedLineAudio,
} from './types/skyclip';
import { measureWavDurationSec } from './utils/expressionUtils';
import { parseJsonResponse } from './utils/apiResponse';

const STEPS: Array<{ id: ScreenStep; label: string }> = [
  { id: 'input', label: '1. Expressions' },
  { id: 'scene', label: '2. Scene' },
  { id: 'storyboard', label: '3. Storyboard' },
  { id: 'video', label: '4. Video' },
  { id: 'final', label: '5. Final' },
];

interface CachedLineAudio {
  key: string;
  audioBase64: string;
  mimeType: string;
}

export default function App() {
  const [step, setStep] = useState<ScreenStep>('input');
  const [expressions, setExpressions] = useState<ExpressionItem[]>(SAMPLE_EXPRESSIONS);
  const [sceneConfig, setSceneConfig] = useState<SceneConfig>(SAMPLE_SCENE_CONFIG);
  const [beats, setBeats] = useState<StoryboardBeat[]>(SAMPLE_STORYBOARD);
  const [clips, setClips] = useState<Record<string, GeneratedBeatClip>>({});

  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [storyboardError, setStoryboardError] = useState<string | null>(null);

  const [regeneratingBeatIndex, setRegeneratingBeatIndex] = useState<number | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);

  const [isBuildingAllClips, setIsBuildingAllClips] = useState(false);

  // Storyboard TTS preview state
  const [playingLineId, setPlayingLineId] = useState<string | null>(null);
  const [loadingLineId, setLoadingLineId] = useState<string | null>(null);
  const [playingBeatId, setPlayingBeatId] = useState<string | null>(null);
  const [loadingBeatId, setLoadingBeatId] = useState<string | null>(null);
  const [ttsPreviewError, setTtsPreviewError] = useState<string | null>(null);

  const lineAudioCacheRef = useRef<Record<string, CachedLineAudio>>({});
  const previewAudioElRef = useRef<HTMLAudioElement | null>(null);
  const previewAbortRef = useRef<boolean>(false);
  const audioMeasureCtxRef = useRef<AudioContext | null>(null);

  const getMeasureAudioCtx = () => {
    if (!audioMeasureCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioMeasureCtxRef.current = new Ctx();
    }
    return audioMeasureCtxRef.current;
  };

  const stopPreviewAudio = useCallback(() => {
    previewAbortRef.current = true;
    if (previewAudioElRef.current) {
      previewAudioElRef.current.pause();
      previewAudioElRef.current.currentTime = 0;
      previewAudioElRef.current = null;
    }
    setPlayingLineId(null);
    setPlayingBeatId(null);
  }, []);

  const fetchLineTts = useCallback(
    async (line: DialogueLine): Promise<CachedLineAudio> => {
      const charVoice =
        sceneConfig.characters.find(
          (c) => c.name.toLowerCase() === line.speaker.toLowerCase()
        )?.voiceName ?? 'Kore';
      const cacheKey = `${line.id}:${charVoice}:${line.emotionStyle.trim()}:${line.text.trim()}`;
      const existing = lineAudioCacheRef.current[cacheKey];
      if (existing) {
        return existing;
      }

      const res = await fetch('/api/tts/line', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lineId: line.id,
          speaker: line.speaker,
          text: line.text,
          emotionStyle: line.emotionStyle,
          characters: sceneConfig.characters,
        }),
      });
      const data = await parseJsonResponse<{
        audioBase64: string;
        mimeType?: string;
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not synthesize voiceover.');
      }

      const cached: CachedLineAudio = {
        key: cacheKey,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
      };
      lineAudioCacheRef.current[cacheKey] = cached;
      return cached;
    },
    [sceneConfig.characters]
  );

  const playWavPromise = (audioBase64: string, mimeType: string, speed = 1.0) =>
    new Promise<void>((resolve, reject) => {
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      const safeSpeed = typeof speed === 'number' && speed > 0 ? speed : 1.0;
      const applySpeed = () => {
        audio.playbackRate = safeSpeed;
        audio.defaultPlaybackRate = safeSpeed;
        const pitched = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        pitched.preservesPitch = true;
        pitched.mozPreservesPitch = true;
        pitched.webkitPreservesPitch = true;
      };
      applySpeed();
      audio.addEventListener('loadedmetadata', applySpeed, { once: true });
      audio.addEventListener('play', applySpeed, { once: true });
      previewAudioElRef.current = audio;
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error('Audio playback failed.'));
      audio.play().catch(reject);
    });

  const handlePlayLine = async (line: DialogueLine) => {
    if (!line.text.trim()) return;
    stopPreviewAudio();
    previewAbortRef.current = false;
    setTtsPreviewError(null);
    setLoadingLineId(line.id);

    try {
      const cached = await fetchLineTts(line);
      if (previewAbortRef.current) return;
      setLoadingLineId(null);
      setPlayingLineId(line.id);
      await playWavPromise(cached.audioBase64, cached.mimeType, line.speed ?? 1.0);
    } catch (err) {
      if (!previewAbortRef.current) {
        setTtsPreviewError(
          err instanceof Error ? err.message : 'Voice playback failed.'
        );
      }
    } finally {
      setLoadingLineId(null);
      setPlayingLineId(null);
    }
  };

  const handlePlayBeatDialogue = async (beat: StoryboardBeat) => {
    stopPreviewAudio();
    previewAbortRef.current = false;
    setTtsPreviewError(null);
    setLoadingBeatId(beat.id);

    try {
      const audioItems: Array<{ line: DialogueLine; audio: CachedLineAudio }> = [];
      for (const line of beat.lines) {
        if (!line.text.trim()) continue;
        const audio = await fetchLineTts(line);
        if (previewAbortRef.current) return;
        audioItems.push({ line, audio });
      }

      setLoadingBeatId(null);
      setPlayingBeatId(beat.id);

      for (const item of audioItems) {
        if (previewAbortRef.current) break;
        setPlayingLineId(item.line.id);
        await playWavPromise(
          item.audio.audioBase64,
          item.audio.mimeType,
          item.line.speed ?? 1.0
        );
      }
    } catch (err) {
      if (!previewAbortRef.current) {
        setTtsPreviewError(
          err instanceof Error ? err.message : 'Beat voice playback failed.'
        );
      }
    } finally {
      setLoadingBeatId(null);
      setPlayingBeatId(null);
      setPlayingLineId(null);
    }
  };

  const handleLoadSample = () => {
    stopPreviewAudio();
    setExpressions(SAMPLE_EXPRESSIONS);
    setSceneConfig(SAMPLE_SCENE_CONFIG);
    setBeats(SAMPLE_STORYBOARD);
    setClips({});
    setStoryboardError(null);
    setRegenError(null);
    setTtsPreviewError(null);
    setStep('input');
  };

  const handleClearExpressions = () => {
    stopPreviewAudio();
    setExpressions([
      { id: 'exp-blank-1', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-2', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-3', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-4', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-5', expression: '', koreanMeaning: '', movie: '' },
    ]);
    setClips({});
  };

  const handleGenerateStoryboard = async () => {
    stopPreviewAudio();
    setIsGeneratingStoryboard(true);
    setStoryboardError(null);
    try {
      const validExpressions = expressions.filter((e) => e.expression.trim());
      const res = await fetch('/api/storyboard/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expressions: validExpressions,
          sceneConfig,
        }),
      });
      const data = await parseJsonResponse<{
        beats: StoryboardBeat[];
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate storyboard.');
      }
      setBeats(data.beats);
      setClips({});
      setStep('storyboard');
    } catch (err) {
      setStoryboardError(
        err instanceof Error ? err.message : 'Storyboard generation failed.'
      );
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const handleRegenerateBeat = async (beatIndex: number) => {
    stopPreviewAudio();
    setRegeneratingBeatIndex(beatIndex);
    setRegenError(null);
    try {
      const validExpressions = expressions.filter((e) => e.expression.trim());
      const res = await fetch('/api/storyboard/regenerate-beat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beatIndex,
          currentBeats: beats,
          expressions: validExpressions,
          sceneConfig,
        }),
      });
      const data = await parseJsonResponse<{
        beat: StoryboardBeat;
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not regenerate beat.');
      }
      const nextBeats = beats.map((b, idx) => (idx === beatIndex ? data.beat : b));
      setBeats(nextBeats);
      setClips((prev) => {
        const updated = { ...prev };
        delete updated[data.beat.id];
        return updated;
      });
    } catch (err) {
      setRegenError(
        err instanceof Error ? err.message : 'Could not regenerate this beat.'
      );
    } finally {
      setRegeneratingBeatIndex(null);
    }
  };

  const buildSingleBeatClip = useCallback(
    async (beat: StoryboardBeat) => {
      setClips((prev) => ({
        ...prev,
        [beat.id]: {
          beatId: beat.id,
          beatNumber: beat.beatNumber,
          status: 'generating',
          lineAudios: [],
        },
      }));

      try {
        const res = await fetch('/api/tts/beat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            beat,
            characters: sceneConfig.characters,
          }),
        });
        const data = await parseJsonResponse<{
          lines: Array<{
            lineId: string;
            speaker: string;
            text: string;
            audioBase64: string;
            mimeType: string;
          }>;
          error?: string;
        }>(res);
        if (!res.ok) {
          throw new Error(data.error || 'Voice synthesis failed.');
        }

        const audioCtx = getMeasureAudioCtx();
        const beatWindowSec = Math.max(1, beat.endSec - beat.startSec);

        // Measure actual WAV durations for word-for-word subtitle alignment
        const measured: Array<{
          lineId: string;
          speaker: string;
          text: string;
          audioBase64: string;
          mimeType: string;
          durationSec: number;
          speed: number;
        }> = [];

        for (const item of data.lines) {
          const { durationSec } = await measureWavDurationSec(
            audioCtx,
            item.audioBase64
          );
          const matchingLine = beat.lines.find((l) => l.id === item.lineId);
          const rawSpeed = matchingLine?.speed ?? 1.0;
          const speed = typeof rawSpeed === 'number' && rawSpeed > 0 ? rawSpeed : 1.0;
          measured.push({
            ...item,
            speed,
            durationSec: durationSec / speed,
          });
        }

        const totalSpokenSec = measured.reduce((sum, m) => sum + m.durationSec, 0);
        const gapCount = measured.length + 1;
        const naturalGap = Math.max(
          0.12,
          Math.min(0.45, (beatWindowSec - totalSpokenSec) / gapCount)
        );

        let cursor = Math.min(0.35, naturalGap);
        const lineAudios: SynthesizedLineAudio[] = measured.map((m) => {
          const start = cursor;
          const end = Math.min(beatWindowSec, start + m.durationSec);
          cursor = end + naturalGap;
          const matchingLine = beat.lines.find((l) => l.id === m.lineId);
          return {
            lineId: m.lineId,
            speaker: m.speaker,
            text: m.text,
            koreanText: matchingLine?.koreanText ?? '',
            audioBase64: m.audioBase64,
            mimeType: m.mimeType,
            durationSec: m.durationSec,
            startSecInBeat: start,
            endSecInBeat: end,
            speed: m.speed,
          };
        });

        setClips((prev) => ({
          ...prev,
          [beat.id]: {
            beatId: beat.id,
            beatNumber: beat.beatNumber,
            status: 'ready',
            lineAudios,
          },
        }));
      } catch (err) {
        setClips((prev) => ({
          ...prev,
          [beat.id]: {
            beatId: beat.id,
            beatNumber: beat.beatNumber,
            status: 'error',
            errorMessage:
              err instanceof Error ? err.message : 'Failed to build beat clip.',
            lineAudios: [],
          },
        }));
      }
    },
    [sceneConfig.characters]
  );

  const buildAllBeatClips = useCallback(async () => {
    setIsBuildingAllClips(true);
    try {
      await Promise.all(beats.map((b) => buildSingleBeatClip(b)));
    } finally {
      setIsBuildingAllClips(false);
    }
  }, [beats, buildSingleBeatClip]);

  const handleGoToVideoScreen = () => {
    stopPreviewAudio();
    setStep('video');
    const needsBuild = beats.some((b) => clips[b.id]?.status !== 'ready');
    if (needsBuild && !isBuildingAllClips) {
      void buildAllBeatClips();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#1A2433]">
      {/* Top Bar Contract: 3 zones (wordmark — concise step links — 1 primary action) */}
      <header className="sticky top-0 z-30 border-b border-[#DCE4F0] bg-white/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              stopPreviewAudio();
              setStep('input');
            }}
            className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#153E75] whitespace-nowrap shrink-0"
          >
            SkyClip
          </a>

          <nav
            aria-label="SkyClip workflow steps"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {STEPS.map((s) => {
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    stopPreviewAudio();
                    if (s.id === 'video') {
                      handleGoToVideoScreen();
                    } else {
                      setStep(s.id);
                    }
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#2563EB] text-[#153E75] font-semibold'
                      : 'border-transparent text-[#4E5D73] hover:text-[#1A2433]'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleLoadSample}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] hover:bg-[#EDF2F8] text-sm font-semibold text-[#1A2433] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Load Sample
          </button>
        </div>

        {/* Compact Mobile Step Selector */}
        <div className="md:hidden border-t border-[#EDF2F8] px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto">
          {STEPS.map((s) => {
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  stopPreviewAudio();
                  if (s.id === 'video') {
                    handleGoToVideoScreen();
                  } else {
                    setStep(s.id);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#E8F1FF] text-[#153E75]'
                    : 'text-[#4E5D73]'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Workspace */}
      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {step === 'input' && (
          <ExpressionsStep
            expressions={expressions}
            onChange={(next) => {
              setExpressions(next);
              setClips({});
            }}
            onNext={() => setStep('scene')}
            onClearAll={handleClearExpressions}
          />
        )}

        {step === 'scene' && (
          <SceneStep
            sceneConfig={sceneConfig}
            isGenerating={isGeneratingStoryboard}
            generationError={storyboardError}
            onChange={(next) => {
              setSceneConfig(next);
              setClips({});
            }}
            onBack={() => setStep('input')}
            onGenerateStoryboard={handleGenerateStoryboard}
            onUseCurrentStoryboard={() => setStep('storyboard')}
          />
        )}

        {step === 'storyboard' && (
          <StoryboardStep
            beats={beats}
            expressions={expressions}
            characters={sceneConfig.characters}
            regeneratingBeatIndex={regeneratingBeatIndex}
            regenError={regenError}
            playingLineId={playingLineId}
            loadingLineId={loadingLineId}
            playingBeatId={playingBeatId}
            loadingBeatId={loadingBeatId}
            ttsPreviewError={ttsPreviewError}
            onPlayLine={handlePlayLine}
            onPlayBeatDialogue={handlePlayBeatDialogue}
            onStopPreview={stopPreviewAudio}
            onUpdateBeats={(next) => {
              stopPreviewAudio();
              setBeats(next);
              setClips({});
            }}
            onRegenerateBeat={handleRegenerateBeat}
            onBack={() => {
              stopPreviewAudio();
              setStep('scene');
            }}
            onNext={handleGoToVideoScreen}
          />
        )}

        {step === 'video' && (
          <VideoStep
            beats={beats}
            clips={clips}
            style={sceneConfig.style}
            cast={sceneConfig.characters}
            scriptAuthor={sceneConfig.scriptAuthor}
            isBuildingAll={isBuildingAllClips}
            onBuildBeat={buildSingleBeatClip}
            onBuildAllBeats={buildAllBeatClips}
            onBack={() => setStep('storyboard')}
            onNext={() => setStep('final')}
          />
        )}

        {step === 'final' && (
          <FinalStep
            beats={beats}
            clips={clips}
            style={sceneConfig.style}
            cast={sceneConfig.characters}
            expressions={expressions}
            scriptAuthor={sceneConfig.scriptAuthor}
            onChangeAuthor={(name) =>
              setSceneConfig((prev) => ({ ...prev, scriptAuthor: name }))
            }
            onBack={() => setStep('video')}
            onStartOver={handleLoadSample}
          />
        )}
      </main>
    </div>
  );
}
