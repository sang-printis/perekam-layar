import type {
  RecordedVideoMetadata,
  StorageUsageInfo,
  StoredRecording,
} from '../types/recorder';

const DB_NAME = 'layarku_recorder_db';
const DB_VERSION = 2;
const LEGACY_STORE_NAME = 'recordings';
const META_STORE_NAME = 'recordings_meta';
const BLOB_STORE_NAME = 'recordings_blobs';

interface StoredBlobEntry {
  id: string;
  blob: Blob;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak didukung pada browser ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;

      if (!db.objectStoreNames.contains(META_STORE_NAME)) {
        const metaStore = db.createObjectStore(META_STORE_NAME, { keyPath: 'id' });
        metaStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(BLOB_STORE_NAME)) {
        db.createObjectStore(BLOB_STORE_NAME, { keyPath: 'id' });
      }

      // Migrate v1 single store records into split meta + blob stores
      if (
        event.oldVersion < 2 &&
        db.objectStoreNames.contains(LEGACY_STORE_NAME) &&
        tx
      ) {
        const legacyStore = tx.objectStore(LEGACY_STORE_NAME);
        const metaStore = tx.objectStore(META_STORE_NAME);
        const blobStore = tx.objectStore(BLOB_STORE_NAME);

        const cursorReq = legacyStore.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) {
            db.deleteObjectStore(LEGACY_STORE_NAME);
            return;
          }
          const value = cursor.value as StoredRecording;
          const { blob, ...metadata } = value;
          metaStore.put(metadata);
          if (blob) {
            blobStore.put({ id: value.id, blob });
          }
          cursor.continue();
        };
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Gagal membuka penyimpanan lokal.'));
  });
}

export async function saveRecordingToDb(
  recording: StoredRecording
): Promise<RecordedVideoMetadata> {
  const db = await openDatabase();
  const { blob, ...metadata } = recording;

  return new Promise((resolve, reject) => {
    const tx = db.transaction([META_STORE_NAME, BLOB_STORE_NAME], 'readwrite');
    tx.objectStore(META_STORE_NAME).put(metadata);
    tx.objectStore(BLOB_STORE_NAME).put({ id: recording.id, blob });

    tx.oncomplete = () => {
      db.close();
      resolve(metadata);
    };

    tx.onerror = () => {
      db.close();
      reject(
        tx.error ?? new Error('Gagal menyimpan rekaman ke penyimpanan lokal.')
      );
    };
  });
}

export async function listRecordingsMetadata(): Promise<RecordedVideoMetadata[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE_NAME, 'readonly');
    const store = tx.objectStore(META_STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      db.close();
      const items = (request.result as RecordedVideoMetadata[]) ?? [];
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };

    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Gagal membaca daftar metadata rekaman.'));
    };
  });
}

export async function getRecordingBlobById(id: string): Promise<Blob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE_NAME, 'readonly');
    const store = tx.objectStore(BLOB_STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      db.close();
      const entry = request.result as StoredBlobEntry | undefined;
      resolve(entry?.blob ?? null);
    };

    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Gagal memuat berkas video dari penyimpanan lokal.'));
    };
  });
}

export async function getRecordingById(
  id: string
): Promise<StoredRecording | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([META_STORE_NAME, BLOB_STORE_NAME], 'readonly');
    const metaReq = tx.objectStore(META_STORE_NAME).get(id);
    const blobReq = tx.objectStore(BLOB_STORE_NAME).get(id);

    let meta: RecordedVideoMetadata | undefined;
    let blobEntry: StoredBlobEntry | undefined;

    metaReq.onsuccess = () => {
      meta = metaReq.result as RecordedVideoMetadata | undefined;
    };
    blobReq.onsuccess = () => {
      blobEntry = blobReq.result as StoredBlobEntry | undefined;
    };

    tx.oncomplete = () => {
      db.close();
      if (!meta || !blobEntry?.blob) {
        resolve(null);
        return;
      }
      resolve({ ...meta, blob: blobEntry.blob });
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Gagal memuat video rekaman.'));
    };
  });
}

export async function renameRecordingInDb(
  id: string,
  newTitle: string
): Promise<void> {
  const trimmed = newTitle.trim();
  if (!trimmed) return;

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE_NAME, 'readwrite');
    const store = tx.objectStore(META_STORE_NAME);
    const getReq = store.get(id);

    getReq.onsuccess = () => {
      const existing = getReq.result as RecordedVideoMetadata | undefined;
      if (!existing) {
        reject(new Error('Rekaman tidak ditemukan.'));
        return;
      }
      store.put({ ...existing, title: trimmed });
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Gagal mengubah judul rekaman.'));
    };
  });
}

export async function deleteRecordingFromDb(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([META_STORE_NAME, BLOB_STORE_NAME], 'readwrite');
    tx.objectStore(META_STORE_NAME).delete(id);
    tx.objectStore(BLOB_STORE_NAME).delete(id);

    tx.oncomplete = () => {
      db.close();
      resolve();
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Gagal menghapus rekaman.'));
    };
  });
}

export async function clearAllRecordingsFromDb(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([META_STORE_NAME, BLOB_STORE_NAME], 'readwrite');
    tx.objectStore(META_STORE_NAME).clear();
    tx.objectStore(BLOB_STORE_NAME).clear();

    tx.oncomplete = () => {
      db.close();
      resolve();
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Gagal mengosongkan penyimpanan lokal.'));
    };
  });
}

export async function getStorageUsageInfo(): Promise<StorageUsageInfo> {
  const recordings = await listRecordingsMetadata();
  const usedByRecordings = recordings.reduce((acc, item) => acc + item.sizeBytes, 0);

  let quotaBytes: number | null = null;
  let browserUsageBytes: number | null = null;

  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      quotaBytes = estimate.quota ?? null;
      browserUsageBytes = estimate.usage ?? null;
    } catch {
      quotaBytes = null;
      browserUsageBytes = null;
    }
  }

  return {
    usedBytes: usedByRecordings,
    browserUsageBytes,
    quotaBytes,
    recordingCount: recordings.length,
  };
}
