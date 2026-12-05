const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  globalShortcut,
  ipcMain,
  session,
  shell,
} = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const {
  getAvailableDesktopSources,
  registerDisplayMediaHandler,
  setPreferredCaptureSourceId,
} = require('./desktopCapture');

const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || '';
const DIST_INDEX_URL = pathToFileURL(
  path.join(__dirname, '../dist/index.html')
).href;
const DEV_ORIGIN = (() => {
  if (!DEV_SERVER_URL) return '';
  try {
    return new URL(DEV_SERVER_URL).origin;
  } catch {
    return '';
  }
})();

const ALLOWED_PERMISSIONS = new Set([
  'media',
  'display-capture',
  'fullscreen',
  'mediaKeySystem',
]);

const MAX_CHUNK_BYTES = 16 * 1024 * 1024;
const activeWriteStreams = new Map();
const approvedDialogPaths = new Set();
const lastShortcutAt = new Map();

let mainWindow = null;

function getDefaultVideosFolder() {
  try {
    return path.join(app.getPath('videos'), 'Layarku Recorder');
  } catch {
    return path.join(app.getPath('documents'), 'Layarku Recorder');
  }
}

function ensureDirectoryExists(dirPath) {
  if (!dirPath || typeof dirPath !== 'string') {
    throw new Error('Lokasi folder penyimpanan tidak valid.');
  }
  const resolved = path.resolve(dirPath);
  if (!fs.existsSync(resolved)) {
    fs.mkdirSync(resolved, { recursive: true });
  }
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error('Target path bukan merupakan direktori yang valid.');
  }
  return resolved;
}

function sanitizeWebmFilename(rawName) {
  const base = path.basename(String(rawName || 'layarku-recorder.webm'));
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_');
  const finalName = cleaned || `layarku-recorder-${Date.now()}.webm`;
  return finalName.toLowerCase().endsWith('.webm')
    ? finalName
    : `${finalName}.webm`;
}

function isTrustedUrl(targetUrl) {
  if (!targetUrl || typeof targetUrl !== 'string') return false;
  try {
    const parsed = new URL(targetUrl);
    if (DEV_ORIGIN && parsed.origin === DEV_ORIGIN) {
      return true;
    }
    if (parsed.protocol === 'file:') {
      const cleanHref = parsed.href.split('#')[0].split('?')[0];
      return cleanHref === DIST_INDEX_URL;
    }
    return false;
  } catch {
    return false;
  }
}

function isTrustedSender(event) {
  try {
    const senderUrl = event.senderFrame?.url || '';
    return isTrustedUrl(senderUrl);
  } catch {
    return false;
  }
}

function assertTrustedIpc(event) {
  if (!isTrustedSender(event)) {
    throw new Error('Permintaan IPC ditolak: sumber frame tidak dipercaya.');
  }
}

function dispatchShortcut(channel) {
  const now = Date.now();
  const prev = lastShortcutAt.get(channel) || 0;
  if (now - prev < 250) {
    return;
  }
  lastShortcutAt.set(channel, now);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel);
  }
}

function toBuffer(arrayBuffer) {
  if (ArrayBuffer.isView(arrayBuffer)) {
    return Buffer.from(
      arrayBuffer.buffer,
      arrayBuffer.byteOffset,
      arrayBuffer.byteLength
    );
  }
  if (arrayBuffer instanceof ArrayBuffer) {
    return Buffer.from(arrayBuffer);
  }
  throw new Error('Buffer video tidak valid.');
}

function setupPermissions() {
  session.defaultSession.setPermissionCheckHandler(
    (webContents, permission, requestingOrigin) => {
      if (!ALLOWED_PERMISSIONS.has(permission)) return false;
      const originMatches =
        requestingOrigin === 'file://' ||
        (DEV_ORIGIN && requestingOrigin === DEV_ORIGIN);
      if (!originMatches) return false;
      const pageUrl = webContents?.getURL?.() || '';
      return pageUrl ? isTrustedUrl(pageUrl) : true;
    }
  );

  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      if (!ALLOWED_PERMISSIONS.has(permission)) {
        callback(false);
        return;
      }
      callback(isTrustedUrl(webContents.getURL()));
    }
  );

  registerDisplayMediaHandler();
}

