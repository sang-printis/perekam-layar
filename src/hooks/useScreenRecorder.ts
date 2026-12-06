import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getRuntimeEnvironment,
  saveDesktopRecordingBuffer,
  setElectronPreferredSource,
} from '../platform/platformBridge';
import { saveVideoBlobToDevice } from '../services/fileExportService';
import { getRecordingBlobById } from '../services/indexedDb';
import {
  generateThumbnailFromBlob,
  getResolutionDimensions,
  resolveSupportedMimeType,
} from '../services/mediaCapabilities';
import {
  generateDefaultTitle,
  generateTimestampFilename,
} from '../utils/formatters';
import type {
  LatestRecordingPreview,
  RecorderConfig,
  RecorderSettings,
  RecordingState,
  StoredRecording,
} from '../types/recorder';

interface UseScreenRecorderParams {
  config: RecorderConfig;
  settings: RecorderSettings;
  webcamStream: MediaStream | null;
  onRecordingSaved: (recording: StoredRecording) => Promise<unknown>;
}

interface VideoFrameLike {
  displayWidth?: number;
  displayHeight?: number;
  codedWidth?: number;
  codedHeight?: number;
  close: () => void;
}

interface MediaStreamTrackProcessorLike {
  readable: ReadableStream<VideoFrameLike>;
}

type MediaStreamTrackProcessorConstructor = new (init: {
  track: MediaStreamTrack;
}) => MediaStreamTrackProcessorLike;

async function waitForVideoReady(
  video: HTMLVideoElement,
  timeoutMs = 2000
): Promise<void> {
  if (video.readyState >= 2 && video.videoWidth > 0) {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('loadeddata', done);
      video.removeEventListener('canplay', done);
      window.clearTimeout(timer);
      resolve();
    };

    const timer = window.setTimeout(done, timeoutMs);
    video.addEventListener('loadeddata', done);
    video.addEventListener('canplay', done);
  });
}

function drawCoverSource(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  vw: number,
  vh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  if (!vw || !vh) return;

  const targetRatio = dw / dh;
  const sourceRatio = vw / vh;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (sourceRatio > targetRatio) {
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
  } else if (sourceRatio < targetRatio) {
    sh = vw / targetRatio;
    sy = (vh - sh) / 2;
  }

  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawContainSource(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  vw: number,
  vh: number,
  canvasWidth: number,
  canvasHeight: number
) {
  if (!vw || !vh) return;

  const scale = Math.min(canvasWidth / vw, canvasHeight / vh);
  const dw = Math.round(vw * scale);
  const dh = Math.round(vh * scale);
  const dx = Math.round((canvasWidth - dw) / 2);
  const dy = Math.round((canvasHeight - dh) / 2);

  ctx.fillStyle = '#08090C';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(source, 0, 0, vw, vh, dx, dy, dw, dh);
}

function resolveCanvasDimensions(
  sourceWidth: number,
  sourceHeight: number,
  targetMaxWidth?: number,
  targetMaxHeight?: number
): { width: number; height: number } {
  const sw = sourceWidth > 0 ? sourceWidth : targetMaxWidth || 1280;
  const sh = sourceHeight > 0 ? sourceHeight : targetMaxHeight || 720;

  if (!targetMaxWidth || !targetMaxHeight) {
    return {
      width: sw % 2 === 0 ? sw : sw + 1,
      height: sh % 2 === 0 ? sh : sh + 1,
    };
  }

  const scale = Math.min(1, targetMaxWidth / sw, targetMaxHeight / sh);
  const scaledW = Math.max(2, Math.round((sw * scale) / 2) * 2);
  const scaledH = Math.max(2, Math.round((sh * scale) / 2) * 2);
  return { width: scaledW, height: scaledH };
}

function createCompositeTicker(
  intervalMs: number,
  onTick: () => void
): () => void {
  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const code = `const t = setInterval(() => postMessage(0), ${intervalMs}); self.onmessage = () => clearInterval(t);`;
      const workerBlob = new Blob([code], { type: 'application/javascript' });
      const workerUrl = URL.createObjectURL(workerBlob);
      const worker = new Worker(workerUrl);
      worker.onmessage = onTick;
      return () => {
        worker.postMessage('stop');
        worker.terminate();
        URL.revokeObjectURL(workerUrl);
      };
    } catch {
      // Fallback below if CSP/environment disallows Blob Worker
    }
  }
  const timerId = window.setInterval(onTick, intervalMs);
  return () => window.clearInterval(timerId);
}

function createHiddenCompositorHost(): HTMLDivElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.001;pointer-events:none;z-index:-1;overflow:hidden;';
  document.body.appendChild(host);
  return host;
}

function isDisplayCaptureDisallowedByPolicy(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  try {
    const doc = document as Document & {
      permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
      featurePolicy?: { allowsFeature?: (feature: string) => boolean };
    };
    if (typeof doc.permissionsPolicy?.allowsFeature === 'function') {
      return !doc.permissionsPolicy.allowsFeature('display-capture');
    }
    if (typeof doc.featurePolicy?.allowsFeature === 'function') {
      return !doc.featurePolicy.allowsFeature('display-capture');
    }
  } catch {
    // Ignore policy inspection errors
  }
  return false;
}

