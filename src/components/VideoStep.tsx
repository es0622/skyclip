import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import { STYLE_OPTIONS } from '../data/sampleStory';
import type {
  CharacterCast,
  GeneratedBeatClip,
  StoryboardBeat,
  VisualStyle,
} from '../types/skyclip';
import { VideoStagePlayer } from './VideoStagePlayer';

interface VideoStepProps {
  beats: StoryboardBeat[];
  clips: Record<string, GeneratedBeatClip>;
  style: VisualStyle;
  cast: CharacterCast[];
  scriptAuthor: string;
  isBuildingAll: boolean;
  onBuildBeat: (beat: StoryboardBeat) => void;
  onBuildAllBeats: () => void;
  onBack: () => void;
  onNext: () => void;
}

export const VideoStep: React.FC<VideoStepProps> = ({
  beats,
  clips,
  style,
  cast,
  scriptAuthor,
  isBuildingAll,
  onBuildBeat,
  onBuildAllBeats,
  onBack,
  onNext,
}) => {
  const [activeBeatNum, setActiveBeatNum] = useState<number>(1);
  const styleLabel =
    STYLE_OPTIONS.find((s) => s.id === style)?.label ?? '2D Animation';

  const allReady = beats.every((b) => clips[b.id]?.status === 'ready');
  const readyCount = beats.filter((b) => clips[b.id]?.status === 'ready').length;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#2563EB]">Step 4 of 5</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A2433]">
            30-Second Video Studio
          </h1>
          <p className="text-base sm:text-lg text-[#4E5D73] max-w-2xl">
            Style: <span className="font-semibold text-[#1A2433]">{styleLabel}</span>{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="font-mono-tabular">{readyCount}/4</span> beat clips voiced & synced with burned-in English subtitles.
          </p>
        </div>

        <button
          type="button"
          disabled={isBuildingAll}
          onClick={onBuildAllBeats}
          className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#BFD5F5] bg-[#EDF4FF] hover:bg-[#DCEAFE] disabled:opacity-50 text-[#153E75] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isBuildingAll ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Building All 4 Clips...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              {allReady ? 'Regenerate All Voices' : 'Generate All 4 Beat Clips'}
            </>
          )}
        </button>
      </div>

      {/* Main 30-Second Sequential Cinema Player */}
      <VideoStagePlayer
        beats={beats}
        clips={clips}
        style={style}
        cast={cast}
        scriptAuthor={scriptAuthor}
        onBeatChange={setActiveBeatNum}
      />

      {/* Per-Beat Clip Cards */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-[#1A2433]">
          Beat Clips in Sequence (0–30s)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {beats.map((beat) => {
            const clip = clips[beat.id];
            const status = clip?.status ?? 'idle';
            const isPlayingBeat = activeBeatNum === beat.beatNumber;

            return (
              <div
                key={beat.id}
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  isPlayingBeat
                    ? 'border-[#2563EB] bg-[#F4F8FF]'
                    : 'border-[#DCE4F0] bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono-tabular text-[#4E5D73]">
                      {beat.startSec}–{beat.endSec}s
                    </div>
                    <div className="text-base font-bold text-[#1A2433]">
                      Beat {beat.beatNumber}: {beat.label}
                    </div>
                  </div>

                  {status === 'ready' && (
                    <CheckCircle2
                      className="w-5 h-5 text-[#059669] shrink-0"
                      aria-label="Clip ready"
                    />
                  )}
                  {status === 'generating' && (
                    <Loader2
                      className="w-5 h-5 text-[#2563EB] animate-spin shrink-0"
                      aria-label="Generating clip"
                    />
                  )}
                  {status === 'error' && (
                    <AlertTriangle
                      className="w-5 h-5 text-[#DC2626] shrink-0"
                      aria-label="Generation failed"
                    />
                  )}
                </div>

                <div className="text-sm text-[#4E5D73] space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>
                      {status === 'ready'
                        ? `${clip.lineAudios.length} English lines voiced`
                        : status === 'generating'
                          ? 'Synthesizing English voice...'
                          : status === 'error'
                            ? 'Voice failed'
                            : 'Waiting to build'}
                    </span>
                  </div>
                  {clip?.errorMessage && (
                    <p className="text-xs text-[#B91C1C]">{clip.errorMessage}</p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={status === 'generating' || isBuildingAll}
                  onClick={() => onBuildBeat(beat)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-50 text-sm font-semibold text-[#1A2433] transition-colors cursor-pointer"
                >
                  {status === 'ready' ? 'Rebuild Beat Clip' : 'Build Beat Clip'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F1F5F9] text-[#1A2433] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Storyboard
        </button>

        <button
          type="button"
          disabled={!allReady}
          onClick={onNext}
          className="min-h-[54px] px-8 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] disabled:text-[#64748B] text-white font-semibold text-lg inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {allReady ? 'Open Final Film Screen' : `Building Clips (${readyCount}/4)...`}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
};
