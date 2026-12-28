import { extname, join } from 'node:path';
import { BrowserWindow, Menu, app, nativeTheme, screen, session } from 'electron';
import { macMenu } from './menu.ts';
import { PAGE, servePage } from './page.ts';

/**
 * The application: one window, and the sandbox in it. Electron brings the browser that draws it,
 * so whoever plays has nothing to install, and nothing is fetched from the net.
 */

const mac = process.platform === 'darwin';

/** The colour of the page (`--page` in base.css), for the moment before it is there. */
const PAPER = '#e2d6b8';

/** The least room in which all the controls still fit. */
const LEAST = { width: 1040, height: 660 };

// In a folder whose name stays, whatever the application is called one day: the table on which somebody builds is in it.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', join(app.getPath('appData'), 'train-sandbox'));

/** One side of the window to begin with: nine tenths of the screen, but all of a small one. */
const roomy = (whole: number, enough: number): number => Math.round(Math.max(Math.min(whole, enough), whole * 0.9));

function openWindow(): void {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const window = new BrowserWindow({
    // Electron remembers under this name where the window was and how large
    name: 'sandbox',
    windowStatePersistence: true,
    width: roomy(width, 1440),
    height: roomy(height, 900),
    // unless the whole screen is smaller
    minWidth: Math.min(LEAST.width, width),
    minHeight: Math.min(LEAST.height, height),
    backgroundColor: PAPER,
    show: false,
    // no checking of spelling: there is nothing to write, and on Windows it would fetch a dictionary
    webPreferences: { spellcheck: false },
  });
  window.once('ready-to-show', () => window.show());

  // The page leads nowhere, and a file dropped on it must not take its place.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  // On a Mac the menu and the green button do this.
  if (!mac) {
    window.webContents.on('before-input-event', (event, { type, key }) => {
      if (type !== 'keyDown' || key !== 'F11') return;
      window.setFullScreen(!window.isFullScreen());
      event.preventDefault();
    });
  }
  void window.loadURL(PAGE);
}

/** Has what the page keeps written to the disk. Chromium puts that off, for a minute when there is much of it. */
const writeDown = (): void => session.defaultSession.flushStorageData();

/** The files that the page makes, by how their names end. */
const FILES: Record<string, string> = { json: '火车沙盘的布局', csv: '零件清单（表格）' };

/** A layout that is sent out becomes a file, and so does the list of its parts. Whoever sends it says where. */
function askWhere(): void {
  session.defaultSession.on('will-download', (_, item) => {
    const name = item.getFilename();
    const ending = extname(name).slice(1);
    item.setSaveDialogOptions({ defaultPath: join(app.getPath('documents'), name), filters: [{ name: FILES[ending] ?? ending, extensions: [ending] }] });
  });
}

/** Two windows would write over each other's table, so a second start only shows the first one. */
function showWindow(): void {
  const [window] = BrowserWindow.getAllWindows();
  if (window?.isMinimized()) window.restore();
  window?.focus();
}

function start(): void {
  // the frame of the window too: nothing here is dark
  nativeTheme.themeSource = 'light';
  Menu.setApplicationMenu(mac ? macMenu() : null);
  servePage();
  askWhere();
  openWindow();
  // so that a power cut costs no more than the last few pieces of track
  setInterval(writeDown, 10_000);
}

if (app.requestSingleInstanceLock()) {
  // the name under which the installer enters it, or the taskbar of Windows takes it for another application
  app.setAppUserModelId('io.github.zyu1123.train-sandbox');
  app.on('second-instance', showWindow);
  app.on('window-all-closed', () => app.quit());
  // where the trains stopped is only known as the page closes
  app.on('will-quit', writeDown);
  // not awaited: Electron is not ready before this file has been read to its end
  void app.whenReady().then(start);
} else {
  app.quit();
}
