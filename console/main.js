/* Barton Ting's game shelf: picking cartridges, the TV page, sound and links. */

import { Stage } from './stage.js';
import { PICS, ART } from './pics.js';
import { gameFor, ABOUT_GAME } from './games.js';
import { drawLabel, drawFront } from './cart.js';
import { Music } from './music.js';
import { ARCADE } from './arcade.js';
import { Player, KEYS } from './play.js';
import { TouchPad } from './pad.js';
import { LapPad } from './pad3d.js';

const $ = (id) => document.getElementById(id);
const html = document.documentElement;
const projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];
const about = window.ABOUT || {};
const coarse = matchMedia('(pointer: coarse)').matches;
const mod = (a, n) => ((a % n) + n) % n;
const isVideo = (s) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s);
const urlOf = (s) => (/^(https?:|data:|\/)/.test(s) ? s : '../' + s); // projects.js lives one folder up
const ratioOf = (s) => (PICS[s] ? PICS[s][1] : 1.5);
const small = (s) => (PICS[s] ? 'pics/' + PICS[s][0] : '');
const mediaOf = (p) => [...new Set([p.hero, ...(p.gallery || []), p.media].map((g) => (g && g.src) || g).filter(Boolean))];
const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* this visit only */ } } };

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function button(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }

const work = projects.map((p, i) => ({ ...gameFor(p, i), id: p.id || 'p' + i, project: p, items: mediaOf(p), note: [p.client, p.year].filter(Boolean).join(', ') }));
work.push({ ...ABOUT_GAME, items: [], note: ABOUT_GAME.name });
const arcade = ARCADE.map((g) => ({ ...g, items: [] }));
let games = work, N = games.length; // the shelf on show

