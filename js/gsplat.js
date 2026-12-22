/* =============================================================================
 * BARTON TING — Gaussian splat gallery (Spark + three.js)
 * -----------------------------------------------------------------------------
 * Loads `window.GSPLATS` (.spz/.ply/.splat/.ksplat/.sog), places each on a
 * display pillar against the right wall (evenly spaced between project frames),
 * and handles the focused "gallery view": camera fly-in, expanded auto-rotating
 * splat, drag-to-rotate, a right-hand info panel, and click-empty-to-close.
 * ========================================================================== */

import * as THREE from 'three';

export async function initGsplat(corridor) {
  // Spark is loaded lazily so a failure degrades gracefully (no gsplat) instead of breaking the site
  let SparkRenderer, SplatMesh;
  try {
    const mod = await import('@sparkjsdev/spark');
    SparkRenderer = mod.SparkRenderer;
    SplatMesh = mod.SplatMesh;
  } catch (e) {
    console.error('Spark failed to load — gsplat gallery disabled:', e);
    return {
      rebuild() {}, update() {}, focusEntry() {}, closeFocus() {}, setTheme() {},
      isFocused: () => false, openEditor() {}, closeEditor() {}, toggleEditor() {},
      settings: {}, handlePick: () => false,
    };
  }

  const defaults = { autoRotate: true, rotateSpeed: 0.6, splatScale: 1.4, pillarHeight: 2.2, focusDistance: 4.5 };
  const settings = Object.assign({}, defaults, window.GSPLAT_SETTINGS || {});

  let spark = null;
  let entries = [];          // { def, angle, pillar, splat, topY, pos }
  let focused = false;        // viewer popup open flag
  const ringMats = [];        // accent cap materials (theme-synced)

  const viewer = {
    renderer: null, scene: null, camera: null, spark: null, splat: null,
    url: null, dist: settings.focusDistance, dragging: false, lastX: 0,
  };

  /* ---------------- Spark renderer ---------------- */
  function ensureSpark() {
    if (spark) return spark;
    try {
      spark = new SparkRenderer({ renderer: corridor.renderer });
      corridor.scene.add(spark);
    } catch (e) {
      console.error('Spark failed to initialise:', e);
    }
    return spark;
  }

  /* ---------------- placement ---------------- */
  function angleFor(i, m) {
    const n = Math.max(1, (window.PROJECTS || []).length);
    return (i / Math.max(1, m)) * Math.PI * 2 + Math.PI / n;
  }

  function buildPillar(def, i, m) {
    const angle = angleFor(i, m);
    const W = corridor.cfg.width;
    const d = W / 2 - 1.7; // pulled in from the wall so the splat doesn't clip it
    const pos = corridor._point(angle, d, 0);
    const ph = settings.pillarHeight;
    const accent = new THREE.Color(corridor._accentHex || '#00ff9c');

    const group = new THREE.Group();
    const colW = 1.7;
    const col = new THREE.Mesh(new THREE.BoxGeometry(colW, ph, colW),
      new THREE.MeshBasicMaterial({ color: 0x0b1118 }));
    col.position.y = ph / 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.5, 0.25, colW + 0.5),
      new THREE.MeshBasicMaterial({ color: 0x05080c }));
    base.position.y = 0.12;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.04, 0.06, colW + 0.04),
      new THREE.MeshBasicMaterial({ color: accent }));
    cap.position.y = ph;
    ringMats.push(cap.material);
    group.add(col, base, cap);
    group.position.copy(pos);
    corridor.scene.add(group);

    const entry = { def, angle, pillar: group, splat: null, topY: ph, pos, pickMeshes: [col, base, cap] };
    entries.push(entry);
    return entry;
  }

  function makeSplat(entry) {
    const splat = new SplatMesh({
      url: entry.def.url,
      onLoad: () => { positionSplat(entry); },
    });
    splat.userData.isGsplatSplat = true;
    corridor.scene.add(splat);
    entry.splat = splat;
    entry.pickMeshes.push(splat);
    positionSplat(entry);
    return splat;
  }

  function positionSplat(entry) {
    if (!entry.splat) return;
    entry.splat.position.set(entry.pos.x, entry.topY + 0.35, entry.pos.z);
    entry.splat.scale.setScalar(settings.splatScale);
  }

  function setTheme(hex) {
    const c = new THREE.Color(hex || '#00ff9c');
    for (const m of ringMats) m.color.copy(c);
  }

  function rebuild() {
    // clear old
    for (const e of entries) {
      corridor.scene.remove(e.pillar);
      e.pillar.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      if (e.splat) corridor.scene.remove(e.splat);
    }
    entries = [];
    if (focused) closeFocus();

    ensureSpark();
    const list = window.GSPLATS || [];
    list.forEach((def, i) => {
      const e = buildPillar(def, i, list.length);
      makeSplat(e);
    });
  }

  /* ---------------- picking ---------------- */
  function pickObject(clientX, clientY) {
    const w = corridor.width || 1, h = corridor.height || 1;
    const ndc = new THREE.Vector2((clientX / w) * 2 - 1, -(clientY / h) * 2 + 1);
    corridor.raycaster.setFromCamera(ndc, corridor.camera);
    const meshes = [];
    for (const e of entries) for (const m of e.pickMeshes) meshes.push(m);
    const hits = corridor.raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    // map hit object back to an entry
    for (const hit of hits) {
      for (const e of entries) {
        if (e.pickMeshes.includes(hit.object)) return e;
      }
    }
    return null;
  }

  /* ---------------- viewer popup ---------------- */
  const info = {
    el: () => document.getElementById('gs-info'),
    canvas: () => document.getElementById('gs-canvas'),
    kicker: () => document.getElementById('gs-kicker'),
    title: () => document.getElementById('gs-title'),
    desc: () => document.getElementById('gs-desc'),
  };

  function ensureViewer() {
    if (viewer.renderer) return;
    const canvas = info.canvas();
    if (!canvas) return;
    viewer.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
    viewer.renderer.setClearColor(0x000000, 0);
    viewer.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    viewer.scene = new THREE.Scene();
    viewer.spark = new SparkRenderer({ renderer: viewer.renderer });
    viewer.scene.add(viewer.spark);
    viewer.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    viewer.camera.position.set(0, 0.4, viewer.dist);
    viewer.camera.lookAt(0, 0.4, 0);
  }

  function resizeViewer() {
    const canvas = info.canvas();
    if (!canvas || !viewer.renderer) return;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    viewer.renderer.setSize(w, h, false);
    viewer.camera.aspect = w / h;
    viewer.camera.updateProjectionMatrix();
  }

  function loadViewerSplat(url) {
    if (!url || (viewer.url === url && viewer.splat)) return;
    if (viewer.splat) { viewer.scene.remove(viewer.splat); viewer.splat = null; }
    viewer.url = url;
    viewer.splat = new SplatMesh({ url });
    viewer.splat.position.set(0, -0.4, 0);
    viewer.splat.scale.setScalar(settings.splatScale);
    viewer.scene.add(viewer.splat);
  }

  function focusEntry(entry) {
    if (!entry || !entry.def) return;
    focused = true;
    viewer.dist = settings.focusDistance;
    ensureViewer();
    if (viewer.camera) viewer.camera.position.set(0, 0.4, viewer.dist);
    info.el().setAttribute('aria-hidden', 'false');
    info.kicker().textContent = [entry.def.category, entry.def.year].filter(Boolean).join('  \u2014  ');
    info.title().textContent = entry.def.title || entry.def.label || '';
    info.desc().textContent = entry.def.description || '';
    loadViewerSplat(entry.def.url);
    resizeViewer();
  }

  function closeFocus() {
    if (!focused) return;
    focused = false;
    info.el().setAttribute('aria-hidden', 'true');
    viewer.dragging = false;
  }

  function update(dt) {
    if (!focused || !viewer.splat) return;
    if (settings.autoRotate && !viewer.dragging) {
      viewer.splat.rotation.y += settings.rotateSpeed * dt;
    }
    viewer.renderer.render(viewer.scene, viewer.camera);
  }

  /* ---------------- input (viewer canvas: drag-rotate + scroll-zoom) ---------------- */
  const canvasEl = () => document.getElementById('gs-canvas');
  let dragId = null;

  canvasEl().addEventListener('pointerdown', (e) => {
    if (!focused) return;
    viewer.dragging = true;
    viewer.lastX = e.clientX;
    dragId = e.pointerId;
    if (canvasEl().setPointerCapture) canvasEl().setPointerCapture(e.pointerId);
  });
  canvasEl().addEventListener('pointermove', (e) => {
    if (!focused || !viewer.dragging || !viewer.splat) return;
    const dx = e.clientX - viewer.lastX;
    viewer.splat.rotation.y += dx * 0.01;
    viewer.lastX = e.clientX;
  });
  const endDrag = () => {
    if (dragId !== null && canvasEl().releasePointerCapture) {
      try { canvasEl().releasePointerCapture(dragId); } catch (_) { /* ignore */ }
    }
    dragId = null;
    viewer.dragging = false;
  };
  canvasEl().addEventListener('pointerup', endDrag);
  canvasEl().addEventListener('pointercancel', endDrag);
  canvasEl().addEventListener('wheel', (e) => {
    if (!focused) return;
    e.preventDefault();
    viewer.dist = Math.max(1.2, Math.min(8, viewer.dist + e.deltaY * 0.008));
    if (viewer.camera) viewer.camera.position.set(0, 0.4, viewer.dist);
  }, { passive: false });

  window.addEventListener('resize', () => { if (focused) resizeViewer(); });

  /* ---------------- editor ---------------- */
  const editor = () => document.getElementById('gs-editor');
  const listEl = () => document.getElementById('gs-list');
  const settingsEl = () => document.getElementById('gs-settings');

  function renderSettings() {
    const el = settingsEl();
    el.innerHTML = '';
    const rows = [
      { key: 'autoRotate', label: 'AUTO-ROTATE', type: 'toggle', min: 0, max: 1, step: 1 },
      { key: 'rotateSpeed', label: 'ROTATE SPEED', type: 'slider', min: 0, max: 3, step: 0.05 },
      { key: 'splatScale', label: 'SPLAT SCALE', type: 'slider', min: 0.2, max: 5, step: 0.05 },
      { key: 'pillarHeight', label: 'PILLAR HEIGHT', type: 'slider', min: 1, max: 6, step: 0.1 },
      { key: 'focusDistance', label: 'VIEWER DISTANCE', type: 'slider', min: 1.2, max: 8, step: 0.1 },
    ];
    rows.forEach((r) => {
      const row = document.createElement('label');
      row.className = 'gs-set';
      const span = document.createElement('span');
      span.className = 'gs-set__label';
      span.textContent = r.label;
      row.appendChild(span);
      let input;
      if (r.type === 'toggle') {
        input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = !!settings[r.key];
        input.addEventListener('change', () => { settings[r.key] = input.checked; });
        row.appendChild(input);
      } else {
        input = document.createElement('input');
        input.type = 'range';
        input.min = r.min; input.max = r.max; input.step = r.step;
        input.value = settings[r.key];
        const val = document.createElement('span');
        val.className = 'gs-set__val';
        val.textContent = Number(settings[r.key]).toFixed(2);
        input.addEventListener('input', () => { settings[r.key] = Number(input.value); val.textContent = Number(input.value).toFixed(2); });
        row.appendChild(input);
        row.appendChild(val);
      }
      el.appendChild(row);
    });
  }

  function renderList() {
    const el = listEl();
    el.innerHTML = '';
    (window.GSPLATS || []).forEach((def, i) => {
      const card = document.createElement('div');
      card.className = 'gs-card';
      const label = document.createElement('input');
      label.value = def.label || '';
      label.placeholder = 'label';
      label.addEventListener('input', () => { def.label = label.value; });
      const url = document.createElement('input');
      url.value = def.url || '';
      url.placeholder = 'url (.spz / .ply / .splat)';
      url.addEventListener('input', () => { def.url = url.value; });
      const title = document.createElement('input');
      title.value = def.title || '';
      title.placeholder = 'title';
      title.addEventListener('input', () => { def.title = title.value; });
      const del = document.createElement('button');
      del.className = 'editor__btn';
      del.textContent = '\u00d7';
      del.addEventListener('click', () => { window.GSPLATS.splice(i, 1); renderList(); });
      card.append(label, url, title, del);
      el.appendChild(card);
    });
  }

  function openEditor() {
    renderSettings();
    renderList();
    editor().setAttribute('aria-hidden', 'false');
  }
  function closeEditor() { editor().setAttribute('aria-hidden', 'true'); }
  function toggleEditor() {
    if (editor().getAttribute('aria-hidden') === 'false') closeEditor();
    else openEditor();
  }

  function downloadGsplats() {
    const text =
      '/* =============================================================================\n' +
      ' * BARTON TING — Gaussian splat gallery data (exported from the admin editor)\n' +
      ' * Load this file after projects.js; defines window.GSPLATS / window.GSPLAT_SETTINGS.\n' +
      ' * ========================================================================== */\n\n' +
      'window.GSPLATS = ' + JSON.stringify(window.GSPLATS || [], null, 2) + ';\n\n' +
      'window.GSPLAT_SETTINGS = ' + JSON.stringify(settings, null, 2) + ';\n';
    const blob = new Blob([text], { type: 'text/javascript' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gsplats.js';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.getElementById('gs-editor-close').addEventListener('click', closeEditor);
  document.querySelectorAll('[data-gs-close]').forEach((n) => n.addEventListener('click', closeEditor));
  document.getElementById('gs-close').addEventListener('click', () => closeFocus());
  document.querySelectorAll('[data-gs-dex-close]').forEach((n) => n.addEventListener('click', () => closeFocus()));
  document.getElementById('gs-add').addEventListener('click', () => {
    window.GSPLATS = window.GSPLATS || [];
    window.GSPLATS.push({ id: 'splat-' + (window.GSPLATS.length + 1), label: 'New Splat', url: '', title: '', category: 'Gaussian Splat', year: '', description: '' });
    renderList();
  });
  document.getElementById('gs-apply').addEventListener('click', () => {
    closeEditor();
    rebuild();
  });
  document.getElementById('gs-download').addEventListener('click', downloadGsplats);

  // build on init
  rebuild();

  return {
    rebuild, update, focusEntry, closeFocus, isFocused: () => !!focused, setTheme,
    openEditor, closeEditor, toggleEditor, settings,
    handlePick: (x, y) => { if (focused) return true; const e = pickObject(x, y); if (e) { focusEntry(e); return true; } return false; },
  };
}
