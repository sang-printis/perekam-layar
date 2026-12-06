import type { RecorderConfig, RecorderSettings } from '../types/recorder';

const SETTINGS_STORAGE_KEY = 'layarku_recorder_settings_v1';
const CONFIG_STORAGE_KEY = 'layarku_recorder_config_v1';

export const DEFAULT_RECORDER_SETTINGS: RecorderSettings = {
  resolution: '1080p',
  fps: 30,
  preferredMimeType: 'video/webm;codecs=vp8,opus',
  audioQuality: 'high',
  countdownSeconds: 3,
  defaultPipPosition: 'bottom-right',
  defaultPipSize: 'small',
  autoDownloadOnStop: false,
  desktopSaveDirectory: 'C:\\Users\\Documents\\Layarku Recorder',
  shortcutStartStop: 'Ctrl + Shift + R',
  shortcutPauseResume: 'Ctrl + Shift + P',
};

export const DEFAULT_RECORDER_CONFIG: RecorderConfig = {
  sourceType: 'screen',
  selectedDesktopSourceId: null,
  includeSystemAudio: true,
  micEnabled: true,
  selectedMicId: '',
  webcamEnabled: false,
  selectedWebcamId: '',
  pipPosition: 'bottom-right',
  pipSize: 'small',
};

export function loadRecorderSettings(): RecorderSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_RECORDER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<RecorderSettings>;
    return { ...DEFAULT_RECORDER_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_RECORDER_SETTINGS;
  }
}

export function saveRecorderSettings(settings: RecorderSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors for small settings JSON
  }
}

export function resetRecorderSettings(): RecorderSettings {
  saveRecorderSettings(DEFAULT_RECORDER_SETTINGS);
  return DEFAULT_RECORDER_SETTINGS;
}

export function loadRecorderConfig(): RecorderConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_RECORDER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<RecorderConfig>;
    return { ...DEFAULT_RECORDER_CONFIG, ...parsed };
  } catch {
    return DEFAULT_RECORDER_CONFIG;
  }
}

export function saveRecorderConfig(config: RecorderConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}
