/* Barton Ting's gadget: buttons, cartridges, project pages and routing. */

import { Device } from './device.js';
import { Screen } from './screen.js';
import { SCREENS } from './screens.js';
import { cartFor, GAMES, SHELLS } from './carts.js';

const $ = (id) => document.getElementById(id);
const projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];
const about = window.ABOUT || {};
const coarse = matchMedia('(pointer: coarse)').matches;
const isVideo = (s) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s);
const urlOf = (s) => (/^(https?:|data:|\/)/.test(s) ? s : '../' + s); // projects.js lives one folder up
const ratioOf = (s) => (SCREENS[s] ? SCREENS[s][1] : 1.5);
const idOf = (p, i) => p.id || 'p' + i;
const mediaOf = (p) => [...new Set([p.hero, ...(p.gallery || []), p.media].map((g) => (g && g.src) || g).filter(Boolean))];
const small = (s) => (SCREENS[s] ? 'screens/' + SCREENS[s][0] : '');
const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* this visit only */ } } };

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function button(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }

await Promise.all(['900 40px', '500 30px'].map((f) => document.fonts.load(f + ' "M PLUS Rounded 1c"', 'BARTON'))).catch(() => {});

const carts = projects.map((p, i) => { const items = mediaOf(p); return { ...cartFor(p, i), project: p, items, picture: small(items.find((s) => !isVideo(s)) || items[0] || '') }; });
GAMES.forEach((g) => carts.push({ ...g, items: [] }));

/* ---------------------------------- sound -------------------------------- */
const audio = { on: store.get('gadget-sound') !== '0', ctx: null };
function wakeAudio() { // browsers only allow sound from a first click, tap or key
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!audio.on || !Ctx) return;
  audio.ctx = audio.ctx || new Ctx();
  if (audio.ctx.state !== 'running') audio.ctx.resume();
}
['pointerdown', 'pointerup', 'keydown'].forEach((n) => window.addEventListener(n, wakeAudio, true));
function note(f, at = 0, { type = 'square', gain = 0.05, len = 0.08, to = f } = {}) {
  if (!audio.on || !audio.ctx) return;
  const t = audio.ctx.currentTime + at, o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(audio.ctx.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
const play = {
  click: () => note(1900, 0, { type: 'triangle', gain: 0.09, len: 0.03, to: 700 }),
  slot: () => { note(170, 0, { type: 'triangle', gain: 0.3, len: 0.09, to: 60 }); note(2400, 0.02, { gain: 0.03, len: 0.03, to: 900 }); note(784, 0.16); note(1175, 0.24, { len: 0.22 }); },
  out: () => note(500, 0, { type: 'triangle', gain: 0.12, len: 0.12, to: 180 }),
  boot: () => { note(1047, 0, { len: 0.09 }); note(2093, 0.09, { len: 0.5 }); },
  good: () => { note(988, 0, { len: 0.06 }); note(1319, 0.06, { len: 0.12 }); },
  bad: () => note(220, 0, { len: 0.25, to: 90 }),
};
const buzz = (ms) => { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(ms); };
function toggleSound() {
  audio.on = !audio.on;
  store.set('gadget-sound', audio.on ? '1' : '0');
  if (audio.on) {
    wakeAudio();
    play.boot();
    device.beat = true;
    setTimeout(() => { device.beat = false; }, 600);
  }
  say(audio.on ? 'Sound on' : 'Sound off');
}

/* -------------------------------- the gadget ----------------------------- */
let shell = SHELLS.findIndex((s) => s.name === store.get('gadget-shell'));
if (shell < 0) shell = 0;
const screen = new Screen();
let device;
try { device = new Device($('view'), screen.canvas, carts, SHELLS[shell].color); } catch (e) { // no 3D on this machine: go straight to the list
  document.documentElement.classList.add('no-3d');
}
let current = -1; // cartridge in the slot
let shown = '';   // '', 'work', 'about' or a project id

let sayTimer;
function say(text) { // a short word in the caption, then back to normal
  $('cap-name').textContent = text;
  $('cap-note').textContent = '';
  clearTimeout(sayTimer);
  sayTimer = setTimeout(caption, 1100);
}
function caption() {
  const c = carts[current], open = $('cap-open');
  $('cap-name').textContent = c ? c.name : 'Pick a cartridge';
  $('cap-note').textContent = !c ? (coarse ? 'Drag the gadget to turn it over.' : 'Drag the gadget to turn it over. Arrow keys work too.') : c.game ? c.note : [c.project.client, c.project.year].filter(Boolean).join(', ');
  open.hidden = !c;
  $('caption').classList.toggle('is-empty', !c);
  open.textContent = c && c.game ? 'Start' : 'Open project';
}

function setShell(i, quiet) {
  shell = (i + SHELLS.length) % SHELLS.length;
  if (device) device.setShell(SHELLS[shell].color);
  [...$('shells').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === shell)));
  document.documentElement.style.setProperty('--shell', SHELLS[shell].color);
  if (!quiet) { store.set('gadget-shell', SHELLS[shell].name); say(SHELLS[shell].name); }
}
SHELLS.forEach((s, i) => { const b = button('shell', '', () => setShell(i)); b.setAttribute('aria-label', s.name); b.title = s.name; b.style.setProperty('--c', s.color); $('shells').append(b); });

