/* Barton Ting's street: input, the dock, the board of all work, and routing. */

import { Street, HOME } from './world.js';
import { shopFor } from './shops.js';
import { el, renderProject, renderAbout, stopPage } from './page.js';
import { Sound, toneFor } from './sound.js';

const $ = (id) => document.getElementById(id);
const projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];
const about = window.ABOUT || {};
const ABOUT_ROOM = { ...HOME, room: '#ffd15c', ink: '#0c3328', pop: '#b3261a' };

await Promise.all([
  document.fonts.load('8px "Silkscreen"', 'BARTON'),
  document.fonts.load('32px "Jersey 10"', 'BARTON'),
  document.fonts.load('16px "DotGothic16"', '夜市'),
]).catch(() => {});

const sound = new Sound();
const street = new Street($('view'), projects, {
  jump: (n) => sound.play('jump', n),
  land: () => sound.play('land'),
  step: () => sound.play('step'),
  wave: () => sound.play('wave'),
  tram: () => sound.play('bell'),
  near: showCard,
  cat(n, total) {
    sound.play(n === total ? 'finale' : 'meow');
    toast(n === total ? 'All ' + total + ' street cats are with you now.' : n === 1 ? 'A street cat is following you. Find ' + (total - 1) + ' more.' : n + ' of ' + total + ' street cats found.');
  },
});
const coarse = matchMedia('(pointer: coarse)').matches;

/* ---------------------------------- dock --------------------------------- */
let moved = false;
function showCard(place) {
  const card = $('card');
  if (!place) { card.classList.add('is-away'); $('enter').disabled = true; markStop(null); return; }
  const p = place.project;
  $('card-name').textContent = place.kind === 'home' ? 'Barton Ting' : place.shop.name;
  $('card-note').textContent = place.kind === 'home'
    ? (moved ? 'Multimedia designer in Hong Kong' : coarse ? 'Multimedia designer in Hong Kong. Swipe to walk down the street.' : 'Multimedia designer in Hong Kong. Scroll or press the arrow keys to walk.')
    : place.kind === 'pier' ? 'Pick up the phone to get in touch.' : [p.client, p.year].filter(Boolean).join(', ');
  $('enter').textContent = place.kind === 'home' ? 'About me' : place.kind === 'pier' ? 'Contact' : 'Go in';
  $('enter').disabled = false;
  card.classList.remove('is-away');
  markStop(place.id);
}
$('enter').addEventListener('click', () => enter(street.near));

function enter(place) {
  if (!place) return;
  street.walkTo(place.door, () => go(place.kind === 'shop' ? place.id : 'about', { x: place.door }));
}

street.places.forEach((b) => {
  const s = el('button', 'stop');
  s.type = 'button';
  s.dataset.id = b.id;
  const name = b.kind === 'home' ? 'Start of the street' : b.kind === 'pier' ? 'Pier and contact' : b.shop.name;
  s.setAttribute('aria-label', 'Tram to ' + name);
  s.append(el('span', 'stop__name', name));
  s.addEventListener('click', () => { moved = true; street.travel(b.id); });
  $('line').append(s);
});
function markStop(id) {
  $('line').querySelectorAll('.stop').forEach((s) => { if (s.dataset.id === id) s.setAttribute('aria-current', 'location'); else s.removeAttribute('aria-current'); });
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('is-on'), 3600);
}

/* ------------------------------ board of work ---------------------------- */
const matches = (p, f) => !f
  || (p.tags || []).some((t) => (f.tags || []).some((q) => q.toLowerCase() === t.toLowerCase()))
  || new RegExp('(^|[^a-z0-9])' + f.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'i').test(p.category || '');
const nice = (label) => (label.length < 4 ? label : label.charAt(0) + label.slice(1).toLowerCase());

