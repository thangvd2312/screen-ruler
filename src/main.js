const {
  app, BrowserWindow, ipcMain, Menu, screen, globalShortcut, Tray, nativeImage,
} = require('electron');
const path = require('path');
const fs = require('fs');

const isMac = process.platform === 'darwin';

const UNITS = ['px', 'cm', 'mm', 'in', 'pt', 'pc', '%'];
const UNIT_LABELS = {
  px: 'Pixel (px)', cm: 'Centimét (cm)', mm: 'Milimét (mm)', in: 'Inch (in)',
  pt: 'Point (pt)', pc: 'Pica (pc)', '%': 'Phần trăm (%)',
};
const SKINS = ['wood', 'steel', 'plastic', 'yellow', 'dark', 'custom'];
const SKIN_LABELS = {
  wood: 'Vân gỗ', steel: 'Thép không gỉ', plastic: 'Nhựa trong suốt',
  yellow: 'Vàng công trường', dark: 'Tối', custom: 'Tuỳ chỉnh màu…',
};
const EDGES = ['top', 'bottom', 'both'];
const EDGE_LABELS = { top: 'Cạnh trên / phải', bottom: 'Cạnh dưới / trái', both: 'Cả hai cạnh' };

const DEFAULTS = {
  orientation: 'horizontal',
  mode: 'ruler',          // 'ruler' | 'guide' (reading guide)
  length: 800,
  thickness: 64,
  guideThickness: 34,
  x: null,
  y: null,
  unit: 'px',
  physicalPx: false,
  skin: 'wood',
  customBg: '#fdfdfd',
  customFg: '#1b1b1b',
  opacity: 1,
  edge: 'top',
  reverse: false,
  showLength: true,
  showMid: false,
  showThirds: false,
  showGolden: false,
  trackMouse: true,
  alwaysOnTop: true,
  locked: false,
  ppi: {},                // displayId -> logical pixels per inch (calibration)
};

const MIN_LEN = 60;
const MAX_LEN = 20000;
const MIN_THICK = 16;
const MAX_THICK = 300;

// ---------------------------------------------------------------- settings
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let S = { ...DEFAULTS };
let saveTimer = null;
let clickThrough = false;

function loadSettings() {
  try {
    const raw = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    S = { ...DEFAULTS, ...raw, ppi: { ...(raw.ppi || {}) } };
  } catch {
    S = { ...DEFAULTS };
  }
}

