import { streamBlobToElectronDisk } from '../platform/platformBridge';

export interface SaveFilePickerAcceptType {
  description?: string;
  accept: Record<string, string[]>;
}

export interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: SaveFilePickerAcceptType[];
}

export interface FileSystemWritableFileStreamLike {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

export interface FileSystemFileHandleLike {
  name: string;
  createWritable: () => Promise<FileSystemWritableFileStreamLike>;
}

type ShowSaveFilePickerFn = (
  options?: SaveFilePickerOptions
) => Promise<FileSystemFileHandleLike>;

export interface SaveVideoResult {
  status: 'saved-electron' | 'saved-fsa' | 'saved-fallback' | 'cancelled';
  fileName: string;
  filePath?: string | null;
}

export function supportsFileSystemAccessApi(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'showSaveFilePicker' in window &&
    typeof (window as unknown as { showSaveFilePicker?: ShowSaveFilePickerFn })
      .showSaveFilePicker === 'function'
  );
}

function triggerBrowserDownloadFallback(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function saveVideoBlobToDevice(
  blob: Blob,
  suggestedFilename: string,
  electronDefaultDir?: string
): Promise<SaveVideoResult> {
  const safeName = suggestedFilename.endsWith('.webm')
    ? suggestedFilename
    : `${suggestedFilename}.webm`;

  // 1. Electron Windows native save dialog with chunked streaming write
  if (typeof window !== 'undefined' && window.electronAPI) {
    if (typeof window.electronAPI.pickSaveFilePath === 'function') {
      const picked = await window.electronAPI.pickSaveFilePath(
        safeName,
        electronDefaultDir
      );
      if (picked.canceled || !picked.filePath) {
        return { status: 'cancelled', fileName: safeName };
      }
      const saved = await streamBlobToElectronDisk(blob, {
        approvedPath: picked.filePath,
      });
      return {
        status: 'saved-electron',
        fileName: saved?.filePath || picked.filePath,
        filePath: saved?.filePath || picked.filePath,
      };
    }

    if (typeof window.electronAPI.saveRecordingWithDialog === 'function') {
      const arrayBuffer = await blob.arrayBuffer();
      const res = await window.electronAPI.saveRecordingWithDialog(
        safeName,
        arrayBuffer,
        electronDefaultDir
      );
      if (res.canceled) {
        return { status: 'cancelled', fileName: safeName };
      }
      return {
        status: 'saved-electron',
        fileName: res.filePath || safeName,
        filePath: res.filePath,
      };
    }
  }

  // 2. Web File System Access API
  if (supportsFileSystemAccessApi()) {
    const showSaveFilePicker = (
      window as unknown as { showSaveFilePicker: ShowSaveFilePickerFn }
    ).showSaveFilePicker;

    try {
      const handle = await showSaveFilePicker({
        suggestedName: safeName,
        types: [
          {
            description: 'Video WebM',
            accept: { 'video/webm': ['.webm'] },
          },
        ],
      });

      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();

      return {
        status: 'saved-fsa',
        fileName: handle.name || safeName,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return {
          status: 'cancelled',
          fileName: safeName,
        };
      }
    }
  }

  // 3. Standard browser download fallback
  triggerBrowserDownloadFallback(blob, safeName);
  return {
    status: 'saved-fallback',
    fileName: safeName,
  };
}
