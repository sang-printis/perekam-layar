import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatBytes,
  formatDateTime,
  formatDuration,
  formatMimeLabel,
  getSourceTypeLabel,
} from '../../utils/formatters';
import type { RecordedVideoMetadata, StoredRecording } from '../../types/recorder';

interface VideoPlayerModalProps {
  videoMeta: RecordedVideoMetadata | null;
  loadVideoBlob: (id: string) => Promise<StoredRecording | null>;
  onClose: () => void;
  onRename: (id: string, newTitle: string) => Promise<void>;
  onDownload: (id: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<void>;
}

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function VideoPlayerModal({
  videoMeta,
  loadVideoBlob,
  onClose,
  onRename,
  onDownload,
  onDelete,
}: VideoPlayerModalProps) {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isLoadingBlob, setIsLoadingBlob] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!videoMeta) {
      setVideoUrl(null);
      return;
    }

    let revoked = false;
    let objectUrl: string | null = null;
    setIsLoadingBlob(true);
    setDraftTitle(videoMeta.title);
    setIsEditingTitle(false);
    setConfirmDelete(false);
    setPlaybackRate(1);

    loadVideoBlob(videoMeta.id)
      .then((stored) => {
        if (revoked || !stored) return;
        objectUrl = URL.createObjectURL(stored.blob);
        setVideoUrl(objectUrl);
      })
      .finally(() => {
        if (!revoked) setIsLoadingBlob(false);
      });

    return () => {
      revoked = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [videoMeta, loadVideoBlob]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, videoUrl]);

  useEffect(() => {
    if (!videoMeta) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [videoMeta, onClose]);

  if (!videoMeta) return null;

  const handleSaveTitle = async () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== videoMeta.title) {
      await onRename(videoMeta.id, trimmed);
    }
    setIsEditingTitle(false);
  };

  const handleDeleteConfirmed = async () => {
    await onDelete(videoMeta.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Pemutar video ${videoMeta.title}`}
    >
      <div className="w-full max-w-4xl overflow-hidden rounded-xl border border-[#282F3D] bg-[#12151B] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#212632] px-5 py-3.5">
          {isEditingTitle ? (
            <div className="flex flex-1 items-center gap-2">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveTitle();
                  if (e.key === 'Escape') setIsEditingTitle(false);
                }}
                autoFocus
                className="w-full max-w-md rounded-md border border-blue-500 bg-[#0B0D10] px-3 py-1.5 text-sm text-zinc-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveTitle}
                className="rounded-md bg-blue-600 p-1.5 text-white hover:bg-blue-700"
                aria-label="Simpan judul"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftTitle(videoMeta.title);
                  setIsEditingTitle(false);
                }}
                className="rounded-md border border-[#282F3D] p-1.5 text-zinc-400 hover:text-zinc-100"
                aria-label="Batal ubah judul"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="truncate text-sm font-semibold text-zinc-100">
                {videoMeta.title}
              </h2>
              <button
                type="button"
                onClick={() => setIsEditingTitle(true)}
                className="rounded p-1 text-zinc-400 hover:bg-[#1B202B] hover:text-zinc-100 shrink-0"
                title="Ubah judul video"
                aria-label="Ubah judul video"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#1B202B] hover:text-white transition-colors shrink-0"
            aria-label="Tutup pemutar video"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Video Container */}
        <div className="aspect-video w-full bg-black flex items-center justify-center">
          {isLoadingBlob ? (
            <span className="text-xs text-zinc-400">Memuat berkas video...</span>
          ) : videoUrl ? (
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              autoPlay
              className="h-full w-full"
            />
          ) : (
            <span className="text-xs text-zinc-400">
              Berkas video tidak tersedia.
            </span>
          )}
        </div>

        {/* Metadata & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#212632] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span className="font-mono tabular-nums text-zinc-200">
              {formatDuration(videoMeta.durationSeconds)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {videoMeta.width}x{videoMeta.height}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{videoMeta.fps} fps</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatBytes(videoMeta.sizeBytes)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatMimeLabel(videoMeta.mimeType)}</span>
            <span aria-hidden="true">·</span>
            <span>{getSourceTypeLabel(videoMeta.sourceType)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDateTime(videoMeta.createdAt)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Playback Speed */}
            <div className="flex items-center gap-1 rounded-lg border border-[#252B37] bg-[#0E1116] p-0.5">
              {PLAYBACK_SPEEDS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => setPlaybackRate(speed)}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors ${
                    playbackRate === speed
                      ? 'bg-[#202736] text-blue-400 font-medium'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onDownload(videoMeta.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh WebM</span>
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDeleteConfirmed}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-[#282F3D] px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-[#1B202B]"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#282F3D] bg-[#161A22] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-red-500/50 hover:text-red-400 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