const slots = carts.map((c, i) => {
  const b = button('slot', '', () => (i === current ? eject() : insert(i)));
  b.setAttribute('aria-label', c.name);
  b.title = c.name;
  const s = { b, hot: false };
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { s.hot = true; device.wake(500); } });
  b.addEventListener('pointerleave', () => { s.hot = false; device.wake(500); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { s.hot = true; device.wake(500); } });
  b.addEventListener('blur', () => { s.hot = false; device.wake(500); });
  $('tray').append(b);
  return s;
});
$('tray').addEventListener('scroll', () => device.wake(200), { passive: true });
$('tray').addEventListener('wheel', (e) => { const t = $('tray'); if (t.scrollWidth > t.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { t.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

function insert(i, instant) {
  if (i === current) return;
  const had = current >= 0;
  current = i;
  if (!device) return;
  device.insert(i, instant);
  if (had && !instant) play.out();
  if (instant) screen.load(carts[i], carts[i].items, performance.now()); else screen.set('off', performance.now());
  slots.forEach((s, k) => { s.b.setAttribute('aria-pressed', String(k === i)); if (k === i) s.hot = false; });
  slots[i].b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: instant ? 'instant' : 'smooth' });
  caption();
}
function eject() {
  if (current < 0) return;
  current = -1;
  device.insert(-1);
  play.out();
  slots.forEach((s) => s.b.setAttribute('aria-pressed', 'false'));
  screen.home(performance.now());
  caption();
}
if (device) device.onclick = (i) => { // it has clicked into place
  if (i !== current) return;
  device.rumble();
  play.slot();
  buzz(25);
  if (screen.cart !== carts[i] || screen.mode === 'off') screen.load(carts[i], carts[i].items, performance.now());
};
screen.onload = () => device && device.wake(300);
screen.onscore = (ok) => { (ok ? play.good : play.bad)(); if (!ok) device.rumble(0.7); };

function act(part, down) {
  if (part === 'left' || part === 'right') screen.held = down ? (part === 'left' ? -1 : 1) : 0;
  if (part === 'down') screen.soft = down;
  device.press(part, down);
  if (!down) return;
  play.click();
  if (coarse) buzz(8);
  const now = performance.now(), c = carts[current];
  if (part !== 'a' && screen.press(part)) return; // a running game may want the pad
  if (part === 'left' || part === 'right') { if (c) screen.turn(part === 'left' ? -1 : 1, now, true); else insert(part === 'left' ? carts.length - 1 : 0); } else if (part === 'up' || part === 'down') insert(((c ? current : part === 'up' ? 0 : -1) + (part === 'up' ? -1 : 1) + carts.length) % carts.length);
  else if (part === 'a') { if (!c) insert(0); else if (c.game) screen.press('a'); else if (screen.mode === 'project') setTimeout(() => go(idOf(c.project, current)), 90); } else if (part === 'b') eject();
  else if (part === 'select') setShell(shell + 1);
  else if (part === 'start') toggleSound();
}
$('cap-open').addEventListener('click', () => { const c = carts[current]; if (!c) return; if (c.game) { screen.start(); device.wake(400); } else go(idOf(c.project, current)); });

let grab = null;
const DIRS = ['up', 'down', 'left', 'right'];
const view = $('view');
view.addEventListener('pointerdown', (e) => {
  if (e.button || !device || grab) return;
  const hit = device.pick(e.clientX, e.clientY);
  if (!hit) return;
  view.setPointerCapture(e.pointerId);
  grab = { id: e.pointerId, part: hit.part, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, v: 0, moved: false };
  if (hit.part !== 'body' && hit.part !== 'screen') act(hit.part, true);
});
view.addEventListener('pointermove', (e) => {
  if (!device) return;
  if (!grab) {
    if (e.pointerType !== 'mouse') return;
    device.tilt = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
    device.wake(700);
    const h = device.pick(e.clientX, e.clientY);
    view.style.cursor = !h ? '' : h.part === 'body' ? 'grab' : 'pointer';
    return;
  }
  if (grab.id === e.pointerId && DIRS.includes(grab.part) && carts[current] && carts[current].game === 'snake') { // a thumb can roll round the pad
    const h = device.pick(e.clientX, e.clientY);
    if (h && h.part !== grab.part && DIRS.includes(h.part)) { act(grab.part, false); grab.part = h.part; if (screen.game.playing) act(h.part, true); }
    return;
  }
  if (grab.id !== e.pointerId || (grab.part !== 'body' && grab.part !== 'screen')) return;
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  if (!grab.moved && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) < 8) return;
  grab.moved = true;
  grab.v = grab.v * 0.6 + dx * 0.4;
  device.drag(dx, dy);
  Object.assign(grab, { x: e.clientX, y: e.clientY });
});
const drop = (e) => {
  if (!grab || grab.id !== e.pointerId) return;
  const g = grab;
  grab = null;
  if (g.moved) device.release(g.v);
  else if (g.part === 'screen' && e.type === 'pointerup') act(...['a', true]), act('a', false);
  else if (g.part !== 'body' && g.part !== 'screen') act(g.part, false);
};
view.addEventListener('pointerup', drop);
view.addEventListener('pointercancel', drop);
document.addEventListener('pointerleave', () => { if (device) { device.tilt = [0, 0]; device.wake(700); } });

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'a', Enter: 'a', KeyB: 'b', Backspace: 'b', KeyC: 'select', KeyM: 'start' };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ($('big').open) { if (e.key === 'ArrowLeft') turn(at - 1); if (e.key === 'ArrowRight') turn(at + 1); return; }
  if (shown) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const i = projects.findIndex((p, k) => idOf(p, k) === shown); if (i >= 0) { const n = (i + (e.key === 'ArrowLeft' ? -1 : 1) + projects.length) % projects.length; go(idOf(projects[n], n)); } }
    return;
  }
  const part = KEYS[e.code];
  if (!part || !device || (e.code === 'Enter' && e.target.closest && e.target.closest('button'))) return;
  e.preventDefault();
  if (!e.repeat) act(part, true);
});
window.addEventListener('keyup', (e) => { const part = KEYS[e.code]; if (part && device && device.pressed[part]) act(part, false); });
window.addEventListener('blur', () => { screen.held = 0; screen.soft = false; if (device) Object.keys(device.pressed).forEach((k) => { device.pressed[k] = 0; }); });

