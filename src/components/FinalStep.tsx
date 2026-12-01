import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Captions, Edit2 } from 'lucide-react';
import type {
  CharacterCast,
  ExpressionItem,
  GeneratedBeatClip,
  StoryboardBeat,
  VisualStyle,
} from '../types/skyclip';
import { buildWordMatchedSubtitleCues } from '../utils/expressionUtils';
import { VideoStagePlayer } from './VideoStagePlayer';

interface FinalStepProps {
  beats: StoryboardBeat[];
  clips: Record<string, GeneratedBeatClip>;
  style: VisualStyle;
  cast: CharacterCast[];
  expressions: ExpressionItem[];
  scriptAuthor: string;
  onChangeAuthor: (name: string) => void;
  onBack: () => void;
  onStartOver: () => void;
}

function formatSrtTime(sec: number): string {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const h = Math.floor(totalSec / 3600);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

type SrtLanguageMode = 'en' | 'ko' | 'both';

export const FinalStep: React.FC<FinalStepProps> = ({
  beats,
  clips,
  style,
  cast,
  expressions,
  scriptAuthor,
  onChangeAuthor,
  onBack,
  onStartOver,
}) => {
  const [editingAuthor, setEditingAuthor] = useState(false);

  const handleDownloadSrt = (mode: SrtLanguageMode) => {
    const srtBlocks: string[] = [];
    let counter = 1;

    for (const beat of beats) {
      const clip = clips[beat.id];
      if (!clip) continue;
      for (const la of clip.lineAudios) {
        const koText = (
          la.koreanText ??
          beat.lines.find((l) => l.id === la.lineId)?.koreanText ??
          ''
        ).trim();

        if (mode === 'ko') {
          const lineStart = beat.startSec + la.startSecInBeat;
          const lineEnd = beat.startSec + la.endSecInBeat;
          const textContent = koText || la.text;
          if (!textContent.trim()) continue;
          srtBlocks.push(
            `${counter}\n${formatSrtTime(lineStart)} --> ${formatSrtTime(
              lineEnd
            )}\n${textContent}`
          );
          counter++;
          continue;
        }

        const cues = buildWordMatchedSubtitleCues(
          la.text,
          beat.startSec + la.startSecInBeat,
          beat.startSec + la.endSecInBeat
        );
        for (const cue of cues) {
          const enLines = cue.line2 ? `${cue.line1}\n${cue.line2}` : cue.line1;
          const textLines =
            mode === 'both' && koText ? `${enLines}\n${koText}` : enLines;
          srtBlocks.push(
            `${counter}\n${formatSrtTime(cue.startSec)} --> ${formatSrtTime(
              cue.endSec
            )}\n${textLines}`
          );
          counter++;
        }
      }
    }

    const fileSuffix =
      mode === 'en' ? 'English' : mode === 'ko' ? 'Korean' : 'English_Korean';
    const blob = new Blob([srtBlocks.join('\n\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SkyClip_Subtitles_${fileSuffix}.srt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-[#2563EB]">Step 5 of 5</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A2433]">
          Your 30-Second SkyClip is Ready
        </h1>
        <p className="text-base sm:text-lg text-[#4E5D73] max-w-2xl">
          Watch your animated short film, download the video with burned-in subtitles, and review your movie expressions.
        </p>
      </div>

      {/* Main Player with Video Download */}
      <VideoStagePlayer
        beats={beats}
        clips={clips}
        style={style}
        cast={cast}
        scriptAuthor={scriptAuthor}
        showDownload
      />

      {/* Credit & Extra Export Row */}
      <div className="rounded-2xl border border-[#DCE4F0] bg-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-lg font-semibold text-[#1A2433]">
            <span>
              Made with Google AI Studio · Script by [{scriptAuthor || 'eunsoo lee'}]
            </span>
            <button
              type="button"
              onClick={() => setEditingAuthor(!editingAuthor)}
              aria-label="Edit script author name"
              className="min-h-[40px] min-w-[40px] rounded-lg text-[#4E5D73] hover:text-[#1A2433] hover:bg-[#F1F5F9] inline-flex items-center justify-center cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
            </button>
          </div>
          {editingAuthor && (
            <div className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={scriptAuthor}
                onChange={(e) => onChangeAuthor(e.target.value)}
                placeholder="Your name"
                className="min-h-[44px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-3 py-2 text-base text-[#1A2433]"
              />
              <button
                type="button"
                onClick={() => setEditingAuthor(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#2563EB] text-white font-semibold text-sm cursor-pointer"
              >
                Save
              </button>
            </div>
          )}
          <p className="text-sm text-[#4E5D73]">
            Family-friendly original short film · English voice &amp; bilingual EN / KO subtitles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4E5D73] mr-1">
            <Captions className="w-4 h-4 text-[#2563EB]" />
            Subtitles (.srt):
          </span>
          <button
            type="button"
            onClick={() => handleDownloadSrt('en')}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F8FAFC] text-[#1A2433] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            English
          </button>
          <button
            type="button"
            onClick={() => handleDownloadSrt('ko')}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F8FAFC] text-[#1A2433] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Korean
          </button>
          <button
            type="button"
            onClick={() => handleDownloadSrt('both')}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#BFD5F5] bg-[#EDF4FF] hover:bg-[#DCEAFE] text-[#153E75] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Both
          </button>
        </div>
      </div>

      {/* Vocabulary Study Card */}
      <div className="rounded-2xl border border-[#DCE4F0] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-[#2563EB]" />
          <h2 className="text-xl font-bold text-[#1A2433]">
            Expressions Featured in This Film
          </h2>
        </div>

        <div className="divide-y divide-[#EDF2F8]">
          {expressions
            .filter((e) => e.expression.trim())
            .map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4"
              >
                <div className="text-lg font-bold text-[#153E75]">
                  {item.expression}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-base text-[#4E5D73]">
                  <span className="text-[#1A2433]">{item.koreanMeaning}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.movie}</span>
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F1F5F9] text-[#1A2433] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Video Studio
        </button>

        <button
          type="button"
          onClick={onStartOver}
          className="min-h-[52px] px-6 py-3 rounded-xl border border-[#BFD5F5] bg-[#EDF4FF] hover:bg-[#DCEAFE] text-[#153E75] font-semibold text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Make Another SkyClip
        </button>
      </div>
    </section>
  );
};
