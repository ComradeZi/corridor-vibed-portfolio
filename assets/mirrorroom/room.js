/* The mirror room: camera, video playback, settings and what gets drawn when. */

import { createRenderer, VALUES } from './renderer.js';
import { SHOWS, FIRST } from './shows.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const embedded = window.parent !== window;
const coarse = matchMedia('(pointer: coarse)').matches;
document.documentElement.classList.toggle('is-embedded', embedded);

const HALF = 1.25; // the room is 2.5 m in every direction
const set = { bounces: 16, mirror: 0.86, culling: true, wire: false, day: false, orb: false, tint: true, tintness: 0.35, bright: 1.22, wallX: 0, wallY: 0, floorX: 0, floorY: 0 };
let dirty = true;
const redraw = () => { dirty = true; };

/* --------------------------------- camera -------------------------------- */
const START = { yaw: 3.78, pitch: 0.06, dist: 1.5, x: 0, y: 0, z: 0 };
const goal = { ...START }, cam = { ...START };
const basis = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], p: [0, 0, 0] };
function aim() {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), d = cam.dist;
  basis.f = [-cp * sy, -sp, -cp * cy];
  basis.r = [cy, 0, -sy];
  basis.u = [-sp * sy, cp, -sp * cy];
  basis.p = [cam.x + cp * sy * d, cam.y + sp * d, cam.z + cp * cy * d];
}
function ease(dt) { // glide to where the visitor is pointing
  const k = 1 - Math.exp(-dt * 16);
  for (const n in goal) { const d = goal[n] - cam[n]; if (Math.abs(d) > 1e-4) { cam[n] += d * k; dirty = true; } }
}
const zoom = (by) => { goal.dist = clamp(goal.dist * by, 0.25, 9); };
function shift(right, up, ahead = 0) {
  const { r, u, f } = basis, flat = Math.hypot(f[0], f[2]) || 1;
  goal.x = clamp(goal.x + r[0] * right + u[0] * up + (f[0] / flat) * ahead, -4, 4);
  goal.y = clamp(goal.y + u[1] * up, -4, 4);
  goal.z = clamp(goal.z + r[2] * right + u[2] * up + (f[2] / flat) * ahead, -4, 4);
}
function resetView() { Object.assign(goal, START); goal.yaw += Math.round((cam.yaw - START.yaw) / (Math.PI * 2)) * Math.PI * 2; gyro.lined = false; }

