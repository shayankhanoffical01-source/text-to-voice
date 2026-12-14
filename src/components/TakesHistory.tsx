import {Check, Download, Volume2} from 'lucide-react';
import {formatTimecode} from '../utils/voiceover';
import type {VoiceoverTake} from './WaveformPlayer';

interface TakesHistoryProps {
  takes: VoiceoverTake[];
  activeTakeId: string | null;
  onSelectTake: (id: string) => void;
}

function downloadTakeWav(take: VoiceoverTake) {
  const binary = atob(take.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes.buffer as ArrayBuffer], {type: take.mimeType || 'audio/wav'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `digital-business-solution-${take.voiceName.toLowerCase()}-take-${take.takeNumber}.wav`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function TakesHistory({takes, activeTakeId, onSelectTake}: TakesHistoryProps) {
  if (takes.length === 0) {
    return null;
  }

  return (
    <div className="border-t border-slate-200 pt-5">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-sm font-semibold text-slate-900">
          Session Takes
        </h3>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {takes.length} {takes.length === 1 ? 'take' : 'takes'}
        </span>
      </div>

      <ul className="mt-3 divide-y divide-slate-200 border-t border-b border-slate-200">
        {takes.map((take) => {
          const isActive = take.id === activeTakeId;
          const sizeKb = Math.max(1, Math.round(take.byteLength / 1024));
          return (
            <li
              key={take.id}
              className={`flex items-center justify-between gap-3 py-3 px-2 transition-colors ${
                isActive ? 'bg-blue-50/60' : 'hover:bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTake(take.id)}
                aria-label={`Select Take ${take.takeNumber} by ${take.voiceName}`}
                className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700">
                  {isActive ? <Check className="h-4 w-4 text-blue-700" /> : <Volume2 className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    Take {take.takeNumber} — {take.voiceName}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {take.styleLabel} · <span className="font-mono tabular-nums">{formatTimecode(take.durationSeconds)}</span> · <span className="font-mono tabular-nums">{sizeKb} KB</span>
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => downloadTakeWav(take)}
                aria-label={`Download Take ${take.takeNumber} WAV`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