function saveSettings(now = false) {
  clearTimeout(saveTimer);
  const write = () => {
    try {
      fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
      fs.writeFileSync(settingsFile(), JSON.stringify(S, null, 2));
    } catch (e) { console.error('Không lưu được cài đặt:', e); }
  };
  if (now) write(); else saveTimer = setTimeout(write, 300);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function defaultPpi(d) {
  // Best guess until the user calibrates: Windows logical pixels are nominally 96/inch;
  // built-in Mac Retina panels show ~127 points per real inch at default scaling.
  return isMac && d && d.internal ? 127 : 96;
}

// ---------------------------------------------------------------- windows
let ruler = null;
let settingsWin = null;
let tray = null;

function rulerSize() {
  const thick = S.mode === 'guide' ? S.guideThickness : S.thickness;
  return S.orientation === 'horizontal'
    ? { width: Math.round(S.length), height: Math.round(thick) }
    : { width: Math.round(thick), height: Math.round(S.length) };
}

function displayInfo(win) {
  const d = win && !win.isDestroyed()
    ? screen.getDisplayMatching(win.getBounds())
    : screen.getPrimaryDisplay();
  const key = String(d.id);
  return {
    id: key,
    scale: d.scaleFactor,
    size: d.size,
    ppi: S.ppi[key] || defaultPpi(d),
    calibrated: !!S.ppi[key],
    defaultPpi: defaultPpi(d),
  };
}

function stateFor(win) {
  return { settings: S, display: displayInfo(ruler || win), ownDisplay: displayInfo(win), clickThrough, platform: process.platform };
}

function broadcast() {
  for (const w of [ruler, settingsWin]) {
    if (w && !w.isDestroyed()) w.webContents.send('state', stateFor(w));
  }
  refreshTrayMenu();
  if (isMac && app.isReady()) setAppMenu(); // keep the mac menu-bar checkboxes in sync
}

function onScreen(x, y, w, h) {
  return screen.getAllDisplays().some(({ workArea: a }) =>
    x < a.x + a.width - 20 && x + w > a.x + 20 && y < a.y + a.height - 10 && y + h > a.y + 10);
}

function initialPosition() {
  const { width, height } = rulerSize();
  if (S.x != null && S.y != null && onScreen(S.x, S.y, width, height)) return { x: S.x, y: S.y };
  const a = screen.getPrimaryDisplay().workArea;
  return {
    x: Math.round(a.x + (a.width - width) / 2),
    y: Math.round(a.y + (a.height - height) / 3),
  };
}

function applyBounds() {
  if (!ruler) return;
  const b = ruler.getBounds();
  const size = rulerSize();
  ruler.setBounds({ x: b.x, y: b.y, ...size });
}

function applyTop() {
  if (!ruler) return;
  if (S.alwaysOnTop) {
    ruler.setAlwaysOnTop(true, 'screen-saver');
    if (isMac) ruler.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  } else {
    ruler.setAlwaysOnTop(false);
    if (isMac) ruler.setVisibleOnAllWorkspaces(false, { skipTransformProcessType: true });
  }
}

function createRuler() {
  const size = rulerSize();
  const pos = initialPosition();
  ruler = new BrowserWindow({
    ...size,
    ...pos,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    acceptFirstMouse: true,
    title: 'Screen Ruler',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  ruler.loadFile(path.join(__dirname, 'ruler.html'));
  ruler.once('ready-to-show', () => {
    ruler.setOpacity(S.opacity);
    applyTop();
    ruler.show();
    if (process.env.RULER_SNAPSHOT) snapshot(process.env.RULER_SNAPSHOT);
  });
  ruler.on('moved', rememberPosition);
  ruler.on('closed', () => { ruler = null; app.quit(); });
}

function rememberPosition() {
  if (!ruler) return;
  const b = ruler.getBounds();
  S.x = b.x; S.y = b.y;
  saveSettings();
  broadcast(); // display (scale/ppi) may have changed
}

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 560,
    height: 760,
    minWidth: 480,
    minHeight: 500,
    title: 'Cài đặt – Screen Ruler',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  settingsWin.loadFile(path.join(__dirname, 'settings.html'));
  settingsWin.on('moved', () => settingsWin.webContents.send('state', stateFor(settingsWin)));
  settingsWin.on('closed', () => { settingsWin = null; });
}

// ---------------------------------------------------------------- actions
function update(partial) {
  const geometry = ['orientation', 'mode', 'length', 'thickness', 'guideThickness'];
  if ('length' in partial) partial.length = clamp(Math.round(partial.length), MIN_LEN, MAX_LEN);
  if ('thickness' in partial) partial.thickness = clamp(Math.round(partial.thickness), MIN_THICK, MAX_THICK);
  if ('guideThickness' in partial) partial.guideThickness = clamp(Math.round(partial.guideThickness), 4, MAX_THICK);
  if ('opacity' in partial) partial.opacity = clamp(Number(partial.opacity) || 1, 0.15, 1);
  Object.assign(S, partial);
  if (geometry.some((k) => k in partial)) applyBounds();
  if ('opacity' in partial && ruler) ruler.setOpacity(S.opacity);
  if ('alwaysOnTop' in partial) applyTop();
  saveSettings();
  broadcast();
}

const cycle = (list, cur, dir = 1) => list[(list.indexOf(cur) + dir + list.length) % list.length];

function setClickThrough(on) {
  clickThrough = on;
  if (ruler) ruler.setIgnoreMouseEvents(on, { forward: true });
  broadcast();
}

function toggleVisible() {
  if (!ruler) return;
  if (ruler.isVisible()) ruler.hide(); else { ruler.show(); ruler.focus(); }
  refreshTrayMenu();
}

function moveBy(dx, dy) {
  if (!ruler || S.locked) return;
  const b = ruler.getBounds();
  ruler.setBounds({ x: b.x + dx, y: b.y + dy, ...rulerSize() });
  rememberPosition();
}

function doAction(name, arg) {
  switch (name) {
    case 'orientation':
      return update({ orientation: S.orientation === 'horizontal' ? 'vertical' : 'horizontal' });
    case 'mode':
      return update({ mode: S.mode === 'ruler' ? 'guide' : 'ruler' });
    case 'unit':
      return update({ unit: arg });
    case 'cycle-unit':
      return update({ unit: cycle(UNITS, S.unit, arg || 1) });
    case 'edge':
      return update({ edge: arg });
    case 'cycle-edge':
      return update({ edge: cycle(EDGES, S.edge) });
    case 'skin':
      return update({ skin: arg });
    case 'cycle-skin':
      return update({ skin: cycle(SKINS, S.skin, arg || 1) });
    case 'toggle':
      return update({ [arg]: !S[arg] });
    case 'opacity':
      return update({ opacity: arg });
    case 'opacity-step':
      return update({ opacity: Math.round((S.opacity + arg) * 100) / 100 });
    case 'grow':
      return update({ length: S.length + arg });
    case 'thicken':
      return update(S.mode === 'guide'
        ? { guideThickness: S.guideThickness + arg }
        : { thickness: S.thickness + arg });
    case 'move':
      return moveBy(arg.dx, arg.dy);
    case 'page': {
      // reading guide: jump by its own thickness, perpendicular to its length
      const t = S.mode === 'guide' ? S.guideThickness : S.thickness;
      return S.orientation === 'horizontal' ? moveBy(0, t * arg) : moveBy(t * arg, 0);
    }
    case 'clear-markers':
      if (ruler) ruler.webContents.send('command', 'clear-markers');
      return;
    case 'click-through':
      return setClickThrough(!clickThrough);
    case 'visible':
      return toggleVisible();
    case 'settings':
      return openSettings();
    case 'reset-position': {
      S.x = null; S.y = null;
      const p = initialPosition();
      if (ruler) ruler.setBounds({ ...p, ...rulerSize() });
      return rememberPosition();
    }
    case 'quit':
      return app.quit();
    default:
  }
}

// ---------------------------------------------------------------- menus
function rulerMenuTemplate() {
  const act = (n, a) => () => doAction(n, a);
  const acc = (k) => ({ accelerator: k, registerAccelerator: false });
  return [
    {
      label: 'Chế độ',
      submenu: [
        { label: 'Thước kẻ', type: 'radio', checked: S.mode === 'ruler', click: () => update({ mode: 'ruler' }) },
        { label: 'Dải hướng dẫn đọc', type: 'radio', checked: S.mode === 'guide', click: () => update({ mode: 'guide' }) },
        { type: 'separator' },
        { label: 'Đổi chế độ', ...acc('G'), click: act('mode') },
      ],
    },
    {
      label: 'Hướng',
      submenu: [
        { label: 'Ngang', type: 'radio', checked: S.orientation === 'horizontal', click: () => update({ orientation: 'horizontal' }) },
        { label: 'Dọc', type: 'radio', checked: S.orientation === 'vertical', click: () => update({ orientation: 'vertical' }) },
        { type: 'separator' },
        { label: 'Xoay ngang/dọc', ...acc('V'), click: act('orientation') },
      ],
    },
    {
      label: 'Đơn vị',
      submenu: [
        ...UNITS.map((u) => ({ label: UNIT_LABELS[u], type: 'radio', checked: S.unit === u, click: act('unit', u) })),
        { type: 'separator' },
        { label: 'Đếm pixel vật lý (Retina/HiDPI)', type: 'checkbox', checked: S.physicalPx, ...acc('X'), click: act('toggle', 'physicalPx') },
      ],
    },
    {
      label: 'Vạch chia',
      submenu: [
        ...EDGES.map((e) => ({ label: EDGE_LABELS[e], type: 'radio', checked: S.edge === e, click: act('edge', e) })),
        { type: 'separator' },
        { label: 'Đánh số ngược', type: 'checkbox', checked: S.reverse, ...acc('R'), click: act('toggle', 'reverse') },
        { label: 'Hiện độ dài thước', type: 'checkbox', checked: S.showLength, ...acc('L'), click: act('toggle', 'showLength') },
      ],
    },
    {
      label: 'Đường dóng',
      submenu: [
        { label: 'Trung điểm (½)', type: 'checkbox', checked: S.showMid, ...acc('2'), click: act('toggle', 'showMid') },
        { label: 'Một phần ba (⅓, ⅔)', type: 'checkbox', checked: S.showThirds, ...acc('3'), click: act('toggle', 'showThirds') },
        { label: 'Tỉ lệ vàng (φ)', type: 'checkbox', checked: S.showGolden, ...acc('P'), click: act('toggle', 'showGolden') },
        { type: 'separator' },
        { label: 'Theo dõi vị trí chuột', type: 'checkbox', checked: S.trackMouse, ...acc('M'), click: act('toggle', 'trackMouse') },
        { label: 'Xoá các vạch đo', ...acc('C'), click: act('clear-markers') },
      ],
    },
    {
      label: 'Giao diện',
      submenu: [
        ...SKINS.map((k) => ({
          label: SKIN_LABELS[k], type: 'radio', checked: S.skin === k,
          click: () => (k === 'custom' ? (update({ skin: k }), openSettings()) : update({ skin: k })),
        })),
        { type: 'separator' },
        { label: 'Đổi giao diện', ...acc('S'), click: act('cycle-skin') },
      ],
    },
    {
      label: 'Độ trong suốt',
      submenu: [100, 90, 80, 70, 60, 50, 40, 30].map((p) => ({
        label: `${p}%`, type: 'radio', checked: Math.round(S.opacity * 100) === p, click: act('opacity', p / 100),
      })),
    },
    { type: 'separator' },
    { label: 'Luôn nằm trên cùng', type: 'checkbox', checked: S.alwaysOnTop, ...acc('T'), click: act('toggle', 'alwaysOnTop') },
    { label: 'Khoá vị trí', type: 'checkbox', checked: S.locked, ...acc('K'), click: act('toggle', 'locked') },
    { label: 'Xuyên chuột (click-through)', type: 'checkbox', checked: clickThrough, accelerator: 'CommandOrControl+Alt+T', registerAccelerator: false, click: act('click-through') },
    { label: 'Đưa thước về giữa màn hình', click: act('reset-position') },
    { type: 'separator' },
    { label: 'Đặt độ dài, hiệu chỉnh & cài đặt…', accelerator: 'CommandOrControl+,', registerAccelerator: false, click: act('settings') },
    { label: 'Ẩn thước', accelerator: 'CommandOrControl+Alt+R', registerAccelerator: false, click: act('visible') },
    { label: 'Thoát', accelerator: 'CommandOrControl+Q', registerAccelerator: false, click: act('quit') },
  ];
}

function setAppMenu() {
  if (!isMac) { Menu.setApplicationMenu(null); return; }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: app.name,
      submenu: [
        { role: 'about', label: 'Giới thiệu Screen Ruler' },
        { type: 'separator' },
        { label: 'Cài đặt…', accelerator: 'Command+,', click: () => openSettings() },
        { type: 'separator' },
        { role: 'hide', label: 'Ẩn Screen Ruler' },
        { role: 'hideOthers', label: 'Ẩn ứng dụng khác' },
        { type: 'separator' },
        { role: 'quit', label: 'Thoát Screen Ruler' },
      ],
    },
    { role: 'editMenu', label: 'Sửa' },
    { label: 'Thước', submenu: rulerMenuTemplate() },
    { role: 'windowMenu', label: 'Cửa sổ' },
  ]));
}

