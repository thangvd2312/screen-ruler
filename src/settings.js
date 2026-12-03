/* global Units */
(() => {
  const api = window.ruler;
  const $ = (id) => document.getElementById(id);
  let st = null;

  for (const sel of [$('unit'), $('lenUnit')]) {
    for (const u of Units.UNITS) {
      const o = document.createElement('option');
      o.value = u;
      o.textContent = Units.UNIT_NAMES[u];
      sel.appendChild(o);
    }
  }

  const rulerUpx = (unit) => Units.unitPx(unit, {
    ppi: st.display.ppi, scale: st.display.scale, physical: st.settings.physicalPx, length: st.settings.length,
  });

  function setIfIdle(el, v) {
    if (document.activeElement !== el) el.value = v;
  }

  function render() {
    const S = st.settings;
    const own = st.ownDisplay;
    for (const k of ['mode', 'orientation', 'unit', 'edge', 'skin']) setIfIdle($(k), S[k]);
    setIfIdle($('thickness'), S.thickness);
    setIfIdle($('guideThickness'), S.guideThickness);
    setIfIdle($('customBg'), S.customBg);
    setIfIdle($('customFg'), S.customFg);
    $('customRow').style.display = S.skin === 'custom' ? '' : 'none';
    setIfIdle($('opacity'), Math.round(S.opacity * 100));
    $('opacityVal').textContent = `${Math.round(S.opacity * 100)}%`;
    document.querySelectorAll('[data-key]').forEach((cb) => { cb.checked = !!S[cb.dataset.key]; });

    if (document.activeElement !== $('lenVal') && document.activeElement !== $('lenUnit')) {
      $('lenUnit').value = S.unit;
      $('lenVal').value = Units.fmt(S.length / rulerUpx(S.unit), 2);
    }

    setIfIdle($('ppi'), Units.fmt(own.ppi, 1));
    $('dispInfo').innerHTML =
      `Màn hình: ${own.size.width}×${own.size.height} (logic), tỉ lệ ${own.scale}× – ` +
      (own.calibrated
        ? '<span class="ok">đã hiệu chỉnh</span>'
        : `<span class="warn">chưa hiệu chỉnh (đang dùng mặc định ${own.defaultPpi} PPI)</span>`);
    $('card').style.width = `${(85.6 / 25.4) * own.ppi}px`;
  }

  function setPpi(v) {
    const ppi = Math.max(30, Math.min(600, Number(v)));
    if (!Number.isFinite(ppi)) return;
    const map = { ...st.settings.ppi, [st.ownDisplay.id]: Math.round(ppi * 10) / 10 };
    api.update({ ppi: map });
  }

  // --- events
  for (const k of ['mode', 'orientation', 'unit', 'edge', 'skin']) {
    $(k).addEventListener('change', (e) => api.update({ [k]: e.target.value }));
  }
  for (const k of ['thickness', 'guideThickness']) {
    $(k).addEventListener('change', (e) => api.update({ [k]: Number(e.target.value) }));
  }
  for (const k of ['customBg', 'customFg']) {
    $(k).addEventListener('input', (e) => api.update({ [k]: e.target.value }));
  }
  $('opacity').addEventListener('input', (e) => api.update({ opacity: Number(e.target.value) / 100 }));
  document.querySelectorAll('[data-key]').forEach((cb) => {
    cb.addEventListener('change', () => api.update({ [cb.dataset.key]: cb.checked }));
  });

  const applyLength = () => {
    const v = Number($('lenVal').value);
    if (!(v > 0)) return;
    api.update({ length: v * rulerUpx($('lenUnit').value) });
    $('lenVal').blur();
  };
  $('lenApply').addEventListener('click', applyLength);
  $('lenVal').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyLength(); });

  $('ppi').addEventListener('change', (e) => setPpi(e.target.value));
  $('ppiMinus').addEventListener('click', () => setPpi(st.ownDisplay.ppi - 0.5));
  $('ppiPlus').addEventListener('click', () => setPpi(st.ownDisplay.ppi + 0.5));
  $('ppiReset').addEventListener('click', () => {
    const map = { ...st.settings.ppi };
    delete map[st.ownDisplay.id];
    api.update({ ppi: map });
  });
  $('diagApply').addEventListener('click', () => {
    const d = Number($('diag').value);
    if (!(d > 0)) return;
    const { width, height } = st.ownDisplay.size;
    setPpi(Math.hypot(width, height) / d);
  });

  api.onState((s) => { st = s; render(); });
  api.getState().then((s) => { st = s; render(); });
})();
