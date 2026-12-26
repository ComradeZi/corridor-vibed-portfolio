/* The controller on computers: seen as if it were in your lap. Keys push its buttons, and so does the mouse. */

import * as THREE from 'three';
import { block, plate } from './cart.js';
import { studio, pebble } from './stage.js';

const damp = (k, dt) => 1 - Math.exp(-dt * k);
const picture = (w, h, draw) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const LEAN = -0.82;

function body() { // two round grips joined by a bar
  const s = new THREE.Shape();
  s.moveTo(-0.95, 0.6);
  s.quadraticCurveTo(0, 0.7, 0.95, 0.6);
  s.bezierCurveTo(1.55, 0.66, 1.95, 0.3, 1.92, -0.2);
  s.bezierCurveTo(1.9, -0.72, 1.6, -1, 1.25, -0.92);
  s.bezierCurveTo(0.95, -0.85, 0.85, -0.52, 0.5, -0.46);
  s.quadraticCurveTo(0, -0.4, -0.5, -0.46);
  s.bezierCurveTo(-0.85, -0.52, -0.95, -0.85, -1.25, -0.92);
  s.bezierCurveTo(-1.6, -1, -1.9, -0.72, -1.92, -0.2);
  s.bezierCurveTo(-1.95, 0.3, -1.55, 0.66, -0.95, 0.6);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 8, curveSegments: 24 });
  g.translate(0, 0, -0.28); // the face ends up at z = 0
  return g;
}
function cross() {
  const s = new THREE.Shape(), a = 0.36, b = 0.125;
  [[-b, a], [b, a], [b, b], [a, b], [a, -b], [b, -b], [b, -a], [-b, -a], [-b, -b], [-a, -b], [-a, b], [-b, b]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 4 });
}