/* ---------------------------------- sound -------------------------------- */
const audio = { on: true, ctx: null };
const music = { on: store.get('console-music') !== '0', band: null, mood: 'shelf' };
const MOODS = { shelf: [0.7, 6200, 1.6], load: [0.2, 1600, 0.5], tv: [0.38, 1500, 2], play: [0.42, 3600, 1.2], quiet: [0, 1200, 0.5] }; // loudness, brightness, seconds
function wakeAudio() { // browsers only allow sound from a first click, tap or key
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!(audio.on || music.on) || !Ctx) return;
  audio.ctx = audio.ctx || new Ctx();
  if (audio.ctx.state === 'running') band(); else audio.ctx.resume().then(band, () => {});
}
function band() { // start, stop or fade the music to fit what is on screen
  if (!audio.ctx || audio.ctx.state !== 'running') return;
  if (music.on && !music.band) music.band = new Music(audio.ctx, audio.ctx.destination);
  const m = music.band, on = music.on && music.mood !== 'quiet';
  if (!m) return;
  clearTimeout(music.rest);
  m.mood(...(on ? MOODS[music.mood] : MOODS.quiet));
  if (on) m.start(); else music.rest = setTimeout(() => m.stop(), 900);
}
const tvMood = () => (playing() ? 'play' : $('page').querySelector('.clip iframe, iframe[data-loud]') ? 'quiet' : 'tv');
window.addEventListener('message', (e) => { // the mirror room has its own sound
  const f = e.origin === location.origin && e.data && e.data.mirrorRoom === 'sound' && [...document.querySelectorAll('iframe')].find((q) => q.contentWindow === e.source);
  if (!f) return;
  f.toggleAttribute('data-loud', e.data.on);
  if (state === 'tv') setMood(tvMood());
});
function setMood(name) { if (music.mood !== name) { music.mood = name; band(); } }
document.addEventListener('visibilitychange', () => { if (!audio.ctx) return; if (document.hidden) audio.ctx.suspend(); else if (audio.on || music.on) audio.ctx.resume().then(band, () => {}); });
['pointerdown', 'pointerup', 'keydown'].forEach((n) => window.addEventListener(n, wakeAudio, true));
const live = () => audio.on && audio.ctx && audio.ctx.state === 'running';
function note(f, at = 0, { type = 'triangle', gain = 0.1, len = 0.1, to = f } = {}) {
  if (!live()) return;
  const t = audio.ctx.currentTime + at, o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(audio.ctx.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
let hiss;
function rush(at, len, gain, from, to = from, q = 0.8) { // filtered noise: air, plastic and TV snow
  if (!live()) return;
  const x = audio.ctx, t = x.currentTime + at;
  if (!hiss) { hiss = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain();
  s.buffer = hiss; s.loop = true;
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(x.destination);
  s.start(t); s.stop(t + len);
}
const buzz = (ms) => { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(ms); };
const cues = {
  tick: () => rush(0, 0.035, 0.09, 2600, 1200, 2),
  lift: () => { rush(0, 0.09, 0.12, 900, 2200, 1); note(240, 0, { gain: 0.05, len: 0.07, to: 420 }); },
  land: () => { rush(0, 0.07, 0.25, 700, 300, 1); note(150, 0, { gain: 0.16, len: 0.08, to: 80 }); },
  whoosh: () => rush(0, 0.75, 0.1, 350, 1500, 0.7),
  slam: () => { note(120, 0, { gain: 0.5, len: 0.2, to: 42 }); rush(0, 0.09, 0.5, 1500, 400, 0.8); rush(0.045, 0.05, 0.22, 3400, 2400, 2); buzz(35); },
  power: () => { rush(0, 0.03, 0.4, 3200, 2000, 3); note(1500, 0, { type: 'square', gain: 0.04, len: 0.02, to: 500 }); },
  static: () => { rush(0, 0.5, 0.13, 5000, 3500, 0.3); note(15600, 0, { type: 'sine', gain: 0.008, len: 0.9 }); note(70, 0, { gain: 0.25, len: 0.25, to: 50 }); },
  jingle: () => [587, 740, 880, 1319, 1175].forEach((f, i) => { note(f, i * 0.09, { gain: 0.1, len: i === 4 ? 0.7 : 0.16 }); note(f / 2, i * 0.09, { type: 'square', gain: 0.018, len: i === 4 ? 0.5 : 0.12 }); }),
  tune: () => rush(0, 0.22, 0.12, 4200, 2600, 0.3),
  off: () => { rush(0, 0.03, 0.4, 3000, 1800, 3); note(900, 0, { type: 'sine', gain: 0.05, len: 0.3, to: 60 }); },
  press: () => rush(0, 0.022, 0.1, 2100, 1300, 2.5),
  start: () => [440, 660, 880].forEach((f, i) => note(f, i * 0.07, { gain: 0.09, len: i === 2 ? 0.3 : 0.09 })),
  coin: () => { note(880, 0, { gain: 0.09, len: 0.07 }); note(1320, 0.06, { gain: 0.09, len: 0.16 }); },
  level: () => [660, 880, 990, 1320].forEach((f, i) => note(f, i * 0.075, { gain: 0.1, len: i === 3 ? 0.4 : 0.1 })),
  over: () => { [523, 440, 349, 262].forEach((f, i) => note(f, i * 0.13, { gain: 0.11, len: i === 3 ? 0.5 : 0.14 })); buzz(60); },
  pop: () => { note(130, 0, { gain: 0.3, len: 0.13, to: 330 }); rush(0, 0.06, 0.3, 1200, 2600, 1); buzz(20); },
};
function soundText() {
  document.querySelectorAll('.js-music').forEach((b) => { b.querySelector('span').textContent = music.on ? 'Music on' : 'Music off'; b.classList.toggle('is-off', !music.on); });
}
function setSound(effects, tunes) {
  const more = effects && !audio.on;
  audio.on = effects; music.on = tunes;
  store.set('console-music', tunes ? '1' : '0');
  wakeAudio();
  band();
  if (more) setTimeout(cues.pop, 60);
  soundText();
}
document.querySelectorAll('.js-music').forEach((b) => b.addEventListener('click', () => setSound(audio.on, !music.on)));
soundText();

/* ---------------------------------- stage -------------------------------- */
await Promise.all(['40px "Dela Gothic One"', '500 20px "Familjen Grotesk"'].map((f) => document.fonts.load(f, 'BARTON'))).catch(() => {});
let stage;
try { stage = new Stage($('view'), [work, arcade], !coarse); } catch (e) { html.classList.add('no-3d'); }
let state = 'shelf'; // shelf, hold, busy or tv
let shown = '';      // id of the game on the TV
let front = -1;

function tubeBox() { // where the TV picture goes once we are close to it
  const W = html.clientWidth, H = window.innerHeight;
  if (games === arcade) { // games are always 4:3, with room for the controller
    const land = coarse && W > H, stack = !land && W < 760, m = W < 700 ? 8 : 14;
    html.dataset.lay = land ? 'land' : stack ? 'stack' : 'side';
    const h = land ? Math.min(H - 62, (W - 300) * 0.75) : stack ? Math.min((W - 2 * m) * 0.75, H * (coarse ? 0.46 : 0.52)) : Math.min(H * 0.58, (W - 2 * 170) * 0.75), w = h / 0.75;
    return { left: (W - w) / 2, top: land ? 8 : m + (stack && !coarse ? 0 : 4), width: w, height: h };
  }
  const m = W < 700 ? 8 : 14, bar = H < 480 ? 56 : 72, h = H - m - bar, w = Math.min(W - 2 * m, h * 1.5);
  return { left: (W - w) / 2, top: m, width: w, height: h };
}
function resize() {
  const t = tubeBox(), s = html.style;
  s.setProperty('--tx', t.left + 'px'); s.setProperty('--ty', t.top + 'px'); s.setProperty('--tw', t.width + 'px'); s.setProperty('--th', t.height + 'px'); s.setProperty('--tr', Math.min(t.width, t.height) * 0.05);
  if (stage) stage.resize(t);
  player.resize(t.width, t.height);
  if (lap) { const h = window.innerHeight - t.top - t.height - (html.dataset.lay === 'stack' ? 54 : -t.height * 0.02), w = Math.min(html.clientWidth, h * 2.7); $('lap').style.width = w + 'px'; $('lap').style.height = h + 'px'; lap.resize(w, h); }
  sizes = null;
}

/* the sliding titles */
let titles = [];
function letter() { $('rail').replaceChildren(); sizes = null; titles = games.map((g, i) => { const b = button('', g.name, () => { if (Math.round(stage.to) === stage.slotOf(i)) load(); else bring(i); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) bring(i); }); $('rail').append(b); return b; }); }
let sizes = null;
letter();
function rail(p) {
  if (!sizes) sizes = titles.map((b) => b.offsetWidth);
  const gap = Math.max(26, innerWidth * 0.032), c = Math.floor(p), f = p - c, half = N >> 1, x = new Map([[c, 0]]);
  for (let k = 1; k <= half + 1; k++) { x.set(c + k, x.get(c + k - 1) + (sizes[mod(c + k - 1, N)] + sizes[mod(c + k, N)]) / 2 + gap); x.set(c - k, x.get(c - k + 1) - (sizes[mod(c - k + 1, N)] + sizes[mod(c - k, N)]) / 2 - gap); }
  const shift = x.get(c + 1) * f, used = new Set();
  for (let k = 0; k <= half + 1; k++) for (const s of k ? [c + k, c - k] : [c]) {
    const i = mod(s, N);
    if (used.has(i)) continue;
    used.add(i);
    const near = Math.max(0, 1 - Math.abs(s - p)), b = titles[i];
    b.style.transform = 'translate(' + (x.get(s) - shift - sizes[i] / 2).toFixed(1) + 'px,0)';
    b.style.opacity = (0.34 + 0.66 * near).toFixed(3);
  }
}
async function shelf(list, quick) { // swap the projects for the games, or back
  if (games === list) return;
  const swap = () => {
    games = list; N = list.length; front = -1;
    html.classList.toggle('is-arcade', list === arcade);
    $('open-games').textContent = list === arcade ? 'Projects' : 'Games';
    $('rail').setAttribute('aria-label', list === arcade ? 'Games' : 'Projects');
    letter();
    if (stage) { stage.fill(list); stage.p = 0; }
    resize();
    if (stage) heading(0); else flat();
  };
  if (!stage || quick) { swap(); if (stage) stage.intro = 1; return; }
  state = 'busy';
  cues.whoosh();
  $('rail').classList.add('is-out');
  await stage.clear();
  swap();
  $('rail').classList.remove('is-out');
  state = 'shelf';
}
function facing() { // tell the page which cartridge is at the front
  const i = mod(Math.round(stage.to), N);
  if (i === front) return;
  if (front >= 0) cues.tick();
  front = i;
  const g = games[i];
  $('cap-note').textContent = g.note;
  $('cap-play').setAttribute('aria-label', 'Play ' + g.name);
  titles.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  stage.wallTo.set(g.wall);
  stage.wake(400);
}
function heading(s) { stage.to = s; facing(); stage.wake(600); }
const bring = (i) => heading(stage.slotOf(i));
const step = (d) => heading(Math.round(stage.to) + d);

/* pushing, picking and dropping */
let grab = null, wheelT;
const area = $('shelf');
const local = (e) => [e.clientX, e.clientY];
area.addEventListener('pointerdown', (e) => {
  if (!stage || e.button || grab || state !== 'shelf') return;
  area.setPointerCapture(e.pointerId);
  grab = { id: e.pointerId, x: e.clientX, y: e.clientY, from: stage.to, slot: stage.at(...local(e)), mode: '', v: 0, last: e.clientX };
});
area.addEventListener('pointermove', (e) => {
  if (!stage) return;
  if (!grab) {
    if (e.pointerType !== 'mouse' || state !== 'shelf') return;
    const s = stage.at(...local(e));
    if (s !== stage.hover) { stage.hover = s; stage.wake(400); }
    area.style.cursor = s == null ? '' : 'pointer';
    return;
  }
  if (grab.id !== e.pointerId) return;
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  if (!grab.mode && Math.hypot(dx, dy) > 9) {
    if (Math.abs(dy) > Math.abs(dx) * 1.1 && grab.slot != null) { // off the shelf
      grab.mode = 'hold';
      state = 'hold';
      stage.hover = null;
      heading(grab.slot);
      stage.take(grab.slot);
      stage.at2 = local(e);
      stage.play('hold');
      cues.lift();
      buzz(10);
    } else { grab.mode = 'slide'; stage.held = true; }
    area.classList.add('is-held');
  }
  if (grab.mode === 'slide') {
    grab.v = grab.v * 0.6 + (e.clientX - grab.last) * 0.4;
    grab.last = e.clientX;
    stage.to = grab.from - dx / (stage.size * 0.62);
    facing();
    stage.wake(200);
  } else if (grab.mode === 'hold') stage.at2 = local(e);
});
function drop(e) {
  if (!grab || grab.id !== e.pointerId) return;
  const g = grab;
  grab = null;
  area.classList.remove('is-held');
  stage.held = false;
  if (g.mode === 'slide') heading(stage.nearest(stage.to - (g.v / (stage.size * 0.62)) * 5));
  else if (g.mode === 'hold') {
    if (e.type === 'pointerup' && e.clientY > innerHeight * 0.56) load(true);
    else { state = 'busy'; stage.play('back').then(() => { state = 'shelf'; }); }
  } else if (e.type === 'pointerup' && g.slot != null) {
    if (g.slot === Math.round(stage.to)) load(); else heading(g.slot);
  }
}
area.addEventListener('pointerup', drop);
area.addEventListener('pointercancel', drop);
area.addEventListener('pointerleave', () => { if (stage && stage.hover != null) { stage.hover = null; stage.wake(400); } });
window.addEventListener('pointermove', (e) => { if (stage && e.pointerType === 'mouse' && state === 'shelf') { stage.mouse = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; stage.wake(300); } });
$('home').addEventListener('wheel', (e) => { // either wheel direction walks along the shelf
  if (!stage || state !== 'shelf') return;
  e.preventDefault();
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  stage.to += (e.deltaMode ? d * 30 : d) / 260;
  facing();
  stage.wake(300);
  clearTimeout(wheelT);
  wheelT = setTimeout(() => { if (state === 'shelf' && !grab) heading(stage.nearest(stage.to)); }, 130);
}, { passive: false });
$('cap-play').addEventListener('click', () => load());
$('open-games').addEventListener('click', () => { if (state === 'shelf') shelf(games === work ? arcade : work); });
$('open-about').addEventListener('click', () => { if (state !== 'shelf') return; shelf(work, true); if (stage) { bring(N - 1); setTimeout(() => load(), 420); } else go('about'); });
window.addEventListener('pointerdown', () => { if (state === 'busy' && stage) stage.speed = 2.6; }, true); // click to hurry things along

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ($('big').open) { if (e.key === 'ArrowLeft') turn(at - 1); if (e.key === 'ArrowRight') turn(at + 1); return; }
  if (e.code === 'KeyF' && !onBoard) return fullscreen();
  if (e.key === 'm' || e.key === 'M') { const on = !(audio.on || music.on); return setSound(on, on); }
  if (onBoard) return;
  if (state === 'tv') {
    if (e.key === 'Escape') close();
    else if (playing()) {
      const k = KEYS[e.code];
      if (e.code === 'KeyP') { if (!e.repeat) player.toggle(); } else if (k && !((e.code === 'Space' || e.code === 'Enter') && e.target.closest('button'))) { e.preventDefault(); if (!e.repeat) push(k, true); }
    }
    else if (e.key === 'ArrowLeft') channel(-1);
    else if (e.key === 'ArrowRight') channel(1);
  } else if (state === 'shelf' && stage) {
    if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) load();
    else return;
    if (document.activeElement && document.activeElement.closest('.rail')) titles[front].focus({ preventScroll: true });
    e.preventDefault();
  }
});

