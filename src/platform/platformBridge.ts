import './electronTypes';
import type { DesktopCaptureSource } from '../types/recorder';

export type RuntimeEnvironment = 'web' | 'electron';

export interface PlatformCapabilities {
  runtime: RuntimeEnvironment;
  platformLabel: string;
  supportsDisplayMedia: boolean;
  supportsMediaRecorder: boolean;
  supportsIndexedDB: boolean;
  supportsNativeFolderPicker: boolean;
  electronVersion: string | null;
}

const STREAM_CHUNK_BYTES = 4 * 1024 * 1024; // 4 MB per IPC slice

export function getRuntimeEnvironment(): RuntimeEnvironment {
  if (typeof window !== 'undefined' && window.electronAPI) {
    return 'electron';
  }
  return 'web';
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const runtime = getRuntimeEnvironment();
  const hasNavigator = typeof navigator !== 'undefined';

  return {
    runtime,
    platformLabel:
      runtime === 'electron'
        ? `Windows Desktop (${window.electronAPI?.platform ?? 'win32'})`
        : 'Web Application (Browser)',
    supportsDisplayMedia:
      runtime === 'electron' ||
      (hasNavigator &&
        typeof navigator.mediaDevices?.getDisplayMedia === 'function'),
    supportsMediaRecorder: typeof window !== 'undefined' && 'MediaRecorder' in window,
    supportsIndexedDB: typeof window !== 'undefined' && 'indexedDB' in window,
    supportsNativeFolderPicker: runtime === 'electron',
    electronVersion: window.electronAPI?.appVersion ?? null,
  };
}

export async function fetchElectronDesktopSources(
  types?: Array<'screen' | 'window'>
): Promise<DesktopCaptureSource[]> {
  if (window.electronAPI) {
    return window.electronAPI.getDesktopSources(types);
  }
  return [];
}

export async function setElectronPreferredSource(
  sourceId: string | null,
  includeSystemAudio = true
): Promise<void> {
  if (window.electronAPI?.setPreferredSourceId) {
    await window.electronAPI.setPreferredSourceId(sourceId, includeSystemAudio);
  }
}

export async function getElectronDefaultDirectory(): Promise<string | null> {
  if (window.electronAPI?.getDefaultSaveDirectory) {
    return window.electronAPI.getDefaultSaveDirectory();
  }
  return null;
}

export async function pickSaveDirectory(currentPath: string): Promise<string | null> {
  if (window.electronAPI) {
    return window.electronAPI.selectSaveDirectory();
  }
  return currentPath;
}

export async function streamBlobToElectronDisk(
  blob: Blob,
  beginPayload: { fileName?: string; directoryPath?: string; approvedPath?: string }
): Promise<{ filePath: string; sizeBytes: number } | null> {
  const api = window.electronAPI;
  if (!api) return null;

  if (
    typeof api.beginWriteStream === 'function' &&
    typeof api.appendWriteChunk === 'function' &&
    typeof api.finishWriteStream === 'function'
  ) {
    const { streamId } = await api.beginWriteStream(beginPayload);
    try {
      for (let offset = 0; offset < blob.size; offset += STREAM_CHUNK_BYTES) {
        const end = Math.min(blob.size, offset + STREAM_CHUNK_BYTES);
        const chunkBuffer = await blob.slice(offset, end).arrayBuffer();
        await api.appendWriteChunk(streamId, chunkBuffer);
      }
      return await api.finishWriteStream(streamId);
    } catch (err) {
      await api.abortWriteStream?.(streamId).catch(() => {});
      throw err;
    }
  }

  if (api.saveRecordingBuffer && beginPayload.fileName && beginPayload.directoryPath) {
    const arrayBuffer = await blob.arrayBuffer();
    return api.saveRecordingBuffer(
      beginPayload.fileName,
      arrayBuffer,
      beginPayload.directoryPath
    );
  }

  return null;
}

export async function saveDesktopRecordingBuffer(
  fileName: string,
  blob: Blob,
  directoryPath: string
): Promise<{ filePath: string; sizeBytes: number } | null> {
  return streamBlobToElectronDisk(blob, { fileName, directoryPath });
}

export async function openDesktopPath(
  targetPath: string
): Promise<{ ok: boolean; error?: string }> {
  if (!window.electronAPI?.openPathInExplorer) {
    return { ok: false, error: 'Fitur Explorer hanya tersedia pada versi Desktop.' };
  }
  try {
    await window.electronAPI.openPathInExplorer(targetPath);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Berkas atau folder tidak dapat dibuka di Explorer.',
    };
  }
}
