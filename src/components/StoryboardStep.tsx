import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Languages,
  Loader2,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  CharacterCast,
  DialogueLine,
  ExpressionItem,
  StoryboardBeat,
} from '../types/skyclip';
import {
  getExpressionCoverage,
  getStoryboardWordCount,
  highlightExpressionsInText,
} from '../utils/expressionUtils';
import { parseJsonResponse } from '../utils/apiResponse';

interface StoryboardStepProps {
  beats: StoryboardBeat[];
  expressions: ExpressionItem[];
  characters: CharacterCast[];
  regeneratingBeatIndex: number | null;
  regenError: string | null;
  playingLineId: string | null;
  loadingLineId: string | null;
  playingBeatId: string | null;
  loadingBeatId: string | null;
  ttsPreviewError: string | null;
  onPlayLine: (line: DialogueLine) => void;
  onPlayBeatDialogue: (beat: StoryboardBeat) => void;
  onStopPreview: () => void;
  onUpdateBeats: (next: StoryboardBeat[]) => void;
  onRegenerateBeat: (beatIndex: number) => void;
  onBack: () => void;
  onNext: () => void;
}

export const StoryboardStep: React.FC<StoryboardStepProps> = ({
  beats,
  expressions,
  characters,
  regeneratingBeatIndex,
  regenError,
  playingLineId,
  loadingLineId,
  playingBeatId,
  loadingBeatId,
  ttsPreviewError,
  onPlayLine,
  onPlayBeatDialogue,
  onStopPreview,
  onUpdateBeats,
  onRegenerateBeat,
  onBack,
  onNext,
}) => {
  const [editingBeatId, setEditingBeatId] = useState<string | null>(null);
  const [editedEnglishIds, setEditedEnglishIds] = useState<Record<string, boolean>>({});
  const [translatingLineId, setTranslatingLineId] = useState<string | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const totalWords = getStoryboardWordCount(beats);
  const wordsInRange = totalWords >= 60 && totalWords <= 70;
  const { covered, missing } = getExpressionCoverage(beats, expressions);

  const updateBeat = (beatId: string, patch: Partial<StoryboardBeat>) => {
    onUpdateBeats(beats.map((b) => (b.id === beatId ? { ...b, ...patch } : b)));
  };

  const updateLine = (
    beatId: string,
    lineId: string,
    patch: Partial<DialogueLine>
  ) => {
    const target = beats.find((b) => b.id === beatId);
    if (!target) return;
    if (patch.text !== undefined) {
      setEditedEnglishIds((prev) => ({ ...prev, [lineId]: true }));
    }
    updateBeat(beatId, {
      lines: target.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
    });
  };

  const handleRetranslateLine = async (beatId: string, line: DialogueLine) => {
    if (!line.text.trim() || translatingLineId) return;
    setTranslatingLineId(line.id);
    setTranslateError(null);
    try {
      const res = await fetch('/api/storyboard/translate-line', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: line.text,
          speaker: line.speaker,
          stageDirection: line.stageDirection,
        }),
      });
      const data = await parseJsonResponse<{
        koreanText?: string;
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not re-translate line.');
      }
      updateLine(beatId, line.id, { koreanText: data.koreanText || '' });
      setEditedEnglishIds((prev) => {
        const next = { ...prev };
        delete next[line.id];
        return next;
      });
    } catch (err) {
      setTranslateError(
        err instanceof Error ? err.message : 'Could not re-translate line.'
      );
    } finally {
      setTranslatingLineId(null);
    }
  };

  const addLine = (beatId: string) => {
    const target = beats.find((b) => b.id === beatId);
    if (!target) return;
    const defaultSpeaker = characters[0]?.name || 'Haneul';
    const newId = `${beatId}-l-${Date.now()}`;
    updateBeat(beatId, {
      lines: [
        ...target.lines,
        {
          id: newId,
          speaker: defaultSpeaker,
          text: '',
          koreanText: '',
          emotionStyle: 'Natural everyday tone',
        },
      ],
    });
  };

  const removeLine = (beatId: string, lineId: string) => {
    const target = beats.find((b) => b.id === beatId);
    if (!target || target.lines.length <= 1) return;
    updateBeat(beatId, {
      lines: target.lines.filter((l) => l.id !== lineId),
    });
  };

  return (
    <section className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-[#2563EB]">Step 3 of 5</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A2433]">
          30-Second Storyboard (4 Beats)
        </h1>
        <p className="text-base sm:text-lg text-[#4E5D73] max-w-2xl">
          Review your 4-beat story, listen to English TTS voices on every line, and edit or regenerate any single beat.
        </p>
      </div>

      {/* Word Budget & Expression Coverage Summary */}
      <div className="rounded-2xl border border-[#DCE4F0] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base">
          <div className="inline-flex items-center gap-2">
            {wordsInRange ? (
              <CheckCircle2 className="w-5 h-5 text-[#059669]" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-[#D97706]" />
            )}
            <span className="font-semibold text-[#1A2433]">
              Total Dialogue:{' '}
              <span className="font-mono-tabular">{totalWords} words</span>
            </span>
            <span className="text-[#4E5D73]">
              (Target 60–70 words · {wordsInRange ? 'In Range' : 'Adjust Lines'})
            </span>
          </div>

          <span aria-hidden="true" className="text-[#CBD5E1] hidden sm:inline">
            ·
          </span>

          <div className="text-[#334155]">
            Expressions used:{' '}
            <span className="font-mono-tabular font-semibold">
              {covered.length} / {expressions.filter((e) => e.expression.trim()).length}
            </span>
          </div>
        </div>
      </div>

      {missing.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#F5C27A] bg-[#FFF8EB] px-4 py-3 text-[#7C4A03]"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]" />
          <p className="text-base">
            Missing expressions in dialogue:{' '}
            <span className="font-semibold">
              {missing.map((m) => `"${m.expression}"`).join(', ')}
            </span>
            . Edit a beat or regenerate to include them verbatim.
          </p>
        </div>
      )}

      {(regenError || ttsPreviewError || translateError) && (
        <div
          role="alert"
          className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-base text-[#991B1B]"
        >
          {regenError || ttsPreviewError || translateError}
        </div>
      )}

      {/* 4 Beat Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {beats.map((beat, idx) => {
          const isEditing = editingBeatId === beat.id;
          const isRegenerating = regeneratingBeatIndex === idx;
          const isPlayingBeat = playingBeatId === beat.id;
          const isLoadingBeat = loadingBeatId === beat.id;
          const beatWords = beat.lines.reduce(
            (s, l) => s + l.text.trim().split(/\s+/).filter(Boolean).length,
            0
          );

          return (
            <article
              key={beat.id}
              className="rounded-2xl border border-[#DCE4F0] bg-white p-5 sm:p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                {/* Beat Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF2F8] pb-3.5">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-[#2563EB] font-semibold">
                      <span className="font-mono-tabular">
                        {beat.startSec}–{beat.endSec}s
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Beat {beat.beatNumber}: {beat.label}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-[#4E5D73]">
                      <span>Movies: {beat.sourceMovies.join(', ') || 'Custom'}</span>
                      <span aria-hidden="true" className="mx-2">
                        ·
                      </span>
                      <span className="font-mono-tabular">{beatWords} words</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isLoadingBeat}
                      onClick={() =>
                        isPlayingBeat ? onStopPreview() : onPlayBeatDialogue(beat)
                      }
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isPlayingBeat
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#BFD5F5] bg-[#EDF4FF] hover:bg-[#DCEAFE] text-[#153E75]'
                      }`}
                    >
                      {isLoadingBeat ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isPlayingBeat ? (
                        <Square className="w-4 h-4 fill-current" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                      {isLoadingBeat ? 'Loading...' : isPlayingBeat ? 'Stop' : 'Listen'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setEditingBeatId(isEditing ? null : beat.id)
                      }
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isEditing
                          ? 'border-[#2563EB] bg-[#EFF5FF] text-[#153E75]'
                          : 'border-[#DCE4F0] bg-white hover:bg-[#F8FAFC] text-[#334155]'
                      }`}
                    >
                      <Edit3 className="w-4 h-4" />
                      {isEditing ? 'Done' : 'Edit'}
                    </button>

                    <button
                      type="button"
                      disabled={regeneratingBeatIndex !== null}
                      onClick={() => onRegenerateBeat(idx)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-50 text-[#334155] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isRegenerating ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      Regenerate
                    </button>
                  </div>
                </div>

                {/* Scene Description */}
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#4E5D73]">
                    Scene Description (장면 묘사)
                  </h3>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      value={beat.sceneDescription}
                      onChange={(e) =>
                        updateBeat(beat.id, { sceneDescription: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] p-3 text-base text-[#1A2433] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  ) : (
                    <p className="text-base text-[#1A2433] leading-relaxed">
                      {beat.sceneDescription}
                    </p>
                  )}
                </div>

                {/* English Lines & Highlighted Subtitles */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#4E5D73]">
                      English Voice & Subtitles
                    </h3>
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => addLine(beat.id)}
                        className="text-sm font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Add Line
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="space-y-3">
                      {beat.lines.map((line) => (
                        <div
                          key={line.id}
                          className="rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <select
                              value={line.speaker}
                              onChange={(e) =>
                                updateLine(beat.id, line.id, {
                                  speaker: e.target.value,
                                })
                              }
                              className="min-h-[40px] rounded-lg border border-[#DCE4F0] bg-white px-2.5 text-sm font-semibold text-[#1A2433]"
                            >
                              {characters.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              value={line.stageDirection ?? ''}
                              onChange={(e) =>
                                updateLine(beat.id, line.id, {
                                  stageDirection: e.target.value || undefined,
                                })
                              }
                              placeholder="Stage note (e.g., quietly)"
                              className="flex-1 min-h-[40px] rounded-lg border border-[#DCE4F0] bg-white px-2.5 text-sm text-[#4E5D73]"
                            />

                            <button
                              type="button"
                              onClick={() => removeLine(beat.id, line.id)}
                              disabled={beat.lines.length <= 1}
                              aria-label="Remove line"
                              className="min-h-[40px] min-w-[40px] rounded-lg text-[#64748B] hover:text-[#B91C1C] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <textarea
                            rows={2}
                            value={line.text}
                            onChange={(e) =>
                              updateLine(beat.id, line.id, { text: e.target.value })
                            }
                            placeholder="Spoken English dialogue..."
                            className="w-full rounded-lg border border-[#DCE4F0] bg-white p-2.5 text-base font-medium text-[#1A2433]"
                          />

                          <div className="space-y-1.5 pt-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#4E5D73]">
                                Korean Subtitle (한국어 자막)
                              </span>
                              {editedEnglishIds[line.id] && (
                                <button
                                  type="button"
                                  disabled={!line.text.trim() || translatingLineId === line.id}
                                  onClick={() => handleRetranslateLine(beat.id, line)}
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#BFD5F5] bg-[#EDF4FF] hover:bg-[#DCEAFE] disabled:opacity-50 text-[#153E75] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {translatingLineId === line.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Languages className="w-3.5 h-3.5" />
                                  )}
                                  {translatingLineId === line.id
                                    ? 'Translating...'
                                    : 'Re-translate'}
                                </button>
                              )}
                            </div>
                            <textarea
                              rows={2}
                              value={line.koreanText ?? ''}
                              onChange={(e) =>
                                updateLine(beat.id, line.id, {
                                  koreanText: e.target.value,
                                })
                              }
                              placeholder="자연스러운 한국어 자막..."
                              className="w-full rounded-lg border border-[#DCE4F0] bg-white p-2.5 text-sm text-[#334155]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl bg-[#F6F8FB] p-4">
                      {beat.lines.map((line) => {
                        const segments = highlightExpressionsInText(
                          line.text,
                          expressions
                        );
                        const isLinePlaying = playingLineId === line.id;
                        const isLineLoading = loadingLineId === line.id;

                        return (
                          <div
                            key={line.id}
                            className="flex items-start justify-between gap-3"
                          >
                            <div className="text-base leading-relaxed flex-1">
                              <div>
                                <span className="font-bold text-[#1E293B]">
                                  {line.speaker}
                                </span>
                                {line.stageDirection && (
                                  <span className="text-sm text-[#64748B] ml-1.5">
                                    ({line.stageDirection})
                                  </span>
                                )}
                                <span className="text-[#4E5D73]">: </span>
                                <span className="text-[#1A2433]">
                                  &ldquo;
                                  {segments.map((seg, sIdx) =>
                                    seg.highlighted ? (
                                      <mark
                                        key={sIdx}
                                        className="bg-[#DBEAFE] text-[#1E3A8A] font-bold px-1 py-0.5 rounded underline decoration-[#2563EB] decoration-2 underline-offset-2"
                                      >
                                        {seg.text}
                                      </mark>
                                    ) : (
                                      <React.Fragment key={sIdx}>
                                        {seg.text}
                                      </React.Fragment>
                                    )
                                  )}
                                  &rdquo;
                                </span>
                              </div>
                              {line.koreanText?.trim() && (
                                <p className="mt-1 text-sm text-[#4E5D73]">
                                  {line.koreanText}
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={isLineLoading}
                              onClick={() =>
                                isLinePlaying ? onStopPreview() : onPlayLine(line)
                              }
                              aria-label={
                                isLinePlaying
                                  ? `Stop ${line.speaker} voice`
                                  : `Listen to ${line.speaker}`
                              }
                              className={`min-h-[40px] min-w-[40px] rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                isLinePlaying
                                  ? 'border-[#2563EB] bg-[#2563EB] text-white'
                                  : 'border-[#DCE4F0] bg-white hover:bg-[#EDF4FF] text-[#2563EB]'
                              }`}
                            >
                              {isLineLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : isLinePlaying ? (
                                <Square className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Used Expressions Summary */}
              <div className="pt-2 border-t border-[#EDF2F8] flex flex-wrap items-center justify-between gap-2 text-sm text-[#4E5D73]">
                <div>
                  Target expressions:{' '}
                  <span className="font-semibold text-[#153E75]">
                    {beat.usedExpressions.join(', ')}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F1F5F9] text-[#1A2433] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Scene & Style
        </button>

        <button
          type="button"
          onClick={onNext}
          className="min-h-[54px] px-8 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-lg inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Create 30s Animated Video
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
};
