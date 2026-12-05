import {
  Circle,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { formatDuration } from '../../utils/formatters';
import type { RecorderSettings, RecordingState } from '../../types/recorder';

interface RecordingControlBarProps {
  state: RecordingState;
  elapsedSeconds: number;
  countdownValue: number;
  settings: RecorderSettings;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onCancel: () => void;
  onOpenSettings: () => void;
}

export function RecordingControlBar({
  state,
  elapsedSeconds,
  countdownValue,
  settings,
  onStart,
  onPause,
  onResume,
  onStop,
  onCancel,
  onOpenSettings,
}: RecordingControlBarProps) {
  const statusLabel = (() => {
    switch (state) {
      case 'idle':
        return 'Siap Merekam';
      case 'countdown':
        return `Mulai dalam ${countdownValue} detik...`;
      case 'recording':
        return 'Sedang Merekam';
      case 'paused':
        return 'Perekaman Dijeda (Pause)';
      case 'saving':
        return 'Menyimpan Rekaman...';
    }
  })();

  return (
    <div className="rounded-xl border border-[#232834] bg-[#12151B] px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Real-time Timer & Red REC Indicator */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5 rounded-lg border border-[#232834] bg-[#0B0D10] px-3.5 py-2">
            {state === 'recording' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-pulse" />
                <span className="font-mono text-[11px] font-bold tracking-wider text-red-500">
                  REC
                </span>
              </span>
            )}
            {state === 'paused' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span className="font-mono text-[11px] font-bold tracking-wider text-amber-400">
                  PAUSE
                </span>
              </span>
            )}
            {state === 'idle' && (
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
            )}
            {(state === 'countdown' || state === 'saving') && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
            )}

            <span className="font-mono text-xl font-semibold tracking-tight text-zinc-100 tabular-nums">
              {formatDuration(elapsedSeconds)}
            </span>
          </div>

          <div>
            <div className="text-sm font-medium text-zinc-100">
              {statusLabel}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
              <span>
                {settings.resolution === 'native'
                  ? 'Resolusi Asli'
                  : settings.resolution}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{settings.fps} fps</span>
              <span aria-hidden="true">·</span>
              <span>
                Countdown{' '}
                {settings.countdownSeconds === 0
                  ? 'Mati'
                  : `${settings.countdownSeconds} dtk`}
              </span>
            </div>
          </div>
        </div>

        {/* Right: MULAI, PAUSE, LANJUTKAN, STOP Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {state === 'idle' && (
            <>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-2 rounded-lg border border-[#262C38] bg-[#161A22] px-3.5 py-2.5 text-xs font-medium text-zinc-300 hover:bg-[#1D232E] hover:text-white transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Pengaturan</span>
              </button>
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <Circle className="h-3.5 w-3.5 fill-current" />
                <span>Mulai Rekam</span>
              </button>
            </>
          )}

          {state === 'countdown' && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-2 rounded-lg border border-[#2A3140] bg-[#171B24] px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-[#202633] transition-colors whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" />
              <span>Batalkan</span>
            </button>
          )}

          {(state === 'recording' || state === 'paused') && (
            <>
              {state === 'recording' ? (
                <button
                  type="button"
                  onClick={onPause}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2A3140] bg-[#171B24] px-4 py-2.5 text-xs font-semibold text-zinc-100 hover:bg-[#202633] transition-colors whitespace-nowrap"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Lanjutkan</span>
                </button>
              )}

              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-2 rounded-lg border border-[#2A3140] bg-[#171B24] px-3.5 py-2.5 text-xs font-medium text-zinc-400 hover:bg-[#202633] hover:text-zinc-100 transition-colors whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>Batal</span>
              </button>

              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            </>
          )}

          {state === 'saving' && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#232834] bg-[#161A22] px-4 py-2.5 text-xs font-medium text-zinc-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
              <span>Memproses berkas video...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
