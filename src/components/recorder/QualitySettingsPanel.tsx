import { useEffect, useState } from 'react';
import {
  checkFpsSupport,
  resolveSupportedMimeType,
} from '../../services/mediaCapabilities';
import type {
  CountdownSeconds,
  RecorderSettings,
  VideoFps,
  VideoResolution,
} from '../../types/recorder';

interface QualitySettingsPanelProps {
  settings: RecorderSettings;
  disabled: boolean;
  onUpdateSettings: (patch: Partial<RecorderSettings>) => void;
}

const RESOLUTIONS: Array<{ id: VideoResolution; label: string }> = [
  { id: 'native', label: 'Asli' },
  { id: '1080p', label: '1080p' },
  { id: '720p', label: '720p' },
];

const COUNTDOWN_OPTIONS: Array<{ value: CountdownSeconds; label: string }> = [
  { value: 0, label: 'Mati' },
  { value: 3, label: '3 dtk' },
  { value: 5, label: '5 dtk' },
  { value: 10, label: '10 dtk' },
];

export function QualitySettingsPanel({
  settings,
  disabled,
  onUpdateSettings,
}: QualitySettingsPanelProps) {
  const [supports60Fps, setSupports60Fps] = useState(true);
  const activeMimeType = resolveSupportedMimeType(settings.preferredMimeType);

  useEffect(() => {
    let mounted = true;
    checkFpsSupport(60).then((supported) => {
      if (mounted) {
        setSupports60Fps(supported);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="rounded-xl border border-[#232834] bg-[#12151B] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-100">
          Kualitas, FPS & Countdown
        </h2>
        <span className="font-mono text-[11px] text-zinc-500">
          {activeMimeType ? 'WebM Siap' : 'Tidak didukung'}
        </span>
      </div>

      {/* Video Quality / Resolution */}
      <div>
        <span className="block text-[11px] text-zinc-400 mb-1.5">
          Kualitas Video
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {RESOLUTIONS.map((res) => (
            <button
              key={res.id}
              type="button"
              disabled={disabled}
              onClick={() => onUpdateSettings({ resolution: res.id })}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                settings.resolution === res.id
                  ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                  : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {res.label}
            </button>
          ))}
        </div>
      </div>

      {/* Frame Rate (30 FPS / 60 FPS) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] text-zinc-400">Frame Rate</span>
          {!supports60Fps && (
            <span className="text-[11px] text-amber-400">
              60 FPS terbatas oleh perangkat
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {([30, 60] as VideoFps[]).map((fps) => {
            const isFpsDisabled = disabled || (fps === 60 && !supports60Fps);
            return (
              <button
                key={fps}
                type="button"
                disabled={isFpsDisabled}
                onClick={() => onUpdateSettings({ fps })}
                className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                  settings.fps === fps
                    ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                    : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {fps} FPS
              </button>
            );
          })}
        </div>
      </div>

      {/* Countdown Selector: 0, 3, 5, 10 detik */}
      <div>
        <span className="block text-[11px] text-zinc-400 mb-1.5">
          Hitung Mundur (Countdown)
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {COUNTDOWN_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => onUpdateSettings({ countdownSeconds: opt.value })}
              className={`rounded-md border px-2 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                settings.countdownSeconds === opt.value
                  ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                  : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active MIME type */}
      <div className="border-t border-[#1E232E] pt-3 flex items-center justify-between text-[11px]">
        <span className="text-zinc-500">MIME Aktif</span>
        <span className="font-mono text-zinc-300 truncate max-w-[190px]">
          {activeMimeType || 'Tidak tersedia'}
        </span>
      </div>
    </div>
  );
}