/* ------------------------------ project page ----------------------------- */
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
const frameOf = (html) => { const t = el('template'); t.innerHTML = html; const f = t.content.querySelector('iframe'), s = f && f.getAttribute('src'); if (s && !/^(https?:|\/)/.test(s)) f.src = '../' + s; return f; }; // addresses in projects.js start one folder up

function renderPage(i) {
  const p = projects[i], c = carts[i], page = $('page'), items = c.items;
  page.style.setProperty('--c', c.color);
  const bar = el('div', 'page__bar');
  bar.append(button('jelly', 'Back to the gadget', close));
  const head = el('header', 'page__head');
  head.append(el('h2', '', c.name));

  const embeds = (p.embeds || []).filter(Boolean), model = embeds.find((h) => /lumalabs|sketchfab|spline|polycam|papertruck|mooncake-bunny|fire16/i.test(h));
  const hero = el('div', 'page__hero');
  let rest = items;
  if (model) {
    const box = el('div', 'scan'), f = frameOf(model), cover = items.find((s) => !isVideo(s));
    if (cover) box.style.backgroundImage = 'url(' + small(cover) + ')';
    f.title = '3D view of ' + c.name;
    f.loading = 'lazy';
    f.addEventListener('load', () => box.classList.add('is-ready'));
    box.append(f);
    if (/fire16/.test(model)) box.classList.add('is-live'); // it lets swipes through by itself
    else if (coarse) { const b = button('jelly', 'Look around in 3D', () => { b.textContent = box.classList.toggle('is-live') ? 'Done looking' : 'Look around in 3D'; }); box.append(b); } // otherwise 3D would swallow scrolling
    hero.append(box);
  } else if (items.length) { hero.append(picture(items, items[0], c.name, true)); rest = items.slice(1); }

  const story = el('div', 'story'), left = el('div'), facts = el('dl', 'facts');
  left.append(el('p', 'story__words', p.description || ''));
  if (p.link) { const a = el('a', 'jelly', p.linkLabel || 'See it live'); a.href = p.link; a.target = '_blank'; a.rel = 'noopener'; left.append(a); }
  const add = (k, v) => { if (!v) return; const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); facts.append(d); };
  add('Client', p.client); add('Role', p.role); add('Year', p.year); add('Time', p.duration); add('Tools', (p.tools || []).join(', '));
  (p.caseStudy || []).forEach((l) => { const k = l.indexOf(':'); if (k > 0) add(l.slice(0, k).trim(), l.slice(k + 1).trim()); else add('Note', l); });
  story.append(left, facts);

  const clips = el('div', 'clips');
  embeds.filter((h) => h !== model).forEach((h, k) => {
    const f = frameOf(h);
    if (!f) return;
    const src = f.getAttribute('src') || '', id = (src.match(/embed\/([\w-]{11})/) || [])[1];
    const b = button('clip', null, () => { f.src = src + (src.includes('?') ? '&' : '?') + 'autoplay=1&playsinline=1'; const d = el('div', 'clip'); d.append(f); b.replaceWith(d); });
    b.setAttribute('aria-label', 'Play video ' + (k + 1) + ' of ' + c.name);
    if (id) { const im = el('img'); im.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; im.alt = ''; im.loading = 'lazy'; b.append(im); }
    b.append(el('span', 'jelly', 'Play'));
    clips.append(b);
  });
  const wall = el('div', 'wall');
  rest.forEach((s) => wall.append(picture(items, s, c.name)));

  const n = (i + 1) % projects.length, next = button('next', null, () => go(idOf(projects[n], n)));
  next.style.setProperty('--c', carts[n].color);
  const cart = el('span', 'next__cart');
  if (carts[n].picture) cart.style.backgroundImage = 'url(' + carts[n].picture + ')';
  const words = el('span');
  words.append(el('small', '', 'Next cartridge'), el('strong', '', carts[n].name));
  next.append(cart, words);

  page.append(bar, head, hero, story);
  if (clips.childElementCount) page.append(clips);
  if (rest.length) page.append(wall);
  if (projects.length > 1) page.append(next);
}
function clearPage() { seen.disconnect(); $('page').querySelectorAll('video').forEach((v) => v.pause()); $('page').replaceChildren(); }

