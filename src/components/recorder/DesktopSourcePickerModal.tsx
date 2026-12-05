import { useEffect, useState } from 'react';
import { AppWindow, Monitor, RefreshCw, Video, X } from 'lucide-react';
import type { DesktopCaptureSource, ScreenSourceType } from '../../types/recorder';

interface DesktopSourcePickerModalProps {
  open: boolean;
  sources: DesktopCaptureSource[];
  initialSelectedId: string | null;
  initialFilter: ScreenSourceType;
  isLoading: boolean;
  onRefresh: () => void;
  onConfirm: (source: DesktopCaptureSource) => void;
  onClose: () => void;
}

export function DesktopSourcePickerModal({
  open,
  sources,
  initialSelectedId,
  initialFilter,
  isLoading,
  onRefresh,
  onConfirm,
  onClose,
}: DesktopSourcePickerModalProps) {
  const [filter, setFilter] = useState<'all' | 'screen' | 'window'>(
    initialFilter === 'window' ? 'window' : 'all'
  );
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);

  useEffect(() => {
    if (!open) return;
    setFilter(initialFilter === 'window' ? 'window' : 'all');
    if (initialSelectedId && sources.some((s) => s.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
    } else if (sources.length > 0) {
      setSelectedId(sources[0].id);
    }
  }, [open, initialFilter, initialSelectedId, sources]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const visibleSources = sources.filter((s) =>
    filter === 'all' ? true : s.type === filter
  );
  const chosenSource =
    visibleSources.find((s) => s.id === selectedId) ?? visibleSources[0] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pilih sumber layar atau jendela Windows"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-[#282F3D] bg-[#12151B] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#212632] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Pilih Layar atau Jendela Aplikasi
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Pilih sumber desktop Windows yang ingin direkam melalui Electron desktopCapturer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#1B202B] hover:text-white"
            aria-label="Tutup dialog pemilihan layar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter & Refresh bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E232E] px-5 py-3">
          <div className="flex items-center gap-1 rounded-lg border border-[#232834] bg-[#0E1116] p-1">
            {(
              [
                { id: 'all', label: 'Semua Sumber' },
                { id: 'screen', label: 'Seluruh Layar' },
                { id: 'window', label: 'Jendela Aplikasi' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === tab.id
                    ? 'bg-[#1E2533] text-blue-400'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262C38] bg-[#161A22] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-[#1D232E] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang Sumber</span>
          </button>
        </div>

        {/* Sources Grid */}
        <div className="max-h-[420px] overflow-y-auto p-5">
          {visibleSources.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-400">
              Tidak ada sumber layar atau jendela yang ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {visibleSources.map((source) => {
                const isSelected = chosenSource?.id === source.id;
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => setSelectedId(source.id)}
                    onDoubleClick={() => onConfirm(source)}
                    className={`flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                      isSelected
                        ? 'border-blue-500 bg-blue-600/12'
                        : 'border-[#252B37] bg-[#161A22] hover:border-[#343C4F]'
                    }`}
                  >
                    <div className="relative aspect-video w-full bg-[#08090C] overflow-hidden">
                      {source.thumbnailDataUrl ? (
                        <img
                          src={source.thumbnailDataUrl}
                          alt={source.name}
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-600">
                          {source.type === 'screen' ? (
                            <Monitor className="h-6 w-6" />
                          ) : (
                            <AppWindow className="h-6 w-6" />
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 p-2.5">
                      {source.appIconDataUrl ? (
                        <img
                          src={source.appIconDataUrl}
                          alt=""
                          className="h-4 w-4 shrink-0 rounded-xs"
                          referrerPolicy="no-referrer"
                        />
                      ) : source.type === 'screen' ? (
                        <Monitor className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                      ) : (
                        <AppWindow className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      )}
                      <span className="truncate text-xs font-medium text-zinc-100">
                        {source.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#212632] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#282F3D] bg-[#161A22] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1E2430]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!chosenSource}
            onClick={() => chosenSource && onConfirm(chosenSource)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Video className="h-3.5 w-3.5" />
            <span>Mulai Rekam Sumber Ini</span>
          </button>
        </div>
      </div>
    </div>
  );
}