/* --------------------------------- games --------------------------------- */
const player = new Player($('screen'), { store, cue: (n) => cues[n] && cues[n](), changed: (s) => {
  $('pause').querySelector('span').textContent = s === 'pause' ? 'Resume' : 'Pause';
  $('pause').disabled = s === 'idle';
} });
let lap = null; // the 3D controller, made when it is first needed
function playing() { return state === 'tv' && !!player.def; }
function push(k, on) {
  if (!playing()) return;
  if (k === 'pause') { if (on) player.toggle(); } else player.input(k, on);
  if (lap) lap.press(k, on);
}
new TouchPad($('pad'), push);
window.addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) push(k, false); });
const letGo = () => { player.release(); if (lap) lap.release(); };
window.addEventListener('blur', () => { letGo(); player.pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) player.pause(true); });
$('pause').addEventListener('click', () => player.toggle());
$('panel').addEventListener('click', (e) => { if (e.detail && playing()) $('screen').focus({ preventScroll: true }); }); // so Space goes back to the game
let told = false;
function plug(g) { // start a game on the TV
  $('screen').hidden = false;
  $('page').hidden = true;
  $('panel').classList.add('is-play');
  $('pad').hidden = !coarse;
  $('screen').setAttribute('aria-label', g.name + '. ' + g.how);
  if (!coarse && !lap && !html.classList.contains('no-3d')) { try { lap = new LapPad($('lap'), push); } catch (_) { /* the keyboard still works */ } }
  document.fonts.load('900 40px "M PLUS Rounded 1c"');
  document.fonts.load('500 30px "M PLUS Rounded 1c"');
  player.open(g);
  if (!coarse && !told) { told = true; toast('Arrows move, Z or Space is A, X is B, P pauses, Esc ejects'); }
  resize();
  if (lap) lap.show(true);
  $('screen').focus({ preventScroll: true });
}
function unplug() {
  if (!player.def) return;
  letGo();
  player.close();
  if (lap) lap.show(false);
  $('screen').hidden = $('pad').hidden = true;
  $('page').hidden = false;
  $('panel').classList.remove('is-play');
}

