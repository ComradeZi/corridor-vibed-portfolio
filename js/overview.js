/* =============================================================================
   BARTON TING — overview
   -----------------------------------------------------------------------------
   The corridor goes dark and its photos fly off the walls into a grid in front
   of the camera. The photos are the real 3D frames; a layer of plain buttons
   sits exactly on top of them for titles, clicks and keyboard focus.
   ========================================================================== */

import * as THREE from 'three';

const DEPTH = 22;         // distance of the grid from the camera
const DARK_TIME = 0.4;    // seconds for the corridor to go dark
const RETURN_TIME = 0.75; // seconds for the photos to get back to the walls
const PICK_TIME = 0.55;   // seconds for a chosen photo to fill the screen

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// a project belongs to a filter by one of its tags, or by its category's words
export function matchesFilter(project, filter) {
  if (!filter) return true;
  const tags = (project.tags || []).map((t) => t.toLowerCase());
  if ((filter.tags || []).some((t) => tags.includes(t.toLowerCase()))) return true;
  return new RegExp('(^|[^a-z0-9])' + escapeRe(filter.label) + '($|[^a-z0-9])', 'i').test(project.category || '');
}

export class Overview {
  // hooks: { onOpen, onClosed, onPick(index), onFilter }
  constructor(corridor, root, hooks) {
    this.c = corridor;
    this.root = root;
    this.grid = root.querySelector('.overview__grid');
    this.bar = root.querySelector('.overview__filters');
    this.hooks = hooks || {};
    this.state = 'off'; // off | opening | open | closing | picking
    this.t = 0;
    this.filter = null;
    this.cells = [];
    this.hover = -1;
    this._m = new THREE.Vector3();
    this._scale = new THREE.Vector3();
    window.addEventListener('resize', () => { if (this.isOpen()) this._layout(); });
  }

  isOpen() { return this.state !== 'off'; }

  open() {
    const c = this.c;
    if (this.isOpen() || c._fly || c._opening || c.externalControl || !c.projects.length) return;
    this.state = 'opening';
    this.t = 0;
    this.hover = -1;
    this.filter = null;
    c.setGsplatFocus(true); // freeze the camera
    c.speedSmooth = 0;
    c.overviewOn = true;
    c.setFrameHighlight(-1);
    this.home = c.frames.map((g) => ({ pos: g.position.clone(), quat: g.quaternion.clone() }));
    this._buildButtons();
    this._buildFilters();
    this.root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-overview');
    this._layout();
    if (this.hooks.onOpen) this.hooks.onOpen();
  }

  close() {
    if (this.state !== 'open' && this.state !== 'opening') return;
    this.state = 'closing';
    this.t = 0;
    this._hideLayer();
  }

  pick(index) {
    if (this.state !== 'open' && this.state !== 'opening') return;
    this.state = 'picking';
    this.t = 0;
    this.picked = index;
    this.c.setFrameHighlight(-1);
    this._hideLayer();
  }

  // give everything back at once (used when the project list is replaced)
  abort() {
    if (!this.isOpen()) return;
    this._hideLayer();
    this._restore();
    this.c.worlds.uniforms.uReveal.value = 1e4;
    if (this.hooks.onClosed) this.hooks.onClosed();
  }