/* ---------------------------------- list --------------------------------- */
const matches = (p, f) => !f
  || (p.tags || []).some((t) => (f.tags || []).some((q) => q.toLowerCase() === t.toLowerCase()))
  || new RegExp('(^|[^a-z0-9])' + f.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'i').test(p.category || '');
projects.forEach((p, i) => {
  const li = el('li'), b = button('tile', null, () => go(idOf(p, i)));
  b.style.setProperty('--c', carts[i].color);
  const im = el('img');
  im.alt = '';
  im.loading = 'lazy';
  im.src = carts[i].picture;
  b.append(im, el('strong', '', carts[i].name), el('span', '', [p.category, p.year].filter(Boolean).join(', ')));
  li.append(b);
  $('grid').append(li);
});
[null, ...(window.FILTERS || []).filter((f) => projects.some((p) => matches(p, f)))].forEach((f) => {
  const b = button('jelly', !f ? 'Everything' : f.label.length < 4 ? f.label : f.label[0] + f.label.slice(1).toLowerCase(), () => {
    $('filters').querySelectorAll('button').forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
    [...$('grid').children].forEach((li, i) => { li.hidden = !matches(projects[i], f); });
  });
  b.setAttribute('aria-pressed', String(!f));
  $('filters').append(b);
});
(about.bio || []).forEach((t) => $('bio').append(el('p', '', t)));
(about.links || []).forEach((l) => {
  const li = el('li'), a = el('a', '', l.value);
  a.href = l.url;
  if (/^http/.test(l.url)) { a.target = '_blank'; a.rel = 'noopener'; }
  li.append(el('span', '', { LINKEDIN: 'LinkedIn' }[l.label] || l.label[0] + l.label.slice(1).toLowerCase()), a);
  $('links').append(li);
});

/* --------------------------------- routing ------------------------------- */
let pushed = false, from = null, busy = 0;
const read = () => decodeURIComponent(location.hash.slice(1));
const find = (id) => projects.findIndex((p, i) => idOf(p, i) === id);
const valid = (id) => (id === 'work' || id === 'about' || find(id) >= 0 ? id : '');

function go(id) {
  if (id === shown) return;
  const url = location.pathname + location.search + '#' + id;
  if (!shown) { from = document.activeElement; history.pushState(null, '', url); pushed = true; } else history.replaceState(null, '', url);
  show(id);
}
function close() {
  if (!shown) return;
  if (pushed) { pushed = false; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); show(''); }
}
window.addEventListener('popstate', () => { const id = valid(read()); if (id !== shown) { if (!id) pushed = false; show(id); } });

