import {
  Film,
  Info,
  LayoutDashboard,
  Settings,
  Video,
  X,
} from 'lucide-react';
import { formatBytes } from '../../utils/formatters';
import type { NavTab, RecordingState, StorageUsageInfo } from '../../types/recorder';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  recordingState: RecordingState;
  videoCount: number;
  storageInfo: StorageUsageInfo;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'recorder', label: 'Rekam Layar', icon: Video },
  { id: 'gallery', label: 'Galeri Video', icon: Film },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
  { id: 'about', label: 'Tentang', icon: Info },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  recordingState,
  videoCount,
  storageInfo,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const isRecordingActive =
    recordingState === 'recording' || recordingState === 'paused';

  const sidebarContent = (
    <div className="flex h-full w-60 flex-col bg-[#101318] border-r border-[#212632] select-none">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#212632]">
        <button
          type="button"
          onClick={() => {
            onSelectTab('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <svg
              width="18"
              height="18"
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
          </span>
          <span className="text-sm font-semibold tracking-tight text-zinc-100 whitespace-nowrap">
            LAYARKU RECORDER
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          aria-label="Tutup menu navigasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation list */}
      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Navigasi utama">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap ${
                isActive
                  ? 'bg-[#1A202C] text-blue-400 border border-[#2A3346]'
                  : 'text-zinc-400 border border-transparent hover:bg-[#161A22] hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive
                      ? 'text-blue-400'
                      : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                />
                <span>{item.label}</span>
              </span>

              {item.id === 'gallery' && videoCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-zinc-400">
                  {videoCount}
                </span>
              )}

              {item.id === 'recorder' && isRecordingActive && (
                <span
                  className={`font-mono text-[11px] font-medium ${
                    recordingState === 'recording'
                      ? 'text-red-400'
                      : 'text-amber-400'
                  }`}
                >
                  {recordingState === 'recording' ? 'REC' : 'JEDA'}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Local storage summary */}
      <div className="border-t border-[#212632] px-4 py-4">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Penyimpanan Lokal</span>
          <span className="font-mono tabular-nums text-zinc-200">
            {formatBytes(storageInfo.usedBytes)}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1B202A]">
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-300"
            style={{
              width: `${
                storageInfo.quotaBytes
                  ? Math.min(
                      100,
                      Math.max(
                        storageInfo.usedBytes > 0 ? 4 : 0,
                        (storageInfo.usedBytes / storageInfo.quotaBytes) * 100
                      )
                    )
                  : storageInfo.usedBytes > 0
                    ? 12
                    : 0
              }%`,
            }}
          />
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          {storageInfo.recordingCount} video tersimpan di perangkat
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile / narrow laptop overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
