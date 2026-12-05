import { useEffect, useState } from 'react';
import { Check, FolderOpen, RotateCcw } from 'lucide-react';
import {
  getPlatformCapabilities,
  pickSaveDirectory,
} from '../../platform/platformBridge';
import {
  checkFpsSupport,
  getSupportedCodecs,
} from '../../services/mediaCapabilities';
import type {
  AudioBitrateQuality,
  PiPPosition,
  PiPSize,
  RecorderSettings,
  VideoCodecFormat,
  VideoFps,
  VideoResolution,
} from '../../types/recorder';

interface SettingsViewProps {
  settings: RecorderSettings;
  onUpdateSettings: (patch: Partial<RecorderSettings>) => void;
  onResetSettings: () => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onResetSettings,
}: SettingsViewProps) {
  const [savedNotice, setSavedNotice] = useState(false);
  const [supports60Fps, setSupports60Fps] = useState(true);
  const codecs = getSupportedCodecs();
  const capabilities = getPlatformCapabilities();

  useEffect(() => {
    let mounted = true;
    checkFpsSupport(60).then((supported) => {
      if (mounted) setSupports60Fps(supported);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const applyPatch = (patch: Partial<RecorderSettings>) => {
    onUpdateSettings(patch);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleBrowseFolder = async () => {
    const selected = await pickSaveDirectory(settings.desktopSaveDirectory);
    if (selected) {
      applyPatch({ desktopSaveDirectory: selected });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Konfigurasi Perekaman & Output
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Setiap perubahan otomatis tersimpan secara lokal di perangkat Anda.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              <span>Tersimpan</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              onResetSettings();
              setSavedNotice(true);
              window.setTimeout(() => setSavedNotice(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262C38] bg-[#161A22] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1D232E] hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Default</span>
          </button>
        </div>
      </div>

      {/* Section 1: Video & Encoding */}
      <section className="rounded-xl border border-[#232834] bg-[#12151B] p-6 space-y-5">
        <h3 className="text-sm font-semibold text-zinc-100">
          Video & Encoding
        </h3>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">
              Resolusi Video
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'native', label: 'Asli Layar' },
                  { id: '1080p', label: '1080p HD' },
                  { id: '720p', label: '720p HD' },
                ] as Array<{ id: VideoResolution; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyPatch({ resolution: opt.id })}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    settings.resolution === opt.id
                      ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                      : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-medium text-zinc-300">
                Frame Rate (FPS)
              </label>
              {!supports60Fps && (
                <span className="text-[11px] text-amber-400">
                  60 FPS tidak didukung perangkat
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([30, 60] as VideoFps[]).map((fps) => {
                const isFpsDisabled = fps === 60 && !supports60Fps;
                return (
                  <button
                    key={fps}
                    type="button"
                    disabled={isFpsDisabled}
                    onClick={() => applyPatch({ fps })}
                    className={`rounded-lg border px-3 py-2 font-mono text-xs font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                      settings.fps === fps
                        ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                        : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {fps} fps
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-[#1E232E] pt-5">
          <label className="block text-xs font-medium text-zinc-300 mb-2">
            Format & Codec Perekaman
          </label>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {codecs.map((codec) => {
              const isSelected = settings.preferredMimeType === codec.mimeType;
              return (
                <button
                  key={codec.mimeType}
                  type="button"
                  disabled={!codec.supported}
                  onClick={() =>
                    applyPatch({
                      preferredMimeType: codec.mimeType as VideoCodecFormat,
                    })
                  }
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    isSelected
                      ? 'border-blue-500/80 bg-blue-600/12 text-zinc-100'
                      : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:border-[#303747]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-100">
                      {codec.label}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        codec.supported ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {codec.supported ? 'Didukung' : 'Tidak tersedia'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                    {codec.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Audio, Countdown & Webcam Defaults */}
      <section className="rounded-xl border border-[#232834] bg-[#12151B] p-6 space-y-5">
        <h3 className="text-sm font-semibold text-zinc-100">
          Audio, Hitung Mundur & Kamera
        </h3>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">
              Kualitas Audio
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'standard', label: 'Standar (128 kbps)' },
                  { id: 'high', label: 'Tinggi (192 kbps)' },
                ] as Array<{ id: AudioBitrateQuality; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyPatch({ audioQuality: opt.id })}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    settings.audioQuality === opt.id
                      ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                      : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">
              Hitung Mundur Sebelum Rekam
            </label>
            <div className="grid grid-cols-4 gap-2">
              {([0, 3, 5, 10] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => applyPatch({ countdownSeconds: sec })}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                    settings.countdownSeconds === sec
                      ? 'border-blue-500/80 bg-blue-600/12 text-blue-300'
                      : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {sec === 0 ? 'Tanpa Jeda' : `${sec} Detik`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="default-pip-pos"
              className="block text-xs font-medium text-zinc-300 mb-2"
            >
              Posisi Default Overlay Webcam
            </label>
            <select
              id="default-pip-pos"
              value={settings.defaultPipPosition}
              onChange={(e) =>
                applyPatch({
                  defaultPipPosition: e.target.value as PiPPosition,
                })
              }
              className="w-full rounded-lg border border-[#252B37] bg-[#0F1217] px-3 py-2 text-xs text-zinc-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="bottom-right">Kanan Bawah</option>
              <option value="bottom-left">Kiri Bawah</option>
              <option value="top-right">Kanan Atas</option>
              <option value="top-left">Kiri Atas</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="default-pip-size"
              className="block text-xs font-medium text-zinc-300 mb-2"
            >
              Ukuran Default Overlay Webcam
            </label>
            <select
              id="default-pip-size"
              value={settings.defaultPipSize}
              onChange={(e) =>
                applyPatch({ defaultPipSize: e.target.value as PiPSize })
              }
              className="w-full rounded-lg border border-[#252B37] bg-[#0F1217] px-3 py-2 text-xs text-zinc-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="small">Kecil (16% lebar layar)</option>
              <option value="medium">Sedang (22% lebar layar)</option>
              <option value="large">Besar (28% lebar layar)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Section 3: Storage & Desktop Readiness */}
      <section className="rounded-xl border border-[#232834] bg-[#12151B] p-6 space-y-5">
        <h3 className="text-sm font-semibold text-zinc-100">
          Penyimpanan & Perilaku Aplikasi
        </h3>

        <div className="flex items-center justify-between gap-4 rounded-lg border border-[#232834] bg-[#161A22] px-4 py-3">
          <div>
            <div className="text-xs font-medium text-zinc-100">
              Unduh Otomatis Saat Rekaman Berhenti
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-400">
              Selain tersimpan di Galeri Video lokal, langsung unduh file .webm ke folder Downloads browser.
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              applyPatch({ autoDownloadOnStop: !settings.autoDownloadOnStop })
            }
            className={`shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              settings.autoDownloadOnStop
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'border border-[#2A303E] bg-[#12151B] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {settings.autoDownloadOnStop ? 'Aktif' : 'Mati'}
          </button>
        </div>

        <div>
          <label
            htmlFor="desktop-save-dir"
            className="block text-xs font-medium text-zinc-300 mb-1.5"
          >
            Direktori Simpan Versi Desktop (Windows / Electron)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="desktop-save-dir"
              type="text"
              value={settings.desktopSaveDirectory}
              onChange={(e) =>
                applyPatch({ desktopSaveDirectory: e.target.value })
              }
              className="flex-1 min-w-[220px] rounded-lg border border-[#252B37] bg-[#0F1217] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-blue-500 focus:outline-none"
            />
            {capabilities.supportsNativeFolderPicker && (
              <button
                type="button"
                onClick={handleBrowseFolder}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#262C38] bg-[#161A22] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1D232E]"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Pilih Folder</span>
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Pada versi Web App, video disimpan secara lokal di IndexedDB browser. Path di atas digunakan otomatis ketika dijalankan sebagai aplikasi Windows Desktop (Electron).
          </p>
        </div>
      </section>
    </div>
  );
}