/* ---------------------------------- gyro --------------------------------- */
const gyro = { on: true, lined: false, asked: false, heard: false, offset: 0, last: 0, total: 0 };
const needsAsking = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
function tilt(e) {
  if (!gyro.on || e.alpha == null || e.beta == null || e.gamma == null) return;
  const rad = Math.PI / 180, screenAngle = (screen.orientation ? screen.orientation.angle : window.orientation || 0) * rad;
  const a = e.alpha * rad, b = e.beta * rad, g = e.gamma * rad; // which way the back of the phone faces
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  const east = -(ca * sg + sa * sb * cg), north = -(sa * sg - ca * sb * cg), up = -cb * cg;
  const yaw = Math.atan2(-east, north), pitch = Math.asin(clamp(-up, -1, 1));
  if (!gyro.heard) { gyro.heard = true; gyroNote(); }
  if (!gyro.lined || gyro.screen !== screenAngle) { gyro.last = gyro.total = yaw; gyro.offset = goal.yaw - yaw; gyro.lined = true; gyro.screen = screenAngle; } else {
    const d = yaw - gyro.last;
    gyro.total += Math.atan2(Math.sin(d), Math.cos(d));
    gyro.last = yaw;
  }
  goal.yaw = gyro.total + gyro.offset;
  goal.pitch = clamp(pitch, -1.5, 1.5);
}
function gyroNote(text) {
  $('gyro-note').textContent = text || (!gyro.on ? '' : gyro.heard ? 'Following your phone.' : !coarse ? 'This device has no motion sensor. Drag to look around.' : !window.isSecureContext ? 'Phones only share motion with https pages.' : needsAsking() && !gyro.asked ? 'Tap the room once to allow it.' : 'Waiting for the motion sensor.');
}
async function askGyro() {
  if (!coarse || !gyro.on || gyro.asked || gyro.heard || !needsAsking()) return;
  gyro.asked = true;
  try { if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') throw 0; gyroNote(); } catch (_) { gyro.asked = false; gyro.on = false; $('gyro').checked = false; gyroNote('Motion was not allowed. Drag to look around.'); }
}
window.addEventListener('deviceorientation', tilt);
$('gyro').addEventListener('change', () => { gyro.on = $('gyro').checked; gyro.lined = false; gyroNote(); askGyro(); });
gyroNote();

/* --------------------------- mouse, touch and keys ------------------------ */
const stage = $('stage'), fingers = new Map();
let pinch = 0, middle = null, inside = false;
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('pointerdown', (e) => {
  stage.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 });
  inside = true;
  pinch = 0;
  if (!$('panel').hidden && innerWidth < 700) panel(false);
});
stage.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  f.x = e.clientX; f.y = e.clientY;
  if (fingers.size === 1) {
    if (f.pan) return shift(-dx * goal.dist * 0.0018, dy * goal.dist * 0.0018);
    goal.yaw -= dx * 0.005;
    if (gyro.on && gyro.lined) gyro.offset -= dx * 0.005; else goal.pitch = clamp(goal.pitch + dy * 0.005, -1.5, 1.5);
  } else if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch) { zoom(pinch / d); shift(-(m.x - middle.x) * goal.dist * 0.0018, (m.y - middle.y) * goal.dist * 0.0018); }
    pinch = d; middle = m;
  }
});
const lift = (e) => { fingers.delete(e.pointerId); pinch = 0; };
stage.addEventListener('pointerup', lift);
stage.addEventListener('pointercancel', lift);
stage.addEventListener('click', askGyro);
document.documentElement.addEventListener('pointerleave', () => { inside = false; });
stage.addEventListener('wheel', (e) => { // inside a page the wheel scrolls past, until the room has been clicked
  if (embedded && !document.fullscreenElement && !inside && !e.ctrlKey) return;
  e.preventDefault();
  zoom(Math.exp(clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -200, 200) * 0.0012));
}, { passive: false });
const STEPS = { w: [0, 0, 1], arrowup: [0, 0, 1], s: [0, 0, -1], arrowdown: [0, 0, -1], a: [-1, 0, 0], arrowleft: [-1, 0, 0], d: [1, 0, 0], arrowright: [1, 0, 0] };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (!$('panel').hidden) panel(false); else if (embedded) window.parent.focus(); return; }
  if (e.target.closest('input, select, button')) return;
  if (STEPS[k]) shift(STEPS[k][0] * 0.12, 0, STEPS[k][2] * 0.12);
  else if (k === 'e' || k === 'q') goal.y = clamp(goal.y + (k === 'e' ? 0.12 : -0.12), -4, 4);
  else if (k === 'r') resetView();
  else if (k === '+' || k === '=') zoom(0.9);
  else if (k === '-') zoom(1 / 0.9);
  else if (k === ' ') setPlaying(!playing);
  else if (k === 'h') panel($('panel').hidden);
  else if (k === 'm') setSound(!sound);
  else if (k === 'f') fullscreen();
  else return;
  e.preventDefault();
});

