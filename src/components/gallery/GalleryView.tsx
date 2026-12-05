import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  List,
  Monitor,
  Pencil,
  Play,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  getRuntimeEnvironment,
  openDesktopPath,
} from '../../platform/platformBridge';
import {
  supportsFileSystemAccessApi,
  type SaveVideoResult,
} from '../../services/fileExportService';
import {
  formatBytes,
  formatDateTime,
  formatDuration,
  formatMimeLabel,
  getSourceTypeLabel,
} from '../../utils/formatters';
import type {
  RecordedVideoMetadata,
  ScreenSourceType,
  StorageUsageInfo,
} from '../../types/recorder';

interface GalleryViewProps {
  recordings: RecordedVideoMetadata[];
  storageInfo: StorageUsageInfo;
  isLoading: boolean;
  onPlay: (video: RecordedVideoMetadata) => void;
  onDownload: (id: string) => Promise<SaveVideoResult | null>;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onGoToRecorder: () => void;
}

type SourceFilter = 'all' | ScreenSourceType;
type SortOrder = 'newest' | 'oldest' | 'longest' | 'largest';
type ViewMode = 'grid' | 'list';

export function GalleryView({
  recordings,
  storageInfo,
  isLoading,
  onPlay,
  onDownload,
  onRename,
  onDelete,
  onGoToRecorder,
}: GalleryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const hasFileSystemApi = supportsFileSystemAccessApi();
  const isElectron = getRuntimeEnvironment() === 'electron';

  const filteredRecordings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = recordings.filter((item) => {
      const matchesSource =
        sourceFilter === 'all' || item.sourceType === sourceFilter;
      const matchesSearch = !q || item.title.toLowerCase().includes(q);
      return matchesSource && matchesSearch;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortOrder) {
        case 'oldest':
          return a.createdAt - b.createdAt;
        case 'longest':
          return b.durationSeconds - a.durationSeconds;
        case 'largest':
          return b.sizeBytes - a.sizeBytes;
        case 'newest':
        default:
          return b.createdAt - a.createdAt;
      }
    });

    return sorted;
  }, [recordings, searchQuery, sourceFilter, sortOrder]);

  const startEditing = (item: RecordedVideoMetadata) => {
    setEditingId(item.id);
    setDraftTitle(item.title);
  };

  const submitRename = async (id: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed) {
      await onRename(id, trimmed);
    }
    setEditingId(null);
  };

  const handleDownload = async (id: string) => {
    try {
      const result = await onDownload(id);
      if (!result || result.status === 'cancelled') return;

      const msg =
        result.status === 'saved-electron'
          ? `Disimpan via Dialog Windows: ${result.fileName}`
          : result.status === 'saved-fsa'
            ? `Disimpan via File System Access API: ${result.fileName}`
            : `Mengunduh berkas: ${result.fileName}`;
      setExportFeedback(msg);
      window.setTimeout(() => setExportFeedback(null), 3500);
    } catch (err) {
      setExportFeedback(
        err instanceof Error
          ? `Gagal menyimpan berkas: ${err.message}`
          : 'Gagal menyimpan berkas video.'
      );
    }
  };

  const handleOpenInExplorer = async (targetPath: string) => {
    const res = await openDesktopPath(targetPath);
    if (!res.ok && res.error) {
      setExportFeedback(res.error);
      window.setTimeout(() => setExportFeedback(null), 4000);
    }
  };

  const usedPercent =
    storageInfo.quotaBytes && storageInfo.quotaBytes > 0
      ? Math.min(
          100,
          Math.max(
            storageInfo.usedBytes > 0 ? 1 : 0,
            Math.round(
              ((storageInfo.browserUsageBytes ?? storageInfo.usedBytes) /
                storageInfo.quotaBytes) *
                100
            )
          )
        )
      : null;

  return (
    <div className="space-y-5">
      {/* Local Storage Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#232834] bg-[#12151B] px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <HardDrive className="h-4 w-4 shrink-0 text-blue-400" />
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
            <span>
              Penyimpanan Lokal (IndexedDB):{' '}
              <strong className="font-mono text-zinc-100 tabular-nums">
                {formatBytes(storageInfo.usedBytes)}
              </strong>
            </span>
            {storageInfo.quotaBytes !== null && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="text-zinc-400">
                  Kuota browser:{' '}
                  <span className="font-mono tabular-nums text-zinc-200">
                    {formatBytes(storageInfo.quotaBytes)}
                  </span>
                  {usedPercent !== null && (
                    <span className="ml-1 font-mono tabular-nums text-zinc-400">
                      ({usedPercent}% terpakai)
                    </span>
                  )}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span className="text-zinc-400">
              Ekspor:{' '}
              <span className="text-zinc-200">
                {isElectron
                  ? 'Dialog Penyimpanan Windows'
                  : hasFileSystemApi
                    ? 'File System Access API + Fallback'
                    : 'Download Browser Standar'}
              </span>
            </span>
          </div>
        </div>

        <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
          {recordings.length} video
        </span>
      </div>

      {exportFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-xs text-blue-200"
        >
          <span>{exportFeedback}</span>
          <button
            type="button"
            onClick={() => setExportFeedback(null)}
            className="rounded p-1 text-blue-300 hover:bg-blue-500/20"
            aria-label="Tutup status ekspor"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Toolbar: Search, Filter Tabs, Sort, View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232834] bg-[#12151B] p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari video berdasarkan nama..."
              className="w-full rounded-lg border border-[#252B37] bg-[#0B0D10] py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Segmented Filter */}
          <div className="flex items-center gap-1 rounded-lg border border-[#232834] bg-[#0E1116] p-1">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'screen', label: 'Layar' },
                { id: 'window', label: 'Jendela' },
                { id: 'tab', label: 'Tab' },
              ] as Array<{ id: SourceFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  sourceFilter === tab.id
                    ? 'bg-[#1E2533] text-blue-400'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <select
            aria-label="Urutkan video"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as SortOrder)}
            className="rounded-lg border border-[#252B37] bg-[#0E1116] px-3 py-2 text-xs text-zinc-200 focus:border-blue-500 focus:outline-none"
          >
            <option value="newest">Terbaru</option>
            <option value="oldest">Terlama</option>
            <option value="longest">Durasi Terpanjang</option>
            <option value="largest">Ukuran Terbesar</option>
          </select>

          <div className="flex items-center rounded-lg border border-[#232834] bg-[#0E1116] p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#1E2533] text-blue-400'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              aria-label="Tampilan kisi"
              title="Tampilan kisi"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#1E2533] text-blue-400'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              aria-label="Tampilan daftar"
              title="Tampilan daftar"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content states */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-xl border border-[#232834] bg-[#12151B]"
            />
          ))}
        </div>
      ) : recordings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#272D3B] bg-[#12151B] px-6 py-16 text-center">
          <Film className="mx-auto h-10 w-10 text-zinc-600" />
          <h2 className="mt-4 text-base font-semibold text-zinc-100">
            Galeri Video Masih Kosong
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
            Semua hasil rekaman layar Anda otomatis tersimpan secara lokal di IndexedDB browser dan tetap tersedia saat aplikasi dibuka kembali.
          </p>
          <button
            type="button"
            onClick={onGoToRecorder}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            <Video className="h-4 w-4" />
            <span>Buat Rekaman Pertama</span>
          </button>
        </div>
      ) : filteredRecordings.length === 0 ? (
        <div className="rounded-xl border border-[#232834] bg-[#12151B] px-6 py-12 text-center">
          <p className="text-sm font-medium text-zinc-300">
            Tidak ada video yang cocok dengan pencarian Anda.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSourceFilter('all');
            }}
            className="mt-3 text-xs font-medium text-blue-400 hover:text-blue-300"
          >
            Reset filter pencarian
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRecordings.map((item) => (
            <article
              key={item.id}
              className="group overflow-hidden rounded-xl border border-[#232834] bg-[#12151B] transition-colors hover:border-[#323A4D]"
            >
              {/* Thumbnail */}
              <button
                type="button"
                onClick={() => onPlay(item)}
                className="relative block aspect-video w-full overflow-hidden bg-[#08090C] text-left focus:outline-none"
              >
                {item.thumbnailDataUrl ? (
                  <img
                    src={item.thumbnailDataUrl}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-600">
                    <Monitor className="h-8 w-8" />
                  </div>
                )}

                <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/35">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600/95 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </span>
                </div>

                <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-100 tabular-nums">
                  {formatDuration(item.durationSeconds)}
                </span>
              </button>

              {/* Details */}
              <div className="p-4">
                {editingId === item.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitRename(item.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="w-full rounded-md border border-blue-500 bg-[#0B0D10] px-2.5 py-1 text-xs text-zinc-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => submitRename(item.id)}
                      className="rounded bg-blue-600 p-1 text-white hover:bg-blue-700"
                      aria-label="Simpan nama"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded border border-[#2A303E] p-1 text-zinc-400 hover:text-zinc-100"
                      aria-label="Batal"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <h3
                    onClick={() => onPlay(item)}
                    className="cursor-pointer truncate text-sm font-semibold text-zinc-100 hover:text-blue-400 transition-colors"
                    title={item.title}
                  >
                    {item.title}
                  </h3>
                )}

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                  <span>{formatMimeLabel(item.mimeType)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getSourceTypeLabel(item.sourceType)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {item.width}x{item.height}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatBytes(item.sizeBytes)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#1E232E] pt-3">
                  <span className="text-[11px] text-zinc-500">
                    {formatDateTime(item.createdAt)}
                  </span>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDelete(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-[#282F3D] px-2 py-1 text-[11px] text-zinc-300"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        className="rounded p-1.5 text-zinc-400 hover:bg-[#1A202C] hover:text-zinc-100 transition-colors"
                        title="Ganti nama video"
                        aria-label={`Ganti nama ${item.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {item.localFilePath && (
                        <button
                          type="button"
                          onClick={() => void handleOpenInExplorer(item.localFilePath!)}
                          className="rounded p-1.5 text-zinc-400 hover:bg-[#1A202C] hover:text-blue-400 transition-colors"
                          title="Tampilkan di Windows Explorer"
                          aria-label={`Tampilkan ${item.title} di Explorer`}
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownload(item.id)}
                        className="rounded p-1.5 text-zinc-400 hover:bg-[#1A202C] hover:text-zinc-100 transition-colors"
                        title="Download video"
                        aria-label={`Download ${item.title}`}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="rounded p-1.5 text-zinc-400 hover:bg-[#1A202C] hover:text-red-400 transition-colors"
                        title="Hapus video"
                        aria-label={`Hapus ${item.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* List View */
        <div className="overflow-hidden rounded-xl border border-[#232834] bg-[#12151B]">
          <div className="divide-y divide-[#1E232E]">
            {filteredRecordings.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#161A22] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onPlay(item)}
                    className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md border border-[#252B37] bg-[#08090C]"
                  >
                    {item.thumbnailDataUrl ? (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-600">
                        <Monitor className="h-4 w-4" />
                      </div>
                    )}
                  </button>

                  <div className="min-w-0">
                    {editingId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') submitRename(item.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="rounded-md border border-blue-500 bg-[#0B0D10] px-2.5 py-1 text-xs text-zinc-100 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => submitRename(item.id)}
                          className="rounded bg-blue-600 p-1 text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPlay(item)}
                        className="block truncate text-left text-sm font-semibold text-zinc-100 hover:text-blue-400 transition-colors"
                      >
                        {item.title}
                      </button>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span>{formatMimeLabel(item.mimeType)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getSourceTypeLabel(item.sourceType)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDuration(item.durationSeconds)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.width}x{item.height}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatBytes(item.sizeBytes)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTime(item.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPlay(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A202C] px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-blue-600 transition-colors"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Putar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditing(item)}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-[#1D222D] hover:text-zinc-100"
                    title="Ganti nama"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {item.localFilePath && (
                    <button
                      type="button"
                      onClick={() => void handleOpenInExplorer(item.localFilePath!)}
                      className="rounded-lg p-2 text-zinc-400 hover:bg-[#1D222D] hover:text-blue-400"
                      title="Tampilkan di Windows Explorer"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownload(item.id)}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-[#1D222D] hover:text-zinc-100"
                    title="Download video"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDelete(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-[#282F3D] px-2 py-1.5 text-xs text-zinc-300"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="rounded-lg p-2 text-zinc-400 hover:bg-[#1D222D] hover:text-red-400"
                      title="Hapus video"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