projects.forEach((p, i) => {
  const s = shopFor(p, i), li = el('li'), b = el('button', 'row');
  b.type = 'button';
  const pic = el('span', 'row__pic');
  if (s.art >= 0) pic.style.backgroundPosition = '0 ' + (s.art / 10) * 100 + '%'; else pic.style.background = s.wall;
  b.append(pic, el('strong', '', s.name), el('span', 'row__kind', p.category || ''), el('span', 'row__year', p.year || ''));
  b.addEventListener('click', (e) => go(p.id || 'p' + i, { y: e.clientY }));
  li.append(b);
  $('list').append(li);
});
[null, ...(window.FILTERS || []).filter((f) => projects.some((p) => matches(p, f)))].forEach((f) => {
  const b = el('button', 'filter', f ? nice(f.label) : 'Everything');
  b.type = 'button';
  b.setAttribute('aria-pressed', String(!f));
  b.addEventListener('click', () => {
    $('filters').querySelectorAll('button').forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
    [...$('list').children].forEach((li, i) => { li.hidden = !matches(projects[i], f); });
    sound.play('tick');
  });
  $('filters').append(b);
});

/* --------------------------------- routing ------------------------------- */
let shown = '';     // what is open: '' (street), 'work', 'about' or a project id
let pushed = false; // did this visit add a history entry we can go back to?
let returnTo = null;

function go(id, at) {
  if (id === shown) return;
  if (!shown) returnTo = document.activeElement;
  const url = location.pathname + location.search + (id ? '#' + id : '');
  if (id && !shown) { history.pushState(null, '', url); pushed = true; } else history.replaceState(null, '', url);
  show(id, at);
}
function close() {
  if (!shown) return;
  if (pushed) { pushed = false; history.back(); } else go('');
}
const read = () => decodeURIComponent(location.hash.slice(1));
window.addEventListener('popstate', () => { if (read() !== shown) { if (!read()) pushed = false; show(read()); } });

function show(id, at) {
  const index = projects.findIndex((p, i) => (p.id || 'p' + i) === id);
  if (id && index < 0 && id !== 'about' && id !== 'work') id = '';
  const was = shown;
  shown = id;
  sound.play(id ? 'open' : 'close');
  if ($('big').open) $('big').close();
  const colour = index >= 0 ? shopFor(projects[index], index).b : id === 'work' ? '#0b5c44' : id === 'about' ? '#ffd15c' : '#151a33';
  wipe(colour, at, () => {
    stopPage($('page'));
    $('page').hidden = index < 0 && id !== 'about';
    $('board').hidden = id !== 'work';
    $('street').inert = !!id;
    street.paused = !!id;
    document.documentElement.classList.toggle('is-inside', !!id);
    if (index >= 0) {
      renderProject($('page'), projects, index, { onClose: close, onStep: step, onView: view });
      street.jumpTo(id);
    } else if (id === 'about') renderAbout($('page'), about, ABOUT_ROOM, close);
    const open = id === 'work' ? $('board') : id ? $('page') : null;
    document.title = (index >= 0 ? shopFor(projects[index], index).name + ', ' : '') + 'Barton Ting';
    if (open) { open.scrollTop = 0; open.focus({ preventScroll: true }); } else if (was && returnTo && returnTo.isConnected) returnTo.focus({ preventScroll: true });
  });
}
function step(d) {
  const i = projects.findIndex((p, k) => (p.id || 'p' + k) === shown);
  if (i < 0) return;
  const to = (i + d + projects.length) % projects.length;
  go(projects[to].id || 'p' + to, { x: d > 0 ? Infinity : -Infinity });
}