/* ---------------------------------- video -------------------------------- */
let renderer = null, playing = true, sound = false, visible = !embedded, laps = 0, lastTime = 0, seeking = false;
const nameOf = (id) => (SHOWS.find((s) => s.id === id) || {}).name;
function reel(index) { // slot 0 is the wall (and normally the floor too), slot 1 a separate floor
  const v = document.createElement('video'), slot = { v, index, id: '', fresh: false, has: false };
  Object.assign(v, { crossOrigin: 'anonymous', loop: true, muted: true, playsInline: true, preload: 'auto' });
  v.setAttribute('playsinline', '');
  const frame = () => { slot.fresh = true; };
  if (v.requestVideoFrameCallback) { const next = () => { frame(); v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next); } else v.addEventListener('timeupdate', frame);
  ['loadeddata', 'seeked'].forEach((n) => v.addEventListener(n, frame));
  v.addEventListener('loadeddata', () => { note(); if (index === 1) syncNote(); });
  v.addEventListener('waiting', () => { if (wants()) note('Loading ' + nameOf(slot.id)); });
  v.addEventListener('playing', () => note());
  v.addEventListener('error', () => { if (!slot.id) return; note(); $('fail-text').textContent = nameOf(slot.id) + ' could not be loaded. Check your connection.'; $('fail').hidden = false; });
  return slot;
}
const wall = reel(0), ground = reel(1);
const wants = () => playing && visible && !document.hidden;
let noteTimer, first = true;
function note(text) { clearTimeout(noteTimer); if (text) { $('status').textContent = text; noteTimer = setTimeout(() => $('status').classList.add('is-on'), 250); } else $('status').classList.remove('is-on'); }

function load(slot, id) {
  slot.id = id;
  $('fail').hidden = true;
  if (!id) { slot.v.removeAttribute('src'); slot.v.load(); slot.has = slot.fresh = false; redraw(); return; }
  const show = SHOWS.find((s) => s.id === id);
  slot.v.src = show.src + (first && show.from ? '#t=' + show.from : ''); // the very first show skips its dark opening
  first = false;
  slot.v.playbackRate = 1;
  note('Loading ' + nameOf(id));
  roll();
}
function roll() { // play or pause to match what the visitor wants and can see
  [wall, ground].forEach((s) => {
    if (!s.id) return;
    if (!wants()) return s.v.pause();
    s.v.play().catch((e) => { if (e.name === 'NotAllowedError') { if (!s.v.muted) { setSound(false); s.v.play().catch(() => {}); } else { playing = false; buttons(); note(); } } });
  });
}
function setPlaying(on) { playing = on; roll(); buttons(); }
function setSound(on) {
  sound = on;
  wall.v.muted = !on;
  if (on) roll();
  buttons();
  if (embedded) window.parent.postMessage({ mirrorRoom: 'sound', on }, location.origin); // so the page can hush its own music
}
function seekTo(t) { laps = 0; lastTime = t; wall.v.currentTime = t; if (ground.id && ground.v.duration) ground.v.currentTime = t % ground.v.duration; }
function keepInStep() { // the floor follows the wall: small slips by speed, big ones by a jump
  const a = wall.v, b = ground.v;
  if (a.currentTime < lastTime - 1 && !a.seeking) laps++;
  lastTime = a.currentTime;
  if (!ground.id || !a.duration || !b.duration || a.seeking || b.seeking || b.readyState < 3 || !wants()) return;
  let off = ((laps * a.duration + a.currentTime) % b.duration) - b.currentTime;
  if (off > b.duration / 2) off -= b.duration; else if (off < -b.duration / 2) off += b.duration;
  if (Math.abs(off) > 0.5) { b.currentTime = clamp(b.currentTime + off + 0.05, 0, b.duration - 0.05); b.playbackRate = 1; } else b.playbackRate = Math.abs(off) > 0.03 ? 1 + clamp(off * 0.6, -0.12, 0.12) : 1;
}
const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
let shownTime = '';
function showTime() {
  const { currentTime: t, duration: d } = wall.v, text = d ? clock(t) + ' / ' + clock(d) : '0:00';
  if (text === shownTime) return;
  shownTime = text;
  $('time').textContent = text;
  if (!seeking) $('seek').value = d ? (t / d) * 1000 : 0;
  $('seek').setAttribute('aria-valuetext', text);
}