/* ------------------------------ full screen ------------------------------ */
const canFull = !!(html.requestFullscreen || html.webkitRequestFullscreen), isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
let toastT;
function toast(text) { $('toast').textContent = text; $('toast').classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('is-on'), 5000); }
function fullscreen() {
  if (!canFull) return toast('This browser has no full screen. Use Share, then Add to Home Screen, and open it from there.');
  const p = isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (html.requestFullscreen || html.webkitRequestFullscreen).call(html);
  if (p && p.catch) p.catch(() => toast('Full screen was blocked by the browser.'));
}
const fullText = () => document.querySelectorAll('.js-full').forEach((b) => { const s = isFull() ? 'Exit full screen' : 'Full screen'; b.setAttribute('aria-label', s); b.title = s; b.classList.toggle('is-on', !!isFull()); });
document.querySelectorAll('.js-full').forEach((b) => { b.hidden = navigator.standalone === true; b.addEventListener('click', fullscreen); });
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { fullText(); resize(); });
fullText();

/* --------------------------------- all work ------------------------------ */
function matches(p, f) {
  return (p.tags || []).some((t) => (f.tags || []).some((q) => q.toLowerCase() === t.toLowerCase()))
    || new RegExp('(^|[^a-z0-9])' + f.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'i').test(p.category || '');
}
let onBoard = false, boardPushed = false;
const board = $('board');
const cards = projects.map((p, i) => {
  const g = work[i], li = el('li'), b = button('game', null, () => pick(i));
  b.append(el('strong', '', g.name), el('span', '', [p.category, p.year].filter(Boolean).join(', ')));
  li.append(b);
  $('list').append(li);
  return b;
});
[null, ...(window.FILTERS || []).filter((f) => projects.some((p) => matches(p, f)))].forEach((f) => {
  const b = button('', !f ? 'Everything' : f.label.length < 4 ? f.label : f.label[0] + f.label.slice(1).toLowerCase(), () => {
    $('filters').querySelectorAll('button').forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
    cards.forEach((c, i) => { c.parentNode.hidden = !!f && !matches(projects[i], f); });
    board.scrollTop = 0;
    cues.tick();
  });
  b.setAttribute('aria-pressed', String(!f));
  $('filters').append(b);
});
function openBoard() {
  if (onBoard) return;
  onBoard = true;
  board.style.setProperty('--c', games[Math.max(front, 0)].wall);
  document.title = 'All Work, Barton Ting';
  board.showModal();
  picturesReady.then(() => cards.forEach((b, i) => { if (!b.querySelector('canvas')) b.prepend(drawFront(work[i], 520)); }));
}
function hideBoard() { if (!onBoard) return; onBoard = false; board.close(); document.title = 'Barton Ting, multimedia designer in Hong Kong'; }
function closeBoard() {
  if (!onBoard) return;
  if (boardPushed) { boardPushed = false; history.back(); } else { history.replaceState(null, '', bare()); hideBoard(); }
}
async function pick(i) { // back to the shelf with that cartridge in front, then play it
  if (!onBoard) return;
  for (let k = 0; stage && state !== 'shelf' && k < 400; k++) { stage.speed = 3; await new Promise(requestAnimationFrame); } // the last game may still be ejecting
  if (!onBoard) return;
  hideBoard();
  if (!stage) return go(work[i].id);
  shelf(work, true);
  bring(i);
  stage.p = stage.to;
  setTimeout(() => { if (state === 'shelf' && !onBoard && front === i) load(); }, 350);
}
$('open-board').addEventListener('click', () => { if (state !== 'shelf') return; history.pushState(null, '', bare() + '#work'); boardPushed = true; openBoard(); });
$('board-close').addEventListener('click', closeBoard);
board.addEventListener('cancel', (e) => { e.preventDefault(); closeBoard(); });
board.addEventListener('close', () => { if (onBoard) { onBoard = false; boardPushed = false; history.replaceState(null, '', bare()); } }); // some browsers close it on a second Escape