// big square pixels close over the screen, then open on the other side
let wiping = 0;
function wipe(colour, at, swap) {
  const c = $('wipe'), g = c.getContext('2d'), size = Math.max(22, Math.round(Math.min(innerWidth, innerHeight) / 14));
  const W = (c.width = Math.ceil(innerWidth / size)), H = (c.height = Math.ceil(innerHeight / size));
  let ox = W / 2, oy = H / 2;
  if (at && at.x === Infinity) ox = W * 1.2; else if (at && at.x === -Infinity) ox = -W * 0.2;
  else if (at && at.x != null) { ox = ((at.x - street.cam) * street.unit) / size; oy = (street.gy * street.unit) / size - 1; }
  else if (at && at.y != null) oy = at.y / size;
  const far = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) + 1.5;
  const noise = Array.from({ length: W * H }, () => Math.random() * 2.4);
  c.style.width = W * size + 'px';
  c.style.height = H * size + 'px';
  c.hidden = false;
  const run = ++wiping, start = performance.now();
  let done = false;
  g.fillStyle = colour;
  const frame = (now) => {
    if (run !== wiping) { if (!done) { done = true; swap(); } return; }
    const q = (now - start) / 330;
    g.clearRect(0, 0, W, H);
    const cover = Math.min(1, q) * (far + 2.4), lift = done ? Math.max(0, (now - done) / 360) * (far + 2.4) : -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - ox, y + 0.5 - oy) + noise[y * W + x];
      if (d < cover && d > lift) g.fillRect(x, y, 1, 1);
    }
    if (q >= 1 && !done) { swap(); done = performance.now(); }
    if (done && now - done > 380) { g.clearRect(0, 0, W, H); c.hidden = true; return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* --------------------------- full-size pictures -------------------------- */
const big = $('big');
let set = [], at = 0, bigName = '';
function view(items, k, name) { set = items; bigName = name; big.showModal(); turn(k); }
function turn(k) {
  at = (k + set.length) % set.length;
  const item = set[at], m = el(item.video ? 'video' : 'img');
  if (item.video) Object.assign(m, { controls: true, autoplay: true, loop: true, playsInline: true }); else m.alt = bigName + ', picture ' + (at + 1);
  m.src = item.src;
  $('big-stage').replaceChildren(m);
  $('big-count').textContent = at + 1 + ' of ' + set.length;
  $('big-prev').hidden = $('big-next').hidden = set.length < 2;
}
$('big-prev').addEventListener('click', () => turn(at - 1));
$('big-next').addEventListener('click', () => turn(at + 1));
$('big-close').addEventListener('click', () => big.close());
big.addEventListener('close', () => $('big-stage').replaceChildren());
$('big-stage').addEventListener('click', (e) => { if (e.target === $('big-stage')) big.close(); });
let swipeX = null;
$('big-stage').addEventListener('touchstart', (e) => { swipeX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
$('big-stage').addEventListener('touchend', (e) => {
  if (swipeX == null) return;
  const d = e.changedTouches[0].clientX - swipeX;
  if (Math.abs(d) > 50) turn(at + (d < 0 ? 1 : -1));
  swipeX = null;
}, { passive: true });

/* ---------------------------------- input -------------------------------- */
$('open-list').addEventListener('click', () => go('work', { y: 0 }));
$('open-about').addEventListener('click', () => go('about', { y: 0 }));
$('home').addEventListener('click', () => street.travel('about'));
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));

const walked = () => { if (!moved) { moved = true; } };
const KEYS = { ArrowRight: 'right', KeyD: 'right', ArrowLeft: 'left', KeyA: 'left' };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (big.open) { if (e.key === 'ArrowLeft') turn(at - 1); if (e.key === 'ArrowRight') turn(at + 1); return; }
  if (e.code === 'KeyM') { toggleSound(); return; }
  if (shown) {
    if (e.key === 'Escape') close();
    else if (shown !== 'work' && shown !== 'about' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) step(e.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (KEYS[e.code]) { street.keys[KEYS[e.code]] = true; walked(); e.preventDefault(); return; }
  const onButton = e.target.closest && e.target.closest('button');
  if (e.code === 'Space' && !onButton) { e.preventDefault(); if (!e.repeat) street.jump(); }
  else if ((e.code === 'Enter' && !onButton) || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!e.repeat) enter(street.near); }
  else if (e.code === 'KeyF' && !e.repeat) street.wave();
});
window.addEventListener('keyup', (e) => { if (KEYS[e.code]) street.keys[KEYS[e.code]] = false; });
window.addEventListener('blur', () => { street.keys.left = street.keys.right = false; });

