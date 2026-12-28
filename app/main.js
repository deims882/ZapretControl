'use strict';

const { app, BrowserWindow, ipcMain, Menu, shell, globalShortcut, dialog } = require('electron');
const path = require('path');
const { createBackend } = require('./backend');
const {
  DEFAULT_HOTKEY,
  normalizeAccelerator,
  acceleratorTokens,
  acceleratorLabel,
  isHotkeyEnabled,
} = require('./hotkey');

const APP_NAME = 'Zapret Control';
app.setName(APP_NAME);

// Electron/Chromium must not depend on the folder the shortcut was started from:
// resolve the working directory from the location of the executable instead.
try {
  process.chdir(path.dirname(app.getPath('exe')));
} catch {
  /* ignore */
}

// On Windows a hidden/occluded window can stop painting until it is focused again,
// which looks like "the app did not start". Disabling native occlusion tracking avoids it.
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
  try {
    app.setAppUserModelId('com.zapretcontrol.app');
  } catch {
    /* ignore */
  }
}

let mainWindow = null;
let backend = null;
let hotkeyRegistered = false;
let hotkeyEnabled = false;
let currentHotkey = DEFAULT_HOTKEY;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

function hotkeyInfo() {
  return {
    accelerator: currentHotkey,
    label: acceleratorLabel(currentHotkey, process.platform),
    tokens: acceleratorTokens(currentHotkey, process.platform),
    enabled: hotkeyEnabled,
    registered: hotkeyRegistered,
    defaultAccelerator: DEFAULT_HOTKEY,
    defaultLabel: acceleratorLabel(DEFAULT_HOTKEY, process.platform),
  };
}

function handleHotkeyToggle() {
  if (!hotkeyEnabled || !backend || backend.isBusy()) return;
  backend.toggle().catch(() => {});
}

function registerGlobalHotkey(accelerator) {
  if (!accelerator) return false;
  try {
    const registered = globalShortcut.register(accelerator, handleHotkeyToggle);
    return Boolean(registered) && globalShortcut.isRegistered(accelerator);
  } catch {
    return false;
  }
}

function unregisterGlobalHotkey(accelerator) {
  if (!accelerator) return;
  try {
    if (globalShortcut.isRegistered(accelerator)) globalShortcut.unregister(accelerator);
  } catch {
    /* ignore */
  }
}

async function changeHotkey(requested) {
  const normalized = normalizeAccelerator(requested);
  if (!normalized) {
    return {
      ok: false,
      error: 'Нужно сочетание с Ctrl (Cmd на macOS): буква A–Z, цифра 0–9, F1–F24, стрелка или служебная клавиша.',
      hotkey: hotkeyInfo(),
    };
  }

  if (!hotkeyEnabled) {
    if (normalized === currentHotkey) {
      return { ok: true, error: null, hotkey: hotkeyInfo() };
    }
    currentHotkey = normalized;
    if (backend) {
      backend.config.hotkey = normalized;
      await backend.saveConfig();
      backend._log(
        `Горячая клавиша изменена: ${acceleratorLabel(normalized, process.platform)} (выключена).`,
        'info',
      );
    }
    return { ok: true, error: null, hotkey: hotkeyInfo() };
  }

  if (normalized === currentHotkey) {
    if (!hotkeyRegistered) hotkeyRegistered = registerGlobalHotkey(currentHotkey);
    return {
      ok: hotkeyRegistered,
      error: hotkeyRegistered
        ? null
        : 'Не удалось зарегистрировать сочетание глобально — возможно, его уже использует другая программа. Пока окно открыто, оно работает.',
      hotkey: hotkeyInfo(),
    };
  }

  const previous = currentHotkey;
  const wasRegistered = hotkeyRegistered;
  if (wasRegistered) unregisterGlobalHotkey(previous);
  hotkeyRegistered = false;

  if (!registerGlobalHotkey(normalized)) {
    currentHotkey = previous;
    hotkeyRegistered = wasRegistered ? registerGlobalHotkey(previous) : false;
    return {
      ok: false,
      error: 'Не удалось назначить сочетание — возможно, его уже использует другая программа.',
      hotkey: hotkeyInfo(),
    };
  }

  currentHotkey = normalized;
  hotkeyRegistered = true;
  if (backend) {
    backend.config.hotkey = normalized;
    await backend.saveConfig();
    backend._log(`Горячая клавиша изменена: ${acceleratorLabel(normalized, process.platform)}.`, 'info');
  }
  return { ok: true, error: null, hotkey: hotkeyInfo() };
}