/* ------------------------------ the TV page ------------------------------ */
const seen = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => { const v = target.querySelector('video'); if (v) { if (isIntersecting) v.play().catch(() => {}); else v.pause(); } }), { rootMargin: '10% 0px' });
function picture(items, src, name, eager) {
  const b = button('pic', null, () => enlarge(items, items.indexOf(src), name));
  b.setAttribute('aria-label', 'Enlarge picture ' + (items.indexOf(src) + 1) + ' of ' + name);
  b.style.setProperty('--r', ratioOf(src));
  if (small(src)) b.style.backgroundImage = 'url(' + small(src) + ')';
  const m = el(isVideo(src) ? 'video' : 'img');
  if (isVideo(src)) { Object.assign(m, { muted: true, loop: true, playsInline: true, preload: 'none' }); m.setAttribute('playsinline', ''); seen.observe(b); } else { m.alt = ''; m.decoding = 'async'; m.loading = eager ? 'eager' : 'lazy'; }
  m.src = urlOf(src);
  b.append(m);
  return b;
}
const frameOf = (code) => { const t = el('template'); t.innerHTML = code; const f = t.content.querySelector('iframe'), s = f && f.getAttribute('src'); if (s && !/^(https?:|\/)/.test(s)) f.src = '../' + s; return f; }; // addresses in projects.js start one folder up
function facts() { const dl = el('dl', 'facts'); dl.add = (k, v) => { if (!v) return; const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.append(d); }; return dl; }