export class LapPad {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.input = input;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.scene = new THREE.Scene();
    this.scene.environment = studio(r);
    this.scene.environmentIntensity = 0.62;
    this.camera = new THREE.PerspectiveCamera(32, 2, 0.1, 40);
    const sun = new THREE.DirectionalLight('#fff8ec', 1.9);
    sun.position.set(-1.5, 4, 3);
    this.scene.add(sun);
    this.pad = new THREE.Group();
    this.scene.add(this.pad);
    this.down = {}; this.parts = {}; this.hits = [];
    this.tilt = [0, 0, 0];
    this.up = 0; this.shown = false;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._make();
    this._mouse();
  }

  _make() {
    const bump = pebble(), std = (color, roughness = 0.45, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
    const put = (geo, mat, x, y, z, to = this.pad) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
    const shell = std('#1d1e22', 0.46, { bumpMap: bump, bumpScale: 0.5 }), dark = std('#1b1b1f', 0.5), black = std('#17181b', 0.4), gloss = std('#08080a', 0.12), grey = std('#8b8f98', 0.5);
    put(body(), shell, 0, 0, 0);
    put(plate(0.56, 0.2, 0.06), grey, 0, 0.36, 0.003); // a blank badge
    put(plate(0.53, 0.17, 0.048), gloss, 0, 0.36, 0.005);
    const word = picture(256, 64, (g, w, h) => { g.fillStyle = '#a9adb6'; g.font = '700 40px "Familjen Grotesk"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Pause', w / 2, h / 2); });
    put(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshStandardMaterial({ map: word, transparent: true, roughness: 0.6 }), 0, -0.06, 0.004);

    const round = (points) => { const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 56); g.rotateX(Math.PI / 2); return g; };
    put(new THREE.CircleGeometry(0.53, 56), gloss, -1.14, 0.06, 0.004);
    const pad = this.parts.pad = new THREE.Group();
    pad.position.set(-1.14, 0.06, 0.03);
    this.pad.add(pad);
    put(round([[0.43, -0.06], [0.43, 0.02], [0.41, 0.045], [0.3, 0.035], [0, 0.02]]), black, 0, 0, 0, pad);
    put(cross(), black, 0, 0, 0.005, pad);
    const tri = new THREE.CircleGeometry(0.045, 3);
    [[0, 0.27, 90], [0, -0.27, -90], [-0.27, 0, 180], [0.27, 0, 0]].forEach(([x, y, a]) => { put(tri, grey, x, y, 0.102, pad).rotation.z = (a * Math.PI) / 180; });

    const oval = put(new THREE.CircleGeometry(0.4, 56), gloss, 1.125, 0.05, 0.004); // the glossy bed under A and B
    oval.scale.x = 1.45;
    oval.rotation.z = 0.51;
    const cap = round([[0.2, -0.06], [0.2, 0.06], [0.195, 0.09], [0.175, 0.112], [0.12, 0.106], [0, 0.098]]);
    const ring = new THREE.TorusGeometry(0.218, 0.013, 10, 56);
    [['a', '#ff5a45', 1.34, 0.17], ['b', '#ffc22e', 0.91, -0.07]].forEach(([k, c, x, y]) => {
      put(ring, std(c, 0.4), x, y, 0.008);
      const o = this.parts[k] = new THREE.Group();
      o.position.set(x, y, 0.03);
      this.pad.add(o);
      put(cap, std('#34363c', 0.34), 0, 0, 0, o);
      const letter = picture(128, 128, (g) => { g.fillStyle = c; g.font = '78px "Dela Gothic One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k.toUpperCase(), 64, 68); });
      put(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshStandardMaterial({ map: letter, transparent: true, roughness: 0.5 }), 0, 0, 0.114, o);
      this._hit(k, new THREE.CircleGeometry(0.235, 24), x, y, 0.15);
    });
    this.parts.pause = put(block(0.32, 0.11, 0.09, 0.05), std('#5d616a', 0.45), 0, 0.09, -0.02);
    this._hit('pause', new THREE.PlaneGeometry(0.46, 0.26), 0, 0.06, 0.1);
    this._hit('dir', new THREE.CircleGeometry(0.5, 32), -1.14, 0.06, 0.13);
    this.lamp = put(new THREE.SphereGeometry(0.022, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff3b28' }), 0, 0.605, 0.0);
    const path = new THREE.CatmullRomCurve3([[0, 0.7, -0.2], [0, 0.88, -0.23], [0.03, 0.99, -0.33], [0.08, 0.96, -0.52], [0.14, 0.7, -0.86], [0.2, 0.1, -1.5], [0.16, -0.9, -2.55], [0.05, -2.6, -4.4]].map((p) => new THREE.Vector3(...p)));
    put(new THREE.TubeGeometry(path, 50, 0.045, 10), std('#2a2b30', 0.5), 0, 0, 0);
    put(block(0.2, 0.16, 0.14, 0.05), dark, 0, 0.77, -0.23);
  }

  _hit(name, geo, x, y, z) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(x, y, z); m.name = name;
    this.pad.add(m);
    this.hits.push(m);
  }

  _mouse() {
    const ray = new THREE.Raycaster(), c = this.canvas;
    const at = (e) => {
      const r = c.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
      const h = ray.intersectObjects(this.hits, false)[0];
      if (!h) return '';
      if (h.object.name !== 'dir') return h.object.name;
      const p = h.object.worldToLocal(h.point.clone());
      return Math.abs(p.x) > Math.abs(p.y) ? (p.x < 0 ? 'left' : 'right') : p.y > 0 ? 'up' : 'down';
    };
    let grab = '';
    const dirs = ['up', 'down', 'left', 'right'];
    c.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); grab = at(e); if (grab) { c.setPointerCapture(e.pointerId); this.input(grab, true); } });
    c.addEventListener('pointermove', (e) => {
      const h = at(e);
      c.style.cursor = h || grab ? 'pointer' : '';
      if (dirs.includes(grab) && dirs.includes(h) && h !== grab) { this.input(grab, false); grab = h; this.input(h, true); }
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { if (grab) this.input(grab, false); grab = ''; });
  }

  press(key, on) { this.down[key] = on; }
  release() { this.down = {}; }

  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.position.set(0, 0, Math.max(4.4 / (2 * half * this.camera.aspect), 1.75 / (2 * half)));
    this.camera.updateProjectionMatrix();
  }

  show(on) {
    this.shown = on;
    this.canvas.hidden = false;
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.frame(dt, now / 1000);
      if (!this.shown && this.up < 0.01) { this.running = false; this.canvas.hidden = true; return; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  frame(dt, t) {
    const D = this.down, on = (k) => (D[k] ? 1 : 0), x = on('right') - on('left'), y = on('up') - on('down'), ab = on('a') + on('b'), P = this.parts, k = damp(30, dt);
    this.up += ((this.shown ? 1 : 0) - this.up) * damp(this.shown ? 6 : 10, dt);
    P.pad.rotation.y += (x * 0.17 - P.pad.rotation.y) * k;
    P.pad.rotation.x += (-y * 0.17 - P.pad.rotation.x) * k;
    P.pad.position.z += ((x || y ? 0.012 : 0.03) - P.pad.position.z) * k;
    for (const n of ['a', 'b']) P[n].position.z += ((D[n] ? -0.055 : 0.03) - P[n].position.z) * k;
    P.pause.position.z += ((D.pause ? -0.07 : -0.02) - P.pause.position.z) * k;
    const to = [y * -0.035 + ab * 0.05, x * 0.055 + ab * 0.05, -x * 0.022 - ab * 0.014]; // it gives a little under the thumb
    to.forEach((v, i) => { this.tilt[i] += (v - this.tilt[i]) * damp(14, dt); });
    const sway = this.calm ? 0 : 1;
    this.pad.rotation.set(LEAN + this.tilt[0] + Math.sin(t * 1.1) * 0.008 * sway, this.tilt[1] + Math.sin(t * 0.8) * 0.008 * sway, this.tilt[2]);
    this.pad.position.set(0, -0.12 - (1 - this.up) * 2.4 - ab * 0.018, 0);
    this.renderer.render(this.scene, this.camera);
  }
}