async function setHotkeyEnabled(requested) {
  const nextEnabled = isHotkeyEnabled(requested);
  if (nextEnabled === hotkeyEnabled) {
    if (nextEnabled && !hotkeyRegistered) {
      hotkeyRegistered = registerGlobalHotkey(currentHotkey);
    }
    return { ok: true, error: null, hotkey: hotkeyInfo() };
  }

  if (nextEnabled) {
    hotkeyEnabled = true;
    hotkeyRegistered = registerGlobalHotkey(currentHotkey);
    if (backend) {
      if (hotkeyRegistered) {
        backend._log(
          `Горячая клавиша включена: ${acceleratorLabel(currentHotkey, process.platform)}.`,
          'info',
        );
      } else {
        backend._log(
          `Не удалось зарегистрировать ${acceleratorLabel(currentHotkey, process.platform)} глобально — клавиша работает, пока окно Zapret Control открыто.`,
          'warn',
        );
      }
    }
  } else {
    unregisterGlobalHotkey(currentHotkey);
    hotkeyEnabled = false;
    hotkeyRegistered = false;
    if (backend) backend._log('Горячая клавиша выключена.', 'info');
  }

  if (backend) {
    backend.config.hotkeyEnabled = hotkeyEnabled;
    await backend.saveConfig();
  }
  return { ok: true, error: null, hotkey: hotkeyInfo() };
}

