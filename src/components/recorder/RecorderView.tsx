import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AppWindow,
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  Globe,
  Info,
  Monitor,
  X,
} from 'lucide-react';
import { openDesktopPath } from '../../platform/platformBridge';
import {
  formatBytes,
  formatDuration,
  getSourceTypeLabel,
} from '../../utils/formatters';
import { AudioWebcamPanel } from './AudioWebcamPanel';
import { QualitySettingsPanel } from './QualitySettingsPanel';
import { RecordingControlBar } from './RecordingControlBar';
import { ScreenSourcePanel } from './ScreenSourcePanel';
import type {
  DesktopCaptureSource,
  LatestRecordingPreview,
  MediaDeviceOption,
  NavTab,
  RecorderConfig,
  RecorderSettings,
  RecordingState,
} from '../../types/recorder';

interface RecorderViewProps {
  config: RecorderConfig;
  settings: RecorderSettings;
  recordingState: RecordingState;
  countdownValue: number;
  elapsedSeconds: number;
  screenPreviewStream: MediaStream | null;
  webcamStream: MediaStream | null;
  microphones: MediaDeviceOption[];
  cameras: MediaDeviceOption[];
  micLevel: number;
  micError: string | null;
  webcamError: string | null;
  isCheckingDevices: boolean;
  recorderError: string | null;
  statusNotice: string | null;
  lastSavedId: string | null;
  latestPreview: LatestRecordingPreview | null;
  displayCaptureBlockedInIframe?: boolean;
  electronSources: DesktopCaptureSource[];
  onUpdateConfig: (patch: Partial<RecorderConfig>) => void;
  onUpdateSettings: (patch: Partial<RecorderSettings>) => void;
  onRefreshDevices: () => void;
  onRefreshElectronSources: () => void;
  onOpenDesktopSourcePicker?: () => void;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  onClearRecorderError: () => void;
  onClearStatusNotice: () => void;
  onDownloadLatestPreview: () => void;
  onDismissLatestPreview: () => void;
  onNavigate: (tab: NavTab) => void;
}