function renderPage(i) {
  const g = games[i], p = g.project, page = $('page'), items = g.items;
  clearPage();
  $('tube').style.setProperty('--page', g.page);
  $('tube').style.setProperty('--text', g.text);
  page.append(el('h2', '', g.name));
  if (!p) return renderAbout(page, i);
  const embeds = (p.embeds || []).filter(Boolean), model = embeds.find((h) => /lumalabs|sketchfab|spline|polycam|mirrorroom|papertruck|mooncake-bunny|fire16/i.test(h)), hero = el('div', 'page__hero');
  let rest = items;
  if (model) {
    const box = el('div', 'scan'), f = frameOf(model), cover = items.find((s) => !isVideo(s));
    if (cover) box.style.backgroundImage = 'url(' + small(cover) + ')';
    f.title = '3D view of ' + g.name;
    f.loading = 'lazy';
    f.addEventListener('load', () => box.classList.add('is-ready'));
    box.append(f);
    if (/mirrorroom|fire16/.test(model)) box.classList.add('is-live'); // these let swipes through by themselves
    else if (coarse) { const b = button('key', 'Look around in 3D', () => { b.textContent = box.classList.toggle('is-live') ? 'Done looking' : 'Look around in 3D'; }); box.append(b); } // otherwise 3D would swallow scrolling
    hero.append(box);
  } else if (items.length) { hero.append(picture(items, items[0], g.name, true)); rest = items.slice(1); }

  const story = el('div', 'story'), left = el('div'), list = facts();
  left.append(el('p', 'story__words', p.description || ''));
  if (p.link) { const a = el('a', 'key', p.linkLabel || 'See it live'); a.href = p.link; a.target = '_blank'; a.rel = 'noopener'; left.append(a); }
  list.add('Client', p.client); list.add('Role', p.role); list.add('Year', p.year); list.add('Time', p.duration); list.add('Tools', (p.tools || []).join(', '));
  (p.caseStudy || []).forEach((l) => { const k = l.indexOf(':'); if (k > 0) list.add(l.slice(0, k).trim(), l.slice(k + 1).trim()); else list.add('Note', l); });
  story.append(left, list);

  const clips = el('div', 'clips');
  embeds.filter((h) => h !== model).forEach((h, k) => {
    const f = frameOf(h);
    if (!f) return;
    const src = f.getAttribute('src') || '', id = (src.match(/embed\/([\w-]{11})/) || [])[1];
    const b = button('clip', null, () => { setMood('quiet'); f.src = src + (src.includes('?') ? '&' : '?') + 'autoplay=1&playsinline=1'; const d = el('div', 'clip'); d.append(f); b.replaceWith(d); });
    b.setAttribute('aria-label', 'Play video ' + (k + 1) + ' of ' + g.name);
    if (id) { const im = el('img'); im.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; im.alt = ''; im.loading = 'lazy'; b.append(im); }
    b.append(el('span', 'key', 'Play'));
    clips.append(b);
  });
  const wall = el('div', 'wall');
  rest.forEach((s) => wall.append(picture(items, s, g.name)));
  page.append(hero, story);
  if (clips.childElementCount) page.append(clips);
  if (rest.length) page.append(wall);
  page.append(upNext(i));
}
function upNext(i) {
  const g = games[mod(i + 1, N)], b = button('upnext', null, () => channel(1)), words = el('span'), c = el('canvas');
  const face = g.face || drawLabel(g, null, 640);
  b.style.setProperty('--c', g.wall);
  c.width = 440; c.height = 330;
  c.getContext('2d').drawImage(face, 0, 0, 440, 330);
  words.append(document.createTextNode('Next game'), el('strong', '', g.name));
  b.append(c, words);
  return b;
}
function renderAbout(page, i) {
  const story = el('div', 'story'), left = el('div'), links = el('ul', 'links');
  (about.bio || []).forEach((t) => left.append(el('p', 'story__words', t)));
  (about.links || []).forEach((l) => {
    const li = el('li'), a = el('a', '', l.value);
    a.href = l.url;
    if (/^http/.test(l.url)) { a.target = '_blank'; a.rel = 'noopener'; }
    li.append(el('span', '', { LINKEDIN: 'LinkedIn' }[l.label] || l.label[0] + l.label.slice(1).toLowerCase()), a);
    links.append(li);
  });
  story.append(left, links);
  page.append(story, upNext(i));
}
function clearPage() { seen.disconnect(); $('page').querySelectorAll('video').forEach((v) => v.pause()); $('page').replaceChildren(); }

