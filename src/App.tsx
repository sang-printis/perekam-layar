import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AboutView } from './components/about/AboutView';
import { DashboardView } from './components/dashboard/DashboardView';
import { GalleryView } from './components/gallery/GalleryView';
import { VideoPlayerModal } from './components/gallery/VideoPlayerModal';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { DesktopSourcePickerModal } from './components/recorder/DesktopSourcePickerModal';
import { RecorderView } from './components/recorder/RecorderView';
import { SettingsView } from './components/settings/SettingsView';
import { useMediaDevices } from './hooks/useMediaDevices';
import { useScreenRecorder } from './hooks/useScreenRecorder';
import { useVideoGallery } from './hooks/useVideoGallery';
import {
  fetchElectronDesktopSources,
  getElectronDefaultDirectory,
  getRuntimeEnvironment,
} from './platform/platformBridge';
import {
  DEFAULT_RECORDER_SETTINGS,
  loadRecorderConfig,
  loadRecorderSettings,
  resetRecorderSettings,
  saveRecorderConfig,
  saveRecorderSettings,
} from './services/settingsStorage';
import type {
  DesktopCaptureSource,
  NavTab,
  RecordedVideoMetadata,
  RecorderConfig,
  RecorderSettings,
} from './types/recorder';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<RecorderSettings>(() =>
    loadRecorderSettings()
  );
  const [config, setConfig] = useState<RecorderConfig>(() =>
    loadRecorderConfig()
  );
  const [electronSources, setElectronSources] = useState<DesktopCaptureSource[]>(
    []
  );
  const [isLoadingSources, setIsLoadingSources] = useState(false);
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);
  const [selectedVideoForPlayer, setSelectedVideoForPlayer] =
    useState<RecordedVideoMetadata | null>(null);

  const {
    recordings,
    stats,
    storageInfo,
    isLoading: isGalleryLoading,
    addRecording,
    renameRecording,
    removeRecording,
    clearAllRecordings,
    loadRecordingBlob,
    downloadRecording,
  } = useVideoGallery();

  const {
    microphones,
    cameras,
    micLevel,
    webcamStream,
    micError,
    webcamError,
    isCheckingDevices,
    refreshDevices,
  } = useMediaDevices({
    micEnabled: config.micEnabled,
    selectedMicId: config.selectedMicId,
    webcamEnabled: config.webcamEnabled,
    selectedWebcamId: config.selectedWebcamId,
  });

  const {
    state: recordingState,
    countdownValue,
    elapsedSeconds,
    screenPreviewStream,
    errorMessage: recorderError,
    statusNotice,
    lastSavedId,
    latestPreview,
    displayCaptureBlockedInIframe,
    clearError: clearRecorderError,
    clearStatusNotice,
    dismissLatestPreview,
    downloadLatestPreview,
    startRecording,
    startRecordingWithSource,
    pauseRecording,
    resumeRecording,
    stopRecording,
    cancelRecording,
  } = useScreenRecorder({
    config,
    settings,
    webcamStream,
    onRecordingSaved: addRecording,
  });

  const refreshElectronSources = useCallback(async () => {
    if (getRuntimeEnvironment() === 'electron') {
      setIsLoadingSources(true);
      try {
        const sources = await fetchElectronDesktopSources();
        setElectronSources(sources);
        return sources;
      } finally {
        setIsLoadingSources(false);
      }
    }
    return [];
  }, []);

  useEffect(() => {
    refreshElectronSources();
  }, [refreshElectronSources]);

  const handleUpdateConfig = useCallback((patch: Partial<RecorderConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveRecorderConfig(next);
      return next;
    });
  }, []);

  const handleUpdateSettings = useCallback(
    (patch: Partial<RecorderSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        saveRecorderSettings(next);
        return next;
      });
      if (patch.defaultPipPosition || patch.defaultPipSize) {
        handleUpdateConfig({
          ...(patch.defaultPipPosition
            ? { pipPosition: patch.defaultPipPosition }
            : {}),
          ...(patch.defaultPipSize ? { pipSize: patch.defaultPipSize } : {}),
        });
      }
    },
    [handleUpdateConfig]
  );

  // Resolve real Windows Videos\Layarku Recorder folder in Electron on first launch
  useEffect(() => {
    if (getRuntimeEnvironment() !== 'electron') return;
    if (settings.desktopSaveDirectory !== DEFAULT_RECORDER_SETTINGS.desktopSaveDirectory) {
      return;
    }
    getElectronDefaultDirectory().then((dir) => {
      if (dir) {
        handleUpdateSettings({ desktopSaveDirectory: dir });
      }
    });
  }, [settings.desktopSaveDirectory, handleUpdateSettings]);

  const handleResetSettings = useCallback(() => {
    const defaults = resetRecorderSettings();
    setSettings(defaults);
    if (getRuntimeEnvironment() === 'electron') {
      getElectronDefaultDirectory().then((dir) => {
        if (dir) {
          handleUpdateSettings({ desktopSaveDirectory: dir });
        }
      });
    }
  }, [handleUpdateSettings]);

  const handleOpenDesktopSourcePicker = useCallback(async () => {
    setSourcePickerOpen(true);
    await refreshElectronSources();
  }, [refreshElectronSources]);

  const handleRequestStartRecording = useCallback(async () => {
    if (recordingState !== 'idle') return;
    if (getRuntimeEnvironment() === 'electron') {
      const latestSources = await refreshElectronSources();
      const matchedSource = config.selectedDesktopSourceId
        ? latestSources.find((s) => s.id === config.selectedDesktopSourceId)
        : undefined;
      const matchesRequestedType =
        Boolean(matchedSource) &&
        (config.sourceType === 'tab' ||
          matchedSource?.type === config.sourceType);
      if (!matchesRequestedType) {
        setSourcePickerOpen(true);
        return;
      }
    }
    setActiveTab('recorder');
    await startRecording();
  }, [
    config.selectedDesktopSourceId,
    config.sourceType,
    recordingState,
    refreshElectronSources,
    startRecording,
  ]);

  const handleConfirmDesktopSource = useCallback(
    async (source: DesktopCaptureSource) => {
      handleUpdateConfig({
        selectedDesktopSourceId: source.id,
        sourceType: source.type === 'screen' ? 'screen' : 'window',
      });
      setSourcePickerOpen(false);
      setActiveTab('recorder');
      await startRecordingWithSource(source.id);
    },
    [handleUpdateConfig, startRecordingWithSource]
  );

  const handleDownloadById = useCallback(
    (id: string) => downloadRecording(id, settings.desktopSaveDirectory),
    [downloadRecording, settings.desktopSaveDirectory]
  );

  // Global keyboard shortcuts (Web fallback: Alt+R start/stop, Alt+P pause/resume)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        if (recordingState === 'idle') {
          void handleRequestStartRecording();
        } else if (
          recordingState === 'recording' ||
          recordingState === 'paused'
        ) {
          stopRecording();
        }
      } else if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (recordingState === 'recording') {
          pauseRecording();
        } else if (recordingState === 'paused') {
          resumeRecording();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    recordingState,
    handleRequestStartRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
  ]);

  const shortcutHandlersRef = useRef({
    recordingState,
    handleRequestStartRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    handleUpdateSettings,
  });

  shortcutHandlersRef.current = {
    recordingState,
    handleRequestStartRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    handleUpdateSettings,
  };

  // Native Electron menu & globalShortcut events (Ctrl+Shift+R / Ctrl+Shift+P)
  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;

    const unsubRecord = api.onShortcutToggleRecord(() => {
      const current = shortcutHandlersRef.current;
      if (current.recordingState === 'idle') {
        void current.handleRequestStartRecording();
      } else if (
        current.recordingState === 'recording' ||
        current.recordingState === 'paused'
      ) {
        current.stopRecording();
      }
    });

    const unsubPause = api.onShortcutTogglePause(() => {
      const current = shortcutHandlersRef.current;
      if (current.recordingState === 'recording') {
        current.pauseRecording();
      } else if (current.recordingState === 'paused') {
        current.resumeRecording();
      }
    });

    const unsubSettings = api.onMenuOpenSettings(() => {
      setActiveTab('settings');
    });

    const unsubSaveDir = api.onSaveDirectoryChanged((dir) => {
      if (dir) {
        shortcutHandlersRef.current.handleUpdateSettings({
          desktopSaveDirectory: dir,
        });
      }
    });

    return () => {
      unsubRecord();
      unsubPause();
      unsubSettings();
      unsubSaveDir();
    };
  }, []);

  return (
    <div className="flex min-h-screen bg-[#0B0D10] text-zinc-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        recordingState={recordingState}
        videoCount={recordings.length}
        storageInfo={storageInfo}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          recordingState={recordingState}
          elapsedSeconds={elapsedSeconds}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickStartRecord={() => {
            void handleRequestStartRecording();
          }}
          onStopRecord={stopRecording}
          onNavigateRecorder={() => setActiveTab('recorder')}
        />

        <main className="flex-1 p-5 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === 'dashboard' && (
                  <DashboardView
                    stats={stats}
                    recentRecordings={recordings}
                    isLoading={isGalleryLoading}
                    config={config}
                    settings={settings}
                    recordingState={recordingState}
                    onUpdateConfig={handleUpdateConfig}
                    onStartRecording={() => {
                      void handleRequestStartRecording();
                    }}
                    onNavigate={setActiveTab}
                    onPlayRecording={setSelectedVideoForPlayer}
                    onDownloadRecording={handleDownloadById}
                  />
                )}

                {activeTab === 'recorder' && (
                  <RecorderView
                    config={config}
                    settings={settings}
                    recordingState={recordingState}
                    countdownValue={countdownValue}
                    elapsedSeconds={elapsedSeconds}
                    screenPreviewStream={screenPreviewStream}
                    webcamStream={webcamStream}
                    microphones={microphones}
                    cameras={cameras}
                    micLevel={micLevel}
                    micError={micError}
                    webcamError={webcamError}
                    isCheckingDevices={isCheckingDevices}
                    recorderError={recorderError}
                    statusNotice={statusNotice}
                    lastSavedId={lastSavedId}
                    latestPreview={latestPreview}
                    displayCaptureBlockedInIframe={displayCaptureBlockedInIframe}
                    electronSources={electronSources}
                    onUpdateConfig={handleUpdateConfig}
                    onUpdateSettings={handleUpdateSettings}
                    onRefreshDevices={refreshDevices}
                    onRefreshElectronSources={() => {
                      void refreshElectronSources();
                    }}
                    onOpenDesktopSourcePicker={() => {
                      void handleOpenDesktopSourcePicker();
                    }}
                    onStartRecording={() => {
                      void handleRequestStartRecording();
                    }}
                    onPauseRecording={pauseRecording}
                    onResumeRecording={resumeRecording}
                    onStopRecording={stopRecording}
                    onCancelRecording={cancelRecording}
                    onClearRecorderError={clearRecorderError}
                    onClearStatusNotice={clearStatusNotice}
                    onDownloadLatestPreview={downloadLatestPreview}
                    onDismissLatestPreview={dismissLatestPreview}
                    onNavigate={setActiveTab}
                  />
                )}

                {activeTab === 'gallery' && (
                  <GalleryView
                    recordings={recordings}
                    storageInfo={storageInfo}
                    isLoading={isGalleryLoading}
                    onPlay={setSelectedVideoForPlayer}
                    onDownload={handleDownloadById}
                    onRename={renameRecording}
                    onDelete={removeRecording}
                    onGoToRecorder={() => setActiveTab('recorder')}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsView
                    settings={settings}
                    onUpdateSettings={handleUpdateSettings}
                    onResetSettings={handleResetSettings}
                  />
                )}

                {activeTab === 'about' && (
                  <AboutView
                    storageInfo={storageInfo}
                    onClearAllRecordings={clearAllRecordings}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <DesktopSourcePickerModal
        open={sourcePickerOpen}
        sources={electronSources}
        initialSelectedId={config.selectedDesktopSourceId}
        initialFilter={config.sourceType}
        isLoading={isLoadingSources}
        onRefresh={() => {
          void refreshElectronSources();
        }}
        onConfirm={(source) => {
          void handleConfirmDesktopSource(source);
        }}
        onClose={() => setSourcePickerOpen(false)}
      />

      <VideoPlayerModal
        videoMeta={selectedVideoForPlayer}
        loadVideoBlob={loadRecordingBlob}
        onClose={() => setSelectedVideoForPlayer(null)}
        onRename={async (id, newTitle) => {
          await renameRecording(id, newTitle);
          setSelectedVideoForPlayer((prev) =>
            prev && prev.id === id ? { ...prev, title: newTitle } : prev
          );
        }}
        onDownload={handleDownloadById}
        onDelete={removeRecording}
      />

      <OfflineIndicator />
    </div>
  );
}