async function show(id, instant) {
  const mine = ++busy, was = shown, index = find(id), html = document.documentElement;
  const wait = (ms) => new Promise((r) => setTimeout(r, instant ? 0 : ms));
  shown = id;
  screen.paused = !!id;
  if ($('big').open) $('big').close();
  if (device) device.zoomTo = 0;
  html.classList.remove('is-diving');
  html.classList.toggle('is-about', id === 'about');
  $('about').hidden = id !== 'about';
  if (device) device.show(id !== 'about');
  if (index >= 0) {
    if (!was && device && !instant) { // fly into the screen, then the page takes over
      device.zoomTo = 1;
      device.wake(900);
      html.classList.add('is-diving');
      await wait(600);
      if (mine !== busy) return;
    } else if (was && find(was) >= 0) { $('page').classList.add('is-going'); await wait(180); if (mine !== busy) return; }
    clearPage();
    renderPage(index);
    $('page').hidden = false;
    $('page').scrollTop = 0;
    $('page').classList.remove('is-going');
    insert(index, true);
    if (device) device.zoom = device.zoomTo = 1;
    $('page').focus({ preventScroll: true });
  } else {
    if (!$('page').hidden) {
      $('page').classList.add('is-going');
      await wait(180);
      if (mine !== busy) return;
      $('page').hidden = true;
      $('page').classList.remove('is-going');
      clearPage();
    }
  }
  $('list').hidden = id !== 'work';
  const covered = index >= 0 || id === 'work';
  $('home').inert = covered;
  html.classList.toggle('is-covered', covered);
  document.title = (index >= 0 ? carts[index].name + ', ' : '') + 'Barton Ting';
  if (id === 'work') { $('list').scrollTop = 0; $('list').focus({ preventScroll: true }); }
  if (!id && from && from.isConnected && from !== document.body) from.focus({ preventScroll: true });
  if (device) device.wake(1600);
}
$('open-list').addEventListener('click', () => go('work'));
$('open-about').addEventListener('click', () => (shown === 'about' ? close() : go('about')));
$('about-close').addEventListener('click', close);
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));

/* --------------------------- full-size pictures -------------------------- */
let set = [], at = 0, bigName = '';
function enlarge(items, k, name) { set = items; bigName = name; $('big').showModal(); turn(k); }
function turn(k) {
  at = (k + set.length) % set.length;
  const video = isVideo(set[at]), m = el(video ? 'video' : 'img');
  if (video) Object.assign(m, { controls: true, autoplay: true, loop: true, playsInline: true }); else m.alt = bigName + ', picture ' + (at + 1);
  m.src = urlOf(set[at]);
  $('big-stage').replaceChildren(m);
  $('big-count').textContent = at + 1 + ' of ' + set.length;
  $('big-prev').hidden = $('big-next').hidden = set.length < 2;
}
$('big-prev').addEventListener('click', () => turn(at - 1));
$('big-next').addEventListener('click', () => turn(at + 1));
$('big-close').addEventListener('click', () => $('big').close());
$('big').addEventListener('close', () => $('big-stage').replaceChildren());
$('big-stage').addEventListener('click', (e) => { if (e.target === $('big-stage')) $('big').close(); });
let sx = null;
$('big-stage').addEventListener('touchstart', (e) => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
$('big-stage').addEventListener('touchend', (e) => { const d = sx == null ? 0 : e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) turn(at + (d < 0 ? 1 : -1)); sx = null; }, { passive: true });

/* ---------------------------------- start -------------------------------- */
setShell(shell, true);
caption();
document.documentElement.classList.add('is-ready');
if (device) {
  device.resize();
  window.addEventListener('resize', () => device.resize());
  screen.home(performance.now(), true);
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if ((shown && shown !== 'about' && device.zoom === device.zoomTo) || document.hidden) return; // covered by a page
    if (screen.draw(performance.now())) { device.lcd.needsUpdate = true; device.wake(60); }
    if (performance.now() > device.awake) return; // nothing is moving, so draw nothing
    const s = $('stage').getBoundingClientRect(), t = $('tray').getBoundingClientRect();
    device.frame(dt, s, slots.map((q) => { const r = q.b.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, hot: q.hot, hidden: t.height < 10 }; }));
  };
  requestAnimationFrame(loop);
}
const first = valid(read());
if (first) show(first, true); else if (!device) show('work', true);