function buildMacMenu() {
  const template = [
    {
      label: APP_NAME,
      submenu: [
        { role: 'about', label: `О ${APP_NAME}` },
        { type: 'separator' },
        { role: 'hide', label: `Скрыть ${APP_NAME}` },
        { role: 'hideOthers', label: 'Скрыть остальные' },
        { role: 'unhide', label: 'Показать все' },
        { type: 'separator' },
        { role: 'quit', label: `Завершить ${APP_NAME}`, accelerator: 'Command+Q' },
      ],
    },
    {
      label: 'Правка',
      submenu: [
        { role: 'undo', label: 'Отменить' },
        { role: 'redo', label: 'Повторить' },
        { type: 'separator' },
        { role: 'cut', label: 'Вырезать' },
        { role: 'copy', label: 'Копировать' },
        { role: 'paste', label: 'Вставить' },
        { role: 'selectAll', label: 'Выделить все' },
      ],
    },
    {
      label: 'Окно',
      submenu: [
        { role: 'minimize', label: 'Свернуть' },
        { role: 'close', label: 'Закрыть окно' },
        { type: 'separator' },
        { role: 'front', label: 'Все окна поверх' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const isMac = process.platform === 'darwin';
  const isLinux = process.platform === 'linux';
  // Windows: transparent window with a 10px inset for the rounded card + shadow.
  // Linux (Wayland): native alpha is unreliable, so use an opaque, clean 960x680 frame.
  // macOS: opaque 960x680 window with native traffic lights (hiddenInset title bar).
  const opaque = isLinux || isMac;
  const width = opaque ? 960 : 980;
  const height = opaque ? 680 : 700;

  const options = {
    width,
    height,
    minWidth: width,
    minHeight: height,
    maxWidth: width,
    maxHeight: height,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: APP_NAME,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  };

  if (isMac) {
    Object.assign(options, {
      useContentSize: true,
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 18, y: 21 },
      backgroundColor: '#f1f1ec',
    });
  } else {
    Object.assign(options, {
      frame: false,
      transparent: !opaque,
      backgroundColor: opaque ? '#f1f1ec' : '#00000000',
    });
  }

  mainWindow = new BrowserWindow(options);

  if (!isMac) mainWindow.setMenuBarVisibility(false);

  // Never rely on a single event to reveal the window: with transparent frameless windows
  // or slow first launches `ready-to-show` can be missed, leaving an invisible process.
  const win = mainWindow;
  let revealed = false;
  let revealTimer = null;
  const reveal = () => {
    if (revealed || !mainWindow || mainWindow !== win || win.isDestroyed()) return;
    revealed = true;
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }
    try {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    } catch {
      /* ignore */
    }
  };

  win.once('ready-to-show', reveal);
  win.webContents.once('did-finish-load', reveal);
  win.webContents.once('did-fail-load', reveal);
  revealTimer = setTimeout(reveal, 1800);

  // Recover automatically if the renderer crashes instead of staying on a blank window.
  let rendererRecoveries = 0;
  win.webContents.on('render-process-gone', (_event, details) => {
    if (!mainWindow || mainWindow !== win || win.isDestroyed()) return;
    if (details && details.reason === 'clean-exit') return;
    if (rendererRecoveries >= 3) return;
    rendererRecoveries += 1;
    setTimeout(() => {
      if (!mainWindow || mainWindow !== win || win.isDestroyed()) return;
      win.reload();
      reveal();
    }, 400);
  });

  win.on('unresponsive', () => {
    if (!mainWindow || mainWindow !== win || win.isDestroyed()) return;
    try {
      win.reload();
    } catch {
      /* ignore */
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), {
    query: { platform: process.platform },
  });

  win.on('closed', () => {
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }
    if (mainWindow === win) mainWindow = null;
  });
}

function wireIpc(service) {
  ipcMain.handle('zapret:get-state', () => service.getState());
  ipcMain.handle('zapret:toggle', () => service.toggle());
  ipcMain.handle('zapret:update', () => service.update());
  ipcMain.handle('zapret:select-strategy', (_event, file) => {
    if (typeof file !== 'string' || file.length > 120) return service.getState();
    return service.selectStrategy(file);
  });
  ipcMain.handle('zapret:check-updates', () => service.checkForUpdates({ silent: false }));
  ipcMain.handle('zapret:diagnose', () => service.diagnose());

  ipcMain.handle('zapret:traffic-toggle', (_event, id, selected) => {
    if (typeof id !== 'string' || id.length > 80 || typeof selected !== 'boolean') {
      return { ok: false, error: 'Некорректный запрос.', state: service.getState() };
    }
    return service.toggleTraffic(id, selected);
  });
  ipcMain.handle('zapret:traffic-add-site', (_event, rawDomain) => {
    if (typeof rawDomain !== 'string' || rawDomain.length > 1000) {
      return { ok: false, error: 'Введите домен, например soundcloud.com.', state: service.getState() };
    }
    return service.addCustomSite(rawDomain);
  });
  ipcMain.handle('zapret:traffic-set-domains', (_event, id, rawText) => {
    if (typeof id !== 'string' || id.length > 80 || typeof rawText !== 'string' || rawText.length > 4000) {
      return { ok: false, error: 'Укажите домены через запятую или с новой строки.', state: service.getState() };
    }
    return service.setCustomDomains(id, rawText);
  });
  ipcMain.handle('zapret:traffic-remove-custom', (_event, id) => {
    if (typeof id !== 'string' || id.length > 80) {
      return { ok: false, error: 'Запись не найдена.', state: service.getState() };
    }
    return service.removeCustom(id);
  });
  ipcMain.handle('zapret:traffic-pick-exe', async () => {
    if (service.state.platform !== 'win32') {
      return service._unsupportedTraffic();
    }
    let result;
    try {
      result = await dialog.showOpenDialog(mainWindow, {
        title: 'Выберите приложение (.exe)',
        properties: ['openFile'],
        filters: [{ name: 'Приложение Windows (*.exe)', extensions: ['exe'] }],
      });
    } catch (error) {
      return { ok: false, error: `Не удалось открыть выбор файла: ${error.message}`, state: service.getState() };
    }
    if (result.canceled || !result.filePaths || !result.filePaths.length) {
      return { ok: false, canceled: true, error: null, state: service.getState() };
    }
    const filePath = result.filePaths[0];
    const fileName = path.basename(filePath);
    return service.addExeApp(filePath, fileName);
  });

  ipcMain.handle('shell:open-external', (_event, url) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && ['github.com', 'www.github.com'].includes(parsed.hostname)) {
        return shell.openExternal(parsed.toString()).then(
          () => true,
          () => false,
        );
      }
    } catch {
      /* ignore */
    }
    return false;
  });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: process.platform,
    hotkey: hotkeyInfo(),
  }));

  ipcMain.handle('app:set-hotkey', (_event, accelerator) => {
    const safe = typeof accelerator === 'string' && accelerator.length <= 80 ? accelerator : '';
    return changeHotkey(safe);
  });

  ipcMain.handle('app:set-hotkey-enabled', (_event, enabled) => {
    if (typeof enabled !== 'boolean') {
      return { ok: false, error: 'Некорректное значение переключателя.', hotkey: hotkeyInfo() };
    }
    return setHotkeyEnabled(enabled);
  });

  ipcMain.on('window:minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });
  ipcMain.on('window:close', () => {
    if (mainWindow) mainWindow.close();
  });
}