/* --------------------------------- controls ------------------------------- */
const ICONS = {
  play: '<path class="solid" d="M7 4.5v15l12-7.500z"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  loud: '<path class="solid" d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.200a8.200 8.200 0 0 1 0 11.600"/>', mute: '<path class="solid" d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>', full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', small: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
};
const icon = (b, n, label) => { if (b.dataset.icon !== n) { b.dataset.icon = n; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; } b.setAttribute('aria-label', label); b.title = label; };
function buttons() {
  icon($('play'), playing ? 'pause' : 'play', playing ? 'Pause' : 'Play');
  icon($('sound'), sound ? 'loud' : 'mute', sound ? 'Turn sound off' : 'Turn sound on');
  $('sound').setAttribute('aria-pressed', String(sound));
  icon($('gear'), 'gear', 'Settings');
  icon($('full'), document.fullscreenElement ? 'small' : 'full', document.fullscreenElement ? 'Leave full screen' : 'Full screen');
}
function panel(open) { $('panel').hidden = !open; $('gear').setAttribute('aria-expanded', String(open)); if (open) $('panel-close').focus({ preventScroll: true }); else $('gear').focus({ preventScroll: true }); }
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {});
  else if (embedded) { setPlaying(false); window.open(location.href, '_blank'); } // iPhones only allow a new tab
}
$('full').hidden = !document.fullscreenEnabled && !embedded;
$('full').addEventListener('click', fullscreen);
document.addEventListener('fullscreenchange', () => { document.documentElement.classList.toggle('is-embedded', embedded && !document.fullscreenElement); buttons(); });
$('play').addEventListener('click', () => setPlaying(!playing));
$('sound').addEventListener('click', () => setSound(!sound));
$('gear').addEventListener('click', () => panel($('panel').hidden));
$('panel-close').addEventListener('click', () => panel(false));
$('reset').addEventListener('click', resetView);
$('retry').addEventListener('click', () => [wall, ground].forEach((s) => { if (s.id && (s.v.error || !s.has)) load(s, s.id); }));

SHOWS.forEach((s) => { $('show').add(new Option(s.name, s.id)); $('floor').add(new Option(s.name, s.id)); });
$('floor').add(new Option('Same as the wall', ''), 0);
$('floor').value = '';
const asked = new URLSearchParams(location.search).get('show');
$('show').value = nameOf(asked) ? asked : FIRST;
$('show').addEventListener('change', () => { laps = lastTime = 0; playing = true; buttons(); load(wall, $('show').value); });
$('floor').addEventListener('change', () => { load(ground, $('floor').value); syncNote(); });
function syncNote() { $('sync-note').textContent = !ground.id ? 'Pick another show for the floor to mix two together.' : ground.v.readyState < 2 ? 'Loading the floor.' : 'The floor is locked to the wall.'; }
$('sync').addEventListener('click', () => { seekTo(0); setPlaying(true); });
$('seek').addEventListener('input', () => { seeking = true; if (wall.v.duration) seekTo(($('seek').value / 1000) * (wall.v.duration - 0.05)); });
$('seek').addEventListener('change', () => { seeking = false; });

const bindRange = (id, digits) => { const i = $(id), out = $(id + '-out'), show = () => { out.textContent = set[id].toFixed(digits); }; i.value = set[id]; show(); i.addEventListener('input', () => { set[id] = Number(i.value); show(); redraw(); }); };
bindRange('bounces', 0); bindRange('mirror', 2); bindRange('tintness', 2); bindRange('bright', 2);
[['culling', 'culling'], ['wire', 'wire'], ['orb', 'orb'], ['tint', 'tint'], ['wall-x', 'wallX'], ['wall-y', 'wallY'], ['floor-x', 'floorX'], ['floor-y', 'floorY']].forEach(([id, key]) => { $(id).checked = !!set[key]; $(id).addEventListener('change', () => { set[key] = $(id).checked; redraw(); }); });
function light(day) { set.day = day; $('day').setAttribute('aria-pressed', String(day)); $('night').setAttribute('aria-pressed', String(!day)); redraw(); }
$('day').addEventListener('click', () => light(true));
$('night').addEventListener('click', () => light(false));
light(false);
buttons();
syncNote();

