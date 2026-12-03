// Renders the app + tray icons with a canvas. Run: npm run icons
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const draw = `
function make(size, kind) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const s = size / 1024;
  g.scale(s, s);
  if (kind === 'app') {
    // rounded squircle background
    const bg = g.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0, '#2b3a55'); bg.addColorStop(1, '#141c2b');
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(64, 64, 896, 896, 200); g.fill();
    // tilted wooden ruler
    g.save();
    g.translate(512, 512); g.rotate(-Math.PI / 4);
    const w = 1000, h = 250;
    const wood = g.createLinearGradient(0, -h / 2, 0, h / 2);
    wood.addColorStop(0, '#f0c98f'); wood.addColorStop(1, '#c98a45');
    g.fillStyle = wood;
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 16;
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 26); g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = '#3b2210'; g.lineWidth = 12; g.lineCap = 'round';
    for (let i = 0; i <= 20; i++) {
      const x = -w / 2 + 60 + i * 44;
      const len = i % 10 === 0 ? 130 : i % 5 === 0 ? 95 : 55;
      g.beginPath(); g.moveTo(x, -h / 2 + 10); g.lineTo(x, -h / 2 + 10 + len); g.stroke();
    }
    // red measuring line
    g.strokeStyle = '#ef5350'; g.lineWidth = 14;
    g.beginPath(); g.moveTo(-w / 2 + 60 + 13 * 44, -h / 2 - 40); g.lineTo(-w / 2 + 60 + 13 * 44, h / 2 + 40); g.stroke();
    g.restore();
  } else {
    // tray: simple ruler glyph
    const col = kind === 'template' ? '#000' : '#f2c14e';
    g.fillStyle = col; g.strokeStyle = kind === 'template' ? '#000' : '#3b2210';
    g.save(); g.translate(512, 512); g.rotate(-Math.PI / 4);
    if (kind === 'template') {
      g.lineWidth = 80; g.strokeRect(-450, -150, 900, 300);
      g.lineWidth = 70;
      for (let i = -3; i <= 3; i++) { const x = i * 120; g.beginPath(); g.moveTo(x, -150); g.lineTo(x, i % 2 ? -40 : 20); g.stroke(); }
    } else {
      g.beginPath(); g.roundRect(-480, -170, 960, 340, 40); g.fill();
      g.lineWidth = 70;
      for (let i = -3; i <= 3; i++) { const x = i * 120; g.beginPath(); g.moveTo(x, -170); g.lineTo(x, i % 2 ? -50 : 30); g.stroke(); }
    }
    g.restore();
  }
  return c.toDataURL('image/png');
}
({
  icon: make(1024, 'app'),
  tray: make(32, 'color'),
  tray16: make(16, 'color'),
  template: make(16, 'template'),
  template2x: make(32, 'template'),
});
`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,<html><body></body></html>');
  const out = await win.webContents.executeJavaScript(draw);
  const root = path.join(__dirname, '..', 'build');
  fs.mkdirSync(path.join(root, 'tray'), { recursive: true });
  const save = (file, url) => fs.writeFileSync(path.join(root, file), Buffer.from(url.split(',')[1], 'base64'));
  save('icon.png', out.icon);
  save('tray/tray.png', out.tray16);
  save('tray/tray@2x.png', out.tray);
  save('tray/trayTemplate.png', out.template);
  save('tray/trayTemplate@2x.png', out.template2x);
  console.log('Icons written to', root);
  app.quit();
});
