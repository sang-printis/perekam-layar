import type { DesktopCaptureSource, RecordedVideoMetadata } from '../types/recorder';

export interface ElectronSaveResult {
  filePath: string;
  sizeBytes: number;
}

export interface ElectronSaveDialogResult {
  canceled: boolean;
  filePath: string | null;
}

export interface ElectronBeginStreamPayload {
  fileName?: string;
  directoryPath?: string;
  approvedPath?: string;
}

export interface ElectronBeginStreamResult {
  streamId: string;
  filePath: string;
}

export interface ElectronAPI {
  platform: 'win32' | 'darwin' | 'linux';
  appVersion: string;
  getDesktopSources: (
    types?: Array<'screen' | 'window'>
  ) => Promise<DesktopCaptureSource[]>;
  setPreferredSourceId: (
    sourceId: string | null,
    includeSystemAudio?: boolean
  ) => Promise<boolean>;
  getDefaultSaveDirectory: () => Promise<string>;
  selectSaveDirectory: () => Promise<string | null>;
  pickSaveFilePath: (
    fileName: string,
    defaultDir?: string
  ) => Promise<ElectronSaveDialogResult>;
  beginWriteStream: (
    payload: ElectronBeginStreamPayload
  ) => Promise<ElectronBeginStreamResult>;
  appendWriteChunk: (streamId: string, chunk: ArrayBuffer) => Promise<number>;
  finishWriteStream: (streamId: string) => Promise<ElectronSaveResult>;
  abortWriteStream: (streamId: string) => Promise<boolean>;
  saveRecordingBuffer: (
    fileName: string,
    arrayBuffer: ArrayBuffer,
    directoryPath: string
  ) => Promise<ElectronSaveResult>;
  saveRecordingWithDialog: (
    fileName: string,
    arrayBuffer: ArrayBuffer,
    defaultDir?: string
  ) => Promise<ElectronSaveDialogResult>;
  openPathInExplorer: (targetPath: string) => Promise<void>;
  onShortcutToggleRecord: (callback: () => void) => () => void;
  onShortcutTogglePause: (callback: () => void) => () => void;
  onMenuOpenSettings: (callback: () => void) => () => void;
  onSaveDirectoryChanged: (callback: (dir: string) => void) => () => void;
  listDesktopRecordings?: (directoryPath: string) => Promise<RecordedVideoMetadata[]>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