app.whenReady().then(async () => {
  if (!gotLock) return;
  if (process.platform === 'darwin') {
    app.setAboutPanelOptions({
      applicationName: APP_NAME,
      applicationVersion: app.getVersion(),
      copyright: 'Zapret Control contributors. Движок: Flowseal ZapretMac (MIT).',
    });
    buildMacMenu();
    if (app.dock) {
      try {
        app.dock.setIcon(path.join(__dirname, '..', 'assets', 'icon.png'));
      } catch {
        /* bundled icon.icns is used in packaged builds */
      }
    }
  } else {
    Menu.setApplicationMenu(null);
  }

  backend = createBackend(app);
  wireIpc(backend);

  backend.on('state', (state) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('zapret:state', state);
    }
  });

  // Show the window first. Backend initialization reads config, scans Zapret files
  // and copies the bundled payload — none of that should delay the first paint.
  createWindow();
  backend.startPolling(2500);

  try {
    await backend.init();
  } catch (error) {
    console.error('Backend init failed:', error);
  }

  const savedHotkey = normalizeAccelerator(backend.config && backend.config.hotkey);
  currentHotkey = savedHotkey || DEFAULT_HOTKEY;
  hotkeyEnabled = isHotkeyEnabled(backend.config && backend.config.hotkeyEnabled);
  hotkeyRegistered = hotkeyEnabled ? registerGlobalHotkey(currentHotkey) : false;

  // Check for a newer Zapret in the background, without blocking the UI.
  setTimeout(() => {
    backend.checkForUpdates({ silent: true }).catch(() => {});
  }, 700);
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('second-instance', () => {
  if (!gotLock || !app.isReady() || !backend) return;
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  try {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  } catch {
    /* ignore */
  }
});

app.on('activate', () => {
  if (process.platform !== 'darwin' || !backend) return;
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    backend.startPolling(2500);
  }
});

app.on('window-all-closed', () => {
  // On macOS the app stays in the Dock/menu bar until the user quits it explicitly.
  if (process.platform === 'darwin') return;
  if (backend) backend.stopPolling();
  app.quit();
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});
process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error);
});
