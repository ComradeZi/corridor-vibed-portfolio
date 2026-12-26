/* The 3D stage: an endless shelf of cartridges above, the TV and console below.
   One unit is one CSS pixel at z = 0, and 0,0 is the middle of the window. */

import * as THREE from 'three';
import { Cart, Moulds, materials, printLabel, CW, CT } from './cart.js';
import { Room, CART, TABLE } from './set.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const HALF = Math.PI / 2, MAX = 42, LEAN = 0.3; // LEAN: how far down we look at the console

export function studio(renderer) { // soft boxes for the plastic to reflect
  const s = new THREE.Scene();
  s.background = new THREE.Color(0.55, 0.55, 0.57);
  const add = (power, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  add(6, 11, 3, 0, 10, 3); add(3.6, 2.4, 11, -9, 3, 5); add(2, 1.4, 11, 9, 1, 5); add(0.1, 12, 6, 0, -9, 2);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}
export function pebble() { // the fine texture of moulded plastic
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), d = g.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 90; d.data.set([v, v, v, 255], i); }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.5, 2.5);
  return t;
}

class Shadow extends THREE.Mesh { // soft shadows on the wall, worked out from the outline of each cartridge
  constructor() {
    super(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { box: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, count: { value: 0 }, soft: { value: 14 } },
      vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform vec4 box[${MAX}];uniform int count;uniform float soft;varying vec2 p;
void main(){float light=1.;for(int i=0;i<${MAX};i++){if(i>=count)break;vec2 e=smoothstep(-soft,soft,box[i].zw-abs(p-box[i].xy));light*=1.-e.x*e.y;}
gl_FragColor=vec4(.07,.03,.12,(1.-light)*.3);}`,
    }));
    this.frustumCulled = false;
  }
}

class Boot { // the spinning low-poly logo shown while a game starts, drawn small on purpose
  constructor() {
    this.target = new THREE.WebGLRenderTarget(288, 216, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.1, 50);
    this.camera.position.set(0, 0.5, 9);
    this.camera.lookAt(0, -0.25, 0);
    this.scene.add(new THREE.AmbientLight('#fff', 1.1));
    const l = new THREE.DirectionalLight('#fff', 2.6);
    l.position.set(-2, 3, 4);
    this.scene.add(l);
    this.logo = new THREE.Group();
    this.scene.add(this.logo);
    this.mats = [0, 1, 2].map(() => new THREE.MeshLambertMaterial({ flatShading: true }));
    const bar = (w, h, x, y, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.62), [this.mats[1], this.mats[1], this.mats[2], this.mats[2], this.mats[m], this.mats[m]]); q.position.set(x, y, 0); this.logo.add(q); };
    bar(0.5, 2.4, -1.75, 0, 0); bar(1, 0.5, -1, 0.95, 0); bar(1, 0.5, -1, 0, 0); bar(1, 0.5, -1, -0.95, 0); bar(0.5, 0.75, -0.42, 0.5, 0); bar(0.5, 0.75, -0.42, -0.5, 0);
    bar(1.9, 0.5, 1.15, 0.95, 0); bar(0.5, 1.9, 1.15, -0.25, 0);
  }
  paint(game) { this.mats[0].color.set(game.set.fill[1]); this.mats[1].color.set(game.shell); this.mats[2].color.set(game.wall); }
  draw(renderer, t) {
    const land = 1 - (1 - clamp(t / 0.8)) ** 3, hop = Math.abs(Math.cos(clamp(t / 0.8) * Math.PI * 1.5)) * (1 - land) * 2.4;
    this.logo.rotation.set(0.12, (1 - land) * 9 - 0.35, 0);
    this.logo.position.y = 0.15 + hop;
    this.logo.scale.setScalar(0.35 + land * 0.65);
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
  }
}

export class Stage {
  constructor(view, shelves, fine) { // shelves: lists of cartridges, one list on show at a time
    const all = shelves.flat(), games = shelves[0];
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 100, 9000);
    this.scene.environment = studio(r);
    this.sun = new THREE.DirectionalLight('#fff8ec', 1.7);
    this.sun.position.set(-0.45, 0.9, 1.3);
    this.scene.add(this.sun);
    this.wall = new Shadow();
    this.scene.add(this.wall);
    this.plankMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    this.plank = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.plankMat);
    this.scene.add(this.plank);

    const moulds = new Moulds(), bump = pebble(), sharp = r.capabilities.getMaxAnisotropy();
    this.print = (g, art) => { printLabel(g, art, fine ? 1000 : 640, sharp); this.wake(300); };
    this.awake = 0;
    all.forEach((g) => { materials(g, bump, sharp); this.print(g, null); });
    this.moulds = moulds;
    this.ring = [];
    this.hand = new Cart(moulds, games[0]); // the one that has left the shelf
    this.scene.add(this.hand);
    this.boot = new Boot();
    this.wordsC = Object.assign(document.createElement('canvas'), { width: 768, height: 512 });
    this.words = new THREE.CanvasTexture(this.wordsC);

    this.p = 0; this.to = 0;
    this.hover = null; this.lift = new Map(); this.pose = new Map(); this.spots = [];
    this.mouse = [0, 0]; this.aim = [0, 0];
    this.intro = 0; this.ready = false; this.leaving = null;
    this.cam = 0;       // 0 looks at the shelf, 1 at the console
    this.dive = 0;      // 1 = the TV fills the window
    this.tv = 0;        // power
    this.noise = 0; this.show = 0; this.bootAt = 0; this.shake = 0;
    this.act = null;    // the scene being played: hold, back, load or eject
    this.slot = null;
    this.speed = 1;
    this.wallNow = new THREE.Color(games[0].wall);
    this.wallTo = this.wallNow.clone();
    this.v = new THREE.Vector3(); this.q = new THREE.Vector3();
    this.cue = () => {};
    this.fill(games);
  }
  fill(games) { // put a list of cartridges on the shelf
    this.games = games;
    this.N = games.length;
    this.ring.forEach((c) => this.scene.remove(c));
    this.ring = [];
    for (let k = 0; k < Math.max(2, Math.ceil(36 / this.N)); k++) games.forEach((g) => { const c = new Cart(this.moulds, g); this.ring.push(c); this.scene.add(c); });
    this.flip = games.map(() => 0); this.flipTo = games.map(() => 0);
    this.lift.clear(); this.pose.clear(); this.spots = []; this.hover = null;
  }
  clear() { this.wake(1500); return new Promise((r) => { this.leaving = r; }); } // everything flies up off the shelf
  wake(ms) { this.awake = Math.max(this.awake, performance.now() + ms); }

  resize(tube) { // tube: where the TV picture sits in the window once we are close
    const w = this.W = document.documentElement.clientWidth, h = this.H = window.innerHeight, c = this.camera;
    this.tube = tube;
    this.D = Math.max(1700, h * 2.5, w * 1.5);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    c.aspect = w / h;
    c.fov = (2 * Math.atan(h / 2 / this.D) * 180) / Math.PI;
    c.position.z = this.D;
    c.near = this.D * 0.08; c.far = this.D * 4;
    c.updateProjectionMatrix();
    const a = clamp(tube.width / tube.height, 0.95, 1.5), wide = a > 1.15;
    if (!this.room || Math.abs(this.room.aspect - a) > 0.01) {
      if (this.room) { this.scene.remove(this.room); this.room.traverse((m) => m.geometry && m.geometry.dispose()); }
      this.room = new Room(a, wide);
      this.room.glass.uniforms.boot.value = this.boot.target.texture;
      this.room.glass.uniforms.words.value = this.words;
      this.scene.add(this.room);
    }
    this.wake(500);
  }

  /* ------------------------------- the shelf ----------------------------- */
  nearest(p, ok = () => true) {
    const c = Math.round(p);
    for (let k = 0; k <= this.N; k++) for (const s of p >= c ? [c + k, c - k] : [c - k, c + k]) if (ok(mod(s, this.N))) return s;
    return c;
  }
  slotOf(i) { const c = Math.round(this.to), d = mod(i - c, this.N); return c + (d > this.N / 2 ? d - this.N : d); }
  at(x, y) { const s = this.spots.find((q) => x >= q.l && x <= q.r && y >= q.t && y <= q.b); return s ? s.slot : null; }

  layout(dt, box) {
    const h = this.size = Math.min(box.height * 0.8, (this.W * 0.78) / CW), cy = this.H / 2 - (box.top + box.height * 0.5) + this.cam * this.H * 1.15, gap = h * 0.075, base = Math.floor(this.p), list = new Map(), N = this.N;
    this.flip.forEach((v, i) => { this.flip[i] = v + clamp(this.flipTo[i] - v, -dt * 1.9, dt * 1.9); if (this.flip[i] !== this.flipTo[i]) this.wake(100); });
    const measure = (s) => {
      const i = mod(s, N), f = smooth(this.flip[i]), near = smooth(1 - Math.abs(s - this.p)) * (1 - f), want = this.hover === s && near < 0.5 ? 1 : 0;
      let up = this.lift.get(s) || 0;
      if (up !== want) { up += clamp(want - up, -dt * 5, dt * 5); if (up) this.lift.set(s, up); else this.lift.delete(s); this.wake(100); }
      const e = smooth(up), yaw = lerp(HALF, -HALF, f) * (1 - near) * (1 - 0.24 * e), sn = Math.abs(Math.sin(yaw)), cs = Math.abs(Math.cos(yaw));
      const o = { s, i, yaw, near, e, w: (cs * CW + sn * CT) * h, z: (-(sn * CW + cs * CT) / 2 + near * 0.3 + e * 0.1) * h };
      list.set(s, o);
      return o;
    };
    const step = (a, b) => (a.w + b.w) / 2 + gap + (a.near + b.near) * h * 0.05;
    const mid = measure(base), next = measure(base + 1), edge = this.W * 0.62 + h * 0.3, reach = Math.min((this.ring.length >> 1) - 1, 19);
    mid.x = -step(mid, next) * smooth(this.p - base);
    for (let k = 1, a = mid; k <= reach && a.x < edge; k++) { const b = k === 1 ? next : measure(base + k); b.x = a.x + step(a, b); a = b; }
    for (let k = 1, a = mid; k <= reach && a.x > -edge; k++) { const b = measure(base - k); b.x = a.x - step(a, b); a = b; }
    this.ring.forEach((g) => { g.visible = false; });
    this.spots = [];
    this.pose.clear();
    const depth = CW * h * 1.02, grow = (this.D + depth) / this.D, u = this.wall.material.uniforms, taken = this.act || this.slot != null ? this.slot : null;
    let n = 0;
    list.forEach((o) => {
      if (o.x == null) return;
      const away = Math.abs(o.x) / this.W, t = clamp(this.intro * 2.1 - away * 1.3), drop = t < 0.72 ? (1 - (t / 0.72) ** 2) * this.H * 0.9 : Math.sin(((t - 0.72) / 0.28) * Math.PI) * h * 0.045;
      const y = cy + drop + (o.near * 0.075 + o.e * 0.025) * h;
      this.pose.set(o.s, { x: o.x, y, z: o.z, yaw: o.yaw });
      this.spots.push({ slot: o.s, l: this.W / 2 + o.x - o.w / 2, r: this.W / 2 + o.x + o.w / 2, t: this.H / 2 - y - h / 2, b: this.H / 2 - y + h / 2 });
      if (o.s === taken) return;
      const g = this.ring[mod(o.s, this.ring.length)];
      g.visible = true;
      g.scale.setScalar(h);
      g.position.set(o.x, y, o.z);
      g.rotation.set(-o.near * this.aim[1] * 0.12, o.yaw + o.near * this.aim[0] * 0.2, 0);
      if (n < MAX - 1) u.box.value[n++].set((o.x + h * 0.05) * grow, (y - h * (0.08 + 0.06 * o.near)) * grow, (o.w / 2) * grow, (h / 2) * grow);
    });
    const th = h * 0.085, py = cy - h / 2 - th / 2;
    this.plank.scale.set(this.W * 1.6, th, CW * h * 1.12);
    this.plank.position.set(0, py, (-CW * h * 1.12) / 2 + h * 0.07);
    u.box.value[n++].set(0, (py - h * 0.075) * grow, this.W * 2, th * 0.5);
    u.count.value = n;
    u.soft.value = h * 0.055;
    this.wall.position.z = -depth;
    this.wall.scale.set(this.W * 1.7, this.H * 3, 1);
  }

  /* ----------------------------- the console ----------------------------- */
  words2(game) {
    const g = this.wordsC.getContext('2d'), W = 768, H = 512;
    g.clearRect(0, 0, W, H);
    g.save();
    const fix = this.room.aspect / (W / H); // the picture is stretched to the shape of the screen
    g.scale(1, fix);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const y = (0.83 * H) / fix;
    g.font = '34px "Dela Gothic One"';
    g.fillText(game.name, W / 2, y, W * 0.86);
    g.restore();
    this.words.needsUpdate = true;
    this.boot.camera.aspect = Math.max(this.room.aspect, 0.6);
    this.boot.camera.position.z = 9 * Math.max(1, 1.25 / this.room.aspect);
    this.boot.camera.updateProjectionMatrix();
    this.boot.paint(game);
    this.room.glass.uniforms.tint.value.set(game.page).convertLinearToSRGB().multiplyScalar(0.5);
    this.room.glow.color.set(game.set.fill[1]).lerp(new THREE.Color('#cfe4ff'), 0.5);
  }
  placeRoom() {
    const R = this.room, e = smooth(this.dive), full = R.outer + 0.16, near = Math.min(this.H / 1.98, this.W / full), T = this.tube, close = T.width / T.height > 1.5 || T.width / T.height < 0.95 ? Math.max(T.width / R.aspect, 0) : T.height;
    const s1 = near, s2 = Math.min(close, T.width / R.aspect), s = s1 * (s2 / s1) ** e;
    const sh = this.shake, now = performance.now();
    R.scale.setScalar(s);
    R.rotation.x = LEAN * (1 - e);
    R.position.set(lerp(0, T.left + T.width / 2 - this.W / 2, e), lerp(near * 0.27, this.H / 2 - T.top - T.height / 2, e) - (1 - this.cam) * this.H * 1.22 - Math.abs(Math.sin(now * 0.045)) * sh * s * 0.016, lerp(-near * 0.1, 0, e));
    R.box.position.y = TABLE - e * 0.75;
    R.box.position.z = 0.68 + e * 0.35;
    R.under.visible = e < 0.05;
    R.box.rotation.z = Math.sin(now * 0.05) * sh * 0.012;
    R.updateMatrixWorld(true);
    R.visible = this.cam > 0.02;
    this.unit = s;
    const u = R.glass.uniforms, lit = this.tv > 0.5;
    u.on.value = this.tv; u.noise.value = this.noise; u.show.value = this.show; u.time.value = (now / 1000) % 100;
    R.glow.intensity = this.tv * (1.5 + Math.random() * this.noise * 1.4);
    R.lamp.material.color.set(this.live ? '#ff3b28' : '#40100c');
    R.led.material.color.set(lit ? '#ff4a30' : '#3a0d0a');
    R.power.position.x += ((this.live ? 0.022 : -0.022) - R.power.position.x) * 0.35;
  }
  docked(depth, out) { this.room.dock(out, depth); this.room.localToWorld(out); return out; }

  /* What happens in between. Every scene has a clock t; load and eject follow a script. */
  play(kind, more) {
    if (this.act && this.act.done) this.act.done(false);
    this.speed = 1;
    this.act = { kind, t: 0, said: new Set(), x: this.hand.position.x, y: this.hand.position.y, z: this.hand.position.z, rx: this.hand.rotation.x, ry: this.hand.rotation.y, rz: this.hand.rotation.z, size: this.hand.scale.x, cam: this.cam, ...more };
    this.wake(3000);
    return new Promise((r) => { this.act.done = r; });
  }
  take(slot) { // lift a cartridge off the shelf and into the hand
    const p = this.pose.get(slot);
    this.slot = slot;
    this.hand.wear(this.games[mod(slot, this.N)]);
    if (p) { this.hand.position.set(p.x, p.y, p.z); this.hand.rotation.set(0, p.yaw, 0); this.hand.scale.setScalar(this.size); }
    this.hand.visible = true;
  }
  instant(slot) { // opened from a link: everything is already running
    this.take(slot);
    this.act = null;
    this.cam = this.dive = this.tv = 1; this.noise = this.show = 0; this.live = true; this.intro = 1;
  }

  scene1(dt) {
    const a = this.act, g = this.hand, once = (n, at) => { if (a.t >= at && !a.said.has(n)) { a.said.add(n); this.cue(n); return true; } };
    this.shake = Math.max(0, this.shake - dt * 3.2);
    if (this.shake) this.wake(100);
    if (!a) { if (this.slot != null) { this.docked(1, g.position); g.rotation.set(this.room.rotation.x, 0, 0); g.scale.setScalar(this.unit * CART); g.visible = this.dive < 0.98; } else g.visible = false; return; }
    a.t += dt * this.speed;
    this.wake(200);
    const k = 1 - Math.exp(-dt * 16);
    if (a.kind === 'hold') { // follows the pointer and swings a little
      const x = this.at2[0] - this.W / 2, y = this.H / 2 - this.at2[1], vx = x - g.position.x;
      g.position.x += (x - g.position.x) * k; g.position.y += (y - g.position.y) * k; g.position.z += (Math.max(this.size * 0.5, this.cam * this.unit * 1.25) - g.position.z) * k; // in front of the console
      g.rotation.y += (clamp(vx * 0.004, -0.6, 0.6) - g.rotation.y) * k * 0.7;
      g.rotation.z += (clamp(-vx * 0.0022, -0.35, 0.35) - g.rotation.z) * k * 0.6;
      g.rotation.x += (-0.12 - g.rotation.x) * k;
      const low = clamp((this.at2[1] / this.H - 0.34) / 0.4);
      this.cam += (smooth(low) - this.cam) * (1 - Math.exp(-dt * 6));
      g.scale.setScalar(lerp(g.scale.x, lerp(this.size, Math.min(this.size * 0.62, this.unit * CART * 1.35), low), k));
    } else if (a.kind === 'back') {
      const t = smooth(a.t / 0.42), p = this.pose.get(this.slot) || a;
      this.cam = a.cam * (1 - t);
      g.position.set(lerp(a.x, p.x, t), lerp(a.y, p.y, t), lerp(a.z, p.z, t));
      g.rotation.set(lerp(a.rx, 0, t), lerp(a.ry, p.yaw || 0, t), lerp(a.rz, 0, t));
      g.scale.setScalar(lerp(a.size, this.size, t));
      if (a.t >= 0.42) { this.cue('land'); this.finish(); this.slot = null; }
    } else if (a.kind === 'load') {
      const T1 = 0.95, T2 = 1.12, HIT = 1.27, t = clamp(a.t / T1), e = smooth(t), push = clamp((a.t - T2) / (HIT - T2)) ** 2.2, spring = a.t > HIT ? Math.sin((a.t - HIT) * 34) * Math.exp(-(a.t - HIT) * 12) * 0.05 : 0;
      this.cam = lerp(a.cam, 1, smooth(a.t / 0.9));
      this.placeRoom();
      const depth = a.t < T1 ? -1.05 : a.t < T2 ? lerp(-1.05, -1.16, smooth((a.t - T1) / (T2 - T1))) : lerp(-1.16, 1, push) - spring;
      this.docked(depth, this.v);
      const arc = Math.sin(t * Math.PI);
      g.position.set(lerp(a.x, this.v.x, e), lerp(a.y, this.v.y, smooth(t * 1.7)) + arc * this.H * 0.07, lerp(a.z, this.v.z, e) + arc * this.size * 0.55);
      g.rotation.set(lerp(a.rx, this.room.rotation.x, e) + arc * 0.25, a.ry * (1 - e) + e * Math.PI * 2, lerp(a.rz, 0, e) + arc * 0.16);
      g.scale.setScalar(a.size * ((this.unit * CART) / a.size) ** e);
      once('whoosh', 0.02);
      if (once('slam', HIT)) this.shake = 1;
      if (once('power', 1.5)) this.live = true;
      if (a.t > 1.56) this.tv = clamp((a.t - 1.56) / 0.3);
      if (once('static', 1.62)) this.words2(g.game);
      this.noise = a.t < 1.6 ? 0 : a.t < 2.05 ? 1 : clamp(1 - (a.t - 2.05) / 0.12);
      if (once('jingle', 2.1)) this.bootAt = a.t;
      this.show = clamp((a.t - 2.05) / 0.1);
      this.bootT = a.t - 2.1;
      this.dive = clamp((a.t - 2.75) / 0.85);
      if (once('tune', 3.5)) this.noise = 0;
      if (a.t > 3.48) { this.noise = Math.max(this.noise, clamp((a.t - 3.48) / 0.1) * 0.9); }
      if (a.t >= 3.66) this.finish();
    } else if (a.kind === 'eject') {
      this.noise = Math.max(0, 0.8 - a.t * 5);
      this.show = 0;
      this.dive = 1 - clamp(a.t / 0.6);
      if (once('off', 0.5)) this.live = false;
      this.tv = 1 - clamp((a.t - 0.5) / 0.2);
      const POP = 0.72, up = clamp((a.t - POP) / 0.22), t = smooth((a.t - 0.96) / 0.72), p = this.pose.get(this.slot) || { x: 0, y: 0, z: 0, yaw: 0 };
      if (once('pop', POP)) this.shake = 0.6;
      this.cam = 1 - smooth((a.t - 0.92) / 0.72);
      this.placeRoom();
      this.docked(lerp(1, -1.1, 1 - (1 - up) ** 3), this.v);
      const arc = Math.sin(t * Math.PI);
      g.visible = true;
      g.position.set(lerp(this.v.x, p.x, t), lerp(this.v.y, p.y, t), lerp(this.v.z, p.z, t) + arc * this.size * 0.4);
      g.rotation.set(lerp(this.room.rotation.x, 0, t), lerp(0, p.yaw - Math.PI * 2, t), arc * -0.14);
      g.scale.setScalar(this.unit * CART * (this.size / (this.unit * CART)) ** t);
      if (a.t >= 1.7) { this.cue('land'); this.finish(); this.slot = null; }
    }
  }
  finish() { const d = this.act && this.act.done; this.act = null; if (d) d(true); }

  frame(dt, box) {
    const k = 1 - Math.exp(-dt * 7), move = this.to - this.p;
    if (Math.abs(move) > 0.0004) { this.p += move * (this.held ? 1 - Math.exp(-dt * 24) : k); this.wake(120); } else this.p = this.to;
    for (const i of [0, 1]) { const d = this.mouse[i] - this.aim[i]; if (Math.abs(d) > 0.002) { this.aim[i] += d * k; this.wake(80); } }
    if (this.leaving) { this.intro = Math.max(0, this.intro - dt / 0.5); this.wake(120); if (!this.intro) { const done = this.leaving; this.leaving = null; done(); } } else if (this.ready && this.intro < 1) { this.intro = Math.min(1, this.intro + dt / 1.6); this.wake(120); }
    const c = this.wallNow, w = this.wallTo, far = Math.abs(c.r - w.r) + Math.abs(c.g - w.g) + Math.abs(c.b - w.b);
    if (far > 0.002) { c.lerp(w, 1 - Math.exp(-dt * 6)); this.wake(80); }
    const dim = this.tv * 0.62;
    this.plankMat.color.copy(c).multiplyScalar(0.82);
    this.room.wood.color.copy(c).multiplyScalar(0.62);
    this.sun.intensity = 1.7 * (1 - dim * 0.75);
    this.scene.environmentIntensity = 0.72 * (1 - dim * 0.8);
    this.scene.environmentRotation.y = this.aim[0] * 0.4 + (this.p - Math.round(this.p)) * 0.6;
    this.onwall(c, dim);
    const shelf = this.cam < 0.98;
    this.layout(dt, box);
    this.wall.visible = this.plank.visible = shelf;
    if (!shelf) this.ring.forEach((g) => { g.visible = false; });
    this.placeRoom();
    this.scene1(dt);
    if (this.show > 0) this.boot.draw(this.renderer, this.bootT);
    this.renderer.render(this.scene, this.camera);
  }
}
