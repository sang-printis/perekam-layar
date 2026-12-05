const { contextBridge, ipcRenderer } = require('electron');

const VALID_CHANNELS_IN = new Set([
  'shortcut:toggle-record',
  'shortcut:toggle-pause',
  'menu:open-settings',
  'menu:select-save-dir',
]);

function subscribe(channel, listener) {
  if (!VALID_CHANNELS_IN.has(channel) || typeof listener !== 'function') {
    return () => {};
  }
  const wrapped = (_event, payload) => listener(payload);
  ipcRenderer.on(channel, wrapped);
  return () => {
    ipcRenderer.removeListener(channel, wrapped);
  };
}

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  appVersion: '1.0.0',

  getDesktopSources: (types) =>
    ipcRenderer.invoke('desktop:get-sources', types),

  setPreferredSourceId: (sourceId, includeSystemAudio) =>
    ipcRenderer.invoke(
      'desktop:set-preferred-source',
      sourceId,
      includeSystemAudio
    ),

  getDefaultSaveDirectory: () =>
    ipcRenderer.invoke('fs:get-default-save-dir'),

  selectSaveDirectory: () =>
    ipcRenderer.invoke('fs:select-save-dir'),

  pickSaveFilePath: (fileName, defaultDir) =>
    ipcRenderer.invoke('fs:pick-save-file-path', { fileName, defaultDir }),

  beginWriteStream: (payload) =>
    ipcRenderer.invoke('fs:begin-write-stream', payload),

  appendWriteChunk: (streamId, chunk) =>
    ipcRenderer.invoke('fs:append-write-chunk', { streamId, chunk }),

  finishWriteStream: (streamId) =>
    ipcRenderer.invoke('fs:finish-write-stream', streamId),

  abortWriteStream: (streamId) =>
    ipcRenderer.invoke('fs:abort-write-stream', streamId),

  saveRecordingBuffer: (fileName, arrayBuffer, directoryPath) =>
    ipcRenderer.invoke('fs:save-recording-buffer', {
      fileName,
      arrayBuffer,
      directoryPath,
    }),

  saveRecordingWithDialog: (fileName, arrayBuffer, defaultDir) =>
    ipcRenderer.invoke('fs:save-recording-dialog', {
      fileName,
      arrayBuffer,
      defaultDir,
    }),

  openPathInExplorer: (targetPath) =>
    ipcRenderer.invoke('fs:open-in-explorer', targetPath),

  onShortcutToggleRecord: (callback) =>
    subscribe('shortcut:toggle-record', callback),

  onShortcutTogglePause: (callback) =>
    subscribe('shortcut:toggle-pause', callback),

  onMenuOpenSettings: (callback) =>
    subscribe('menu:open-settings', callback),

  onSaveDirectoryChanged: (callback) =>
    subscribe('menu:select-save-dir', callback),
});
