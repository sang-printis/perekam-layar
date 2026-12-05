import {
  AppWindow,
  ArrowRight,
  Camera,
  Clock,
  Download,
  Film,
  Globe,
  Mic,
  MicOff,
  Monitor,
  Play,
  Video,
  VideoOff,
} from 'lucide-react';
import {
  formatBytes,
  formatDuration,
  formatDurationReadable,
  formatRelativeTime,
  getSourceTypeLabel,
} from '../../utils/formatters';
import type {
  DashboardStats,
  NavTab,
  RecordedVideoMetadata,
  RecorderConfig,
  RecorderSettings,
  RecordingState,
  ScreenSourceType,
} from '../../types/recorder';

interface DashboardViewProps {
  stats: DashboardStats;
  recentRecordings: RecordedVideoMetadata[];
  isLoading: boolean;
  config: RecorderConfig;
  settings: RecorderSettings;
  recordingState: RecordingState;
  onUpdateConfig: (patch: Partial<RecorderConfig>) => void;
  onStartRecording: () => void;
  onNavigate: (tab: NavTab) => void;
  onPlayRecording: (video: RecordedVideoMetadata) => void;
  onDownloadRecording: (id: string) => void;
}

const SOURCE_OPTIONS: Array<{
  type: ScreenSourceType;
  label: string;
  desc: string;
  icon: typeof Monitor;
}> = [
  {
    type: 'screen',
    label: 'Seluruh Layar',
    desc: 'Rekam seluruh desktop atau monitor utama',
    icon: Monitor,
  },
  {
    type: 'window',
    label: 'Jendela Aplikasi',
    desc: 'Fokus pada satu jendela aplikasi aktif',
    icon: AppWindow,
  },
  {
    type: 'tab',
    label: 'Tab Browser',
    desc: 'Tangkap halaman web dengan audio tab',
    icon: Globe,
  },
];