export function RecorderView({
  config,
  settings,
  recordingState,
  countdownValue,
  elapsedSeconds,
  screenPreviewStream,
  webcamStream,
  microphones,
  cameras,
  micLevel,
  micError,
  webcamError,
  isCheckingDevices,
  recorderError,
  statusNotice,
  lastSavedId,
  latestPreview,
  displayCaptureBlockedInIframe = false,
  electronSources,
  onUpdateConfig,
  onUpdateSettings,
  onRefreshDevices,
  onRefreshElectronSources,
  onOpenDesktopSourcePicker,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
  onCancelRecording,
  onClearRecorderError,
  onClearStatusNotice,
  onDownloadLatestPreview,
  onDismissLatestPreview,
  onNavigate,
}: RecorderViewProps) {
  const [explorerError, setExplorerError] = useState<string | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const videoEl = screenVideoRef.current;
    if (!videoEl) return;
    videoEl.srcObject = screenPreviewStream;
    if (screenPreviewStream) {
      videoEl.play().catch(() => {});
    }
  }, [screenPreviewStream]);

  useEffect(() => {
    const camEl = webcamVideoRef.current;
    if (!camEl) return;
    camEl.srcObject = webcamStream;
    if (webcamStream) {
      camEl.play().catch(() => {});
    }
  }, [webcamStream]);

  const isBusy = recordingState !== 'idle';

  const pipPositionClass = (() => {
    switch (config.pipPosition) {
      case 'top-left':
        return 'top-4 left-4';
      case 'top-right':
        return 'top-4 right-4';
      case 'bottom-left':
        return 'bottom-4 left-4';
      case 'bottom-right':
      default:
        return 'bottom-4 right-4';
    }
  })();

  const pipSizeClass =
    config.pipSize === 'large'
      ? 'w-52 sm:w-64'
      : config.pipSize === 'medium'
        ? 'w-40 sm:w-48'
        : 'w-28 sm:w-36';

  const SourceIcon =
    config.sourceType === 'screen'
      ? Monitor
      : config.sourceType === 'window'
        ? AppWindow
        : Globe;

  return (
    <div className="space-y-5">
      {/* Iframe Permissions-Policy banner when opened inside restricted Preview iframe */}
      {displayCaptureBlockedInIframe && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
            <span>
              Mode Preview ini memblokir izin tangkapan layar browser (<code className="font-mono text-amber-100">display-capture</code>). Buka aplikasi di tab baru untuk menggunakan perekam layar.
            </span>
          </div>
          <a
            href={typeof window !== 'undefined' ? window.location.href : '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Buka di Tab Baru</span>
          </a>
        </div>
      )}

      {/* Error banner */}
      {recorderError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
            <span>{recorderError}</span>
          </div>
          <button
            type="button"
            onClick={onClearRecorderError}
            className="rounded p-1 text-red-300 hover:bg-red-500/20"
            aria-label="Tutup pesan galat"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Browser stop-sharing / informational notice */}
      {statusNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-blue-500/35 bg-blue-500/10 px-4 py-3 text-xs text-blue-200"
        >
          <div className="flex items-start gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-blue-400 mt-0.5" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={onClearStatusNotice}
            className="rounded p-1 text-blue-300 hover:bg-blue-500/20"
            aria-label="Tutup notifikasi"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Saved success banner */}
      {lastSavedId && recordingState === 'idle' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Rekaman berhasil disimpan sebagai Blob WebM di Galeri Video lokal.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 px-3 py-1.5 text-xs font-medium text-emerald-100 hover:bg-emerald-500/20 transition-colors"
          >
            <Film className="h-3 w-3" />
            <span>Buka Galeri Video</span>
          </button>
        </div>
      )}

      {/* Studio Layout: Preview Stage + Controls (left) | Config Panels (right) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-8 space-y-4">
          {/* 16:9 Live Preview Stage */}
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#232834] bg-[#08090C]">
            {screenPreviewStream ? (
              <video
                ref={screenVideoRef}
                muted
                playsInline
                autoPlay
                className="h-full w-full object-contain bg-black"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#252B37] bg-[#12151B] text-blue-400">
                  <SourceIcon className="h-7 w-7" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-zinc-100">
                  Mode Tangkapan: {getSourceTypeLabel(config.sourceType)}
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
                  Klik tombol <strong className="text-zinc-200">Mulai Rekam</strong> di bawah untuk memilih layar, jendela aplikasi, atau tab browser melalui dialog izin browser.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-500">
                  <span>
                    Audio Sistem: {config.includeSystemAudio ? 'Aktif' : 'Mati'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Mikrofon: {config.micEnabled ? 'Aktif' : 'Mati'}</span>
                  <span aria-hidden="true">·</span>
                  <span>Webcam: {config.webcamEnabled ? 'Aktif' : 'Mati'}</span>
                </div>
              </div>
            )}

            {/* Red REC / Amber PAUSE live indicator overlay */}
            {(recordingState === 'recording' || recordingState === 'paused') && (
              <div className="absolute top-3.5 left-3.5 z-10 flex items-center gap-2 rounded-lg border border-black/40 bg-black/75 px-3 py-1.5 backdrop-blur-xs">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    recordingState === 'recording'
                      ? 'bg-red-600 animate-pulse'
                      : 'bg-amber-500'
                  }`}
                />
                <span
                  className={`font-mono text-xs font-bold tracking-wider ${
                    recordingState === 'recording'
                      ? 'text-red-500'
                      : 'text-amber-400'
                  }`}
                >
                  {recordingState === 'recording' ? 'REC' : 'PAUSE'}
                </span>
                <span className="font-mono text-xs font-semibold text-zinc-100 tabular-nums">
                  {formatDuration(elapsedSeconds)}
                </span>
              </div>
            )}

            {/* Live Webcam PiP Preview */}
            {config.webcamEnabled && webcamStream && (
              <div
                className={`absolute ${pipPositionClass} ${pipSizeClass} aspect-video overflow-hidden rounded-lg border-2 border-blue-500/80 bg-black shadow-lg transition-all duration-200`}
              >
                <video
                  ref={webcamVideoRef}
                  muted
                  playsInline
                  autoPlay
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            {/* Countdown Overlay (3, 5, or 10 seconds) */}
            {recordingState === 'countdown' && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-xs">
                <span className="font-mono text-7xl font-bold text-white tabular-nums">
                  {countdownValue}
                </span>
                <span className="mt-3 text-sm font-medium text-zinc-300">
                  Bersiap, perekaman dimulai dalam {countdownValue} detik...
                </span>
              </div>
            )}
          </div>

          {/* Recording Controls Area */}
          <RecordingControlBar
            state={recordingState}
            elapsedSeconds={elapsedSeconds}
            countdownValue={countdownValue}
            settings={settings}
            onStart={onStartRecording}
            onPause={onPauseRecording}
            onResume={onResumeRecording}
            onStop={onStopRecording}
            onCancel={onCancelRecording}
            onOpenSettings={() => onNavigate('settings')}
          />

          {/* Post-Recording Video Preview & Download Panel */}
          {latestPreview && recordingState === 'idle' && (
            <section
              aria-label="Pratinjau hasil rekaman"
              className="rounded-xl border border-[#283040] bg-[#12151B] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">
                    Pratinjau Hasil Rekaman
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-zinc-400">
                    {latestPreview.filename}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {latestPreview.localFilePath && (
                    <button
                      type="button"
                      onClick={async () => {
                        setExplorerError(null);
                        const res = await openDesktopPath(
                          latestPreview.localFilePath!
                        );
                        if (!res.ok && res.error) {
                          setExplorerError(res.error);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#262C38] bg-[#161A22] px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1D232E] transition-colors whitespace-nowrap"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-blue-400" />
                      <span>Buka di Explorer</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onDownloadLatestPreview}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{latestPreview.localFilePath ? 'Simpan Salinan' : 'Download Video'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDismissLatestPreview}
                    className="rounded-lg border border-[#262C38] bg-[#161A22] p-2 text-zinc-400 hover:text-zinc-100 transition-colors"
                    title="Tutup pratinjau"
                    aria-label="Tutup pratinjau hasil rekaman"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {latestPreview.localFilePath && (
                <div className="rounded-lg border border-[#202632] bg-[#0E1116] px-3 py-2 font-mono text-[11px] text-zinc-400 truncate">
                  Lokasi lokal: {latestPreview.localFilePath}
                </div>
              )}

              {explorerError && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                >
                  {explorerError}
                </div>
              )}

              <div className="aspect-video w-full overflow-hidden rounded-lg border border-[#232834] bg-black">
                <video
                  key={latestPreview.objectUrl}
                  src={latestPreview.objectUrl}
                  controls
                  playsInline
                  className="h-full w-full"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="font-mono tabular-nums text-zinc-200">
                  {formatDuration(latestPreview.durationSeconds)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {latestPreview.width}x{latestPreview.height}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {latestPreview.fps} fps
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatBytes(latestPreview.sizeBytes)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-zinc-300">
                  {latestPreview.mimeType}
                </span>
              </div>
            </section>
          )}
        </div>

        {/* Right Side Configuration Panels */}
        <div className="xl:col-span-4 space-y-4">
          <ScreenSourcePanel
            config={config}
            disabled={isBusy}
            electronSources={electronSources}
            onUpdateConfig={onUpdateConfig}
            onRefreshElectronSources={onRefreshElectronSources}
            onOpenDesktopSourcePicker={onOpenDesktopSourcePicker}
          />

          <QualitySettingsPanel
            settings={settings}
            disabled={isBusy}
            onUpdateSettings={onUpdateSettings}
          />

          <AudioWebcamPanel
            config={config}
            disabled={isBusy}
            microphones={microphones}
            cameras={cameras}
            micLevel={micLevel}
            webcamStream={webcamStream}
            micError={micError}
            webcamError={webcamError}
            isCheckingDevices={isCheckingDevices}
            onUpdateConfig={onUpdateConfig}
            onRefreshDevices={onRefreshDevices}
          />
        </div>
      </div>
    </div>
  );
}