function iconPath(name) {
  const base = app.isPackaged ? path.join(process.resourcesPath, 'tray') : path.join(__dirname, '..', 'build', 'tray');
  return path.join(base, name);
}

function createTray() {
  try {
    const img = nativeImage.createFromPath(iconPath(isMac ? 'trayTemplate.png' : 'tray.png'));
    if (img.isEmpty()) return;
    if (isMac) img.setTemplateImage(true);
    tray = new Tray(img);
    tray.setToolTip('Screen Ruler');
    tray.on('click', () => { if (!isMac) toggleVisible(); });
    refreshTrayMenu();
  } catch (e) {
    console.error('Không tạo được tray icon:', e);
  }
}

function refreshTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: ruler && ruler.isVisible() ? 'Ẩn thước' : 'Hiện thước', click: () => doAction('visible') },
    { label: 'Đổi thước kẻ / dải đọc', click: () => doAction('mode') },
    { label: 'Xoay ngang/dọc', click: () => doAction('orientation') },
    { label: 'Xuyên chuột (click-through)', type: 'checkbox', checked: clickThrough, click: () => doAction('click-through') },
    { label: 'Đưa thước về giữa màn hình', click: () => doAction('reset-position') },
    { type: 'separator' },
    { label: 'Cài đặt…', click: () => openSettings() },
    { label: 'Thoát', click: () => app.quit() },
  ]));
}

