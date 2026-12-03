// Shared unit helpers (loaded by both the ruler and the settings window).
(function (root) {
  const UNITS = ['px', 'cm', 'mm', 'in', 'pt', 'pc', '%'];

  const UNIT_NAMES = {
    px: 'Pixel (px)',
    cm: 'Centimét (cm)',
    mm: 'Milimét (mm)',
    in: 'Inch (in)',
    pt: 'Point (pt)',
    pc: 'Pica (pc)',
    '%': 'Phần trăm (%)',
  };

  /**
   * How many CSS (logical) pixels make up one unit.
   * ctx: { ppi, scale, physical, length }
   *   ppi      – logical pixels per real inch on the current display
   *   scale    – display scale factor (2 on Retina, 1.25/1.5 on Windows HiDPI …)
   *   physical – count px in physical device pixels instead of logical pixels
   *   length   – ruler length in logical px (for %)
   */
  function unitPx(unit, ctx) {
    switch (unit) {
      case 'px': return ctx.physical ? 1 / (ctx.scale || 1) : 1;
      case 'in': return ctx.ppi;
      case 'cm': return ctx.ppi / 2.54;
      case 'mm': return ctx.ppi / 25.4;
      case 'pt': return ctx.ppi / 72;
      case 'pc': return ctx.ppi / 6;
      case '%': return ctx.length / 100;
      default: return 1;
    }
  }

  function fmt(v, digits) {
    const d = digits == null ? 2 : digits;
    const r = Math.round(v * Math.pow(10, d)) / Math.pow(10, d);
    return String(r === 0 ? 0 : r);
  }

  function decimalsFor(unit) {
    if (unit === 'px') return 0;
    if (unit === 'in' || unit === 'cm') return 2;
    return 1;
  }

  /**
   * Tick levels for a unit. Returns { label, levels:[{step, h}] }
   * step is in units, h is the relative tick height (1 = major).
   */
  function tickLevels(unit, upx, measureLabel) {
    const MIN_LABEL_GAP = 34; // px between labels
    const MIN_TICK_GAP = 3;   // px between smallest ticks

    if (unit === 'in') {
      let label = 1;
      while (label * upx < MIN_LABEL_GAP) label *= 2;
      const levels = [{ step: label, h: 1 }];
      const hs = [0.62, 0.46, 0.34, 0.24];
      let s = label, i = 0;
      while (i < hs.length && (s / 2) * upx >= MIN_TICK_GAP && s / 2 >= 1 / 16) {
        s /= 2;
        levels.push({ step: s, h: hs[i++] });
      }
      return { label, levels };
    }

    // decimal units: pick 1/2/5 × 10^n label step
    const nice = [];
    for (let e = -3; e <= 6; e++) for (const m of [1, 2, 5]) nice.push(m * Math.pow(10, e));
    let label = nice[nice.length - 1];
    for (const n of nice) {
      const gap = n * upx;
      const need = Math.max(MIN_LABEL_GAP, (measureLabel ? measureLabel(n * 20) : 24) + 10);
      if (gap >= need) { label = n; break; }
    }
    const mant = Math.round(label / Math.pow(10, Math.floor(Math.log10(label) + 1e-9)));
    const subs = mant === 5
      ? [{ div: 5, h: 0.5 }, { div: 10, h: 0.32 }]
      : [{ div: 2, h: 0.62 }, { div: 10, h: 0.34 }];
    const levels = [{ step: label, h: 1 }];
    for (const sub of subs) {
      const step = label / sub.div;
      if (step * upx >= MIN_TICK_GAP) levels.push({ step, h: sub.h });
      else if (sub.div === 10 && (label / 5) * upx >= MIN_TICK_GAP && mant !== 5) {
        levels.push({ step: label / 5, h: 0.34 });
      }
    }
    return { label, levels };
  }

  root.Units = { UNITS, UNIT_NAMES, unitPx, fmt, decimalsFor, tickLevels };
})(typeof window !== 'undefined' ? window : globalThis);
