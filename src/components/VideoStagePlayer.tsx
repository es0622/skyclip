import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import type {
  CharacterCast,
  GeneratedBeatClip,
  StoryboardBeat,
  SynthesizedLineAudio,
  VisualStyle,
} from '../types/skyclip';
import { renderSkyClipFrame } from '../utils/sceneRenderer';

interface VideoStagePlayerProps {
  beats: StoryboardBeat[];
  clips: Record<string, GeneratedBeatClip>;
  style: VisualStyle;
  cast: CharacterCast[];
  scriptAuthor: string;
  showDownload?: boolean;
  onBeatChange?: (beatNumber: number) => void;
}

const TOTAL_FILM_DURATION_SEC = 30;
const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;

export const VideoStagePlayer: React.FC<VideoStagePlayerProps> = ({
  beats,
  clips,
  style,
  cast,
  scriptAuthor,
  showDownload = false,
  onBeatChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const decodedBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const blobUrlsRef = useRef<Map<string, string>>(new Map());
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const activeMediaRef = useRef<
    Array<{ audio: HTMLAudioElement; source: MediaElementAudioSourceNode }>
  >([]);
  const pendingTimeoutsRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const playStartPerfRef = useRef<number>(0);
  const playOffsetSecRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);

  const ensureFontsLoaded = useCallback(async () => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    try {
      await Promise.all([
        document.fonts.load('700 32px "Plus Jakarta Sans"'),
        document.fonts.load('600 24px "Noto Sans KR"'),
        document.fonts.load('700 24px "Noto Sans KR"'),
        document.fonts.ready,
      ]);
    } catch {
      // Ignore font loading rejections and allow fallback rendering
    }
  }, []);

  const getActiveBeatAtTime = useCallback(
    (globalSec: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_FILM_DURATION_SEC - 0.001, globalSec));
      const found =
        beats.find((b) => clamped >= b.startSec && clamped < b.endSec) ??
        beats[beats.length - 1];
      return found;
    },
    [beats]
  );

  const ensureAudioContext = useCallback(async () => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const decodeAllLineBuffers = useCallback(
    async (ctx: AudioContext) => {
      for (const beat of beats) {
        const clip = clips[beat.id];
        if (!clip) continue;
        for (const la of clip.lineAudios) {
          const cacheKey = `${la.lineId}:${la.audioBase64.slice(0, 24)}`;
          const hasBuf = decodedBuffersRef.current.has(cacheKey);
          const hasUrl = blobUrlsRef.current.has(cacheKey);
          if (!hasBuf || !hasUrl) {
            const binary = atob(la.audioBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            if (!hasUrl) {
              const blobUrl = URL.createObjectURL(
                new Blob([bytes], { type: la.mimeType || 'audio/wav' })
              );
              blobUrlsRef.current.set(cacheKey, blobUrl);
            }
            if (!hasBuf) {
              const audioBuf = await ctx.decodeAudioData(bytes.buffer.slice(0));
              decodedBuffersRef.current.set(cacheKey, audioBuf);
            }
          }
        }
      }
    },
    [beats, clips]
  );

  const stopAllAudio = useCallback(() => {
    for (const timerId of pendingTimeoutsRef.current) {
      window.clearTimeout(timerId);
    }
    pendingTimeoutsRef.current = [];

    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current = [];

    for (const entry of activeMediaRef.current) {
      try {
        entry.audio.pause();
        entry.audio.currentTime = 0;
        entry.source.disconnect();
      } catch {
        // Ignore already stopped media element
      }
    }
    activeMediaRef.current = [];
  }, []);

  const scheduleAudioFromOffset = useCallback(
    (ctx: AudioContext, destinationNode: AudioNode, offsetGlobalSec: number) => {
      stopAllAudio();
      const baseAudioTime = ctx.currentTime + 0.04;

      const applySpeed = (el: HTMLAudioElement, rate: number) => {
        el.playbackRate = rate;
        el.defaultPlaybackRate = rate;
        const pitched = el as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        pitched.preservesPitch = true;
        pitched.mozPreservesPitch = true;
        pitched.webkitPreservesPitch = true;
      };

      for (const beat of beats) {
        const clip = clips[beat.id];
        if (!clip) continue;
        for (const la of clip.lineAudios) {
          const lineGlobalStart = beat.startSec + la.startSecInBeat;
          const lineGlobalEnd = beat.startSec + la.endSecInBeat;
          if (lineGlobalEnd <= offsetGlobalSec) continue;

          const cacheKey = `${la.lineId}:${la.audioBase64.slice(0, 24)}`;
          const rawSpeed =
            la.speed ?? beat.lines.find((l) => l.id === la.lineId)?.speed ?? 1.0;
          const speed = typeof rawSpeed === 'number' && rawSpeed > 0 ? rawSpeed : 1.0;

          if (speed !== 1.0) {
            const blobUrl = blobUrlsRef.current.get(cacheKey);
            if (!blobUrl) continue;

            const audio = new Audio(blobUrl);
            audio.preload = 'auto';
            applySpeed(audio, speed);
            audio.addEventListener('loadedmetadata', () => applySpeed(audio, speed), {
              once: true,
            });
            audio.addEventListener('play', () => applySpeed(audio, speed), {
              once: true,
            });

            const mediaSrc = ctx.createMediaElementSource(audio);
            mediaSrc.connect(destinationNode);
            activeMediaRef.current.push({ audio, source: mediaSrc });

            if (lineGlobalStart >= offsetGlobalSec) {
              const delayMs = Math.max(0, (lineGlobalStart - offsetGlobalSec) * 1000);
              const timerId = window.setTimeout(() => {
                applySpeed(audio, speed);
                void audio.play().catch(() => {});
              }, delayMs);
              pendingTimeoutsRef.current.push(timerId);
            } else {
              const trimWallSec = offsetGlobalSec - lineGlobalStart;
              const targetMediaTime = trimWallSec * speed;
              if (audio.readyState >= 1) {
                audio.currentTime = targetMediaTime;
              } else {
                audio.addEventListener(
                  'loadedmetadata',
                  () => {
                    applySpeed(audio, speed);
                    audio.currentTime = targetMediaTime;
                  },
                  { once: true }
                );
              }
              void audio.play().catch(() => {});
            }
            continue;
          }

          const buf = decodedBuffersRef.current.get(cacheKey);
          if (!buf) continue;

          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(destinationNode);

          if (lineGlobalStart >= offsetGlobalSec) {
            const delay = lineGlobalStart - offsetGlobalSec;
            src.start(baseAudioTime + delay);
          } else {
            const trimStart = offsetGlobalSec - lineGlobalStart;
            src.start(baseAudioTime, trimStart);
          }
          activeSourcesRef.current.push(src);
        }
      }
    },
    [beats, clips, stopAllAudio]
  );

  const drawAtGlobalTime = useCallback(
    (globalSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const beat = getActiveBeatAtTime(globalSec);
      if (!beat) return;

      const clip = clips[beat.id];
      const lineAudios: SynthesizedLineAudio[] = clip?.lineAudios ?? [];
      const beatElapsed = Math.max(0, globalSec - beat.startSec);
      const beatDuration = Math.max(1, beat.endSec - beat.startSec);

      renderSkyClipFrame({
        ctx,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        beat,
        style,
        cast,
        beatElapsedSec: beatElapsed,
        beatDurationSec: beatDuration,
        lineAudios,
      });

      // Subtle end credit card on the final 1.2s of the 30s film
      if (globalSec >= 28.8) {
        ctx.save();
        ctx.fillStyle = 'rgba(26, 36, 51, 0.85)';
        ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(
          `Made with Google AI Studio · Script by ${scriptAuthor || 'eunsoo lee'}`,
          CANVAS_WIDTH - 28,
          36
        );
        ctx.restore();
      }
    },
    [cast, clips, getActiveBeatAtTime, scriptAuthor, style]
  );

  useEffect(() => {
    let cancelled = false;
    void ensureFontsLoaded().then(() => {
      if (!cancelled) {
        setFontsReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ensureFontsLoaded]);

  // Render initial frame whenever dependencies or fonts update
  useEffect(() => {
    drawAtGlobalTime(currentTimeSec);
  }, [currentTimeSec, drawAtGlobalTime, fontsReady]);

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopAllAudio();
    setIsPlaying(false);
  }, [stopAllAudio]);

  const startPlaybackFrom = useCallback(
    async (startSec: number) => {
      await ensureFontsLoaded();
      const ctx = await ensureAudioContext();
      await decodeAllLineBuffers(ctx);

      stopAllAudio();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }

      const clampedStart = startSec >= TOTAL_FILM_DURATION_SEC - 0.1 ? 0 : startSec;
      playOffsetSecRef.current = clampedStart;
      playStartPerfRef.current = performance.now();

      scheduleAudioFromOffset(ctx, ctx.destination, clampedStart);
      setIsPlaying(true);

      let lastReportedBeat = -1;
      const tick = (now: number) => {
        const elapsed = (now - playStartPerfRef.current) / 1000;
        const nextSec = playOffsetSecRef.current + elapsed;

        if (nextSec >= TOTAL_FILM_DURATION_SEC) {
          setCurrentTimeSec(TOTAL_FILM_DURATION_SEC);
          drawAtGlobalTime(TOTAL_FILM_DURATION_SEC - 0.01);
          stopPlayback();
          return;
        }

        setCurrentTimeSec(nextSec);
        drawAtGlobalTime(nextSec);

        const activeBeat = getActiveBeatAtTime(nextSec);
        if (activeBeat && activeBeat.beatNumber !== lastReportedBeat) {
          lastReportedBeat = activeBeat.beatNumber;
          onBeatChange?.(activeBeat.beatNumber);
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [
      decodeAllLineBuffers,
      drawAtGlobalTime,
      ensureAudioContext,
      ensureFontsLoaded,
      getActiveBeatAtTime,
      onBeatChange,
      scheduleAudioFromOffset,
      stopAllAudio,
      stopPlayback,
    ]
  );

  useEffect(() => {
    return () => {
      stopPlayback();
      for (const url of blobUrlsRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      blobUrlsRef.current.clear();
    };
  }, [stopPlayback]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      void startPlaybackFrom(currentTimeSec);
    }
  };

  const handleSeek = (sec: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_FILM_DURATION_SEC, sec));
    setCurrentTimeSec(clamped);
    drawAtGlobalTime(clamped);
    if (isPlaying) {
      void startPlaybackFrom(clamped);
    }
  };

  const handleDownloadWebm = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    stopPlayback();
    setExportError(null);
    setIsExporting(true);
    setExportProgress(0);

    try {
      await ensureFontsLoaded();
      const ctx = await ensureAudioContext();
      await decodeAllLineBuffers(ctx);

      const dest = ctx.createMediaStreamDestination();
      const canvasStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 3_000_000,
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      recorder.start(250);
      scheduleAudioFromOffset(ctx, dest, 0);

      const startPerf = performance.now();
      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          const sec = (now - startPerf) / 1000;
          if (sec >= TOTAL_FILM_DURATION_SEC) {
            drawAtGlobalTime(TOTAL_FILM_DURATION_SEC - 0.01);
            setExportProgress(100);
            resolve();
            return;
          }
          drawAtGlobalTime(sec);
          setCurrentTimeSec(sec);
          setExportProgress(Math.round((sec / TOTAL_FILM_DURATION_SEC) * 100));
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      stopAllAudio();
      recorder.stop();
      const blob = await recordingDone;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SkyClip_30s_${style}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Could not export video on this browser.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const activeBeat = getActiveBeatAtTime(currentTimeSec);

  return (
    <div className="space-y-4">
      {/* Cinema Stage Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-[#DCE4F0] bg-[#141B26] shadow-sm">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="block w-full aspect-video object-contain"
        />
        {isExporting && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F172A]/75 text-white px-6 text-center">
            <p className="text-lg font-semibold">Rendering 30-second SkyClip video...</p>
            <p className="mt-1 text-sm text-slate-300 font-mono-tabular">
              {exportProgress}% complete
            </p>
            <div className="mt-4 h-2.5 w-64 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full bg-[#60A5FA] transition-all duration-150"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Beat Chapter Scrubber */}
      <div className="grid grid-cols-4 gap-2">
        {beats.map((beat) => {
          const isCurrent = activeBeat?.id === beat.id;
          return (
            <button
              key={beat.id}
              type="button"
              disabled={isExporting}
              onClick={() => handleSeek(beat.startSec)}
              className={`min-h-[48px] rounded-xl px-2 py-2 text-left transition-colors border ${
                isCurrent
                  ? 'border-[#2563EB] bg-[#E8F1FF] text-[#153E75]'
                  : 'border-[#DCE4F0] bg-white text-[#4E5D73] hover:bg-[#F1F5F9]'
              }`}
            >
              <div className="text-xs font-mono-tabular opacity-80">
                {beat.startSec}–{beat.endSec}s
              </div>
              <div className="text-sm font-semibold truncate">{beat.label}</div>
            </button>
          );
        })}
      </div>

      {/* Timeline Slider & Big Transport Controls */}
      <div className="rounded-2xl border border-[#DCE4F0] bg-white p-4 space-y-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono-tabular font-medium text-[#1A2433] w-12">
            00:{Math.floor(currentTimeSec).toString().padStart(2, '0')}
          </span>
          <input
            type="range"
            min={0}
            max={TOTAL_FILM_DURATION_SEC}
            step={0.1}
            value={currentTimeSec}
            disabled={isExporting}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Video timeline position"
            className="w-full accent-[#2563EB] h-2 cursor-pointer"
          />
          <span className="text-sm font-mono-tabular text-[#4E5D73] w-12 text-right">
            00:30
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleTogglePlay}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              {isPlaying ? 'Pause Film' : 'Play 30s Film'}
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => {
                void startPlaybackFrom(0);
              }}
              className="min-h-[48px] px-4 py-3 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F1F5F9] text-[#1A2433] font-medium text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              Restart
            </button>
          </div>

          {showDownload && (
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadWebm}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-semibold text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-5 h-5" />
              {isExporting ? `Saving (${exportProgress}%)` : 'Download Video (.webm)'}
            </button>
          )}
        </div>

        {exportError && (
          <p className="text-sm text-[#B91C1C] font-medium" role="alert">
            {exportError}
          </p>
        )}
      </div>
    </div>
  );
};
