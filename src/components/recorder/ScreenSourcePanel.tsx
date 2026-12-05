import { AppWindow, Globe, Monitor, Volume2, VolumeX } from 'lucide-react';
import { getRuntimeEnvironment } from '../../platform/platformBridge';
import type {
  DesktopCaptureSource,
  RecorderConfig,
  ScreenSourceType,
} from '../../types/recorder';

interface ScreenSourcePanelProps {
  config: RecorderConfig;
  disabled: boolean;
  electronSources: DesktopCaptureSource[];
  onUpdateConfig: (patch: Partial<RecorderConfig>) => void;
  onRefreshElectronSources?: () => void;
  onOpenDesktopSourcePicker?: () => void;
}

const SOURCE_TYPES: Array<{
  id: ScreenSourceType;
  label: string;
  helper: string;
  icon: typeof Monitor;
}> = [
  {
    id: 'screen',
    label: 'Seluruh Layar',
    helper: 'Monitor penuh',
    icon: Monitor,
  },
  {
    id: 'window',
    label: 'Jendela Aplikasi',
    helper: 'Satu aplikasi',
    icon: AppWindow,
  },
  {
    id: 'tab',
    label: 'Tab Browser',
    helper: 'Halaman web',
    icon: Globe,
  },
];

export function ScreenSourcePanel({
  config,
  disabled,
  electronSources,
  onUpdateConfig,
  onRefreshElectronSources,
  onOpenDesktopSourcePicker,
}: ScreenSourcePanelProps) {
  const runtime = getRuntimeEnvironment();
  const selectedElectronSource =
    electronSources.find((s) => s.id === config.selectedDesktopSourceId) ?? null;

  return (
    <div className="rounded-xl border border-[#232834] bg-[#12151B] p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-100">
          Pemilihan Sumber Layar
        </h2>
        <span className="text-xs text-zinc-500">
          {runtime === 'electron' ? 'Mode Desktop' : 'Mode Web'}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {SOURCE_TYPES.map((item) => {
          const Icon = item.icon;
          const isSelected = config.sourceType === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onUpdateConfig({ sourceType: item.id })}
              className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                isSelected
                  ? 'border-blue-500/80 bg-blue-600/12 text-zinc-100'
                  : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:border-[#303747] hover:text-zinc-200'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${
                  isSelected ? 'text-blue-400' : 'text-zinc-500'
                }`}
              />
              <span className="mt-2 text-xs font-medium text-zinc-100 leading-snug">
                {item.label}
              </span>
              <span className="mt-0.5 text-[11px] text-zinc-500">
                {item.helper}
              </span>
            </button>
          );
        })}
      </div>

      {/* Electron desktopCapturer sources selector if running inside Electron */}
      {runtime === 'electron' && (
        <div className="mt-4 border-t border-[#1E232E] pt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">
              Sumber Desktop Windows
            </span>
            <div className="flex items-center gap-2">
              {onRefreshElectronSources && (
                <button
                  type="button"
                  onClick={onRefreshElectronSources}
                  disabled={disabled}
                  className="text-xs text-zinc-400 hover:text-zinc-200 disabled:opacity-50"
                >
                  Muat Ulang
                </button>
              )}
              {onOpenDesktopSourcePicker && (
                <button
                  type="button"
                  onClick={onOpenDesktopSourcePicker}
                  disabled={disabled}
                  className="rounded-md border border-blue-500/40 bg-blue-600/15 px-2.5 py-1 text-xs font-medium text-blue-300 hover:bg-blue-600/25 disabled:opacity-50"
                >
                  Pilih Layar / Jendela
                </button>
              )}
            </div>
          </div>

          {selectedElectronSource && (
            <div className="rounded-lg border border-blue-500/40 bg-blue-600/10 px-3 py-2 text-xs text-zinc-200 flex items-center justify-between gap-2">
              <span className="truncate font-medium">
                Terpilih: {selectedElectronSource.name}
              </span>
              <span className="shrink-0 text-[11px] text-blue-300">
                {selectedElectronSource.type === 'screen' ? 'Layar' : 'Jendela'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto">
            {electronSources
              .filter((s) =>
                config.sourceType === 'tab' ? true : s.type === config.sourceType
              )
              .map((source) => (
                <button
                  key={source.id}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onUpdateConfig({ selectedDesktopSourceId: source.id })
                  }
                  className={`rounded-lg border p-2 text-left text-xs truncate ${
                    config.selectedDesktopSourceId === source.id
                      ? 'border-blue-500 bg-blue-600/10 text-zinc-100'
                      : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {source.name}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* System Audio Toggle */}
      <div className="mt-4 border-t border-[#1E232E] pt-4">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onUpdateConfig({ includeSystemAudio: !config.includeSystemAudio })
          }
          className="flex w-full items-center justify-between rounded-lg border border-[#232834] bg-[#161A22] px-3.5 py-2.5 text-left transition-colors hover:border-[#303747] disabled:opacity-50"
        >
          <div className="flex items-center gap-3">
            {config.includeSystemAudio ? (
              <Volume2 className="h-4 w-4 text-blue-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-zinc-500" />
            )}
            <div>
              <div className="text-xs font-medium text-zinc-100">
                Audio Sistem / Tab
              </div>
              <div className="text-[11px] text-zinc-400">
                Sertakan suara dari layar atau tab yang dibagikan
              </div>
            </div>
          </div>
          <span
            className={`text-xs font-semibold ${
              config.includeSystemAudio ? 'text-blue-400' : 'text-zinc-500'
            }`}
          >
            {config.includeSystemAudio ? 'Aktif' : 'Mati'}
          </span>
        </button>
      </div>
    </div>
  );
}