const canvas = $('view');
$('street').addEventListener('wheel', (e) => {
  e.preventDefault();
  const scale = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1;
  walked();
  street.push((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * scale * 0.42);
}, { passive: false });

let grab = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  grab = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, v: 0, at: performance.now(), drag: false };
});
canvas.addEventListener('pointermove', (e) => {
  if (!grab || grab.id !== e.pointerId) {
    if (e.pointerType === 'mouse') { const h = street.pick(e.clientX, e.clientY); canvas.style.cursor = h.place || h.cat || h.you ? 'pointer' : ''; }
    return;
  }
  // sideways walks; so does an upward swipe, since thumbs expect to scroll
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  if (!grab.drag && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) > 7) grab.drag = true;
  if (!grab.drag) return;
  const by = -(Math.abs(dx) >= Math.abs(dy) ? dx : dy);
  const now = performance.now();
  grab.v = grab.v * 0.6 + (by / Math.max(4, now - grab.at)) * 0.4;
  Object.assign(grab, { x: e.clientX, y: e.clientY, at: now });
  walked();
  street.push((by / street.unit) * 1.7);
});
const drop = (e) => {
  if (!grab || grab.id !== e.pointerId) return;
  const g = grab;
  grab = null;
  if (g.drag) { if (performance.now() - g.at < 80) street.push((g.v * 170) / street.unit); return; }
  if (e.type === 'pointercancel') return;
  const h = street.pick(e.clientX, e.clientY);
  if (h.cat) street.call(h.cat);
  else if (h.you) street.jump();
  else if (h.place) { walked(); if (h.place === street.near) enter(h.place); else street.walkTo(h.place.door); }
  else { walked(); street.walkTo(h.x); }
};
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);

/* ---------------------------------- sound -------------------------------- */
function setSound(on) {
  sound.setOn(on);
  $('sound').setAttribute('aria-pressed', String(sound.on));
}
function toggleSound() {
  setSound(!sound.on);
  try { localStorage.setItem('street-sound', sound.on ? '1' : '0'); } catch (_) { /* this visit only */ }
}
$('sound').hidden = !sound.supported;
$('sound').addEventListener('click', toggleSound);
// on unless the visitor turned it off; browsers hold it back until a first click, tap or key
let wanted = true;
try { wanted = localStorage.getItem('street-sound') !== '0'; } catch (_) { /* on */ }
setSound(wanted);
const wakeSound = () => { if (sound.on && sound.ctx.state !== 'running') sound.ctx.resume(); };
window.addEventListener('pointerup', wakeSound, true);
window.addEventListener('keydown', wakeSound, true);
document.addEventListener('visibilitychange', () => {
  if (sound.ctx && sound.on) { if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume(); }
});

/* ---------------------------------- loop --------------------------------- */
street.resize();
window.addEventListener('resize', () => street.resize());
window.addEventListener('message', (e) => { // the mirror room has its own sound
  const f = e.origin === location.origin && e.data && e.data.mirrorRoom === 'sound' && [...document.querySelectorAll('iframe')].find((q) => q.contentWindow === e.source);
  if (f) f.toggleAttribute('data-loud', e.data.on);
});
let last = performance.now(), tone = 'warm';
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!street.paused) {
    street.update(dt);
    street.draw();
    $('home').classList.toggle('is-away', street.cam < 60); // the rooftop sign already says it
  }
  if (sound.on) {
    const n = street.near;
    if (n) tone = n.kind === 'shop' ? toneFor(n.project, n.index) : n.kind === 'pier' ? 'glass' : 'warm';
    const watching = shown && ($('page').querySelector('.clip[data-playing], iframe[data-loud]') || $('big-stage').querySelector('video'));
    sound.update({ tone, speed: street.paused ? 0 : Math.min(0.8, street.speed / 700), quiet: watching ? 2 : shown ? 1 : 0 });
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
document.documentElement.classList.add('is-ready');
if (read()) show(read());
