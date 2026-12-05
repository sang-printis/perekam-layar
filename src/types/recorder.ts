export type NavTab =
  | 'dashboard'
  | 'recorder'
  | 'gallery'
  | 'settings'
  | 'about';

export type ScreenSourceType = 'screen' | 'window' | 'tab';

export type RecordingState =
  | 'idle'
  | 'countdown'
  | 'recording'
  | 'paused'
  | 'saving';

export type VideoResolution = 'native' | '1080p' | '720p';

export type VideoFps = 30 | 60;

export type VideoCodecFormat = 'video/webm;codecs=vp9,opus' | 'video/webm;codecs=vp8,opus' | 'video/webm';

export type AudioBitrateQuality = 'standard' | 'high';

export type PiPPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export type PiPSize = 'small' | 'medium' | 'large';

export type AudioCaptureMode = 'both' | 'mic-only' | 'system-only' | 'none';

export interface MediaDeviceOption {
  deviceId: string;
  label: string;
  kind: 'audioinput' | 'videoinput';
}

export interface DesktopCaptureSource {
  id: string;
  name: string;
  type: ScreenSourceType;
  thumbnailDataUrl?: string;
  appIconDataUrl?: string | null;
}

export interface RecorderConfig {
  sourceType: ScreenSourceType;
  selectedDesktopSourceId: string | null;
  includeSystemAudio: boolean;
  micEnabled: boolean;
  selectedMicId: string;
  webcamEnabled: boolean;
  selectedWebcamId: string;
  pipPosition: PiPPosition;
  pipSize: PiPSize;
}

export type CountdownSeconds = 0 | 3 | 5 | 10;

export interface RecorderSettings {
  resolution: VideoResolution;
  fps: VideoFps;
  preferredMimeType: VideoCodecFormat;
  audioQuality: AudioBitrateQuality;
  countdownSeconds: CountdownSeconds;
  defaultPipPosition: PiPPosition;
  defaultPipSize: PiPSize;
  autoDownloadOnStop: boolean;
  desktopSaveDirectory: string;
  shortcutStartStop: string;
  shortcutPauseResume: string;
}

export interface LatestRecordingPreview {
  id: string | null;
  title: string;
  filename: string;
  objectUrl: string;
  durationSeconds: number;
  sizeBytes: number;
  width: number;
  height: number;
  fps: number;
  mimeType: string;
  createdAt: number;
  savedToGallery: boolean;
  localFilePath?: string | null;
}

export interface RecordedVideoMetadata {
  id: string;
  title: string;
  createdAt: number;
  durationSeconds: number;
  sizeBytes: number;
  width: number;
  height: number;
  fps: number;
  mimeType: string;
  sourceType: ScreenSourceType;
  hasMic: boolean;
  hasWebcam: boolean;
  thumbnailDataUrl: string | null;
  localFilePath?: string | null;
}

export interface StoredRecording extends RecordedVideoMetadata {
  blob: Blob;
}

export interface DashboardStats {
  totalVideos: number;
  totalDurationSeconds: number;
  totalSizeBytes: number;
  latestRecording: RecordedVideoMetadata | null;
}

export interface StorageUsageInfo {
  usedBytes: number;
  browserUsageBytes: number | null;
  quotaBytes: number | null;
  recordingCount: number;
}
