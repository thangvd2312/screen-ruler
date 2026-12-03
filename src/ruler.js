/* global Units */
(() => {
  const api = window.ruler;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');

  let S = null;          // settings
  let D = null;          // display info of the ruler { scale, ppi, ... }
  let clickThrough = false;
  let cursor = null;     // cursor position relative to the window
  let markers = [];      // marker positions along the ruler (logical px from start)
  let press = null;      // active pointer interaction
  let hoverHandle = false;
  let bgCache = null;

  const HANDLE = 12;     // resize grip size at the far end
  const FONT = '"Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif';

  const SKIN_FG = {
    wood: '#2a1606', steel: '#17191c', plastic: '#0b2742', yellow: '#111111', dark: '#ececec',
  };
  const COLORS = { marker: '#e53935', cursor: '#1e88e5', fraction: '#8e24aa' };

  // ------------------------------------------------------------ geometry
  const horiz = () => S.orientation === 'horizontal';
  const W = () => window.innerWidth;
  const H = () => window.innerHeight;
  const L = () => (horiz() ? W() : H());   // length along the ruler
  const T = () => (horiz() ? H() : W());   // thickness across the ruler

  function toRuler(x, y) {
    // window coordinates -> (along, across); across 0 = "top" edge (right edge when vertical)
    return horiz() ? { a: x, c: y } : { a: y, c: W() - x };
  }

  function upx() {
    return Units.unitPx(S.unit, { ppi: D.ppi, scale: D.scale, physical: S.physicalPx, length: L() });
  }
  const valueAt = (a) => (S.reverse ? L() - a : a) / upx();
  const posOf = (v) => (S.reverse ? L() - v * upx() : v * upx());
  const fg = () => (S.skin === 'custom' ? S.customFg : SKIN_FG[S.skin] || '#111');
  const unitLabel = () => (S.unit === 'px' && S.physicalPx ? 'px (vật lý)' : S.unit);
  const fmtVal = (v) => Units.fmt(v, Units.decimalsFor(S.unit));

  // ------------------------------------------------------------ backgrounds
  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function buildBackground(len, th, dpr) {
    const key = [len, th, dpr, S.skin, S.customBg, S.mode].join('|');
    if (bgCache && bgCache.key === key) return bgCache.canvas;
    const off = document.createElement('canvas');
    off.width = Math.ceil(len * dpr);
    off.height = Math.ceil(th * dpr);
    const g = off.getContext('2d');
    g.scale(dpr, dpr);
    const r = Math.min(4, th / 4);
    roundRect(g, 0.5, 0.5, len - 1, th - 1, r);
    g.save();
    g.clip();
    const rand = rng(len * 31 + th * 7);

    switch (S.skin) {
      case 'wood': {
        const grad = g.createLinearGradient(0, 0, 0, th);
        grad.addColorStop(0, '#e2b77c');
        grad.addColorStop(0.5, '#cf9a5c');
        grad.addColorStop(1, '#b98042');
        g.fillStyle = grad;
        g.fillRect(0, 0, len, th);
        // grain
        for (let i = 0; i < th * 1.6; i++) {
          const y0 = rand() * th;
          const amp = 1 + rand() * 3;
          const freq = 0.004 + rand() * 0.01;
          const phase = rand() * 100;
          g.strokeStyle = rand() < 0.5 ? `rgba(110,60,20,${0.05 + rand() * 0.12})` : `rgba(255,230,190,${0.04 + rand() * 0.08})`;
          g.lineWidth = 0.5 + rand() * 1.4;
          g.beginPath();
          for (let x = 0; x <= len; x += 8) {
            const y = y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1 + phase) * amp * 0.3;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.stroke();
        }
        // a few knots
        for (let k = 0; k < Math.max(1, len / 500); k++) {
          const kx = rand() * len, ky = th * (0.3 + rand() * 0.4);
          for (let ring = 1; ring < 5; ring++) {
            g.strokeStyle = `rgba(100,55,20,${0.18 - ring * 0.03})`;
            g.lineWidth = 0.8;
            g.beginPath();
            g.ellipse(kx, ky, ring * 4, ring * 1.3, 0, 0, Math.PI * 2);
            g.stroke();
          }
        }
        break;
      }
      case 'steel': {
        const grad = g.createLinearGradient(0, 0, 0, th);
        grad.addColorStop(0, '#f1f3f5');
        grad.addColorStop(0.35, '#c4c9ce');
        grad.addColorStop(0.6, '#dde1e4');
        grad.addColorStop(1, '#a3a9af');
        g.fillStyle = grad;
        g.fillRect(0, 0, len, th);
        for (let i = 0; i < th * 4; i++) {
          const y = rand() * th;
          g.strokeStyle = rand() < 0.5 ? `rgba(255,255,255,${rand() * 0.25})` : `rgba(60,65,70,${rand() * 0.12})`;
          g.lineWidth = 0.5;
          g.beginPath();
          const x0 = rand() * len;
          g.moveTo(x0, y);
          g.lineTo(x0 + 40 + rand() * len * 0.6, y);
          g.stroke();
        }
        break;
      }
      case 'plastic': {
        g.fillStyle = S.mode === 'guide' ? 'rgba(170,215,255,0.28)' : 'rgba(215,235,255,0.55)';
        g.fillRect(0, 0, len, th);
        const shine = g.createLinearGradient(0, 0, 0, th);
        shine.addColorStop(0, 'rgba(255,255,255,0.55)');
        shine.addColorStop(0.45, 'rgba(255,255,255,0.08)');
        shine.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = shine;
        g.fillRect(0, 0, len, th);
        break;
      }
      case 'yellow': {
        const grad = g.createLinearGradient(0, 0, 0, th);
        grad.addColorStop(0, '#ffd42a');
        grad.addColorStop(1, '#efb800');
        g.fillStyle = grad;
        g.fillRect(0, 0, len, th);
        break;
      }
      case 'dark': {
        const grad = g.createLinearGradient(0, 0, 0, th);
        grad.addColorStop(0, '#2b3038');
        grad.addColorStop(1, '#1b1f25');
        g.fillStyle = grad;
        g.fillRect(0, 0, len, th);
        break;
      }
      default: // custom
        g.fillStyle = S.customBg;
        g.fillRect(0, 0, len, th);
    }
    g.restore();

    g.strokeStyle = S.skin === 'plastic' ? 'rgba(20,60,100,0.55)' : 'rgba(0,0,0,0.35)';
    g.lineWidth = 1;
    roundRect(g, 0.5, 0.5, len - 1, th - 1, r);
    g.stroke();

    bgCache = { key, canvas: off };
    return off;
  }

  // ------------------------------------------------------------ drawing
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W() * dpr);
    canvas.height = Math.round(H() * dpr);
  }

  let frame = 0;
  function requestDraw() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; draw(); });
  }

  function draw() {
    if (!S || !D) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(W() * dpr) || canvas.height !== Math.round(H() * dpr)) resizeCanvas();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W(), H());
    if (!horiz()) { ctx.translate(W(), 0); ctx.rotate(Math.PI / 2); }

    const len = L(), th = T();
    if (S.mode === 'guide') drawGuide(len, th, dpr);
    else drawRuler(len, th, dpr);
  }

  function edges() {
    return S.edge === 'both' ? ['top', 'bottom'] : [S.edge];
  }

  function tickMax(th) {
    return S.edge === 'both' ? th * 0.33 : th * 0.46;
  }

  /** free band across the ruler that is not covered by ticks: [c0, c1] */
  function freeBand(th) {
    const m = tickMax(th) + 2;
    if (S.edge === 'top') return [m, th];
    if (S.edge === 'bottom') return [0, th - m];
    return [m, th - m];
  }

  function line(a, c0, c1) {
    ctx.beginPath();
    ctx.moveTo(Math.round(a) + 0.5, c0);
    ctx.lineTo(Math.round(a) + 0.5, c1);
    ctx.stroke();
  }

  function pill(text, a, c, color, align) {
    ctx.font = `600 11px ${FONT}`;
    const w = ctx.measureText(text).width + 8;
    let x = align === 'left' ? a - w - 4 : a + 4;
    x = Math.max(2, Math.min(L() - w - 2, x));
    ctx.fillStyle = color;
    roundRect(ctx, x, c - 8, w, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 4, c + 0.5);
  }

  function drawRuler(len, th, dpr) {
    ctx.drawImage(buildBackground(len, th, dpr), 0, 0, len, th);

    const u = upx();
    const color = fg();
    const fontSize = Math.max(9, Math.min(12, th * 0.19));
    ctx.font = `${fontSize}px ${FONT}`;
    const measure = (v) => ctx.measureText(fmtVal(v)).width;
    const { label, levels } = Units.tickLevels(S.unit, u, measure);
    const maxV = len / u;
    const tm = tickMax(th);

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1;
    ctx.textBaseline = 'middle';

    for (const edge of edges()) {
      const top = edge === 'top';
      const seen = new Set();
      for (const lvl of levels) {
        const n = Math.floor(maxV / lvl.step + 1e-6);
        for (let i = 0; i <= n; i++) {
          const v = i * lvl.step;
          const key = Math.round(v * 1e6);
          if (seen.has(key)) continue;
          seen.add(key);
          const a = Math.min(posOf(v), len - 1);
          const h = tm * lvl.h;
          if (top) line(a, 0, h); else line(a, th - h, th);
          if (lvl.step === label) {
            const txt = fmtVal(v);
            const w = ctx.measureText(txt).width;
            const tx = S.reverse ? a - 3 - w : a + 3;
            if (tx < 1 || tx + w > len - 2) continue;
            const ty = top ? tm * 0.62 + fontSize * 0.5 + 1 : th - tm * 0.62 - fontSize * 0.5 - 1;
            ctx.textAlign = 'left';
            ctx.fillText(txt, tx, ty);
          }
        }
      }
    }

    const [f0, f1] = freeBand(th);
    const mid = (f0 + f1) / 2;

    // total length
    if (S.showLength && f1 - f0 > 10) {
      ctx.font = `${Math.max(9, fontSize - 1)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = color;
      ctx.fillText(`${fmtVal(maxV)} ${unitLabel()}`, len / 2, f1 - f0 > 30 ? f0 + 8 : mid);
      ctx.globalAlpha = 1;
    }

    // fraction guides
    const fr = [];
    if (S.showMid) fr.push([0.5, '½']);
    if (S.showThirds) fr.push([1 / 3, '⅓'], [2 / 3, '⅔']);
    if (S.showGolden) fr.push([0.381966, 'φ'], [0.618034, 'φ']);
    if (fr.length) {
      ctx.save();
      ctx.strokeStyle = COLORS.fraction;
      ctx.fillStyle = COLORS.fraction;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      for (const [f, sym] of fr) {
        const a = len * f;
        line(a, 0, th);
        ctx.fillText(sym, Math.round(a) + 8, f1 - f0 > 30 ? f1 - 8 : mid);
      }
      ctx.restore();
    }

    const low = f1 - f0 > 30 ? f1 - 10 : mid;
    drawMarkers(len, th, low);
    drawCursor(len, th, f1 - f0 > 30 ? f0 + 9 : mid);
    drawHandle(len, th, color);
  }

  function drawMarkers(len, th, mid) {
    if (!markers.length) return;
    const sorted = [...markers].sort((p, q) => p - q);
    ctx.save();
    ctx.strokeStyle = COLORS.marker;
    ctx.lineWidth = 1;
    for (const a of sorted) line(a, 0, th);
    // spans between consecutive markers
    for (let i = 1; i < sorted.length; i++) {
      const a0 = sorted[i - 1], a1 = sorted[i];
      const y = Math.round(mid) + 0.5;
      ctx.beginPath();
      ctx.moveTo(a0, y); ctx.lineTo(a1, y);
      ctx.stroke();
      const txt = `${fmtVal((a1 - a0) / upx())} ${unitLabel()}`;
      ctx.font = `600 11px ${FONT}`;
      const w = ctx.measureText(txt).width + 8;
      const cx = (a0 + a1) / 2;
      pill(txt, cx - w / 2 - 4, y, COLORS.marker);
    }
    if (sorted.length === 1) {
      const a = sorted[0];
      pill(`${fmtVal(valueAt(a))} ${unitLabel()}`, a, mid, COLORS.marker, a > len - 90 ? 'left' : 'right');
    }
    ctx.restore();
  }

  function drawCursor(len, th, mid) {
    if (!S.trackMouse || !cursor) return;
    const { a } = toRuler(cursor.x, cursor.y);
    if (a < 0 || a > len) return;
    ctx.save();
    ctx.strokeStyle = COLORS.cursor;
    ctx.lineWidth = 1;
    line(a, 0, th);
    let txt = `${fmtVal(valueAt(a))} ${unitLabel()}`;
    if (markers.length) {
      const last = markers[markers.length - 1];
      txt += `  Δ ${fmtVal(Math.abs(a - last) / upx())}`;
    }
    pill(txt, a, mid, COLORS.cursor, a > len - 140 ? 'left' : 'right');
    ctx.restore();
  }

  function drawHandle(len, th, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = hoverHandle ? 0.9 : 0.35;
    ctx.lineWidth = 1;
    const c0 = th * 0.35, c1 = th * 0.65;
    for (const off of [4, 7, 10]) line(len - off, c0, c1);
    ctx.restore();
  }

  function drawGuide(len, th, dpr) {
    ctx.drawImage(buildBackground(len, th, dpr), 0, 0, len, th);
    if (S.skin !== 'plastic') {
      // most skins are opaque – the guide is mostly see-through with a tinted band
      ctx.clearRect(0, 0, len, th);
      ctx.fillStyle = S.skin === 'custom' ? S.customBg : S.skin === 'dark' ? '#3a4250' : S.skin === 'steel' ? '#b8c2cc' : S.skin === 'wood' ? '#e2b77c' : '#ffd42a';
      ctx.globalAlpha = 0.3;
      ctx.fillRect(0, 0, len, th);
      ctx.globalAlpha = 1;
    }
    const color = S.skin === 'dark' ? '#3a4250' : fg();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 1); ctx.lineTo(len, 1);
    ctx.moveTo(0, th - 1); ctx.lineTo(len, th - 1);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.35;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, Math.round(th / 2) + 0.5); ctx.lineTo(len, Math.round(th / 2) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    drawHandle(len, th, color);
  }

  // ------------------------------------------------------------ markers
  function snap(a) {
    const u = upx();
    const { levels } = Units.tickLevels(S.unit, u);
    const minor = levels[levels.length - 1].step * u;
    const base = S.reverse ? L() - a : a;
    const snapped = Math.round(base / minor) * minor;
    const sa = S.reverse ? L() - snapped : snapped;
    return Math.abs(sa - a) <= 3 ? sa : a;
  }

  function toggleMarker(a) {
    const hit = markers.findIndex((m) => Math.abs(m - a) <= 4);
    if (hit >= 0) markers.splice(hit, 1);
    else markers.push(snap(a));
    requestDraw();
  }

  // ------------------------------------------------------------ pointer
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !S) return;
    canvas.focus();
    canvas.setPointerCapture(e.pointerId);
    const { a } = toRuler(e.offsetX, e.offsetY);
    press = {
      a,
      sx: e.screenX,
      sy: e.screenY,
      mode: a > L() - HANDLE && !S.locked ? 'resize' : 'pending',
    };
    api.pressStart();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!S) return;
    if (!press) {
      const { a } = toRuler(e.offsetX, e.offsetY);
      const over = a > L() - HANDLE && !S.locked;
      if (over !== hoverHandle) { hoverHandle = over; requestDraw(); }
      canvas.style.cursor = over ? (horiz() ? 'ew-resize' : 'ns-resize') : S.locked ? 'default' : 'grab';
      return;
    }
    if (press.mode === 'pending') {
      const moved = Math.hypot(e.screenX - press.sx, e.screenY - press.sy);
      if (moved > 3 && !S.locked) { press.mode = 'drag'; canvas.style.cursor = 'grabbing'; }
    }
    if (press.mode === 'drag') api.dragMove();
    else if (press.mode === 'resize') api.resizeMove();
  });

  function endPress(e) {
    if (!press) return;
    if (press.mode === 'pending' && S.mode === 'ruler' && e && e.type === 'pointerup') toggleMarker(press.a);
    press = null;
    canvas.style.cursor = S.locked ? 'default' : 'grab';
    api.pressEnd();
  }
  canvas.addEventListener('pointerup', endPress);
  canvas.addEventListener('pointercancel', endPress);
  canvas.addEventListener('lostpointercapture', () => { if (press) endPress(); });

  canvas.addEventListener('pointerleave', () => {
    if (hoverHandle) { hoverHandle = false; requestDraw(); }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    api.showMenu();
  });

  // ------------------------------------------------------------ keyboard
  window.addEventListener('keydown', (e) => {
    if (!S) return;
    const mod = e.metaKey || e.ctrlKey;
    const step = e.shiftKey ? 10 : 1;
    const k = e.key;

    if (k.startsWith('Arrow')) {
      e.preventDefault();
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (mod) api.action('grow', (dir[0] + dir[1]) * step);
      else if (e.altKey) api.action('thicken', (dir[0] + dir[1]) * step);
      else api.action('move', { dx: dir[0] * step, dy: dir[1] * step });
      return;
    }
    if (k === 'PageDown') { e.preventDefault(); api.action('page', 1); return; }
    if (k === 'PageUp') { e.preventDefault(); api.action('page', -1); return; }

    if (mod) {
      if (k === ',') api.action('settings');
      else if (k.toLowerCase() === 'q') api.action('quit');
      else if (k.toLowerCase() === 'w') api.action('visible');
      return;
    }
    if (e.altKey) return;

    switch (k.toLowerCase()) {
      case 'v': case ' ': api.action('orientation'); break;
      case 'g': api.action('mode'); break;
      case 'u': api.action('cycle-unit', e.shiftKey ? -1 : 1); break;
      case 'x': api.action('toggle', 'physicalPx'); break;
      case 'e': api.action('cycle-edge'); break;
      case 'r': api.action('toggle', 'reverse'); break;
      case 'l': api.action('toggle', 'showLength'); break;
      case '2': api.action('toggle', 'showMid'); break;
      case '3': api.action('toggle', 'showThirds'); break;
      case 'p': api.action('toggle', 'showGolden'); break;
      case 'm': api.action('toggle', 'trackMouse'); break;
      case 'c': markers = []; requestDraw(); break;
      case 's': api.action('cycle-skin', e.shiftKey ? -1 : 1); break;
      case 't': api.action('toggle', 'alwaysOnTop'); break;
      case 'k': api.action('toggle', 'locked'); break;
      case '+': case '=': api.action('opacity-step', 0.1); break;
      case '-': case '_': api.action('opacity-step', -0.1); break;
      case 'h': case 'f1': case '?': api.action('settings'); break;
      default: return;
    }
    e.preventDefault();
  });

  // ------------------------------------------------------------ wiring
  function applyState(st) {
    const prevOrientation = S && S.orientation;
    S = st.settings;
    D = st.display;
    clickThrough = st.clickThrough;
    if (prevOrientation && prevOrientation !== S.orientation) markers = [];
    canvas.style.cursor = S.locked ? 'default' : 'grab';
    requestDraw();
  }

  api.onState(applyState);
  api.onCursor((p) => { cursor = p; requestDraw(); });
  api.onCommand((c) => { if (c === 'clear-markers') { markers = []; requestDraw(); } });
  window.addEventListener('resize', () => { resizeCanvas(); requestDraw(); });
  matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener?.('change', () => { bgCache = null; requestDraw(); });

  window.__setMarkers = (m) => { markers = m; requestDraw(); }; // used by the dev snapshot helper
  api.getState().then(applyState);
})();