/* ---------------------------------- drawing ------------------------------- */
const data = new Float32Array(VALUES), LENS = Math.tan(Math.PI / 6);
let sharp = clamp(devicePixelRatio || 1, 1.5, 2), best = null, slow = [], lost = 0;
function fit() {
  const c = renderer.canvas, k = Math.min(sharp, renderer.limit / Math.max(innerWidth, innerHeight)), w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; dirty = true; }
}
function draw() {
  aim();
  const { width: w, height: h } = renderer.canvas, { p, r, u, f } = basis, bg = set.day ? [0.52, 0.6, 0.72] : [0.012, 0.018, 0.05];
  const lens = w < h ? LENS * Math.min(1.5, Math.sqrt(h / w)) : LENS; // a little wider on upright phones
  data.set([...p, lens, ...r, w / h, ...u, HALF, ...f, set.bounces,
    set.mirror, set.day ? 0.6 : 0.04, +set.orb, +set.wire, ...bg, +set.culling, set.tint ? set.tintness : 0, set.bright, w, h,
    +set.wallX, +set.wallY, 0, 0, +set.floorX, +set.floorY, 0, 0, (2 * lens) / h, 0, 0, 0]);
  renderer.draw(data, ground.has ? 1 : 0);
}
function pace(ms) { // lower the sharpness if this machine cannot keep up, but only if that helps
  if (slow.push(ms) < 50) return;
  const mean = slow.sort((a, b) => a - b)[25];
  slow = [];
  if (best && mean > best.ms * 0.88) { sharp = best.sharp; best = { done: true }; fit(); return; }
  if (mean > 21 && sharp > 0.8) { best = { ms: mean, sharp }; sharp = Math.max(0.75, sharp * 0.78); fit(); } else best = { done: true };
}
let last = performance.now(), streak = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const ms = now - last;
  last = now;
  if (!renderer || !visible || document.hidden) { streak = 0; return; }
  ease(Math.min(0.05, ms / 1000));
  keepInStep();
  showTime();
  for (const s of [wall, ground]) {
    if (!s.id || !s.fresh || s.v.readyState < 2 || !s.v.videoWidth) continue;
    s.fresh = false;
    try { renderer.picture(s.index, s.v, s.v.videoWidth, s.v.videoHeight); s.has = dirty = true; } catch (e) { console.warn('video frame', e); }
  }
  if (!dirty) { streak = 0; return; }
  dirty = false;
  draw();
  if (++streak > 40 && !(best && best.done)) pace(ms);
}
async function start(plain) {
  renderer = null;
  try { renderer = await createRenderer(stage, () => { if (++lost < 4) start(lost > 1); }, plain); } catch (e) { console.error(e); }
  if (!renderer) { $('fail-text').textContent = 'This browser cannot draw 3D, so the room stays dark. Try a recent Chrome, Edge, Firefox or Safari.'; $('retry').hidden = true; $('fail').hidden = false; return; }
  stage.append(wall.v, ground.v);
  document.documentElement.dataset.engine = renderer.name;
  $('tech').textContent = 'Drawn live with ' + renderer.name + '.';
  wall.fresh = wall.v.readyState > 1; ground.fresh = ground.v.readyState > 1;
  fit();
  dirty = true;
  if (visible && !wall.id) load(wall, $('show').value); else roll();
}
window.addEventListener('resize', () => { if (renderer) fit(); });
document.addEventListener('visibilitychange', roll);
new IntersectionObserver(([e]) => { // nothing plays or draws while the room is scrolled away
  visible = e.isIntersecting;
  if (!renderer) return;
  if (visible && !wall.id) load(wall, $('show').value); else roll();
  redraw();
}).observe(stage);
start(new URLSearchParams(location.search).has('webgl'));
requestAnimationFrame(loop);
