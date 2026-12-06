import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[#17130C]/95 px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-xs"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span>Mode Offline — Aplikasi & Galeri lokal tetap aktif</span>
    </div>
  );
}