// ---------------------------------------------------------------- IPC
let press = null;

function senderWin(e) { return BrowserWindow.fromWebContents(e.sender); }

ipcMain.handle('get-state', (e) => stateFor(senderWin(e)));
ipcMain.on('update', (_e, partial) => update(partial || {}));
ipcMain.on('action', (_e, name, arg) => doAction(name, arg));
ipcMain.on('show-menu', () => {
  if (!ruler) return;
  Menu.buildFromTemplate(rulerMenuTemplate()).popup({ window: ruler });
});

ipcMain.on('press-start', () => {
  if (!ruler) return;
  press = { cursor: screen.getCursorScreenPoint(), bounds: ruler.getBounds(), length: S.length };
});
ipcMain.on('drag-move', () => {
  if (!ruler || !press || S.locked) return;
  const p = screen.getCursorScreenPoint();
  ruler.setBounds({
    x: press.bounds.x + p.x - press.cursor.x,
    y: press.bounds.y + p.y - press.cursor.y,
    ...rulerSize(),
  });
});
ipcMain.on('resize-move', () => {
  if (!ruler || !press || S.locked) return;
  const p = screen.getCursorScreenPoint();
  const delta = S.orientation === 'horizontal' ? p.x - press.cursor.x : p.y - press.cursor.y;
  const length = clamp(Math.round(press.length + delta), MIN_LEN, MAX_LEN);
  if (length !== S.length) {
    S.length = length;
    applyBounds(); // renderer redraws on its own resize event; full broadcast happens on press-end
  }
});
ipcMain.on('press-end', () => {
  press = null;
  rememberPosition();
});

