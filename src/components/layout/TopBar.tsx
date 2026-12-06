import { Menu, Square, Video } from 'lucide-react';
import { formatDuration } from '../../utils/formatters';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import type { NavTab, RecordingState } from '../../types/recorder';

interface TopBarProps {
  activeTab: NavTab;
  recordingState: RecordingState;
  elapsedSeconds: number;
  onOpenMobileMenu: () => void;
  onQuickStartRecord: () => void;
  onStopRecord: () => void;
  onNavigateRecorder: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  recorder: 'Rekam Layar',
  gallery: 'Galeri Video',
  settings: 'Pengaturan',
  about: 'Tentang Aplikasi',
};

export function TopBar({
  activeTab,
  recordingState,
  elapsedSeconds,
  onOpenMobileMenu,
  onQuickStartRecord,
  onStopRecord,
  onNavigateRecorder,
}: TopBarProps) {
  const isLive = recordingState === 'recording' || recordingState === 'paused';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#212632] bg-[#0B0D10]/95 px-5 lg:px-8 backdrop-blur-sm">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden rounded-lg border border-[#232834] bg-[#12151B] p-2 text-zinc-300 hover:bg-[#181C24] hover:text-white"
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-zinc-500 whitespace-nowrap">
            LAYARKU RECORDER
          </span>
          <span className="hidden sm:inline text-zinc-600" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-zinc-100 truncate">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <PWAInstallButton />
        {isLive ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onNavigateRecorder}
              className="flex items-center gap-2 rounded-lg border border-[#2A3140] bg-[#141820] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#1B202B] whitespace-nowrap"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  recordingState === 'recording'
                    ? 'bg-red-600 animate-pulse'
                    : 'bg-amber-500'
                }`}
              />
              <span
                className={`font-mono font-semibold ${
                  recordingState === 'recording'
                    ? 'text-red-500'
                    : 'text-amber-400'
                }`}
              >
                {recordingState === 'recording' ? 'REC' : 'PAUSE'}
              </span>
              <span className="font-mono text-zinc-100 tabular-nums">
                {formatDuration(elapsedSeconds)}
              </span>
            </button>

            <button
              type="button"
              onClick={onStopRecord}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={
              activeTab === 'recorder' ? onQuickStartRecord : onNavigateRecorder
            }
            disabled={recordingState === 'countdown' || recordingState === 'saving'}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Video className="h-3.5 w-3.5" />
            <span>
              {activeTab === 'recorder' ? 'Mulai Rekam' : 'Rekam Layar'}
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
