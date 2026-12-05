import { useEffect, useRef } from 'react';
import {
  Camera,
  Mic,
  MicOff,
  RefreshCw,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AudioCaptureMode,
  MediaDeviceOption,
  PiPPosition,
  PiPSize,
  RecorderConfig,
} from '../../types/recorder';

interface AudioWebcamPanelProps {
  config: RecorderConfig;
  disabled: boolean;
  microphones: MediaDeviceOption[];
  cameras: MediaDeviceOption[];
  micLevel: number;
  webcamStream: MediaStream | null;
  micError: string | null;
  webcamError: string | null;
  isCheckingDevices: boolean;
  onUpdateConfig: (patch: Partial<RecorderConfig>) => void;
  onRefreshDevices: () => void;
}

const PIP_POSITIONS: Array<{ id: PiPPosition; label: string }> = [
  { id: 'top-left', label: 'Kiri Atas' },
  { id: 'top-right', label: 'Kanan Atas' },
  { id: 'bottom-left', label: 'Kiri Bawah' },
  { id: 'bottom-right', label: 'Kanan Bawah' },
];

const PIP_SIZES: Array<{ id: PiPSize; label: string }> = [
  { id: 'small', label: 'Kecil' },
  { id: 'medium', label: 'Sedang' },
  { id: 'large', label: 'Besar' },
];

const AUDIO_MODES: Array<{ id: AudioCaptureMode; label: string }> = [
  { id: 'both', label: 'Sistem + Mikrofon' },
  { id: 'mic-only', label: 'Mikrofon Saja' },
  { id: 'system-only', label: 'Audio Sistem Saja' },
  { id: 'none', label: 'Tanpa Audio' },
];

