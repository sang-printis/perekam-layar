import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 rounded-lg border border-[#2A3346] bg-[#141821] px-3.5 py-2 text-xs font-semibold text-blue-300 transition-colors hover:border-blue-500/60 hover:bg-[#1B212E] hover:text-blue-200 whitespace-nowrap shrink-0"
        title="Pasang aplikasi LAYARKU RECORDER ke perangkat"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install Aplikasi</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3346] bg-[#141821] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-[#1B212E] whitespace-nowrap shrink-0"
        >
          <Share className="h-3.5 w-3.5 text-blue-400" />
          <span>Install iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Panduan install PWA di iOS"
          >
            <div className="w-full max-w-sm rounded-xl border border-[#283040] bg-[#12151B] p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-zinc-100">
                  Pasang di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-md p-1 text-zinc-400 hover:bg-[#1B202B] hover:text-zinc-100"
                  aria-label="Tutup panduan"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-300">
                <li>
                  1. Ketuk tombol <strong className="text-zinc-100">Bagikan (Share)</strong> di bilah Safari.
                </li>
                <li>
                  2. Gulir ke bawah lalu pilih <strong className="text-zinc-100">Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