export function useScreenRecorder({
  config,
  settings,
  webcamStream,
  onRecordingSaved,
}: UseScreenRecorderParams) {
  const [state, setState] = useState<RecordingState>('idle');
  const [countdownValue, setCountdownValue] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [screenPreviewStream, setScreenPreviewStream] = useState<MediaStream | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [latestPreview, setLatestPreview] = useState<LatestRecordingPreview | null>(null);
  const [displayCaptureBlockedInIframe, setDisplayCaptureBlockedInIframe] = useState<boolean>(
    () => getRuntimeEnvironment() === 'web' && isDisplayCaptureDisallowedByPolicy()
  );

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // All recording-owned MediaStreams & resources to stop cleanly on finish/cancel
  const displayStreamRef = useRef<MediaStream | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const micCaptureStreamRef = useRef<MediaStream | null>(null);
  const webcamCaptureStreamRef = useRef<MediaStream | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const finalStreamRef = useRef<MediaStream | null>(null);
  const mixAudioContextRef = useRef<AudioContext | null>(null);
  const compositorCleanupRef = useRef<(() => void) | null>(null);

  const timerIntervalRef = useRef<number | null>(null);
  const countdownTimeoutRef = useRef<number | null>(null);

  const accumulatedMsRef = useRef<number>(0);
  const segmentStartMsRef = useRef<number | null>(null);
  const stateRef = useRef<RecordingState>('idle');
  const stoppedByBrowserControlRef = useRef<boolean>(false);

  const recordingConfigSnapshotRef = useRef<RecorderConfig>(config);
  const recordingSettingsSnapshotRef = useRef<RecorderSettings>(settings);
  const actuallyRecordedWebcamRef = useRef<boolean>(false);
  const actuallyRecordedMicRef = useRef<boolean>(false);
  const isCancellingRef = useRef<boolean>(false);
  const latestPreviewUrlRef = useRef<string | null>(null);
  const unsavedPreviewBlobRef = useRef<Blob | null>(null);

  const setRecordingState = useCallback((next: RecordingState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const syncElapsedSeconds = useCallback(() => {
    const runningDelta =
      segmentStartMsRef.current !== null ? Date.now() - segmentStartMsRef.current : 0;
    const totalSeconds = Math.floor((accumulatedMsRef.current + runningDelta) / 1000);
    setElapsedSeconds(totalSeconds);
    return totalSeconds;
  }, []);

  const pauseTimer = useCallback(() => {
    if (segmentStartMsRef.current !== null) {
      accumulatedMsRef.current += Date.now() - segmentStartMsRef.current;
      segmentStartMsRef.current = null;
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    syncElapsedSeconds();
  }, [syncElapsedSeconds]);

  const startTimer = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
    }
    segmentStartMsRef.current = Date.now();
    syncElapsedSeconds();
    timerIntervalRef.current = window.setInterval(() => {
      syncElapsedSeconds();
    }, 200);
  }, [syncElapsedSeconds]);

  const resetTimer = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = null;
    setElapsedSeconds(0);
  }, []);

  const stopStreamTracks = (stream: MediaStream | null) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
  };

  const cleanupStreams = useCallback(() => {
    pauseTimer();

    if (countdownTimeoutRef.current !== null) {
      window.clearTimeout(countdownTimeoutRef.current);
      countdownTimeoutRef.current = null;
    }

    if (compositorCleanupRef.current) {
      try {
        compositorCleanupRef.current();
      } catch {
        // Ignore compositor cleanup errors
      }
      compositorCleanupRef.current = null;
    }

    stopStreamTracks(finalStreamRef.current);
    finalStreamRef.current = null;

    stopStreamTracks(canvasStreamRef.current);
    canvasStreamRef.current = null;

    if (previewStreamRef.current && previewStreamRef.current !== displayStreamRef.current) {
      stopStreamTracks(previewStreamRef.current);
    }
    previewStreamRef.current = null;

    stopStreamTracks(displayStreamRef.current);
    displayStreamRef.current = null;

    stopStreamTracks(micCaptureStreamRef.current);
    micCaptureStreamRef.current = null;

    stopStreamTracks(webcamCaptureStreamRef.current);
    webcamCaptureStreamRef.current = null;

    if (mixAudioContextRef.current) {
      mixAudioContextRef.current.close().catch(() => {});
      mixAudioContextRef.current = null;
    }

    setScreenPreviewStream(null);
  }, [pauseTimer]);

  const revokeLatestPreview = useCallback(() => {
    if (latestPreviewUrlRef.current) {
      URL.revokeObjectURL(latestPreviewUrlRef.current);
      latestPreviewUrlRef.current = null;
    }
    unsavedPreviewBlobRef.current = null;
    setLatestPreview(null);
  }, []);

  useEffect(() => {
    return () => {
      cleanupStreams();
      if (latestPreviewUrlRef.current) {
        URL.revokeObjectURL(latestPreviewUrlRef.current);
      }
      unsavedPreviewBlobRef.current = null;
    };
  }, [cleanupStreams]);

  const triggerDownload = useCallback((blob: Blob, filename: string) => {
    void saveVideoBlobToDevice(blob, filename);
  }, []);

  const finalizeRecording = useCallback(
    async (mimeType: string) => {
      if (isCancellingRef.current) {
        isCancellingRef.current = false;
        cleanupStreams();
        chunksRef.current = [];
        resetTimer();
        setRecordingState('idle');
        return;
      }

      const finalDurationSeconds = Math.max(
        1,
        Math.round(
          (accumulatedMsRef.current +
            (segmentStartMsRef.current !== null
              ? Date.now() - segmentStartMsRef.current
              : 0)) /
            1000
        )
      );

      setRecordingState('saving');
      const snapshotConfig = recordingConfigSnapshotRef.current;
      const snapshotSettings = recordingSettingsSnapshotRef.current;

      const resolvedType = mimeType || 'video/webm';
      const blob = new Blob(chunksRef.current, { type: resolvedType });
      chunksRef.current = [];
      cleanupStreams();

      if (blob.size === 0) {
        setErrorMessage(
          'Perekaman gagal menghasilkan data video (berkas kosong 0 byte). Silakan coba ulangi perekaman.'
        );
        resetTimer();
        setRecordingState('idle');
        return;
      }

      const createdAt = Date.now();
      const title = generateDefaultTitle(snapshotConfig.sourceType);
      const filename = generateTimestampFilename(createdAt);

      let width = 1280;
      let height = 720;
      let thumbnailDataUrl: string | null = null;

      try {
        const meta = await generateThumbnailFromBlob(blob);
        width = meta.width;
        height = meta.height;
        thumbnailDataUrl = meta.thumbnailDataUrl;
      } catch {
        // Proceed even if thumbnail generation fails
      }

      let localFilePath: string | null = null;
      if (getRuntimeEnvironment() === 'electron') {
        try {
          const savedDisk = await saveDesktopRecordingBuffer(
            filename,
            blob,
            snapshotSettings.desktopSaveDirectory
          );
          if (savedDisk) {
            localFilePath = savedDisk.filePath;
          }
        } catch (err) {
          const reason =
            err instanceof Error ? err.message : 'Gagal menulis file ke folder Windows.';
          setErrorMessage(
            `Gagal menyimpan file ke folder lokal (${reason}). Video tetap tersedia pada pratinjau untuk disimpan manual.`
          );
        }
      }

      const id = `rec_${createdAt}_${Math.random().toString(36).slice(2, 7)}`;
      const record: StoredRecording = {
        id,
        title,
        createdAt,
        durationSeconds: finalDurationSeconds,
        sizeBytes: blob.size,
        width,
        height,
        fps: snapshotSettings.fps,
        mimeType: blob.type || resolvedType,
        sourceType: snapshotConfig.sourceType,
        hasMic: actuallyRecordedMicRef.current,
        hasWebcam: actuallyRecordedWebcamRef.current,
        thumbnailDataUrl,
        localFilePath,
        blob,
      };

      let savedToGallery = true;
      try {
        await onRecordingSaved(record);
        setLastSavedId(id);
        unsavedPreviewBlobRef.current = null;
      } catch (err) {
        savedToGallery = false;
        unsavedPreviewBlobRef.current = blob;
        const reason =
          err instanceof Error ? err.message : 'Penyimpanan lokal penuh atau tidak tersedia.';
        setErrorMessage(
          `Gagal menyimpan ke Galeri Video (${reason}). Video tetap tersedia pada pratinjau di bawah untuk diunduh langsung.`
        );
      }

      if (latestPreviewUrlRef.current) {
        URL.revokeObjectURL(latestPreviewUrlRef.current);
      }
      const objectUrl = URL.createObjectURL(blob);
      latestPreviewUrlRef.current = objectUrl;

      setLatestPreview({
        id: savedToGallery ? id : null,
        title,
        filename,
        objectUrl,
        durationSeconds: finalDurationSeconds,
        sizeBytes: blob.size,
        width,
        height,
        fps: snapshotSettings.fps,
        mimeType: blob.type || resolvedType,
        createdAt,
        savedToGallery,
        localFilePath,
      });

      if (stoppedByBrowserControlRef.current) {
        setStatusNotice(
          'Berbagi layar dihentikan melalui kontrol browser. Hasil rekaman telah disimpan dan siap diputar atau diunduh.'
        );
        stoppedByBrowserControlRef.current = false;
      } else if (localFilePath) {
        setStatusNotice(`Video disimpan ke folder lokal: ${localFilePath}`);
      }

      if (snapshotSettings.autoDownloadOnStop && getRuntimeEnvironment() === 'web') {
        triggerDownload(blob, filename);
      }

      resetTimer();
      setRecordingState('idle');
    },
    [
      cleanupStreams,
      onRecordingSaved,
      resetTimer,
      setRecordingState,
      triggerDownload,
    ]
  );

  const executeStartRecording = useCallback(async (overrideDesktopSourceId?: string) => {
    if (stateRef.current !== 'idle') return;

    setErrorMessage(null);
    setStatusNotice(null);
    setLastSavedId(null);
    isCancellingRef.current = false;
    stoppedByBrowserControlRef.current = false;
    actuallyRecordedWebcamRef.current = false;
    actuallyRecordedMicRef.current = false;

    const runtime = getRuntimeEnvironment();

    if (
      typeof navigator === 'undefined' ||
      typeof window === 'undefined' ||
      !('MediaRecorder' in window) ||
      (runtime === 'web' && !navigator.mediaDevices?.getDisplayMedia)
    ) {
      setErrorMessage(
        'Browser Anda tidak mendukung API perekaman layar (getDisplayMedia / MediaRecorder). Gunakan Chrome, Edge, atau Firefox versi terbaru.'
      );
      return;
    }

    const initialMimeCheck = resolveSupportedMimeType(settings.preferredMimeType, true);
    if (!initialMimeCheck) {
      setErrorMessage(
        'Browser tidak mendukung format perekaman WebM (MediaRecorder.isTypeSupported mengembalikan false).'
      );
      return;
    }

    recordingConfigSnapshotRef.current = config;
    recordingSettingsSnapshotRef.current = settings;

    const { width, height } = getResolutionDimensions(settings.resolution);
    const displaySurfaceHint =
      config.sourceType === 'screen'
        ? 'monitor'
        : config.sourceType === 'window'
          ? 'window'
          : 'browser';

    let displayStream: MediaStream;
    try {
      const desktopSourceId = overrideDesktopSourceId ?? config.selectedDesktopSourceId;
      if (runtime === 'electron' && desktopSourceId) {
        await setElectronPreferredSource(desktopSourceId, config.includeSystemAudio);

        const mandatoryVideo: Record<string, unknown> = {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: desktopSourceId,
          maxFrameRate: settings.fps,
        };
        if (width && height) {
          mandatoryVideo.maxWidth = width;
          mandatoryVideo.maxHeight = height;
        }

        // Prefer official Electron displayMedia handler (WASAPI loopback audio on Windows)
        let capturedViaDisplayMedia: MediaStream | null = null;
        if (typeof navigator.mediaDevices?.getDisplayMedia === 'function') {
          try {
            const videoConstraints: MediaTrackConstraints = {
              frameRate: { ideal: settings.fps, max: settings.fps },
            };
            if (width && height) {
              videoConstraints.width = { ideal: width };
              videoConstraints.height = { ideal: height };
            }
            capturedViaDisplayMedia = await navigator.mediaDevices.getDisplayMedia({
              video: videoConstraints,
              audio: config.includeSystemAudio,
            });
          } catch {
            capturedViaDisplayMedia = null;
          }
        }

        if (capturedViaDisplayMedia) {
          displayStream = capturedViaDisplayMedia;
        } else {
          try {
            displayStream = await navigator.mediaDevices.getUserMedia({
              audio: config.includeSystemAudio
                ? ({
                    mandatory: {
                      chromeMediaSource: 'desktop',
                    },
                  } as unknown as MediaTrackConstraints)
                : false,
              video: {
                mandatory: mandatoryVideo,
              } as unknown as MediaTrackConstraints,
            });
          } catch {
            // Retry without desktop loopback audio if a specific window/OS driver rejects system audio
            displayStream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: {
                mandatory: mandatoryVideo,
              } as unknown as MediaTrackConstraints,
            });
          }
        }
      } else {
        const videoConstraints: MediaTrackConstraints & { displaySurface?: string } = {
          frameRate: { ideal: settings.fps, max: settings.fps },
          displaySurface: displaySurfaceHint,
        };
        if (width && height) {
          videoConstraints.width = { ideal: width };
          videoConstraints.height = { ideal: height };
        }

        displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: videoConstraints,
          audio: config.includeSystemAudio,
        });
      }
    } catch (err) {
      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          const policyBlocked =
            isDisplayCaptureDisallowedByPolicy() ||
            /permissions?\s*policy|feature\s*policy|disallowed/i.test(err.message || '');
          if (policyBlocked && runtime === 'web') {
            setDisplayCaptureBlockedInIframe(true);
            setErrorMessage(
              'Perekaman layar diblokir oleh batasan iframe Preview (Permissions-Policy: display-capture). Buka aplikasi ini di tab browser baru untuk merekam layar.'
            );
          } else {
            setErrorMessage(
              'Izin perekaman layar ditolak atau jendela pemilihan sumber dibatalkan oleh pengguna.'
            );
          }
        } else if (err.name === 'NotFoundError') {
          setErrorMessage('Tidak ditemukan sumber layar atau jendela yang dapat direkam.');
        } else if (err.name === 'NotSupportedError' || err.name === 'TypeError') {
          setErrorMessage('Browser atau konteks halaman ini tidak mengizinkan tangkapan layar.');
        } else if (err.name === 'AbortError') {
          setErrorMessage('Proses pemilihan sumber layar dibatalkan.');
        } else {
          setErrorMessage(`Gagal mengakses sumber layar (${err.message || err.name}).`);
        }
      } else {
        setErrorMessage('Gagal mengakses sumber layar. Pastikan izin browser aktif.');
      }
      return;
    }

    const mainVideoTrack = displayStream.getVideoTracks()[0];
    if (!mainVideoTrack || mainVideoTrack.readyState === 'ended') {
      stopStreamTracks(displayStream);
      setErrorMessage('Sumber layar terputus sebelum perekaman dimulai.');
      return;
    }

    if ('contentHint' in mainVideoTrack) {
      try {
        mainVideoTrack.contentHint = 'motion';
      } catch {
        // Ignore if browser marks contentHint read-only
      }
    }

    displayStreamRef.current = displayStream;

    // Isolate UI preview track via clone() so mounting/unmounting <video> never interrupts recording
    let previewStream = displayStream;
    try {
      const clonedPreviewTrack = mainVideoTrack.clone();
      previewStream = new MediaStream([clonedPreviewTrack]);
    } catch {
      previewStream = displayStream;
    }
    previewStreamRef.current = previewStream;
    setScreenPreviewStream(previewStream);

    const notices: string[] = [];

    // Inspect actually received system audio tracks (never assume browser provides system audio)
    const systemAudioTracks = displayStream
      .getAudioTracks()
      .filter((t) => t.readyState === 'live');
    if (config.includeSystemAudio && systemAudioTracks.length === 0) {
      notices.push(
        'Audio sistem tidak diterima dari sumber yang dipilih (tidak didukung browser/OS atau opsi audio belum dicentang saat memilih layar).'
      );
    }

    // Acquire microphone stream if enabled
    let micStream: MediaStream | null = null;
    if (config.micEnabled) {
      try {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: config.selectedMicId
              ? {
                  deviceId: { exact: config.selectedMicId },
                  echoCancellation: true,
                  noiseSuppression: true,
                }
              : { echoCancellation: true, noiseSuppression: true },
          });
        } catch (exactErr) {
          const isStaleMic =
            Boolean(config.selectedMicId) &&
            exactErr instanceof DOMException &&
            (exactErr.name === 'OverconstrainedError' ||
              exactErr.name === 'NotFoundError');
          if (!isStaleMic) throw exactErr;
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        }
        micCaptureStreamRef.current = micStream;
      } catch (err) {
        const denied =
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
        notices.push(
          denied
            ? 'Izin mikrofon ditolak browser; perekaman dilanjutkan tanpa suara mikrofon.'
            : 'Mikrofon tidak dapat diakses; perekaman dilanjutkan tanpa suara mikrofon.'
        );
      }
    }

    const micAudioTracks = micStream
      ? micStream.getAudioTracks().filter((t) => t.readyState === 'live')
      : [];
    actuallyRecordedMicRef.current = micAudioTracks.length > 0;

    // Combine audio tracks cleanly without duplicating tracks
    const finalAudioTracks: MediaStreamTrack[] = [];

    if (systemAudioTracks.length > 0 && micAudioTracks.length > 0) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        mixAudioContextRef.current = audioCtx;
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        audioCtx.onstatechange = () => {
          if (
            audioCtx.state === 'suspended' &&
            stateRef.current !== 'idle' &&
            !isCancellingRef.current
          ) {
            void audioCtx.resume().catch(() => {});
          }
        };

        const destination = audioCtx.createMediaStreamDestination();

        const sysGain = audioCtx.createGain();
        sysGain.gain.value = 1.0;
        const micGain = audioCtx.createGain();
        micGain.gain.value = 1.0;

        // Keep-alive zero-gain oscillator so MediaStreamAudioDestinationNode outputs steady clock frames
        const keepAliveOsc = audioCtx.createOscillator();
        const keepAliveGain = audioCtx.createGain();
        keepAliveGain.gain.value = 0;
        keepAliveOsc.connect(keepAliveGain).connect(destination);
        keepAliveOsc.start();

        const sysSource = audioCtx.createMediaStreamSource(
          new MediaStream([systemAudioTracks[0]])
        );
        const micSource = audioCtx.createMediaStreamSource(
          new MediaStream([micAudioTracks[0]])
        );

        // Route ONLY to MediaStreamAudioDestinationNode (never to audioCtx.destination)
        sysSource.connect(sysGain).connect(destination);
        micSource.connect(micGain).connect(destination);

        const mixedTrack = destination.stream.getAudioTracks()[0];
        if (mixedTrack) {
          finalAudioTracks.push(mixedTrack);
        }
      } catch {
        // Safe fallback: pick microphone track if Web Audio mixing fails, avoiding duplicate tracks
        finalAudioTracks.push(micAudioTracks[0]);
        notices.push(
          'Penggabungan Web Audio gagal; hanya audio mikrofon yang direkam.'
        );
      }
    } else if (systemAudioTracks.length > 0) {
      finalAudioTracks.push(systemAudioTracks[0]);
    } else if (micAudioTracks.length > 0) {
      finalAudioTracks.push(micAudioTracks[0]);
    }

    // Acquire or clone webcam stream for recording if enabled
    let activeWebcamStreamForRecording: MediaStream | null = null;
    if (config.webcamEnabled) {
      const previewTrack = webcamStream?.getVideoTracks()[0];
      if (previewTrack && previewTrack.readyState === 'live') {
        activeWebcamStreamForRecording = new MediaStream([previewTrack.clone()]);
        webcamCaptureStreamRef.current = activeWebcamStreamForRecording;
      } else {
        try {
          let freshCamStream: MediaStream;
          try {
            freshCamStream = await navigator.mediaDevices.getUserMedia({
              video: config.selectedWebcamId
                ? {
                    deviceId: { exact: config.selectedWebcamId },
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                  }
                : { width: { ideal: 1280 }, height: { ideal: 720 } },
            });
          } catch (exactErr) {
            const isStaleCam =
              Boolean(config.selectedWebcamId) &&
              exactErr instanceof DOMException &&
              (exactErr.name === 'OverconstrainedError' ||
                exactErr.name === 'NotFoundError');
            if (!isStaleCam) throw exactErr;
            freshCamStream = await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            });
          }
          webcamCaptureStreamRef.current = freshCamStream;
          activeWebcamStreamForRecording = freshCamStream;
        } catch (err) {
          const denied =
            err instanceof DOMException &&
            (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
          notices.push(
            denied
              ? 'Izin kamera (webcam) ditolak browser; perekaman dilanjutkan tanpa overlay kamera.'
              : 'Webcam tidak tersedia; perekaman dilanjutkan tanpa overlay kamera.'
          );
        }
      }
    }

    if (notices.length > 0) {
      setStatusNotice(notices.join(' '));
    }

    // Composite screen + webcam into Canvas & captureStream() when webcam is active
    let outputVideoTracks: MediaStreamTrack[] = [mainVideoTrack];

    if (
      activeWebcamStreamForRecording &&
      activeWebcamStreamForRecording.getVideoTracks().length > 0
    ) {
      actuallyRecordedWebcamRef.current = true;
      const trackSettings = mainVideoTrack.getSettings();
      const camTrack = activeWebcamStreamForRecording.getVideoTracks()[0];

      const compositorHost = createHiddenCompositorHost();
      const TrackProcessor = (
        window as unknown as {
          MediaStreamTrackProcessor?: MediaStreamTrackProcessorConstructor;
        }
      ).MediaStreamTrackProcessor;

      let compositorCancelled = false;
      const screenFrameHolder: { current: VideoFrameLike | null } = { current: null };
      const camFrameHolder: { current: VideoFrameLike | null } = { current: null };
      let screenVideoEl: HTMLVideoElement | null = null;
      let camVideoEl: HTMLVideoElement | null = null;
      let screenReader: ReadableStreamDefaultReader<VideoFrameLike> | null = null;
      let camReader: ReadableStreamDefaultReader<VideoFrameLike> | null = null;
      let stopTicker: (() => void) | null = null;
      let useTrackProcessor = typeof TrackProcessor === 'function';

      compositorCleanupRef.current = () => {
        compositorCancelled = true;
        if (stopTicker) {
          stopTicker();
          stopTicker = null;
        }
        if (screenReader) void screenReader.cancel().catch(() => {});
        if (camReader) void camReader.cancel().catch(() => {});
        if (screenFrameHolder.current) {
          try {
            screenFrameHolder.current.close();
          } catch {
            // Ignore close failure
          }
          screenFrameHolder.current = null;
        }
        if (camFrameHolder.current) {
          try {
            camFrameHolder.current.close();
          } catch {
            // Ignore close failure
          }
          camFrameHolder.current = null;
        }
        if (screenVideoEl) {
          screenVideoEl.pause();
          screenVideoEl.srcObject = null;
        }
        if (camVideoEl) {
          camVideoEl.pause();
          camVideoEl.srcObject = null;
        }
        if (compositorHost && compositorHost.parentNode) {
          compositorHost.parentNode.removeChild(compositorHost);
        }
      };

      if (useTrackProcessor && TrackProcessor) {
        try {
          const screenProcessor = new TrackProcessor({ track: mainVideoTrack });
          const camProcessor = new TrackProcessor({ track: camTrack });
          screenReader = screenProcessor.readable.getReader();
          camReader = camProcessor.readable.getReader();

          let resolveFirstScreen: (() => void) | null = null;
          const firstScreenPromise = new Promise<void>((resolve) => {
            resolveFirstScreen = resolve;
            window.setTimeout(resolve, 1800);
          });

          const pumpReader = async (
            reader: ReadableStreamDefaultReader<VideoFrameLike>,
            onFrame: (frame: VideoFrameLike) => void
          ) => {
            try {
              while (!compositorCancelled) {
                const { value, done } = await reader.read();
                if (done || !value) break;
                if (compositorCancelled) {
                  try {
                    value.close();
                  } catch {
                    // Ignore close failure
                  }
                  break;
                }
                onFrame(value);
              }
            } catch {
              // Track ended or cancelled
            }
          };

          void pumpReader(screenReader, (frame) => {
            const prev = screenFrameHolder.current;
            screenFrameHolder.current = frame;
            if (prev) {
              try {
                prev.close();
              } catch {
                // Ignore close failure
              }
            }
            if (resolveFirstScreen) {
              resolveFirstScreen();
              resolveFirstScreen = null;
            }
          });

          void pumpReader(camReader, (frame) => {
            const prev = camFrameHolder.current;
            camFrameHolder.current = frame;
            if (prev) {
              try {
                prev.close();
              } catch {
                // Ignore close failure
              }
            }
          });

          await firstScreenPromise;
          if (
            compositorCancelled ||
            isCancellingRef.current ||
            (mainVideoTrack.readyState as MediaStreamTrackState) === 'ended'
          ) {
            cleanupStreams();
            return;
          }
          if (!screenFrameHolder.current) {
            // Fall back to DOM-mounted <video> elements if TrackProcessor didn't yield a frame yet
            useTrackProcessor = false;
            void screenReader.cancel().catch(() => {});
            void camReader.cancel().catch(() => {});
            screenReader = null;
            camReader = null;
          }
        } catch {
          useTrackProcessor = false;
          if (screenReader) void screenReader.cancel().catch(() => {});
          if (camReader) void camReader.cancel().catch(() => {});
          screenReader = null;
          camReader = null;
        }
      }

      if (!useTrackProcessor) {
        screenVideoEl = document.createElement('video');
        screenVideoEl.srcObject = new MediaStream([mainVideoTrack]);
        screenVideoEl.muted = true;
        screenVideoEl.playsInline = true;
        screenVideoEl.autoplay = true;

        camVideoEl = document.createElement('video');
        camVideoEl.srcObject = activeWebcamStreamForRecording;
        camVideoEl.muted = true;
        camVideoEl.playsInline = true;
        camVideoEl.autoplay = true;

        if (compositorHost) {
          compositorHost.appendChild(screenVideoEl);
          compositorHost.appendChild(camVideoEl);
        }

        await screenVideoEl.play().catch(() => {});
        await camVideoEl.play().catch(() => {});

        await Promise.all([
          waitForVideoReady(screenVideoEl),
          waitForVideoReady(camVideoEl),
        ]);

        if (
          compositorCancelled ||
          isCancellingRef.current ||
          (mainVideoTrack.readyState as MediaStreamTrackState) === 'ended'
        ) {
          cleanupStreams();
          return;
        }
      }

      const initialSourceWidth =
        screenFrameHolder.current?.displayWidth ||
        screenFrameHolder.current?.codedWidth ||
        screenVideoEl?.videoWidth ||
        trackSettings.width ||
        1280;
      const initialSourceHeight =
        screenFrameHolder.current?.displayHeight ||
        screenFrameHolder.current?.codedHeight ||
        screenVideoEl?.videoHeight ||
        trackSettings.height ||
        720;

      const { width: canvasWidth, height: canvasHeight } =
        resolveCanvasDimensions(
          initialSourceWidth,
          initialSourceHeight,
          width,
          height
        );

      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      if (compositorHost) {
        compositorHost.appendChild(canvas);
      }
      const ctx = canvas.getContext('2d', { alpha: false });

      const pipRatio =
        config.pipSize === 'large'
          ? 0.28
          : config.pipSize === 'medium'
            ? 0.22
            : 0.16;

      let capturedCanvasTrack: (MediaStreamTrack & { requestFrame?: () => void }) | null =
        null;

      const drawCompositedFrame = (forceDraw = false) => {
        if (!ctx || compositorCancelled) return;
        if (!forceDraw && stateRef.current === 'paused') return;

        let drewScreen = false;
        const activeScreenFrame = screenFrameHolder.current;
        if (useTrackProcessor && activeScreenFrame) {
          const sw = activeScreenFrame.displayWidth || activeScreenFrame.codedWidth || 0;
          const sh = activeScreenFrame.displayHeight || activeScreenFrame.codedHeight || 0;
          if (sw > 0 && sh > 0) {
            try {
              drawContainSource(
                ctx,
                activeScreenFrame as unknown as CanvasImageSource,
                sw,
                sh,
                canvasWidth,
                canvasHeight
              );
              drewScreen = true;
            } catch {
              drewScreen = false;
            }
          }
        } else if (screenVideoEl) {
          if (screenVideoEl.paused && screenVideoEl.readyState >= 2) {
            void screenVideoEl.play().catch(() => {});
          }
          if (screenVideoEl.readyState >= 2 && screenVideoEl.videoWidth > 0) {
            drawContainSource(
              ctx,
              screenVideoEl,
              screenVideoEl.videoWidth,
              screenVideoEl.videoHeight,
              canvasWidth,
              canvasHeight
            );
            drewScreen = true;
          }
        }

        if (!drewScreen) {
          ctx.fillStyle = '#08090C';
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        }

        const activeCamFrame = camFrameHolder.current;
        const camSource: CanvasImageSource | null =
          useTrackProcessor && activeCamFrame
            ? (activeCamFrame as unknown as CanvasImageSource)
            : camVideoEl && camVideoEl.readyState >= 2 && camVideoEl.videoWidth > 0
              ? camVideoEl
              : null;
        const camW =
          useTrackProcessor && activeCamFrame
            ? activeCamFrame.displayWidth || activeCamFrame.codedWidth || 0
            : camVideoEl?.videoWidth || 0;
        const camH =
          useTrackProcessor && activeCamFrame
            ? activeCamFrame.displayHeight || activeCamFrame.codedHeight || 0
            : camVideoEl?.videoHeight || 0;

        if (camVideoEl && camVideoEl.paused && camVideoEl.readyState >= 2) {
          void camVideoEl.play().catch(() => {});
        }

        if (camSource && camW > 0 && camH > 0) {
          const pipW = Math.round(canvasWidth * pipRatio);
          const pipH = Math.round((pipW * 9) / 16);
          const margin = Math.round(canvasWidth * 0.022);

          let x = canvasWidth - pipW - margin;
          let y = canvasHeight - pipH - margin;
          if (config.pipPosition === 'bottom-left') {
            x = margin;
            y = canvasHeight - pipH - margin;
          } else if (config.pipPosition === 'top-right') {
            x = canvasWidth - pipW - margin;
            y = margin;
          } else if (config.pipPosition === 'top-left') {
            x = margin;
            y = margin;
          }

          const radius = Math.max(10, Math.round(pipW * 0.055));

          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 4;
          ctx.beginPath();
          ctx.roundRect(x, y, pipW, pipH, radius);
          ctx.fillStyle = '#000000';
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.roundRect(x, y, pipW, pipH, radius);
          ctx.clip();
          drawCoverSource(ctx, camSource, camW, camH, x, y, pipW, pipH);
          ctx.restore();

          ctx.save();
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)';
          ctx.lineWidth = Math.max(2, Math.round(canvasWidth * 0.0022));
          ctx.beginPath();
          ctx.roundRect(x, y, pipW, pipH, radius);
          ctx.stroke();
          ctx.restore();
        }

        if (capturedCanvasTrack && typeof capturedCanvasTrack.requestFrame === 'function') {
          try {
            capturedCanvasTrack.requestFrame();
          } catch {
            // Ignore if track already stopped
          }
        }
      };

      // Render initial frame before starting captureStream
      drawCompositedFrame(true);
      const capturedCanvasStream = canvas.captureStream(settings.fps);
      canvasStreamRef.current = capturedCanvasStream;
      outputVideoTracks = capturedCanvasStream.getVideoTracks();
      capturedCanvasTrack = (outputVideoTracks[0] ?? null) as
        | (MediaStreamTrack & { requestFrame?: () => void })
        | null;

      if (capturedCanvasTrack && 'contentHint' in capturedCanvasTrack) {
        try {
          capturedCanvasTrack.contentHint = 'motion';
        } catch {
          // Ignore if read-only
        }
      }

      const frameIntervalMs = Math.max(16, Math.round(1000 / settings.fps));
      stopTicker = createCompositeTicker(frameIntervalMs, () =>
        drawCompositedFrame(false)
      );
    }

    const finalStream = new MediaStream([
      ...outputVideoTracks,
      ...finalAudioTracks,
    ]);
    finalStreamRef.current = finalStream;

    const mimeType =
      resolveSupportedMimeType(
        settings.preferredMimeType,
        finalAudioTracks.length > 0
      ) || initialMimeCheck;

    const videoBitsPerSecond =
      settings.resolution === '1080p' || settings.resolution === 'native'
        ? settings.fps === 60
          ? 5_500_000
          : 3_500_000
        : 2_200_000;
    const audioBitsPerSecond = settings.audioQuality === 'high' ? 192_000 : 128_000;

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(finalStream, {
        mimeType,
        videoBitsPerSecond,
        audioBitsPerSecond,
      });
    } catch {
      try {
        recorder = new MediaRecorder(finalStream);
      } catch (err) {
        cleanupStreams();
        setErrorMessage(
          err instanceof Error
            ? `Perekaman gagal diinisialisasi: ${err.message}`
            : 'Gagal menginisialisasi MediaRecorder pada browser.'
        );
        return;
      }
    }

    mediaRecorderRef.current = recorder;
    chunksRef.current = [];
    resetTimer();

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      cleanupStreams();
      chunksRef.current = [];
      resetTimer();
      setRecordingState('idle');
      setErrorMessage(
        'Terjadi kegagalan pada MediaRecorder saat merekam layar. Silakan coba ubah resolusi atau codec di Pengaturan.'
      );
    };

    recorder.onstop = () => {
      finalizeRecording(recorder.mimeType || mimeType || 'video/webm');
    };

    // Detect if user stops screen sharing via browser bar or source disconnects
    mainVideoTrack.onended = () => {
      const currentState = stateRef.current;
      if (currentState === 'countdown') {
        isCancellingRef.current = true;
        cleanupStreams();
        setCountdownValue(0);
        setRecordingState('idle');
        setErrorMessage(
          'Sumber layar terputus atau berbagi layar dihentikan melalui kontrol browser sebelum perekaman dimulai.'
        );
        return;
      }

      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        stoppedByBrowserControlRef.current = true;
        pauseTimer();
        mediaRecorderRef.current.stop();
      } else {
        cleanupStreams();
        setRecordingState('idle');
        setErrorMessage('Sumber layar terputus secara tiba-tiba.');
      }
    };

    const beginCapture = () => {
      if (isCancellingRef.current) return;
      if (mainVideoTrack.readyState === 'ended') {
        cleanupStreams();
        setRecordingState('idle');
        setErrorMessage('Sumber layar terputus sebelum perekaman dimulai.');
        return;
      }

      try {
        recorder.start(1000);
        setRecordingState('recording');
        startTimer();
      } catch (err) {
        cleanupStreams();
        setRecordingState('idle');
        setErrorMessage(
          err instanceof Error
            ? `Perekaman gagal dimulai: ${err.message}`
            : 'Perekaman gagal dimulai.'
        );
      }
    };

    if (settings.countdownSeconds > 0) {
      let remaining = settings.countdownSeconds;
      setCountdownValue(remaining);
      setRecordingState('countdown');

      const stepCountdown = () => {
        remaining -= 1;
        if (remaining <= 0) {
          setCountdownValue(0);
          beginCapture();
        } else {
          setCountdownValue(remaining);
          countdownTimeoutRef.current = window.setTimeout(stepCountdown, 1000);
        }
      };

      countdownTimeoutRef.current = window.setTimeout(stepCountdown, 1000);
    } else {
      beginCapture();
    }
  }, [
    cleanupStreams,
    config,
    finalizeRecording,
    pauseTimer,
    resetTimer,
    setRecordingState,
    settings,
    startTimer,
    webcamStream,
  ]);

  const startRecording = useCallback(async () => {
    await executeStartRecording();
  }, [executeStartRecording]);

  const startRecordingWithSource = useCallback(
    async (sourceId: string) => {
      await executeStartRecording(sourceId);
    },
    [executeStartRecording]
  );

  const pauseRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      recorder.pause();
      pauseTimer();
      setRecordingState('paused');
    }
  }, [pauseTimer, setRecordingState]);

  const resumeRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'paused') {
      recorder.resume();
      startTimer();
      setRecordingState('recording');
    }
  }, [setRecordingState, startTimer]);

  const stopRecording = useCallback(() => {
    if (stateRef.current === 'countdown') {
      isCancellingRef.current = true;
      cleanupStreams();
      setCountdownValue(0);
      setRecordingState('idle');
      return;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      pauseTimer();
      recorder.stop();
    }
  }, [cleanupStreams, pauseTimer, setRecordingState]);

  const cancelRecording = useCallback(() => {
    isCancellingRef.current = true;
    if (stateRef.current === 'countdown') {
      cleanupStreams();
      setCountdownValue(0);
      setRecordingState('idle');
      return;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      pauseTimer();
      recorder.stop();
    } else {
      cleanupStreams();
      resetTimer();
      setRecordingState('idle');
    }
  }, [cleanupStreams, pauseTimer, resetTimer, setRecordingState]);

  const downloadLatestPreview = useCallback(async () => {
    if (!latestPreview) return;
    try {
      let blobToSave: Blob | null = unsavedPreviewBlobRef.current;
      if (!blobToSave && latestPreview.id) {
        blobToSave = await getRecordingBlobById(latestPreview.id);
      }
      if (!blobToSave) {
        setErrorMessage('Berkas video pratinjau tidak ditemukan untuk diunduh.');
        return;
      }
      const result = await saveVideoBlobToDevice(
        blobToSave,
        latestPreview.filename,
        settings.desktopSaveDirectory
      );
      if (result.status === 'saved-fsa') {
        setStatusNotice(`Video disimpan langsung ke disk (${result.fileName}) via File System Access API.`);
      } else if (result.status === 'saved-electron') {
        setStatusNotice(`Video disimpan via dialog Windows ke: ${result.fileName}`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? `Gagal mengunduh video: ${err.message}` : 'Gagal menyimpan berkas video.'
      );
    }
  }, [latestPreview, settings.desktopSaveDirectory]);

  return {
    state,
    countdownValue,
    elapsedSeconds,
    screenPreviewStream,
    errorMessage,
    statusNotice,
    lastSavedId,
    latestPreview,
    displayCaptureBlockedInIframe,
    clearError: () => setErrorMessage(null),
    clearStatusNotice: () => setStatusNotice(null),
    dismissLatestPreview: revokeLatestPreview,
    downloadLatestPreview,
    startRecording,
    startRecordingWithSource,
    pauseRecording,
    resumeRecording,
    stopRecording,
    cancelRecording,
  };
}
