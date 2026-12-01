import type { ExpressionItem, StoryboardBeat } from '../types/skyclip';

/**
 * Counts English words in a string (ignoring stage directions).
 */
export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function getStoryboardWordCount(beats: StoryboardBeat[]): number {
  return beats.reduce((total, beat) => {
    const beatWords = beat.lines.reduce((sum, line) => sum + countWords(line.text), 0);
    return total + beatWords;
  }, 0);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds flexible regex variants so exact phrases match, plus common English inflections
 * like "look like" -> "looks like" / "looked like" / "looking like" or "freak out" -> "freaking out".
 */
function buildExpressionPatterns(expr: string): string[] {
  const trimmed = expr.trim();
  if (!trimmed) return [];

  const parts = trimmed.split(/\s+/);
  const first = parts[0];
  const rest = parts.slice(1).map(escapeRegExp).join('\\s+');

  // If first word is an English verb candidate (lowercase alphabetic >= 3 chars), allow common inflections
  if (/^[a-z]{3,}$/.test(first)) {
    const base = escapeRegExp(first);
    const stemNoE = first.endsWith('e') ? escapeRegExp(first.slice(0, -1)) : base;
    const firstPattern = `(?:${base}(?:s|es|ed|ing)?|${stemNoE}(?:ing|ed))`;
    if (rest) {
      return [`${firstPattern}\\s+${rest}`];
    }
    return [firstPattern];
  }

  return [escapeRegExp(trimmed).replace(/\s+/g, '\\s+')];
}

export interface TextSegment {
  text: string;
  highlighted: boolean;
  matchedExpression?: string;
}

/**
 * Splits a dialogue line into highlighted and normal segments based on user's expression list.
 */
export function highlightExpressionsInText(
  text: string,
  expressions: ExpressionItem[]
): TextSegment[] {
  const validExprs = expressions
    .map((e) => e.expression.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (!text || validExprs.length === 0) {
    return [{ text, highlighted: false }];
  }

  const patternMap = validExprs.flatMap((expr) =>
    buildExpressionPatterns(expr).map((pat) => ({ expr, pat }))
  );

  const combinedRegex = new RegExp(
    `(${patternMap.map((p) => p.pat).join('|')})`,
    'gi'
  );

  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(combinedRegex)) {
    const matchStart = match.index ?? 0;
    const matchedStr = match[0];

    if (matchStart > lastIndex) {
      segments.push({
        text: text.slice(lastIndex, matchStart),
        highlighted: false,
      });
    }

    const foundExpr = validExprs.find((expr) => {
      const pats = buildExpressionPatterns(expr);
      return pats.some((p) => new RegExp(`^${p}$`, 'i').test(matchedStr));
    });

    segments.push({
      text: matchedStr,
      highlighted: true,
      matchedExpression: foundExpr ?? matchedStr,
    });

    lastIndex = matchStart + matchedStr.length;
  }

  if (lastIndex < text.length) {
    segments.push({
      text: text.slice(lastIndex),
      highlighted: false,
    });
  }

  return segments.length > 0 ? segments : [{ text, highlighted: false }];
}

/**
 * Checks which user expressions appear at least once across all storyboard dialogue lines.
 */
export function getExpressionCoverage(
  beats: StoryboardBeat[],
  expressions: ExpressionItem[]
): {
  covered: string[];
  missing: ExpressionItem[];
} {
  const allDialogue = beats
    .flatMap((b) => b.lines.map((l) => l.text))
    .join(' \n ');

  const covered: string[] = [];
  const missing: ExpressionItem[] = [];

  for (const item of expressions) {
    const trimmed = item.expression.trim();
    if (!trimmed) continue;
    const patterns = buildExpressionPatterns(trimmed);
    const matched = patterns.some((pat) => new RegExp(pat, 'i').test(allDialogue));
    if (matched) {
      covered.push(trimmed);
    } else {
      missing.push(item);
    }
  }

  return { covered, missing };
}

/**
 * Wraps subtitle text into at most 2 clean lines for burned-in video subtitles,
 * returning timed chunks when a dialogue line is long.
 */
export interface SubtitleCue {
  line1: string;
  line2?: string;
  startSec: number;
  endSec: number;
}

export function buildWordMatchedSubtitleCues(
  text: string,
  startSec: number,
  endSec: number
): SubtitleCue[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  // Target <= 42 chars per line, max 2 lines (~80 chars) per cue
  const maxLineChars = 40;
  const maxCueChars = 76;

  if (text.trim().length <= maxLineChars) {
    return [{ line1: text.trim(), startSec, endSec }];
  }

  // Split words into 2-line cues if longer than maxCueChars
  const chunks: string[][] = [];
  let currentChunk: string[] = [];
  let currentLen = 0;

  for (const w of words) {
    if (currentLen + w.length + 1 > maxCueChars && currentChunk.length > 0) {
      chunks.push(currentChunk);
      currentChunk = [w];
      currentLen = w.length;
    } else {
      currentChunk.push(w);
      currentLen += (currentLen > 0 ? 1 : 0) + w.length;
    }
  }
  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  const totalWords = words.length;
  const totalDuration = Math.max(0.4, endSec - startSec);
  let cursorSec = startSec;

  return chunks.map((chunkWords, idx) => {
    const fraction = chunkWords.length / totalWords;
    const chunkDur = idx === chunks.length - 1 ? endSec - cursorSec : totalDuration * fraction;
    const cueStart = cursorSec;
    const cueEnd = cueStart + chunkDur;
    cursorSec = cueEnd;

    const fullChunk = chunkWords.join(' ');
    if (fullChunk.length <= maxLineChars) {
      return { line1: fullChunk, startSec: cueStart, endSec: cueEnd };
    }

    // Balance across 2 lines cleanly near midpoint
    let bestSplit = Math.ceil(chunkWords.length / 2);
    let bestDiff = Infinity;
    for (let i = 1; i < chunkWords.length; i++) {
      const l1 = chunkWords.slice(0, i).join(' ');
      const l2 = chunkWords.slice(i).join(' ');
      const diff = Math.abs(l1.length - l2.length);
      if (l1.length <= maxLineChars + 6 && l2.length <= maxLineChars + 6 && diff < bestDiff) {
        bestDiff = diff;
        bestSplit = i;
      }
    }

    return {
      line1: chunkWords.slice(0, bestSplit).join(' '),
      line2: chunkWords.slice(bestSplit).join(' '),
      startSec: cueStart,
      endSec: cueEnd,
    };
  });
}

/**
 * Decodes base64 WAV audio into duration (seconds) using Web Audio API.
 */
export async function measureWavDurationSec(
  audioCtx: AudioContext,
  base64: string
): Promise<{ buffer: AudioBuffer; durationSec: number }> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const buffer = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
  return { buffer, durationSec: buffer.duration };
}