export function AudioWebcamPanel({
  config,
  disabled,
  microphones,
  cameras,
  micLevel,
  webcamStream,
  micError,
  webcamError,
  isCheckingDevices,
  onUpdateConfig,
  onRefreshDevices,
}: AudioWebcamPanelProps) {
  const miniCamRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = miniCamRef.current;
    if (!el) return;
    el.srcObject = webcamStream;
    if (webcamStream) {
      el.play().catch(() => {});
    }
  }, [webcamStream]);

  const activeAudioMode: AudioCaptureMode =
    config.micEnabled && config.includeSystemAudio
      ? 'both'
      : config.micEnabled
        ? 'mic-only'
        : config.includeSystemAudio
          ? 'system-only'
          : 'none';

  const handleSelectAudioMode = (mode: AudioCaptureMode) => {
    switch (mode) {
      case 'both':
        onUpdateConfig({ micEnabled: true, includeSystemAudio: true });
        break;
      case 'mic-only':
        onUpdateConfig({ micEnabled: true, includeSystemAudio: false });
        break;
      case 'system-only':
        onUpdateConfig({ micEnabled: false, includeSystemAudio: true });
        break;
      case 'none':
        onUpdateConfig({ micEnabled: false, includeSystemAudio: false });
        break;
    }
  };

  return (
    <div className="rounded-xl border border-[#232834] bg-[#12151B] p-5 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-100">
          Audio & Webcam
        </h2>
        <button
          type="button"
          onClick={onRefreshDevices}
          disabled={disabled || isCheckingDevices}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-zinc-400 hover:bg-[#1A1F29] hover:text-zinc-100 disabled:opacity-50 transition-colors"
          title="Deteksi ulang perangkat"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isCheckingDevices ? 'animate-spin' : ''}`}
          />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Audio Mode Selector */}
      <div className="space-y-3">
        <div>
          <span className="block text-[11px] text-zinc-400 mb-1.5">
            Sumber Audio Rekaman
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {AUDIO_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectAudioMode(mode.id)}
                className={`rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors disabled:opacity-50 ${
                  activeAudioMode === mode.id
                    ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                    : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* System Audio status row */}
        <div className="flex items-center justify-between rounded-lg border border-[#232834] bg-[#161A22] px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            {config.includeSystemAudio ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-blue-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            )}
            <span className="truncate text-xs text-zinc-200">
              Audio Sistem (jika didukung browser)
            </span>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              onUpdateConfig({ includeSystemAudio: !config.includeSystemAudio })
            }
            className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
              config.includeSystemAudio
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'border border-[#2A303E] bg-[#12151B] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {config.includeSystemAudio ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Microphone ON/OFF & Device */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5">
            {config.micEnabled ? (
              <Mic className="h-4 w-4 text-blue-400" />
            ) : (
              <MicOff className="h-4 w-4 text-zinc-500" />
            )}
            <span className="text-xs font-medium text-zinc-200">
              Mikrofon
            </span>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onUpdateConfig({ micEnabled: !config.micEnabled })}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
              config.micEnabled
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'border border-[#2A303E] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {config.micEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {micError && (
          <div
            role="alert"
            className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          >
            {micError}
          </div>
        )}

        <div>
          <label
            htmlFor="mic-select"
            className="block text-[11px] text-zinc-400 mb-1.5"
          >
            Pilih Perangkat Mikrofon ({microphones.length})
          </label>
          <select
            id="mic-select"
            disabled={disabled || !config.micEnabled}
            value={config.selectedMicId}
            onChange={(e) => onUpdateConfig({ selectedMicId: e.target.value })}
            className="w-full rounded-lg border border-[#252B37] bg-[#0F1217] px-3 py-2 text-xs text-zinc-200 focus:border-blue-500 focus:outline-none disabled:opacity-50"
          >
            <option value="">Mikrofon Default Sistem</option>
            {microphones.map((mic) => (
              <option key={mic.deviceId} value={mic.deviceId}>
                {mic.label}
              </option>
            ))}
          </select>
        </div>

        {/* Real-time Audio Level Indicator */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
            <span>Indikator Level Suara</span>
            <span className="font-mono tabular-nums">
              {config.micEnabled ? `${micLevel}%` : 'Mati'}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#181C24]">
            <div
              className={`h-full transition-all duration-75 ${
                micLevel > 85
                  ? 'bg-red-500'
                  : micLevel > 60
                    ? 'bg-amber-400'
                    : 'bg-blue-500'
              }`}
              style={{ width: `${config.micEnabled ? micLevel : 0}%` }}
            />
          </div>
        </div>
      </div>

      <div className="border-t border-[#1E232E]" />

      {/* Webcam section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {config.webcamEnabled ? (
              <Camera className="h-4 w-4 text-blue-400" />
            ) : (
              <VideoOff className="h-4 w-4 text-zinc-500" />
            )}
            <span className="text-xs font-medium text-zinc-200">
              Webcam (Overlay Video)
            </span>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              onUpdateConfig({ webcamEnabled: !config.webcamEnabled })
            }
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
              config.webcamEnabled
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'border border-[#2A303E] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {config.webcamEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {webcamError && (
          <div
            role="alert"
            className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          >
            {webcamError}
          </div>
        )}

        <div>
          <label
            htmlFor="webcam-select"
            className="block text-[11px] text-zinc-400 mb-1.5"
          >
            Pilih Perangkat Kamera ({cameras.length})
          </label>
          <select
            id="webcam-select"
            disabled={disabled || !config.webcamEnabled}
            value={config.selectedWebcamId}
            onChange={(e) =>
              onUpdateConfig({ selectedWebcamId: e.target.value })
            }
            className="w-full rounded-lg border border-[#252B37] bg-[#0F1217] px-3 py-2 text-xs text-zinc-200 focus:border-blue-500 focus:outline-none disabled:opacity-50"
          >
            <option value="">Kamera Default Laptop</option>
            {cameras.map((cam) => (
              <option key={cam.deviceId} value={cam.deviceId}>
                {cam.label}
              </option>
            ))}
          </select>
        </div>

        {config.webcamEnabled && (
          <div className="space-y-3 pt-1">
            {/* Compact Camera Preview */}
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[#252B37] bg-[#08090C]">
              {webcamStream ? (
                <video
                  ref={miniCamRef}
                  muted
                  playsInline
                  autoPlay
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
                  {webcamError ? 'Kamera tidak aktif' : 'Menghubungkan kamera...'}
                </div>
              )}
            </div>

            <div>
              <span className="block text-[11px] text-zinc-400 mb-1.5">
                Posisi Kamera (4 Sudut)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PIP_POSITIONS.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onUpdateConfig({ pipPosition: pos.id })}
                    className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      config.pipPosition === pos.id
                        ? 'border-blue-500/80 bg-blue-600/12 text-blue-300 font-medium'
                        : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] text-zinc-400 mb-1.5">
                Ukuran Kamera
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {PIP_SIZES.map((size) => (
                  <button
                    key={size.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onUpdateConfig({ pipSize: size.id })}
                    className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      config.pipSize === size.id
                        ? 'border-blue-500/80 bg-blue-600/12 text-blue-300 font-medium'
                        : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {size.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
