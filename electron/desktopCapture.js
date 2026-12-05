const { desktopCapturer, session } = require('electron');

const ALLOWED_SOURCE_TYPES = new Set(['screen', 'window']);

let pendingSelectedSourceId = null;
let pendingIncludeSystemAudio = true;

function setPreferredCaptureSourceId(sourceId, includeSystemAudio = true) {
  if (typeof sourceId === 'string' && sourceId.trim().length > 0) {
    pendingSelectedSourceId = sourceId.trim();
  } else {
    pendingSelectedSourceId = null;
  }
  pendingIncludeSystemAudio = Boolean(includeSystemAudio);
}

async function getAvailableDesktopSources(requestedTypes) {
  const types = Array.isArray(requestedTypes)
    ? requestedTypes.filter((t) => ALLOWED_SOURCE_TYPES.has(t))
    : ['screen', 'window'];

  const safeTypes = types.length > 0 ? types : ['screen', 'window'];

  const sources = await desktopCapturer.getSources({
    types: safeTypes,
    thumbnailSize: { width: 480, height: 270 },
    fetchWindowIcons: true,
  });

  return sources.map((source) => ({
    id: source.id,
    name: source.name || 'Sumber Layar',
    type: source.id.startsWith('screen:') ? 'screen' : 'window',
    thumbnailDataUrl: source.thumbnail ? source.thumbnail.toDataURL() : '',
    appIconDataUrl:
      source.appIcon && !source.appIcon.isEmpty()
        ? source.appIcon.toDataURL()
        : null,
  }));
}

function registerDisplayMediaHandler() {
  if (typeof session.defaultSession.setDisplayMediaRequestHandler !== 'function') {
    return;
  }

  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
      });

      if (!sources || sources.length === 0) {
        callback({});
        return;
      }

      const chosen =
        (pendingSelectedSourceId &&
          sources.find((s) => s.id === pendingSelectedSourceId)) ||
        sources.find((s) => s.id.startsWith('screen:')) ||
        sources[0];

      callback({
        video: chosen,
        ...(pendingIncludeSystemAudio && process.platform === 'win32'
          ? { audio: 'loopback' }
          : {}),
      });
    } catch {
      callback({});
    }
  });
}

module.exports = {
  getAvailableDesktopSources,
  setPreferredCaptureSourceId,
  registerDisplayMediaHandler,
};