/* ------------------------------ on and off air --------------------------- */
let pushed = false, tuning = 0;
const read = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch (_) { return ''; } };
const find = (id) => games.findIndex((g) => g.id === id);
function reach(id) { // find a cartridge on either shelf, and put that shelf up
  const list = [work, arcade].find((l) => l.some((g) => g.id === id));
  if (!list) return -1;
  shelf(list, true);
  return find(id);
}
const isWork = () => /^(work|all)$/.test(read());
const bare = () => location.pathname + location.search;

function air(i) { // the page or the game takes over from the 3D picture
  unplug();
  if (games[i].play) $('tube').style.setProperty('--page', games[i].page); else renderPage(i);
  state = 'tv';
  shown = games[i].id;
  html.classList.add('is-away');
  $('home').inert = true;
  $('tube').hidden = $('panel').hidden = false;
  if (games[i].play) plug(games[i]); else { $('page').scrollTop = 0; $('page').focus({ preventScroll: true }); }
  setMood(tvMood());
  document.title = games[i].name + ', Barton Ting';
  $('osd').textContent = games[i].play ? '' : 'CH ' + String(i + 1).padStart(2, '0');
  $('osd').classList.remove('is-on');
  void $('osd').offsetWidth;
  $('osd').classList.add('is-on');
}
async function load(inHand) { // cartridge into the console, then onto the TV
  if (!stage) return;
  if (state !== 'shelf' && !inHand) return;
  const s = Math.round(stage.to), i = mod(s, N);
  state = 'busy';
  stage.hover = null;
  $('cap-hint').hidden = true;
  setMood('load');
  if (!inHand) stage.take(s);
  html.classList.add('is-away');
  history.pushState(null, '', bare() + '#' + games[i].id);
  pushed = true;
  if (games[i].project) { const f = games[i].items.find((x) => !isVideo(x)); if (f) new Image().src = small(f); }
  const done = await stage.play('load');
  if (!done) return;
  if (read() !== games[i].id) return off(); // Back was pressed on the way
  air(i);
}
async function off() { // eject
  if (state !== 'tv' && state !== 'busy') return;
  const focus = titles[front];
  setMood('shelf');
  unplug();
  $('tube').hidden = $('panel').hidden = true;
  clearPage();
  shown = '';
  document.title = 'Barton Ting, multimedia designer in Hong Kong';
  if (!stage) { state = 'shelf'; html.classList.remove('is-away'); $('home').inert = false; return; }
  state = 'busy';
  const p = stage.play('eject');
  setTimeout(() => html.classList.remove('is-away'), 1000);
  if (!(await p)) return;
  $('home').inert = false;
  state = 'shelf';
  if (focus && html.matches(':focus-within')) focus.focus({ preventScroll: true });
}
function close() { if (state !== 'tv') return; if (pushed) { pushed = false; history.back(); } else { history.replaceState(null, '', bare()); off(); } }
$('eject').addEventListener('click', close);

function snow(ms) { // a burst of TV static over the page
  const c = el('canvas', 'snow'), g = c.getContext('2d'), end = performance.now() + ms, mine = ++tuning;
  c.width = 220; c.height = Math.round((220 * $('tube').clientHeight) / $('tube').clientWidth);
  $('tube').querySelectorAll('.snow').forEach((n) => n.remove());
  $('tube').append(c);
  const d = g.createImageData(c.width, c.height);
  return new Promise((r) => { (function draw() {
    if (mine !== tuning) return r(false);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 235; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    if (performance.now() < end) requestAnimationFrame(draw); else { c.remove(); r(true); }
  })(); });
}
async function retune(i) { // change channel without going back to the shelf
  cues.tune();
  $('tube').classList.add('is-tuning');
  if (stage) { stage.to = stage.p = stage.slotOf(i); facing(); stage.slot = Math.round(stage.to); stage.hand.wear(games[i]); }
  if (!(await snow(300))) return;
  $('tube').classList.remove('is-tuning');
  if (state === 'tv') air(i);
}
function channel(d) { if (state !== 'tv' || player.def) return; const i = mod(find(shown) + d, N); shown = games[i].id; history.replaceState(null, '', bare() + '#' + shown); retune(i); }
$('prev').addEventListener('click', () => channel(-1));
$('next').addEventListener('click', () => channel(1));
function go(id) { const i = reach(id); if (i < 0) return; history.pushState(null, '', bare() + '#' + id); pushed = true; air(i); }

