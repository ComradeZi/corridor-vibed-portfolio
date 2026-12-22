/* =============================================================================
   Pictures as a one-bit signal. Every picture is a real <img> (or video, or 3D
   view) with a canvas on top. The canvas is paper printed with square ink dots;
   as the picture comes into reach the dots get finer, then turn into holes that
   let the true colours through. One WebGL context draws them all.
   ========================================================================== */

import { TONES } from './tones.js';

const UNIT = 3;    // css pixels in the finest dot
const FULL = 5;    // stages: 0-3 dots of 24, 12, 6, 3 px, 4-5 colour comes in

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 size, pointer, fitA, fitB;
uniform float unit, stage, spread, cap, blend, reach, press, reveal, tick;
uniform sampler2D toneA, toneB;
uniform vec3 ink, paper;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float b2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer(vec2 a){ a = mod(a, 8.); return b2(a * .25) * .0625 + b2(a * .5) * .25 + b2(a); }
void main(){
  vec2 at = gl_FragCoord.xy;
  vec2 block = floor(at / (unit * 16.));
  vec2 mid = (block + .5) * unit * 16.;
  float front = hash(block + 3.) * .6 + (1. - mid.y / size.y) * .4;
  float s = stage - spread * front;
  float near = press * (1. - smoothstep(.25, 1., distance(mid, pointer) / reach + hash(block) * .25));
  s = reveal > .5 ? max(s, near * 6.) : min(s, mix(6., .6, near));
  s = min(s, cap);
  float cell = unit * 8. / exp2(clamp(floor(s), 0., 3.));
  vec2 c = floor(at / cell);
  float dot = bayer(c) + .008;
  if (s >= 4. && bayer(floor(at / unit)) < s - 4.) { gl_FragColor = vec4(0.); return; }
  vec2 uv = min((c + .5) * cell / size, 1.) - .5;
  float tone = dot < blend ? texture2D(toneB, uv * fitB + .5).r : texture2D(toneA, uv * fitA + .5).r;
  tone += (hash(c + tick) - .5) * .07;
  gl_FragColor = vec4(tone < dot ? ink : paper, 1.);
}`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let gl = null, glc = null, at = {}, colours = [[0, 0, 0], [1, 1, 1]], version = 0;
function boot() {
  glc = document.createElement('canvas');
  gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return;
  const p = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  });
  gl.linkProgram(p);
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(p, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  ['size', 'pointer', 'fitA', 'fitB', 'unit', 'stage', 'spread', 'cap', 'blend', 'reach', 'press', 'reveal', 'tick', 'toneA', 'toneB', 'ink', 'paper'].forEach((n) => { at[n] = gl.getUniformLocation(p, n); });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
}
boot();
// if the browser takes the graphics context away, show the plain pictures
if (gl) glc.addEventListener('webglcontextlost', () => { gl = null; document.documentElement.classList.add('no-dots'); });
if (!gl) document.documentElement.classList.add('no-dots');

const textures = new Map();
function texture(file, ready) {
  const known = textures.get(file);
  if (known) { if (known.ok) ready(); else known.wait.push(ready); return known; }
  const t = { ok: false, ratio: 1, wait: [ready] };
  textures.set(file, t);
  const im = new Image();
  im.onload = () => {
    if (!gl) return;
    t.tex = gl.createTexture();
    t.ratio = im.naturalWidth / im.naturalHeight;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, im);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    t.ok = true;
    t.wait.forEach((f) => f());
    t.wait = [];
  };
  im.src = 'tones/' + file;
  return t;
}

export const isVideo = (s) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s);
export const ratioOf = (src) => (TONES[src] ? TONES[src][1] : 1.5);
export const urlOf = (s) => (/^(https?:|data:|\/)/.test(s) ? s : '../' + s); // projects.js lives one folder up

const shots = new Set();
const pointer = { x: -1e4, y: -1e4, at: -1e4 };
const point = (x, y) => { pointer.x = x; pointer.y = y; pointer.at = performance.now(); };
window.addEventListener('pointermove', (e) => point(e.clientX, e.clientY), { passive: true });
window.addEventListener('pointerdown', (e) => point(e.clientX, e.clientY), { passive: true });
window.addEventListener('touchmove', (e) => point(e.touches[0].clientX, e.touches[0].clientY), { passive: true });

const watcher = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
  const s = target.shot;
  if (!s) return;
  s.seen = isIntersecting;
  if (isIntersecting) s.load();
  if (s.media.tagName === 'VIDEO') { if (isIntersecting) s.media.play().catch(() => {}); else s.media.pause(); }
}), { rootMargin: '25% 0px' });

/* A picture that sharpens as it is reached. Pass `under` to print the dots over
   something else (a 3D view) until that has loaded. */
export class Shot {
  constructor(src, { alt = '', under = null, field = false } = {}) {
    this.src = src;
    this.field = field;
    this.stage = 0;
    this.press = 0;
    this.blend = 0;
    this.loaded = false;
    this.key = '';
    this.el = document.createElement('div');
    this.el.className = 'shot';
    this.el.shot = this;
    this.el.style.setProperty('--r', ratioOf(src));
    const video = !under && isVideo(src);
    const m = (this.media = under || document.createElement(video ? 'video' : 'img'));
    if (video) { Object.assign(m, { muted: true, loop: true, playsInline: true, preload: 'none' }); m.setAttribute('playsinline', ''); } else if (!under) { m.alt = alt; m.decoding = 'async'; }
    m.addEventListener(video ? 'loadeddata' : 'load', () => { this.loaded = true; });
    m.addEventListener('error', () => { this.failed = true; });
    this.canvas = document.createElement('canvas');
    this.g = this.canvas.getContext('2d');
    this.el.append(m, this.canvas);
    shots.add(this);
    watcher.observe(this.el);
  }

  load() {
    if (this.asked) return;
    this.asked = true;
    const t = TONES[this.src];
    if (t && gl) this.a = this.b = texture(t[0], () => { this.key = ''; });
    else this.canvas.hidden = true; // no tone map yet: just the picture
    if (this.media.tagName !== 'IFRAME') this.media.src = urlOf(this.src);
  }

  // fields only: change to another picture through coarse dots
  show(src) {
    if (src === this.src || this.next) { this.queue = src === this.src ? null : src; return; }
    const t = TONES[src];
    if (!t || !gl) { this.src = src; this.media.src = urlOf(src); return; }
    this.next = src;
    const ahead = new Image();
    ahead.src = urlOf(src);
    this.b = texture(t[0], () => { this.swap = 0; });
  }

  frame(now, dt, vh) {
    if (!this.seen || this.canvas.hidden || !this.a || !this.a.ok || !gl) return;
    const r = this.el.getBoundingClientRect();
    if (!r.width || r.bottom < -40 || r.top > vh + 40) return;

    const fresh = now - pointer.at < (this.field ? 2200 : 900);
    const inside = pointer.x > r.left && pointer.x < r.right && pointer.y > r.top && pointer.y < r.bottom;
    let px = pointer.x - r.left, py = pointer.y - r.top, spread = 2.4, want;

    if (this.field) {
      spread = 0.9;
      if (this.swap != null) { // coarse, change picture, fine again
        this.swap += dt / 0.95;
        const q = clamp(this.swap, 0, 1);
        this.stage = this.fine - Math.sin(q * Math.PI) * (this.fine - 0.5);
        this.blend = clamp((q - 0.2) / 0.6, 0, 1);
        if (q >= 1) {
          this.a = this.b;
          this.blend = 0;
          this.src = this.next;
          this.loaded = false;
          this.media.src = urlOf(this.src);
          this.next = null;
          this.swap = null;
          if (this.queue) { const s = this.queue; this.queue = null; this.show(s); }
        }
        want = 0;
      } else {
        this.stage += (this.fine - this.stage) * (1 - Math.exp(-dt * 5));
        want = this.loaded && !this.next ? 1 : 0;
        if (!(inside && fresh)) { // nobody is pointing: the light wanders by itself
          const t = now / 1000;
          px = r.width * (0.5 + 0.34 * Math.sin(t * 0.47));
          py = r.height * (0.5 + 0.26 * Math.sin(t * 0.73 + 1));
        }
        if (this.x == null) { this.x = px; this.y = py; }
      }
      const k = 1 - Math.exp(-dt * (inside && fresh ? 14 : 3));
      this.x += (px - this.x) * k || 0;
      this.y += (py - this.y) * k || 0;
      this.press += (want - this.press) * (1 - Math.exp(-dt * (want ? 4 : 16)));
    } else {
      const tall = Math.min(r.height, vh);
      const reached = Math.min((vh * 0.97 - r.top) / (tall * 0.62), (r.bottom - vh * 0.03) / (tall * 0.5));
      const open = this.media.tagName === 'IFRAME' ? r.top < vh * 0.8 && r.bottom > vh * 0.2 : false; // never leave a 3D view half covered
      const goal = clamp(open ? 1 : reached, 0, 1) * (FULL + spread);
      this.stage += clamp(goal - this.stage, -dt * 9, dt * 7);
      want = inside && fresh && this.media.tagName !== 'IFRAME' ? 1 : 0;
      this.press += (want - this.press) * (1 - Math.exp(-dt * (want ? 12 : 3.5)));
      if (this.press < 0.004) this.press = 0;
      if (want) { this.x = px; this.y = py; }
    }

    const scale = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(r.width * scale)), H = Math.max(1, Math.round(r.height * scale));
    const still = !this.field && this.stage >= FULL + spread - 0.001 && !this.press && this.loaded;
    const tick = still ? 0 : Math.floor(now / 130) % 97;
    const key = [W, H, this.stage.toFixed(3), this.press.toFixed(3), this.press ? Math.round(this.x) + ',' + Math.round(this.y) : '', this.blend.toFixed(3), tick, this.loaded, version].join();
    if (key === this.key) return;
    this.key = key;

    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    if (still) { this.g.clearRect(0, 0, W, H); return; }
    if (glc.width < W || glc.height < H) { glc.width = Math.max(glc.width, W); glc.height = Math.max(glc.height, H); }
    gl.viewport(0, 0, W, H);
    const fit = (t) => { const c = W / H; return c > t.ratio ? [1, t.ratio / c] : [c / t.ratio, 1]; };
    [this.a, this.b.ok ? this.b : this.a].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); });
    gl.uniform1i(at.toneA, 0);
    gl.uniform1i(at.toneB, 1);
    gl.uniform2f(at.size, W, H);
    gl.uniform2f(at.pointer, (this.x || 0) * scale, H - (this.y || 0) * scale);
    gl.uniform2fv(at.fitA, fit(this.a));
    gl.uniform2fv(at.fitB, fit(this.b.ok ? this.b : this.a));
    gl.uniform1f(at.unit, Math.max(1, Math.round(UNIT * scale)));
    gl.uniform1f(at.stage, this.stage);
    gl.uniform1f(at.spread, spread);
    gl.uniform1f(at.cap, this.loaded ? 9 : 3.9);
    gl.uniform1f(at.blend, this.blend);
    gl.uniform1f(at.reach, (this.field ? clamp(r.width * 0.2, 120, 300) : clamp(r.width * 0.2, 70, 170)) * scale);
    gl.uniform1f(at.press, this.press);
    gl.uniform1f(at.reveal, this.field ? 1 : 0);
    gl.uniform1f(at.tick, tick);
    gl.uniform3fv(at.ink, colours[0]);
    gl.uniform3fv(at.paper, colours[1]);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.g.globalCompositeOperation = 'copy';
    this.g.drawImage(glc, 0, glc.height - H, W, H, 0, 0, W, H);
  }

  get fine() { return innerWidth < 700 ? 3.6 : 3.1; }

  drop() { watcher.unobserve(this.el); shots.delete(this); if (this.media.tagName === 'VIDEO') this.media.pause(); }
}

export function setColours(ink, paper) {
  const part = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  colours = [part(ink), part(paper)];
  version++;
}

export function drawShots(now, dt, root) {
  const vh = window.innerHeight;
  shots.forEach((s) => { if (root.contains(s.el)) s.frame(now, dt, vh); });
}

export function dropShots(root) { shots.forEach((s) => { if (root.contains(s.el)) s.drop(); }); }
