import {useEffect, useMemo, useRef, useState} from 'react';
import {Download, Pause, Play, RotateCcw} from 'lucide-react';
import {formatTimecode} from '../utils/voiceover';

export interface VoiceoverTake {
  id: string;
  takeNumber: number;
  voiceName: string;
  styleLabel: string;
  modelUsed: string;
  durationSeconds: number;
  byteLength: number;
  audioBase64: string;
  mimeType: string;
  createdAt: string;
}

interface WaveformPlayerProps {
  take: VoiceoverTake;
}

const SPEED_OPTIONS = [0.9, 1.0, 1.1, 1.15];
const BAR_COUNT = 56;

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildFallbackPeaks(seedLength: number): number[] {
  const peaks: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const wave = Math.abs(Math.sin((i + 1) * 0.42 + seedLength * 0.01)) * 0.65 + 0.2;
    peaks.push(Math.min(1, Math.max(0.18, wave)));
  }
  return peaks;
}

export function WaveformPlayer({take}: WaveformPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(take.durationSeconds || 0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [peaks, setPeaks] = useState<number[]>(() => buildFallbackPeaks(take.byteLength));

  useEffect(() => {
    const bytes = base64ToUint8Array(take.audioBase64);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {type: take.mimeType || 'audio/wav'});
    const url = URL.createObjectURL(blob);
    setAudioUrl(url);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(take.durationSeconds || 0);

    let cancelled = false;
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const copy = bytes.slice().buffer;
      ctx
        .decodeAudioData(copy)
        .then((decoded) => {
          if (cancelled) return;
          const channel = decoded.getChannelData(0);
          const blockSize = Math.max(1, Math.floor(channel.length / BAR_COUNT));
          const computed: number[] = [];
          let maxRms = 0.001;
          for (let i = 0; i < BAR_COUNT; i++) {
            const start = i * blockSize;
            let sumSquares = 0;
            let count = 0;
            const stride = Math.max(1, Math.floor(blockSize / 200));
            for (let j = 0; j < blockSize && start + j < channel.length; j += stride) {
              const sample = channel[start + j];
              sumSquares += sample * sample;
              count++;
            }
            const rms = count > 0 ? Math.sqrt(sumSquares / count) : 0;
            if (rms > maxRms) maxRms = rms;
            computed.push(rms);
          }
          setPeaks(
            computed.map((v) => {
              const normalized = Math.pow(v / maxRms, 1.35);
              return Math.min(1, Math.max(0.14, normalized));
            })
          );
          if (decoded.duration > 0) {
            setDuration(decoded.duration);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPeaks(buildFallbackPeaks(take.byteLength));
          }
        })
        .finally(() => {
          ctx.close().catch(() => {});
        });
    }

    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [take]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioUrl]);

  const progressRatio = useMemo(() => {
    if (!duration || duration <= 0) return 0;
    return Math.min(1, Math.max(0, currentTime / duration));
  }, [currentTime, duration]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleRestart = async () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
    try {
      await el.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleSeekRatio = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const nextTime = Math.min(duration, Math.max(0, ratio * duration));
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleDownload = () => {
    if (!audioUrl) return;
    const link = document.createElement('a');
    link.href = audioUrl;
    link.download = `digital-business-solution-${take.voiceName.toLowerCase()}-take-${take.takeNumber}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const sizeKb = Math.max(1, Math.round(take.byteLength / 1024));

  return (
    <div className="space-y-4">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => setIsPlaying(false)}
        />
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Take {take.takeNumber} — {take.voiceName}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            <span>{take.styleLabel}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">24kHz WAV</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">{sizeKb} KB</span>
          </p>
        </div>

        <div className="font-mono text-sm font-medium text-slate-900 tabular-nums">
          {formatTimecode(currentTime)} <span className="text-slate-400">/</span> {formatTimecode(duration)}
        </div>
      </div>

      {/* Interactive Waveform Scrubber */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <div
          className="flex h-16 items-center gap-[3px]"
          role="group"
          aria-label="Audio waveform timeline"
        >
          {peaks.map((peak, idx) => {
            const barRatio = (idx + 0.5) / peaks.length;
            const isActive = barRatio <= progressRatio;
            const heightPercent = Math.round(peak * 100);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSeekRatio(idx / peaks.length)}
                aria-label={`Seek to ${formatTimecode((idx / peaks.length) * duration)}`}
                className="group flex h-full flex-1 items-center justify-center focus-visible:outline-1 focus-visible:outline-blue-700"
              >
                <span
                  style={{height: `${heightPercent}%`}}
                  className={`block w-full rounded-[2px] transition-colors ${
                    isActive
                      ? 'bg-blue-700'
                      : 'bg-slate-300 group-hover:bg-slate-400'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Transport & Speed Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause voiceover' : 'Play voiceover'}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause' : 'Play Audio'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label="Restart playback from beginning"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div
          className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
          role="group"
          aria-label="Playback speed"
        >
          {SPEED_OPTIONS.map((rate) => {
            const active = playbackRate === rate;
            return (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rate.toFixed(rate === 1.15 ? 2 : 1)}x
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={handleDownload}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-700 bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <Download className="h-4 w-4" />
        <span>Download WAV ({sizeKb} KB)</span>
      </button>
    </div>
  );
}