export function DashboardView({
  stats,
  recentRecordings,
  isLoading,
  config,
  settings,
  recordingState,
  onUpdateConfig,
  onStartRecording,
  onNavigate,
  onPlayRecording,
  onDownloadRecording,
}: DashboardViewProps) {
  const avgDuration =
    stats.totalVideos > 0
      ? Math.round(stats.totalDurationSeconds / stats.totalVideos)
      : 0;

  return (
    <div className="space-y-6">
      {/* Stat Cards Row */}
      <section aria-label="Ringkasan statistik rekaman">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Jumlah Video */}
          <div className="rounded-xl border border-[#232834] bg-[#12151B] p-5">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>Jumlah Video</span>
              <Film className="h-4 w-4 text-blue-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight text-zinc-50 tabular-nums">
                {isLoading ? '—' : stats.totalVideos}
              </span>
              <span className="text-xs text-zinc-500">berkas lokal</span>
            </div>
            <p className="mt-3 border-t border-[#1E232E] pt-3 text-xs text-zinc-400">
              Total kapasitas terpakai:{' '}
              <span className="font-mono text-zinc-200 tabular-nums">
                {formatBytes(stats.totalSizeBytes)}
              </span>
            </p>
          </div>

          {/* Card 2: Total Durasi */}
          <div className="rounded-xl border border-[#232834] bg-[#12151B] p-5">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>Total Durasi</span>
              <Clock className="h-4 w-4 text-blue-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight text-zinc-50 tabular-nums">
                {isLoading ? '—' : formatDuration(stats.totalDurationSeconds)}
              </span>
            </div>
            <p className="mt-3 border-t border-[#1E232E] pt-3 text-xs text-zinc-400">
              {stats.totalVideos > 0
                ? `Rata-rata ${formatDurationReadable(avgDuration)} per video`
                : 'Belum ada durasi terekam'}
            </p>
          </div>

          {/* Card 3: Rekaman Terbaru */}
          <div className="rounded-xl border border-[#232834] bg-[#12151B] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>Rekaman Terbaru</span>
              <Video className="h-4 w-4 text-blue-400" />
            </div>

            {stats.latestRecording ? (
              <>
                <div className="mt-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onPlayRecording(stats.latestRecording!)}
                    className="block w-full truncate text-left text-base font-semibold text-zinc-100 hover:text-blue-400 transition-colors"
                    title={stats.latestRecording.title}
                  >
                    {stats.latestRecording.title}
                  </button>
                  <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
                    <span className="font-mono tabular-nums">
                      {formatDuration(stats.latestRecording.durationSeconds)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatRelativeTime(stats.latestRecording.createdAt)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 border-t border-[#1E232E] pt-3 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">
                    {getSourceTypeLabel(stats.latestRecording.sourceType)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPlayRecording(stats.latestRecording!)}
                    className="inline-flex items-center gap-1 font-medium text-blue-400 hover:text-blue-300"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Putar</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mt-3">
                  <p className="text-base font-semibold text-zinc-300">
                    Belum ada rekaman
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Mulai sesi rekam layar pertama Anda.
                  </p>
                </div>
                <div className="mt-3 border-t border-[#1E232E] pt-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('recorder')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
                  >
                    <span>Buka studio rekam</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Main Workspace Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Quick Capture Launchpad */}
        <div className="lg:col-span-7 rounded-xl border border-[#232834] bg-[#12151B] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Persiapan Rekam Cepat
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Pilih sumber tangkapan layar dan perangkat input sebelum memulai.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('recorder')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
            >
              Studio Lengkap →
            </button>
          </div>

          {/* Screen Source Selection */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {SOURCE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = config.sourceType === option.type;
              return (
                <button
                  key={option.type}
                  type="button"
                  onClick={() => onUpdateConfig({ sourceType: option.type })}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors duration-150 ${
                    active
                      ? 'border-blue-500/80 bg-blue-600/10 text-zinc-100'
                      : 'border-[#232834] bg-[#161A22] text-zinc-400 hover:border-[#303747] hover:text-zinc-200'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? 'text-blue-400' : 'text-zinc-500'
                    }`}
                  />
                  <span className="mt-2.5 text-sm font-medium text-zinc-100">
                    {option.label}
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {option.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Mic & Webcam Quick Toggles */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onUpdateConfig({ micEnabled: !config.micEnabled })}
              className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                config.micEnabled
                  ? 'border-[#2E384B] bg-[#171C25] text-zinc-100'
                  : 'border-[#232834] bg-[#14181F] text-zinc-400'
              }`}
            >
              <div className="flex items-center gap-3">
                {config.micEnabled ? (
                  <Mic className="h-4 w-4 text-blue-400" />
                ) : (
                  <MicOff className="h-4 w-4 text-zinc-500" />
                )}
                <div>
                  <div className="text-xs font-medium text-zinc-100">
                    Mikrofon
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {config.micEnabled ? 'Aktif saat merekam' : 'Nonaktif'}
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-medium ${
                  config.micEnabled ? 'text-blue-400' : 'text-zinc-500'
                }`}
              >
                {config.micEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateConfig({ webcamEnabled: !config.webcamEnabled })
              }
              className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                config.webcamEnabled
                  ? 'border-[#2E384B] bg-[#171C25] text-zinc-100'
                  : 'border-[#232834] bg-[#14181F] text-zinc-400'
              }`}
            >
              <div className="flex items-center gap-3">
                {config.webcamEnabled ? (
                  <Camera className="h-4 w-4 text-blue-400" />
                ) : (
                  <VideoOff className="h-4 w-4 text-zinc-500" />
                )}
                <div>
                  <div className="text-xs font-medium text-zinc-100">
                    Kamera Webcam (PiP)
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {config.webcamEnabled ? 'Overlay aktif' : 'Hanya layar'}
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-medium ${
                  config.webcamEnabled ? 'text-blue-400' : 'text-zinc-500'
                }`}
              >
                {config.webcamEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Action Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#1E232E] pt-5">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>Resolusi: {settings.resolution === 'native' ? 'Asli' : settings.resolution}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{settings.fps} fps</span>
              <span aria-hidden="true">·</span>
              <span>
                Hitung mundur{' '}
                {settings.countdownSeconds === 0
                  ? 'mati'
                  : `${settings.countdownSeconds} dtk`}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="rounded-lg border border-[#262C38] bg-[#171B23] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1E242F] hover:text-white transition-colors whitespace-nowrap"
              >
                Ubah Kualitas
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('recorder');
                  onStartRecording();
                }}
                disabled={recordingState !== 'idle'}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Video className="h-3.5 w-3.5" />
                <span>Mulai Rekam Sekarang</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Recent Recordings List */}
        <div className="lg:col-span-5 rounded-xl border border-[#232834] bg-[#12151B] p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">
              Rekaman Terakhir
            </h2>
            {recentRecordings.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
              >
                Lihat Semua
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-16 animate-pulse rounded-lg bg-[#181C24]"
                />
              ))}
            </div>
          ) : recentRecordings.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-[#272D3B] bg-[#141820]/60 p-6 text-center">
              <Film className="mx-auto h-7 w-7 text-zinc-600" />
              <p className="mt-3 text-sm font-medium text-zinc-300">
                Belum ada video tersimpan
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Rekaman layar Anda akan muncul di sini dan tersimpan aman secara lokal di browser.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('recorder')}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#1D2330] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#252C3C]"
              >
                <Video className="h-3.5 w-3.5 text-blue-400" />
                <span>Mulai Rekam Pertama</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#1E232E]">
              {recentRecordings.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <button
                    type="button"
                    onClick={() => onPlayRecording(item)}
                    className="flex items-center gap-3 min-w-0 text-left group"
                  >
                    <div className="relative h-11 w-18 shrink-0 overflow-hidden rounded-md border border-[#272D3A] bg-[#0B0D10]">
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
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-zinc-100 group-hover:text-blue-400 transition-colors">
                        {item.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
                        <span className="font-mono tabular-nums">
                          {formatDuration(item.durationSeconds)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatBytes(item.sizeBytes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlayRecording(item)}
                      className="rounded-md p-2 text-zinc-400 hover:bg-[#1B202B] hover:text-zinc-100 transition-colors"
                      title="Putar video"
                      aria-label={`Putar ${item.title}`}
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadRecording(item.id)}
                      className="rounded-md p-2 text-zinc-400 hover:bg-[#1B202B] hover:text-zinc-100 transition-colors"
                      title="Unduh video"
                      aria-label={`Unduh ${item.title}`}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