// live mouse tracking (cursor may be outside the ruler window)
let lastCursor = null;
function startCursorPolling() {
  setInterval(() => {
    if (!ruler || !ruler.isVisible() || !S.trackMouse || S.mode !== 'ruler' || process.env.RULER_SNAPSHOT) return;
    const p = screen.getCursorScreenPoint();
    const b = ruler.getContentBounds();
    const rel = { x: p.x - b.x, y: p.y - b.y };
    if (lastCursor && lastCursor.x === rel.x && lastCursor.y === rel.y) return;
    lastCursor = rel;
    ruler.webContents.send('cursor', rel);
  }, 16);
}

// dev helper: RULER_SNAPSHOT=out.png RULER_SETTINGS='{"unit":"cm"}' RULER_CURSOR=300 RULER_MARKERS=100,250
function snapshot(out) {
  setTimeout(async () => {
    const cur = Number(process.env.RULER_CURSOR || -1);
    if (cur >= 0) {
      const p = S.orientation === 'horizontal' ? { x: cur, y: 10 } : { x: 10, y: cur };
      ruler.webContents.send('cursor', p);
    }
    if (process.env.RULER_MARKERS) {
      await ruler.webContents.executeJavaScript(
        `window.__setMarkers && window.__setMarkers([${process.env.RULER_MARKERS}])`);
    }
    if (process.env.RULER_EVAL) {
      await ruler.webContents.executeJavaScript(process.env.RULER_EVAL);
      await new Promise((r) => setTimeout(r, 400));
      const b = ruler.getBounds();
      console.log('RESULT', JSON.stringify({ bounds: b, orientation: S.orientation, unit: S.unit, length: S.length, mode: S.mode, reverse: S.reverse, opacity: S.opacity, skin: S.skin }));
    }
    if (process.env.RULER_SNAPSHOT_SETTINGS) openSettings();
    setTimeout(async () => {
      const target = process.env.RULER_SNAPSHOT_SETTINGS ? settingsWin : ruler;
      const img = await target.webContents.capturePage();
      fs.writeFileSync(out, img.toPNG());
      app.quit();
    }, process.env.RULER_SNAPSHOT_SETTINGS ? 1500 : 300);
  }, 600);
}

// ---------------------------------------------------------------- app
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (ruler) { ruler.show(); ruler.focus(); }
  });

  if (process.env.RULER_USERDATA) app.setPath('userData', process.env.RULER_USERDATA);

  app.whenReady().then(() => {
    app.setName('Screen Ruler');
    loadSettings();
    if (process.env.RULER_SETTINGS) Object.assign(S, JSON.parse(process.env.RULER_SETTINGS));
    setAppMenu();
    createRuler();
    createTray();
    startCursorPolling();

    globalShortcut.register('CommandOrControl+Alt+R', toggleVisible);
    globalShortcut.register('CommandOrControl+Alt+T', () => setClickThrough(!clickThrough));

    screen.on('display-metrics-changed', broadcast);
    screen.on('display-added', broadcast);
    screen.on('display-removed', broadcast);

    app.on('activate', () => { if (ruler) { ruler.show(); ruler.focus(); } });
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    saveSettings(true);
  });
  app.on('window-all-closed', () => app.quit());
}
