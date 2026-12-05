import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  saveVideoBlobToDevice,
  type SaveVideoResult,
} from '../services/fileExportService';
import {
  clearAllRecordingsFromDb,
  deleteRecordingFromDb,
  getRecordingBlobById,
  getRecordingById,
  getStorageUsageInfo,
  listRecordingsMetadata,
  renameRecordingInDb,
  saveRecordingToDb,
} from '../services/indexedDb';
import type {
  DashboardStats,
  RecordedVideoMetadata,
  StorageUsageInfo,
  StoredRecording,
} from '../types/recorder';

export function useVideoGallery() {
  const [recordings, setRecordings] = useState<RecordedVideoMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageUsageInfo>({
    usedBytes: 0,
    browserUsageBytes: null,
    quotaBytes: null,
    recordingCount: 0,
  });

  const refreshRecordings = useCallback(async () => {
    setIsLoading(true);
    try {
      const [items, usage] = await Promise.all([
        listRecordingsMetadata(),
        getStorageUsageInfo(),
      ]);
      setRecordings(items);
      setStorageInfo(usage);
      setStorageError(null);
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : 'Gagal memuat daftar rekaman.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshRecordings();
  }, [refreshRecordings]);

  const addRecording = useCallback(
    async (recording: StoredRecording): Promise<RecordedVideoMetadata> => {
      const saved = await saveRecordingToDb(recording);
      await refreshRecordings();
      return saved;
    },
    [refreshRecordings]
  );

  const renameRecording = useCallback(async (id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    await renameRecordingInDb(id, trimmed);
    setRecordings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, title: trimmed } : item))
    );
  }, []);

  const removeRecording = useCallback(
    async (id: string) => {
      await deleteRecordingFromDb(id);
      await refreshRecordings();
    },
    [refreshRecordings]
  );

  const clearAllRecordings = useCallback(async () => {
    await clearAllRecordingsFromDb();
    await refreshRecordings();
  }, [refreshRecordings]);

  const loadRecordingBlob = useCallback(async (id: string) => {
    return getRecordingById(id);
  }, []);

  const downloadRecording = useCallback(
    async (
      id: string,
      desktopSaveDirectory?: string
    ): Promise<SaveVideoResult | null> => {
      const meta = recordings.find((item) => item.id === id);
      const blob = await getRecordingBlobById(id);
      if (!blob) return null;

      const createdAt = meta?.createdAt ?? Date.now();
      const rawTitle = meta?.title ?? 'layarku-recorder';
      const safeTitle = rawTitle
        .replace(/[^a-zA-Z0-9-_\s.]/g, '')
        .trim()
        .replace(/\s+/g, '-');

      const d = new Date(createdAt);
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
      const filename = `${safeTitle ? `${safeTitle}_${stamp}` : `layarku-recorder-${stamp}`}.webm`;

      return saveVideoBlobToDevice(blob, filename, desktopSaveDirectory);
    },
    [recordings]
  );

  const stats: DashboardStats = useMemo(() => {
    const totalVideos = recordings.length;
    const totalDurationSeconds = recordings.reduce(
      (sum, item) => sum + item.durationSeconds,
      0
    );
    const totalSizeBytes = recordings.reduce(
      (sum, item) => sum + item.sizeBytes,
      0
    );
    const latestRecording = recordings[0] ?? null;

    return {
      totalVideos,
      totalDurationSeconds,
      totalSizeBytes,
      latestRecording,
    };
  }, [recordings]);

  return {
    recordings,
    stats,
    storageInfo,
    isLoading,
    storageError,
    refreshRecordings,
    addRecording,
    renameRecording,
    removeRecording,
    clearAllRecordings,
    loadRecordingBlob,
    downloadRecording,
  };
}
