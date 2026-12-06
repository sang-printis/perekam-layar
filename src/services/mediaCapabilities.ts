import type { VideoCodecFormat, VideoResolution } from '../types/recorder';

export interface CodecSupportOption {
  mimeType: VideoCodecFormat;
  label: string;
  description: string;
  supported: boolean;
}

export function getSupportedCodecs(): CodecSupportOption[] {
  const candidates: Array<{
    mimeType: VideoCodecFormat;
    label: string;
    description: string;
  }> = [
    {
      mimeType: 'video/webm;codecs=vp8,opus',
      label: 'WebM (VP8 + Opus)',
      description: 'Perekaman mulus real-time dengan kompatibilitas tinggi di laptop.',
    },
    {
      mimeType: 'video/webm;codecs=vp9,opus',
      label: 'WebM (VP9 + Opus)',
      description: 'Kompresi modern dengan ketajaman teks tinggi (butuh CPU/GPU lebih kuat).',
    },
    {
      mimeType: 'video/webm',
      label: 'WebM Standar',
      description: 'Format fallback otomatis mengikuti browser.',
    },
  ];

  const isAvailable =
    typeof window !== 'undefined' &&
    'MediaRecorder' in window &&
    typeof MediaRecorder.isTypeSupported === 'function';

  return candidates.map((item) => ({
    ...item,
    supported: isAvailable ? MediaRecorder.isTypeSupported(item.mimeType) : false,
  }));
}

export function resolveSupportedMimeType(
  preferred: VideoCodecFormat,
  hasAudio = true
): string {
  if (
    typeof window === 'undefined' ||
    !('MediaRecorder' in window) ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return '';
  }

  if (!hasAudio) {
    const videoOnlyPreferred =
      preferred === 'video/webm;codecs=vp9,opus'
        ? 'video/webm;codecs=vp9'
        : preferred === 'video/webm;codecs=vp8,opus'
          ? 'video/webm;codecs=vp8'
          : preferred;

    const videoOnlyCandidates: string[] = [
      videoOnlyPreferred,
      'video/webm;codecs=vp8',
      'video/webm;codecs=vp9',
      'video/webm',
    ];

    for (const candidate of videoOnlyCandidates) {
      if (MediaRecorder.isTypeSupported(candidate)) {
        return candidate;
      }
    }
    return '';
  }

  if (MediaRecorder.isTypeSupported(preferred)) {
    return preferred;
  }

  const fallbacks: string[] = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8',
    'video/webm;codecs=vp9',
    'video/webm',
  ];

  for (const candidate of fallbacks) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return '';
}

export async function checkFpsSupport(fps: 30 | 60): Promise<boolean> {
  if (fps === 30) return true;

  if (typeof navigator !== 'undefined' && navigator.mediaCapabilities?.encodingInfo) {
    try {
      const result = await navigator.mediaCapabilities.encodingInfo({
        type: 'webrtc',
        video: {
          contentType: 'video/webm; codecs="vp8"',
          width: 1920,
          height: 1080,
          bitrate: 6_000_000,
          framerate: 60,
        },
      });
      if (typeof result.supported === 'boolean') {
        return result.supported;
      }
    } catch {
      // Fallback below
    }
  }

  return typeof MediaRecorder !== 'undefined';
}

export function getResolutionDimensions(
  resolution: VideoResolution
): { width?: number; height?: number } {
  switch (resolution) {
    case '1080p':
      return { width: 1920, height: 1080 };
    case '720p':
      return { width: 1280, height: 720 };
    case 'native':
    default:
      return {};
  }
}

export async function generateThumbnailFromBlob(
  blob: Blob
): Promise<{ thumbnailDataUrl: string | null; width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    let detectedWidth = 1280;
    let detectedHeight = 720;

    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    };

    const drawSnapshot = (): string | null => {
      const vw = video.videoWidth || detectedWidth;
      const vh = video.videoHeight || detectedHeight;
      if (!vw || !vh) return null;
      try {
        const canvas = document.createElement('canvas');
        const thumbWidth = 480;
        const thumbHeight = Math.max(1, Math.round((thumbWidth * vh) / vw));
        canvas.width = thumbWidth;
        canvas.height = thumbHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, thumbWidth, thumbHeight);
          return canvas.toDataURL('image/jpeg', 0.78);
        }
      } catch {
        // Ignore canvas draw failure
      }
      return null;
    };

    const finish = (thumbnailDataUrl: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      const width = video.videoWidth || detectedWidth;
      const height = video.videoHeight || detectedHeight;
      cleanup();
      resolve({ thumbnailDataUrl, width, height });
    };

    const timeout = window.setTimeout(() => {
      finish(video.readyState >= 2 ? drawSnapshot() : null);
    }, 3500);

    video.onloadedmetadata = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        detectedWidth = video.videoWidth;
        detectedHeight = video.videoHeight;
      }
    };

    video.onloadeddata = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        detectedWidth = video.videoWidth;
        detectedHeight = video.videoHeight;
      }
      const hasFiniteDuration =
        Number.isFinite(video.duration) && video.duration > 0;
      const targetTime = hasFiniteDuration
        ? Math.min(0.5, video.duration * 0.2)
        : 0.12;
      video.currentTime = targetTime;
    };

    video.onseeked = () => {
      finish(drawSnapshot());
    };

    video.onerror = () => {
      finish(null);
    };

    video.src = url;
  });
}
