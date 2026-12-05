import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaDeviceOption } from '../types/recorder';

interface UseMediaDevicesOptions {
  micEnabled: boolean;
  selectedMicId: string;
  webcamEnabled: boolean;
  selectedWebcamId: string;
}

function formatDeviceError(
  err: unknown,
  kind: 'mic' | 'webcam'
): string {
  const isMic = kind === 'mic';
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return isMic
        ? 'Izin mikrofon ditolak browser. Klik ikon izin di bilah alamat browser untuk mengaktifkan mikrofon.'
        : 'Izin kamera (webcam) ditolak browser. Klik ikon izin di bilah alamat browser untuk mengaktifkan kamera.';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return isMic
        ? 'Perangkat mikrofon tidak ditemukan pada laptop/komputer ini.'
        : 'Perangkat kamera webcam tidak ditemukan pada laptop/komputer ini.';
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return isMic
        ? 'Mikrofon sedang digunakan oleh aplikasi lain.'
        : 'Kamera webcam sedang digunakan oleh aplikasi lain.';
    }
    if (err.name === 'OverconstrainedError') {
      return isMic
        ? 'Perangkat mikrofon yang dipilih tidak lagi tersedia.'
        : 'Perangkat kamera yang dipilih tidak lagi tersedia.';
    }
  }
  return isMic
    ? 'Gagal mengakses mikrofon. Pastikan perangkat terhubung dan izin diberikan.'
    : 'Gagal mengakses kamera webcam. Pastikan kamera terhubung dan izin diberikan.';
}

export function useMediaDevices({
  micEnabled,
  selectedMicId,
  webcamEnabled,
  selectedWebcamId,
}: UseMediaDevicesOptions) {
  const [microphones, setMicrophones] = useState<MediaDeviceOption[]>([]);
  const [cameras, setCameras] = useState<MediaDeviceOption[]>([]);
  const [micLevel, setMicLevel] = useState(0);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [isCheckingDevices, setIsCheckingDevices] = useState(false);

  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);

  const enumerateAllDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }

    setIsCheckingDevices(true);
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();

      const mics: MediaDeviceOption[] = [];
      const cams: MediaDeviceOption[] = [];

      devices.forEach((device) => {
        if (device.kind === 'audioinput') {
          mics.push({
            deviceId: device.deviceId,
            kind: 'audioinput',
            label: device.label || `Mikrofon ${mics.length + 1}`,
          });
        } else if (device.kind === 'videoinput') {
          cams.push({
            deviceId: device.deviceId,
            kind: 'videoinput',
            label: device.label || `Kamera ${cams.length + 1}`,
          });
        }
      });

      setMicrophones(mics);
      setCameras(cams);
    } catch {
      setMicError('Tidak dapat membaca daftar perangkat audio dan kamera.');
    } finally {
      setIsCheckingDevices(false);
    }
  }, []);

  useEffect(() => {
    enumerateAllDevices();

    const handleDeviceChange = () => {
      enumerateAllDevices();
    };

    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
    };
  }, [enumerateAllDevices]);

  // Live microphone level meter
  useEffect(() => {
    let cancelled = false;

    const stopMicMonitor = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
      setMicLevel(0);
    };

    if (!micEnabled) {
      stopMicMonitor();
      setMicError(null);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      stopMicMonitor();
      setMicError('Browser tidak mendukung akses mikrofon (getUserMedia).');
      return;
    }

    const startMicMonitor = async () => {
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: selectedMicId
              ? {
                  deviceId: { exact: selectedMicId },
                  echoCancellation: true,
                  noiseSuppression: true,
                }
              : { echoCancellation: true, noiseSuppression: true },
          });
        } catch (exactErr) {
          const isStaleDevice =
            Boolean(selectedMicId) &&
            exactErr instanceof DOMException &&
            (exactErr.name === 'OverconstrainedError' ||
              exactErr.name === 'NotFoundError');
          if (!isStaleDevice) throw exactErr;
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        micStreamRef.current = stream;
        setMicError(null);
        enumerateAllDevices();

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.75;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          const normalized = Math.min(100, Math.round(rms * 280));
          setMicLevel(normalized);
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          setMicError(formatDeviceError(err, 'mic'));
          setMicLevel(0);
        }
      }
    };

    startMicMonitor();

    return () => {
      cancelled = true;
      stopMicMonitor();
    };
  }, [micEnabled, selectedMicId, enumerateAllDevices]);

  // Live webcam preview stream via getUserMedia()
  useEffect(() => {
    let cancelled = false;

    const stopWebcam = () => {
      if (webcamStreamRef.current) {
        webcamStreamRef.current.getTracks().forEach((t) => t.stop());
        webcamStreamRef.current = null;
      }
      setWebcamStream(null);
    };

    if (!webcamEnabled) {
      stopWebcam();
      setWebcamError(null);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      stopWebcam();
      setWebcamError('Browser tidak mendukung akses kamera (getUserMedia).');
      return;
    }

    const startWebcam = async () => {
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: selectedWebcamId
              ? {
                  deviceId: { exact: selectedWebcamId },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                }
              : { width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        } catch (exactErr) {
          const isStaleDevice =
            Boolean(selectedWebcamId) &&
            exactErr instanceof DOMException &&
            (exactErr.name === 'OverconstrainedError' ||
              exactErr.name === 'NotFoundError');
          if (!isStaleDevice) throw exactErr;
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        webcamStreamRef.current = stream;
        setWebcamStream(stream);
        setWebcamError(null);
        enumerateAllDevices();
      } catch (err) {
        if (!cancelled) {
          setWebcamError(formatDeviceError(err, 'webcam'));
          setWebcamStream(null);
        }
      }
    };

    startWebcam();

    return () => {
      cancelled = true;
      stopWebcam();
    };
  }, [webcamEnabled, selectedWebcamId, enumerateAllDevices]);

  return {
    microphones,
    cameras,
    micLevel,
    webcamStream,
    micError,
    webcamError,
    isCheckingDevices,
    refreshDevices: enumerateAllDevices,
  };
}