function buildApplicationMenu(shortcutsRegistered) {
  const sendToRenderer = (channel, payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(channel, payload);
    }
  };

  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Pilih Folder Simpan...',
          accelerator: 'CommandOrControl+O',
          click: async () => {
            if (!mainWindow) return;
            const res = await dialog.showOpenDialog(mainWindow, {
              title: 'Pilih Folder Penyimpanan Rekaman',
              defaultPath: getDefaultVideosFolder(),
              properties: ['openDirectory', 'createDirectory'],
            });
            if (!res.canceled && res.filePaths[0]) {
              sendToRenderer('menu:select-save-dir', res.filePaths[0]);
            }
          },
        },
        {
          label: 'Buka Folder Rekaman',
          click: async () => {
            const folder = ensureDirectoryExists(getDefaultVideosFolder());
            await shell.openPath(folder);
          },
        },
        { type: 'separator' },
        {
          label: 'Pengaturan',
          accelerator: 'CommandOrControl+,',
          click: () => sendToRenderer('menu:open-settings'),
        },
        { type: 'separator' },
        {
          label: 'Keluar',
          role: 'quit',
        },
      ],
    },
    {
      label: 'Perekaman',
      submenu: [
        {
          label: 'Mulai / Stop Rekam (Ctrl+Shift+R)',
          ...(shortcutsRegistered.record
            ? {}
            : { accelerator: 'CommandOrControl+Shift+R' }),
          click: () => dispatchShortcut('shortcut:toggle-record'),
        },
        {
          label: 'Pause / Lanjutkan (Ctrl+Shift+P)',
          ...(shortcutsRegistered.pause
            ? {}
            : { accelerator: 'CommandOrControl+Shift+P' }),
          click: () => dispatchShortcut('shortcut:toggle-pause'),
        },
      ],
    },
    {
      label: 'Tampilan',
      submenu: [
        { label: 'Muat Ulang', role: 'reload' },
        { label: 'Layar Penuh', role: 'togglefullscreen' },
        ...(DEV_SERVER_URL
          ? [{ label: 'Developer Tools', role: 'toggleDevTools' }]
          : []),
      ],
    },
    {
      label: 'Bantuan',
      submenu: [
        {
          label: 'Tentang LAYARKU RECORDER',
          click: () => {
            if (!mainWindow) return;
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'LAYARKU RECORDER',
              message: 'LAYARKU RECORDER Desktop',
              detail: `Versi ${app.getVersion()}\nAplikasi perekam layar laptop profesional berbasis Electron.`,
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function registerGlobalShortcuts() {
  const recordOk = globalShortcut.register('CommandOrControl+Shift+R', () => {
    dispatchShortcut('shortcut:toggle-record');
  });

  const pauseOk = globalShortcut.register('CommandOrControl+Shift+P', () => {
    dispatchShortcut('shortcut:toggle-pause');
  });

  return { record: recordOk, pause: pauseOk };
}

async function closeAllWriteStreams() {
  for (const [, entry] of activeWriteStreams.entries()) {
    try {
      await entry.handle.close();
    } catch {
      // Ignore cleanup errors on exit
    }
  }
  activeWriteStreams.clear();
}

function registerIpcHandlers() {
  ipcMain.handle('desktop:get-sources', async (event, types) => {
    assertTrustedIpc(event);
    if (types !== undefined && !Array.isArray(types)) {
      throw new Error('Parameter jenis sumber layar tidak valid.');
    }
    return getAvailableDesktopSources(types);
  });

  ipcMain.handle(
    'desktop:set-preferred-source',
    async (event, sourceId, includeSystemAudio) => {
      assertTrustedIpc(event);
      if (sourceId !== null && typeof sourceId !== 'string') {
        throw new Error('ID sumber layar tidak valid.');
      }
      setPreferredCaptureSourceId(sourceId, includeSystemAudio !== false);
      return true;
    }
  );

  ipcMain.handle('fs:get-default-save-dir', async (event) => {
    assertTrustedIpc(event);
    return ensureDirectoryExists(getDefaultVideosFolder());
  });

  ipcMain.handle('fs:select-save-dir', async (event) => {
    assertTrustedIpc(event);
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Pilih Folder Penyimpanan Video',
      defaultPath: getDefaultVideosFolder(),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths[0]) {
      return null;
    }
    return result.filePaths[0];
  });

  ipcMain.handle('fs:pick-save-file-path', async (event, payload) => {
    assertTrustedIpc(event);
    if (!mainWindow || !payload || typeof payload !== 'object') {
      return { canceled: true, filePath: null };
    }

    const { fileName, defaultDir } = payload;
    const safeName = sanitizeWebmFilename(fileName);
    const baseDir =
      typeof defaultDir === 'string' && defaultDir.trim()
        ? ensureDirectoryExists(defaultDir.trim())
        : ensureDirectoryExists(getDefaultVideosFolder());

    const dialogResult = await dialog.showSaveDialog(mainWindow, {
      title: 'Simpan Rekaman Video',
      defaultPath: path.join(baseDir, safeName),
      filters: [{ name: 'Video WebM', extensions: ['webm'] }],
    });

    if (dialogResult.canceled || !dialogResult.filePath) {
      return { canceled: true, filePath: null };
    }

    const resolved = path.resolve(dialogResult.filePath);
    const finalPath = resolved.toLowerCase().endsWith('.webm')
      ? resolved
      : `${resolved}.webm`;

    approvedDialogPaths.add(finalPath);
    return {
      canceled: false,
      filePath: finalPath,
    };
  });

  ipcMain.handle('fs:begin-write-stream', async (event, payload) => {
    assertTrustedIpc(event);
    if (!payload || typeof payload !== 'object') {
      throw new Error('Payload aliran penyimpanan tidak valid.');
    }

    let targetPath = '';
    if (typeof payload.approvedPath === 'string' && payload.approvedPath.trim()) {
      const candidate = path.resolve(payload.approvedPath.trim());
      if (!approvedDialogPaths.has(candidate)) {
        throw new Error('Path tujuan belum disetujui melalui dialog penyimpanan.');
      }
      approvedDialogPaths.delete(candidate);
      targetPath = candidate;
    } else {
      const targetDir = ensureDirectoryExists(
        typeof payload.directoryPath === 'string' && payload.directoryPath.trim()
          ? payload.directoryPath.trim()
          : getDefaultVideosFolder()
      );
      const safeName = sanitizeWebmFilename(payload.fileName);
      targetPath = path.resolve(targetDir, safeName);
      if (!targetPath.startsWith(targetDir + path.sep)) {
        throw new Error('Path penyimpanan tidak diizinkan.');
      }
    }

    const handle = await fs.promises.open(targetPath, 'w');
    const streamId = crypto.randomUUID();
    activeWriteStreams.set(streamId, {
      handle,
      targetPath,
      sizeBytes: 0,
    });
    return { streamId, filePath: targetPath };
  });

  ipcMain.handle('fs:append-write-chunk', async (event, payload) => {
    assertTrustedIpc(event);
    if (!payload || typeof payload !== 'object') {
      throw new Error('Payload chunk tidak valid.');
    }

    const { streamId, chunk } = payload;
    const entry = activeWriteStreams.get(streamId);
    if (!entry) {
      throw new Error('Sesi penulisan file tidak ditemukan atau sudah ditutup.');
    }

    const buffer = toBuffer(chunk);
    if (buffer.byteLength > MAX_CHUNK_BYTES) {
      throw new Error('Ukuran potongan data melebihi batas aman.');
    }

    if (buffer.byteLength > 0) {
      await entry.handle.write(buffer, 0, buffer.byteLength);
      entry.sizeBytes += buffer.byteLength;
    }
    return entry.sizeBytes;
  });

  ipcMain.handle('fs:finish-write-stream', async (event, streamId) => {
    assertTrustedIpc(event);
    const entry = activeWriteStreams.get(streamId);
    if (!entry) {
      throw new Error('Sesi penulisan file tidak ditemukan.');
    }
    activeWriteStreams.delete(streamId);
    await entry.handle.close();
    return {
      filePath: entry.targetPath,
      sizeBytes: entry.sizeBytes,
    };
  });

  ipcMain.handle('fs:abort-write-stream', async (event, streamId) => {
    assertTrustedIpc(event);
    const entry = activeWriteStreams.get(streamId);
    if (!entry) return false;
    activeWriteStreams.delete(streamId);
    try {
      await entry.handle.close();
    } catch {
      // Ignore close failure
    }
    try {
      if (fs.existsSync(entry.targetPath)) {
        await fs.promises.unlink(entry.targetPath);
      }
    } catch {
      // Ignore unlink failure
    }
    return true;
  });

  ipcMain.handle('fs:save-recording-buffer', async (event, payload) => {
    assertTrustedIpc(event);
    if (!payload || typeof payload !== 'object') {
      throw new Error('Payload penyimpanan tidak valid.');
    }

    const { fileName, arrayBuffer, directoryPath } = payload;
    const buffer = toBuffer(arrayBuffer);
    if (buffer.byteLength === 0) {
      throw new Error('Berkas video kosong dan tidak dapat disimpan.');
    }

    const targetDir = ensureDirectoryExists(
      typeof directoryPath === 'string' && directoryPath.trim()
        ? directoryPath.trim()
        : getDefaultVideosFolder()
    );
    const safeName = sanitizeWebmFilename(fileName);
    const targetPath = path.resolve(targetDir, safeName);
    if (!targetPath.startsWith(targetDir + path.sep)) {
      throw new Error('Path penyimpanan tidak diizinkan.');
    }

    await fs.promises.writeFile(targetPath, buffer);
    return {
      filePath: targetPath,
      sizeBytes: buffer.byteLength,
    };
  });

  ipcMain.handle('fs:save-recording-dialog', async (event, payload) => {
    assertTrustedIpc(event);
    if (!mainWindow || !payload || typeof payload !== 'object') {
      return { canceled: true, filePath: null };
    }

    const { fileName, arrayBuffer, defaultDir } = payload;
    const buffer = toBuffer(arrayBuffer);

    const safeName = sanitizeWebmFilename(fileName);
    const baseDir =
      typeof defaultDir === 'string' && defaultDir.trim()
        ? ensureDirectoryExists(defaultDir.trim())
        : ensureDirectoryExists(getDefaultVideosFolder());

    const dialogResult = await dialog.showSaveDialog(mainWindow, {
      title: 'Simpan Rekaman Video',
      defaultPath: path.join(baseDir, safeName),
      filters: [{ name: 'Video WebM', extensions: ['webm'] }],
    });

    if (dialogResult.canceled || !dialogResult.filePath) {
      return { canceled: true, filePath: null };
    }

    const resolved = path.resolve(dialogResult.filePath);
    const finalPath = resolved.toLowerCase().endsWith('.webm')
      ? resolved
      : `${resolved}.webm`;

    await fs.promises.writeFile(finalPath, buffer);
    return {
      canceled: false,
      filePath: finalPath,
    };
  });

  ipcMain.handle('fs:open-in-explorer', async (event, targetPath) => {
    assertTrustedIpc(event);
    if (typeof targetPath !== 'string' || !targetPath.trim()) {
      throw new Error('Path folder atau berkas tidak valid.');
    }
    const resolved = path.resolve(targetPath.trim());
    if (!fs.existsSync(resolved)) {
      throw new Error('Berkas atau folder tidak ditemukan di komputer.');
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      await shell.openPath(resolved);
      return;
    }
    if (stat.isFile() && resolved.toLowerCase().endsWith('.webm')) {
      shell.showItemInFolder(resolved);
      return;
    }
    throw new Error('Hanya folder atau berkas video .webm yang diizinkan untuk dibuka.');
  });
}

function createMainWindow() {
  const iconPath = path.join(__dirname, 'resources/icon.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'LAYARKU RECORDER',
    backgroundColor: '#0B0D10',
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isTrustedUrl(targetUrl)) {
      event.preventDefault();
    }
  });

  if (DEV_SERVER_URL) {
    mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  setupPermissions();
  registerIpcHandlers();
  const shortcutsRegistered = registerGlobalShortcuts();
  buildApplicationMenu(shortcutsRegistered);
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  void closeAllWriteStreams();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