  setFilter(filter) {
    this.filter = filter;
    this.bar.querySelectorAll('button[data-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.filter === (filter ? filter.label : '')));
    });
    this._layout();
    if (this.hooks.onFilter) this.hooks.onFilter();
  }

  // arrow keys move between the visible cells
  move(dx, dy) {
    const shown = this.cells.filter((x) => x.on);
    if (!shown.length) return;
    let i = shown.findIndex((x) => x.btn === document.activeElement);
    if (i < 0) i = 0;
    else i = Math.max(0, Math.min(shown.length - 1, i + dx + dy * this.cols));
    shown[i].btn.focus();
  }

  _hideLayer() {
    if (this.root.contains(document.activeElement)) document.activeElement.blur();
    this.root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-overview');
  }

  _filters() {
    const all = Array.isArray(window.FILTERS) ? window.FILTERS : [];
    return all
      .map((f) => ({ ...f, n: this.c.projects.filter((p) => matchesFilter(p, f)).length }))
      .filter((f) => f.n > 0);
  }

  _buildFilters() {
    this.bar.innerHTML = '';
    const add = (label, n, filter) => {
      const b = document.createElement('button');
      b.className = 'overview__filter';
      b.dataset.filter = filter ? filter.label : '';
      b.setAttribute('aria-pressed', String(!filter));
      b.textContent = label + ' ';
      const count = document.createElement('span');
      count.textContent = n;
      b.appendChild(count);
      b.addEventListener('click', () => this.setFilter(filter));
      this.bar.appendChild(b);
    };
    add('ALL', this.c.projects.length, null);
    this._filters().forEach((f) => add(f.label, f.n, f));
  }

  _buildButtons() {
    this.grid.innerHTML = '';
    this.cells = this.c.projects.map((p, i) => {
      const btn = document.createElement('button');
      btn.className = 'overview__cell';
      const title = document.createElement('b');
      title.textContent = p.title || 'PROJECT ' + (i + 1);
      const meta = document.createElement('span');
      meta.textContent = [p.category, p.year].filter(Boolean).join(' \u2014 ');
      btn.append(title, meta);
      const enter = () => { this.hover = i; this.c.setFrameHighlight(i); };
      const leave = () => { if (this.hover === i) { this.hover = -1; this.c.setFrameHighlight(-1); } };
      btn.addEventListener('pointerenter', enter);
      btn.addEventListener('focus', enter);
      btn.addEventListener('pointerleave', leave);
      btn.addEventListener('blur', leave);
      btn.addEventListener('click', () => this.pick(i));
      this.grid.appendChild(btn);
      return { btn, on: true, x: 0, y: 0, w: 1, h: 1 };
    });
  }

  // pick the column count that gives the biggest pictures, then place the cells
  _layout() {
    const box = this.grid.getBoundingClientRect();
    const shown = [];
    this.cells.forEach((cell, i) => {
      cell.on = matchesFilter(this.c.projects[i], this.filter);
      cell.btn.hidden = !cell.on;
      if (cell.on) shown.push(cell);
    });
    const n = shown.length;
    if (!n || !box.width) return;
    const gap = box.width < 600 ? 10 : 22;
    const text = box.width < 600 ? 46 : 60; // room for a two-line title and the category
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const w = (box.width - gap * (cols - 1)) / cols;
      const h = (box.height - gap * (rows - 1)) / rows;
      const size = Math.min(w / 1.5, h - text);
      if (!best || size > best.size) best = { cols, rows, w, h, size };
    }
    // with few results, keep the pictures from blowing up to full screen
    const h = Math.min(best.h, 380);
    const w = Math.min(best.w, 560);
    this.cols = best.cols;
    const top = (box.height - (h * best.rows + gap * (best.rows - 1))) / 2;
    shown.forEach((cell, k) => {
      const row = Math.floor(k / best.cols);
      const inRow = Math.min(best.cols, n - row * best.cols);
      const left = (box.width - (w * inRow + gap * (inRow - 1))) / 2;
      const x = left + (k % best.cols) * (w + gap);
      const y = Math.max(0, top) + row * (h + gap);
      Object.assign(cell.btn.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', paddingTop: (h - text + 8) + 'px' });
      Object.assign(cell, { x: box.left + x + w / 2, y: box.top + y + (h - text) / 2, w, h: h - text });
    });
  }

  _restore() {
    const c = this.c;
    c.frames.forEach((g, i) => {
      if (!this.home || !this.home[i]) return;
      g.position.copy(this.home[i].pos);
      g.quaternion.copy(this.home[i].quat);
      g.scale.setScalar(1);
      g.visible = true;
    });
    c.solid.visible = true;
    c.overviewOn = false;
    c.worlds.uniforms.uKeep.value = 0;
    c.setFrameHighlight(-1);
    c.setGsplatFocus(false);
    this.state = 'off';
  }

  update(dt) {
    if (this.state === 'off') return;
    const c = this.c;
    const u = c.worlds.uniforms;
    this.t += dt;

    if (this.state === 'opening' || this.state === 'open') {
      const p = Math.min(1, this.t / DARK_TIME);
      if (this.state === 'opening') {
        u.uReveal.value = (1 - p) * (1 - p) * (c.cfg.fogFar + 12);
        u.uKeep.value = p;
        if (p >= 1) { c.solid.visible = false; this.state = 'open'; }
      }
      this._toGrid(dt);
      return;
    }

    if (this.state === 'closing') {
      const k = 1 - Math.exp(-dt * 8);
      c.frames.forEach((g, i) => {
        g.visible = true;
        g.position.lerp(this.home[i].pos, k);
        g.quaternion.slerp(this.home[i].quat, k);
        g.scale.lerp(this._scale.setScalar(1), k);
      });
      u.uKeep.value = Math.max(0, 1 - this.t / RETURN_TIME);
      if (this.t >= RETURN_TIME) {
        this._restore();
        c.playOpening({ duration: 1.1, push: 0, drop: true });
        if (this.hooks.onClosed) this.hooks.onClosed();
      }
      return;
    }

    // picking: the chosen photo comes forward until it fills the view
    const e = Math.min(1, this.t / PICK_TIME);
    const k = 1 - Math.exp(-dt * (6 + 14 * e));
    const cam = c.camera;
    c.frames.forEach((g, i) => {
      if (i === this.picked) {
        this._m.set(0, 0, -c.frameDistance(i)).applyMatrix4(cam.matrixWorld);
        g.position.lerp(this._m, k);
        g.quaternion.slerp(cam.quaternion, k);
        g.scale.lerp(this._scale.setScalar(1), k);
      } else {
        g.scale.multiplyScalar(1 - Math.min(1, dt * 9));
        if (g.scale.x < 0.01) g.visible = false;
      }
    });
    if (e >= 1) {
      const index = this.picked;
      this._restore();
      u.uReveal.value = 1e4;
      c.parkAt(index); // same picture, same size: the switch can't be seen
      if (this.hooks.onPick) this.hooks.onPick(index);
    }
  }

  _toGrid(dt) {
    const c = this.c;
    const cam = c.camera;
    cam.updateMatrixWorld();
    const perPx = (2 * DEPTH * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / c.height;
    const b = c.cfg.frameBorder;
    // the whole wall leans a little toward the pointer
    const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(c._targetNY * 0.07, c._targetNX * 0.11, 0));
    const quat = cam.quaternion.clone().multiply(lean);
    c.frames.forEach((g, i) => {
      const cell = this.cells[i];
      const img = c.frameImgs[i];
      if (!cell || !img) return;
      if (this.t < 0.22 + i * 0.035) return; // they leave the walls one after another
      const k = 1 - Math.exp(-dt * 7.5);
      let s = 0;
      if (cell.on) {
        s = Math.min(cell.w * perPx / (img.scale.x + b * 2), cell.h * perPx / (img.scale.y + b * 2));
        if (this.hover === i) s *= 1.05;
        this._m.set((cell.x - c.width / 2) * perPx, (c.height / 2 - cell.y) * perPx, -DEPTH).applyMatrix4(cam.matrixWorld);
        g.position.lerp(this._m, k);
        g.visible = true;
      }
      g.quaternion.slerp(quat, k);
      g.scale.lerp(this._scale.setScalar(Math.max(s, 0.0001)), cell.on ? k : 1 - Math.exp(-dt * 14));
      if (!cell.on && g.scale.x < 0.01) g.visible = false;
    });
  }
}
