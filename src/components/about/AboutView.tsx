import { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  HardDrive,
  Keyboard,
  Laptop,
  Trash2,
  XCircle,
} from 'lucide-react';
import { getPlatformCapabilities } from '../../platform/platformBridge';
import { supportsFileSystemAccessApi } from '../../services/fileExportService';
import { getSupportedCodecs } from '../../services/mediaCapabilities';
import { formatBytes } from '../../utils/formatters';
import type { StorageUsageInfo } from '../../types/recorder';

interface AboutViewProps {
  storageInfo: StorageUsageInfo;
  onClearAllRecordings: () => Promise<void>;
}

export function AboutView({
  storageInfo,
  onClearAllRecordings,
}: AboutViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const capabilities = getPlatformCapabilities();
  const codecs = getSupportedCodecs();

  const handleClear = async () => {
    setIsClearing(true);
    try {
      await onClearAllRecordings();
      setConfirmClear(false);
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Identity Card */}
      <section className="rounded-xl border border-[#232834] bg-[#12151B] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="4.5"
                  width="18"
                  height="13"
                  rx="2.5"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <circle cx="12" cy="11" r="2.75" fill="currentColor" />
                <path
                  d="M8.5 20h7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                LAYARKU RECORDER
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
                Aplikasi perekam layar laptop profesional yang dirancang dengan arsitektur modular untuk berjalan langsung sebagai Web App modern sekaligus siap dikemas ke Windows Desktop menggunakan Electron tanpa mengubah logika antarmuka inti.
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs font-medium text-zinc-300">
              Fondasi Aplikasi
            </div>
            <div className="mt-0.5 font-mono text-xs text-zinc-500">
              {capabilities.platformLabel}
            </div>
          </div>
        </div>
      </section>

      {/* Runtime & Capabilities Inspection */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-[#232834] bg-[#12151B] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-blue-400" />
            <h3 className="text-sm font-semibold text-zinc-100">
              Dukungan Sistem & Media
            </h3>
          </div>

          <div className="divide-y divide-[#1E232E] text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-400">Screen Capture API</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                {capabilities.supportsDisplayMedia ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Tersedia</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5 text-red-400" />
                    <span>Tidak tersedia</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-400">MediaRecorder API</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                {capabilities.supportsMediaRecorder ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Tersedia</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5 text-red-400" />
                    <span>Tidak tersedia</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-400">Penyimpanan IndexedDB</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                {capabilities.supportsIndexedDB ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Aktif</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5 text-red-400" />
                    <span>Tidak tersedia</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-400">File System Access API</span>
              <span className="font-medium text-zinc-200">
                {supportsFileSystemAccessApi() ? (
                  <span className="text-emerald-400">Didukung</span>
                ) : (
                  <span className="text-zinc-400">Fallback Download</span>
                )}
              </span>
            </div>

            {codecs.map((codec) => (
              <div
                key={codec.mimeType}
                className="flex items-center justify-between py-2.5"
              >
                <span className="text-zinc-400">{codec.label}</span>
                <span
                  className={`font-medium ${
                    codec.supported ? 'text-emerald-400' : 'text-zinc-500'
                  }`}
                >
                  {codec.supported ? 'Didukung' : 'Tidak didukung'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Electron Readiness & Shortcuts */}
        <section className="rounded-xl border border-[#232834] bg-[#12151B] p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2.5">
              <Laptop className="h-4 w-4 text-blue-400" />
              <h3 className="text-sm font-semibold text-zinc-100">
                Kesiapan Desktop Electron
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Antarmuka LAYARKU RECORDER memisahkan akses perangkat keras dan penyimpanan melalui modul{' '}
              <span className="font-mono text-zinc-200">PlatformBridge</span>. Saat dikemas ke Electron Windows, modul tersebut akan otomatis terhubung ke{' '}
              <span className="font-mono text-zinc-200">desktopCapturer</span> dan sistem berkas lokal melalui{' '}
              <span className="font-mono text-zinc-200">window.electronAPI</span>.
            </p>
          </div>

          <div className="border-t border-[#1E232E] pt-4">
            <div className="flex items-center gap-2.5 mb-3">
              <Keyboard className="h-4 w-4 text-blue-400" />
              <h3 className="text-sm font-semibold text-zinc-100">
                Pintasan Keyboard Cepat
              </h3>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Mulai / Hentikan Rekam</span>
                <kbd className="rounded border border-[#2A303E] bg-[#0B0D10] px-2 py-0.5 font-mono text-[11px] text-zinc-200">
                  {capabilities.runtime === 'electron' ? 'Ctrl + Shift + R' : 'Alt + R'}
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Jeda / Lanjutkan</span>
                <kbd className="rounded border border-[#2A303E] bg-[#0B0D10] px-2 py-0.5 font-mono text-[11px] text-zinc-200">
                  {capabilities.runtime === 'electron' ? 'Ctrl + Shift + P' : 'Alt + P'}
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Tutup Pemutar Video</span>
                <kbd className="rounded border border-[#2A303E] bg-[#0B0D10] px-2 py-0.5 font-mono text-[11px] text-zinc-200">
                  Esc
                </kbd>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Local Storage Management */}
      <section className="rounded-xl border border-[#232834] bg-[#12151B] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <HardDrive className="h-4 w-4 text-blue-400 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Manajemen Penyimpanan Lokal
              </h3>
              <p className="mt-1 text-xs text-zinc-400">
                Saat ini tersimpan{' '}
                <span className="font-mono text-zinc-200 tabular-nums">
                  {storageInfo.recordingCount}
                </span>{' '}
                video dengan total ukuran{' '}
                <span className="font-mono text-zinc-200 tabular-nums">
                  {formatBytes(storageInfo.usedBytes)}
                </span>{' '}
                di penyimpanan lokal browser.
              </p>
            </div>
          </div>

          {storageInfo.recordingCount > 0 && (
            <div className="shrink-0">
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isClearing}
                    onClick={handleClear}
                    className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {isClearing ? 'Menghapus...' : 'Konfirmasi Hapus Semua'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-[#282F3D] px-3 py-2 text-xs text-zinc-300 hover:bg-[#1B202B]"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#282F3D] bg-[#161A22] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:border-red-500/50 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Kosongkan Galeri Lokal</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