window.addEventListener('popstate', () => {
  if (state === 'busy') { if (find(read()) < 0) pushed = false; return; } // load() looks at the address itself when it is done
  const i = reach(read());
  if (i < 0) {
    pushed = false;
    if (state === 'tv') off();
    if (isWork()) openBoard(); else { boardPushed = false; hideBoard(); }
    return;
  }
  hideBoard();
  if (state === 'tv') { if (games[i].id !== shown) { shown = games[i].id; retune(i); } } else if (state === 'shelf') { if (stage) { bring(i); stage.p = stage.to; stage.instant(stage.to); } air(i); }
});

/* --------------------------- full-size pictures -------------------------- */
let set = [], at = 0, bigName = '', sx = null;
function enlarge(items, k, name) { set = items; bigName = name; $('big').showModal(); turn(k); }
function turn(k) {
  at = mod(k, set.length);
  const video = isVideo(set[at]), m = el(video ? 'video' : 'img');
  if (video) Object.assign(m, { controls: true, autoplay: true, loop: true, playsInline: true }); else m.alt = bigName + ', picture ' + (at + 1);
  m.src = urlOf(set[at]);
  setMood(video ? 'quiet' : tvMood());
  $('big-stage').replaceChildren(m);
  $('big-count').textContent = at + 1 + ' of ' + set.length;
  $('big-prev').hidden = $('big-next').hidden = set.length < 2;
}
$('big-prev').addEventListener('click', () => turn(at - 1));
$('big-next').addEventListener('click', () => turn(at + 1));
$('big-close').addEventListener('click', () => $('big').close());
$('big').addEventListener('close', () => { $('big-stage').replaceChildren(); if (state === 'tv') setMood(tvMood()); });
$('big-stage').addEventListener('click', (e) => { if (e.target === $('big-stage')) $('big').close(); });
$('big-stage').addEventListener('touchstart', (e) => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
$('big-stage').addEventListener('touchend', (e) => { const d = sx == null ? 0 : e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) turn(at + (d < 0 ? 1 : -1)); sx = null; }, { passive: true });

/* ---------------------------------- start -------------------------------- */
const artOf = (g) => (ART.includes(g.id) ? 'art/' + g.id + '.webp' : small(g.items.find((s) => !isVideo(s)) || g.items[0] || ''));
const picturesReady = Promise.all([...work, ...arcade].map(async (g) => {
  if (g.paint) { g.art = Object.assign(el('canvas'), { width: 1000, height: 750 }); g.paint(g.art.getContext('2d'), 1000, 750); if (stage) stage.print(g, g.art); return; }
  const src = artOf(g);
  if (!src) return;
  const im = new Image();
  im.src = src;
  try { await im.decode(); } catch (_) { return; }
  g.art = im;
  if (stage) stage.print(g, im);
}));
function flat() { picturesReady.then(() => { area.replaceChildren(); games.forEach((g) => { const b = button('', null, () => go(g.id)); b.setAttribute('aria-label', g.name); g.face = drawLabel(g, g.art, 640); b.append(g.face); area.append(b); }); }); } // without 3D: a plain wall of labels
resize();
let upright = innerWidth < innerHeight;
window.addEventListener('resize', () => { resize(); if (coarse && upright !== innerWidth < innerHeight) player.pause(true); upright = innerWidth < innerHeight; });
const first = reach(read());
if (stage) {
  stage.cue = (n) => cues[n] && cues[n]();
  let shade = '';
  const theme = document.querySelector('meta[name="theme-color"]');
  stage.onwall = (c, dim) => {
    const to = c.clone().multiplyScalar(1 - dim * 0.86), hex = '#' + to.getHexString();
    if (hex === shade) return;
    shade = hex;
    html.style.setProperty('--wall', hex);
    if (state !== 'busy') theme.content = hex;
  };
  heading(first >= 0 ? first : 0);
  stage.p = stage.to;
  stage.wallNow.copy(stage.wallTo);
  if (first >= 0) { stage.instant(stage.to); air(first); }
  html.classList.add('is-ready');
  Promise.race([picturesReady, new Promise((r) => setTimeout(r, 2500))]).then(() => { stage.ready = true; stage.wake(500); });
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden || performance.now() > stage.awake) return; // nothing is moving, so draw nothing
    stage.frame(dt, area.getBoundingClientRect());
    rail(stage.p);
    html.classList.toggle('is-low', state === 'hold' && stage.cam > 0.12);
  };
  requestAnimationFrame(loop);
} else {
  html.classList.add('is-ready');
  flat();
  if (first >= 0) air(first);
}
if (isWork()) openBoard();
