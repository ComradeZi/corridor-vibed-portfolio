/* Barton Ting, one ink: the home page, project pages, type fitting and routing. */

import { Shot, setColours, drawShots, dropShots, isVideo, ratioOf, urlOf } from './dots.js';

const $ = (id) => document.getElementById(id);
const projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];
const about = window.ABOUT || {};
const PAPER = '#eceff1';
const INKS = ['#1828ff', '#d0142c', '#00684a', '#7a16c4'];

// titles in normal case, with the line breaks to use on narrow screens
const NAMES = {
  murakami: 'Project|Murakami',
  evangelion: 'Evangelion|Shinjuku',
  starwars: 'Star Wars|Celebration|2022',
  wonsoju: 'Wonsoju at|ComplexCon|2024',
  'casetify-cube': 'CASETiFY|Cube',
  'pici-truck': 'PICI|Food Truck',
  'chinatang-ar': 'China Tang|AR Filter',
  pirata: 'Pirata Group|designs',
  prayground: 'Pray Ground|prayer wall',
  nuts: 'Night Under|the Stars',
  fire16: 'Waiting on|Forever|Fire16',
};
const linesOf = (p) => NAMES[p.id] || String(p.title || 'Untitled').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/\s+[—-]\s+/, '|');
const nameOf = (p) => linesOf(p).replace(/\|/g, ' ');
const idOf = (p, i) => p.id || 'p' + i;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function mediaOf(p) {
  const all = [p.hero, ...(p.gallery || []), p.media].map((g) => (g && g.src) || g).filter(Boolean);
  return [...new Set(all)];
}
const coverOf = (p) => mediaOf(p).find((s) => !isVideo(s)) || mediaOf(p)[0];

/* ------------------------------ fitted type ------------------------------ */
// every line is stretched or squeezed, using the font's own width axis, until
// it is exactly as wide as the page
function fit(node) {
  const narrow = innerWidth < 700;
  const text = node.dataset.lines || node.textContent;
  const join = node.dataset.join != null ? node.dataset.join : ' ';
  let lines = text.split('|');
  const label = lines.join(join);
  if (!narrow && node.dataset.one != null) lines = [label];
  else if (!narrow && lines.length > 2) lines = [lines[0], lines.slice(1).join(join)]; // keep the picture on the first screen
  node.setAttribute('aria-label', label);
  node.replaceChildren(...lines.map((t) => { const s = el('span', 'fit__line', t); s.setAttribute('aria-hidden', 'true'); return s; }));
  const W = node.clientWidth;
  if (!W) return;
  const base = Math.min(W * (narrow ? 0.215 : lines.length > 1 ? 0.15 : 0.1), innerHeight * 0.32);
  [...node.children].forEach((s) => {
    const width = (axis, size) => { s.style.fontSize = size + 'px'; s.style.fontStretch = axis + '%'; return s.getBoundingClientRect().width; };
    let size = base;
    const wide = width(150, size), slim = width(50, size);
    if (wide < W) size = Math.min((size * W) / wide, base * 1.7);
    else if (slim > W) size = (size * W) / slim;
    let lo = 50, hi = 150;
    for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (width(m, size) > W) hi = m; else lo = m; }
    width(lo, size);
    s.style.letterSpacing = Math.max(0, Math.min(6, (W - s.getBoundingClientRect().width) / Math.max(1, s.textContent.length))) + 'px';
  });
}
const fitAll = (root) => root.querySelectorAll('.fit').forEach(fit);
function title(p, tag = 'h2', one) {
  const h = el(tag, 'fit');
  h.dataset.lines = linesOf(p);
  if (one) h.dataset.one = '';
  h.textContent = nameOf(p);
  return h;
}

/* ---------------------------------- home --------------------------------- */
const withPictures = projects.filter(coverOf);
let field = null, cycle = Math.min(1, withPictures.length - 1); // the first project comes right below
if (withPictures.length) {
  field = new Shot(coverOf(withPictures[cycle]), { field: true });
  $('field').append(field.el);
  setInterval(() => {
    if (document.hidden || shown || !field.seen) return;
    cycle = (cycle + 1) % Math.min(6, withPictures.length);
    field.show(coverOf(withPictures[cycle]));
  }, 5200);
}

projects.forEach((p, i) => {
  const a = el('a', 'work');
  a.href = '#' + idOf(p, i);
  a.setAttribute('aria-label', nameOf(p));
  const cover = coverOf(p);
  if (cover) a.append(new Shot(cover).el);
  const facts = el('div', 'work__facts');
  if (p.client) facts.append(el('p', '', p.client));
  if (p.role) facts.append(el('p', '', p.role));
  if (p.year) facts.append(el('p', '', p.year));
  facts.append(el('span', 'work__open', 'Open project'));
  a.append(facts, title(p, 'h2', true));
  $('work').append(a);
});

const matches = (p, f) => !f
  || (p.tags || []).some((t) => (f.tags || []).some((q) => q.toLowerCase() === t.toLowerCase()))
  || new RegExp('(^|[^a-z0-9])' + f.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'i').test(p.category || '');
let glance = null;
if (withPictures.length) { glance = new Shot(coverOf(withPictures[0]), { field: true }); $('index-view').append(glance.el); }
projects.forEach((p, i) => {
  const li = el('li'), a = el('a');
  a.href = '#' + idOf(p, i);
  a.append(el('strong', '', nameOf(p)), el('span', '', p.category || ''), el('span', '', p.year || ''));
  const look = () => { const c = coverOf(p); if (glance && c) glance.show(c); };
  a.addEventListener('pointerenter', look);
  a.addEventListener('focus', look);
  li.append(a);
  $('list').append(li);
});
[null, ...(window.FILTERS || []).filter((f) => projects.some((p) => matches(p, f)))].forEach((f) => {
  const label = !f ? 'Everything' : f.label.length < 4 ? f.label : f.label[0] + f.label.slice(1).toLowerCase();
  const b = el('button', '', label);
  b.type = 'button';
  b.setAttribute('aria-pressed', String(!f));
  b.addEventListener('click', () => {
    $('filters').querySelectorAll('button').forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
    [...$('list').children].forEach((li, i) => { li.hidden = !matches(projects[i], f); });
  });
  $('filters').append(b);
});

(about.bio || []).forEach((t) => $('bio').append(el('p', '', t)));
(about.links || []).forEach((l) => {
  if (/^mailto:/.test(l.url)) { $('mail').href = l.url; $('mail').textContent = l.value; $('mail').dataset.lines = l.value.replace('@', '|@'); $('mail').dataset.join = ''; return; }
  const li = el('li'), a = el('a', '', { LINKEDIN: 'LinkedIn' }[l.label] || l.label[0] + l.label.slice(1).toLowerCase());
  a.href = l.url;
  a.target = '_blank';
  a.rel = 'noopener';
  li.append(a);
  $('links').append(li);
});
if (!$('mail').href) $('mail').remove();

/* ------------------------------ project page ----------------------------- */
const frameOf = (html) => { const t = el('template'); t.innerHTML = html; const f = t.content.querySelector('iframe'), s = f && f.getAttribute('src'); if (s && !/^(https?:|\/)/.test(s)) f.src = '../' + s; return f; }; // addresses in projects.js start one folder up
const coarse = matchMedia('(pointer: coarse)').matches;

function renderPage(index) {
  const p = projects[index], name = nameOf(p), page = $('page');
  const bar = el('header', 'bar');
  const back = el('a', 'bar__name', 'Barton Ting');
  back.href = '#';
  back.addEventListener('click', (e) => { e.preventDefault(); close(); });
  const nav = el('nav'), shut = el('button', '', 'Close');
  shut.type = 'button';
  shut.addEventListener('click', close);
  nav.append(shut);
  bar.append(back, nav);

  const items = mediaOf(p);
  const embeds = (p.embeds || []).filter(Boolean);
  const model = embeds.find((h) => /lumalabs|sketchfab|spline|polycam|mirrorroom|papertruck|mooncake-bunny|fire16/i.test(h));
  const open = (src) => { const b = el('button', 'pic'); b.type = 'button'; b.setAttribute('aria-label', 'Enlarge picture ' + (items.indexOf(src) + 1) + ' of ' + name); b.style.setProperty('--r', ratioOf(src)); b.append(new Shot(src).el); b.addEventListener('click', () => view(items, items.indexOf(src), name)); return b; };

  const hero = el('div', 'page__hero');
  let rest = items;
  if (model) {
    const f = frameOf(model);
    f.title = '3D view of ' + name;
    f.loading = 'lazy';
    const cover = coverOf(p), s = cover ? new Shot(cover, { under: f }) : null;
    const box = s ? s.el : el('div', 'shot');
    if (!s) box.append(f);
    box.classList.add('shot--3d');
    if (/mirrorroom|fire16/.test(model)) box.classList.add('is-live'); // these let swipes through by themselves
    else if (coarse) { // otherwise the 3D view would swallow scrolling
      const b = el('button', 'solid', 'Look around in 3D');
      b.type = 'button';
      b.addEventListener('click', () => { b.textContent = box.classList.toggle('is-live') ? 'Done looking' : 'Look around in 3D'; });
      box.append(b);
    }
    hero.append(box);
  } else if (items.length) { hero.append(open(items[0])); rest = items.slice(1); }

  const story = el('div', 'story');
  const words = el('p', 'story__words', p.description || '');
  const facts = el('dl', 'facts');
  const add = (k, v) => { if (!v) return; const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); facts.append(d); };
  add('Client', p.client); add('Role', p.role); add('Year', p.year); add('Time', p.duration); add('Tools', (p.tools || []).join(', '));
  (p.caseStudy || []).forEach((l) => { const c = l.indexOf(':'); if (c > 0) add(l.slice(0, c).trim(), l.slice(c + 1).trim()); else add('Note', l); });
  const left = el('div');
  left.append(words);
  if (p.link) { const a = el('a', 'solid', p.linkLabel || 'See it live'); a.href = p.link; a.target = '_blank'; a.rel = 'noopener'; left.append(a); }
  story.append(left, facts);

  const clips = el('div', 'clips');
  embeds.filter((h) => h !== model).forEach((h, i) => {
    const f = frameOf(h);
    if (!f) return;
    const src = f.getAttribute('src') || '', id = (src.match(/embed\/([\w-]{11})/) || [])[1];
    const b = el('button', 'clip');
    b.type = 'button';
    b.setAttribute('aria-label', 'Play video ' + (i + 1) + ' of ' + name);
    if (id) { const im = el('img'); im.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; im.alt = ''; im.loading = 'lazy'; b.append(im); }
    b.append(el('span', 'solid', 'Play'));
    b.addEventListener('click', () => { f.src = src + (src.includes('?') ? '&' : '?') + 'autoplay=1&playsinline=1'; const d = el('div', 'clip'); d.append(f); b.replaceWith(d); f.focus(); });
    clips.append(b);
  });

  const wall = el('div', 'wall');
  rest.forEach((s) => wall.append(open(s)));

  const n = projects.length, to = (index + 1) % n;
  const next = el('a', 'next');
  next.href = '#' + idOf(projects[to], to);
  next.append(el('span', '', 'Next project'), title(projects[to], 'h2', true));
  next.setAttribute('aria-label', 'Next project: ' + nameOf(projects[to]));

  page.append(bar, title(p, 'h1'), hero, story);
  if (clips.childElementCount) page.append(clips);
  if (rest.length) page.append(wall);
  if (n > 1) page.append(next);
}

function clearPage() { dropShots($('page')); $('page').replaceChildren(); }

/* --------------------------------- routing ------------------------------- */
let shown = '', pushed = false, from = null;
const find = (id) => projects.findIndex((p, i) => idOf(p, i) === id);
const read = () => decodeURIComponent(location.hash.slice(1));

function openProject(id, link) {
  if (id === shown) return;
  if (!shown) { history.pushState(null, '', '#' + id); pushed = true; from = link; } else history.replaceState(null, '', '#' + id);
  show(id);
}
function close() {
  if (!shown) return;
  if (pushed) { pushed = false; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); show(''); }
}
function show(id) {
  const was = shown, index = find(id);
  shown = index < 0 ? '' : id;
  if ($('big').open) $('big').close();
  dissolve(shown ? ink : PAPER, () => {
    clearPage();
    $('page').hidden = !shown;
    $('home').inert = !!shown;
    document.documentElement.classList.toggle('is-open', !!shown);
    document.title = (shown ? nameOf(projects[index]) + ', ' : '') + 'Barton Ting';
    if (shown) {
      renderPage(index);
      fitAll($('page'));
      $('page').scrollTop = 0;
      $('page').focus({ preventScroll: true });
    } else if (was && from && from.isConnected) from.focus({ preventScroll: true });
  });
}
window.addEventListener('popstate', () => { const id = find(read()) < 0 ? '' : read(); if (id !== shown) { if (!id) pushed = false; show(id); } });
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
  const id = decodeURIComponent(a.getAttribute('href').slice(1));
  e.preventDefault();
  if (find(id) >= 0) openProject(id, a);
  else { const to = $(id); if (to) { to.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', id === 'top' ? location.pathname + location.search : '#' + id); } }
});
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if ($('big').open) { if (d) turn(at + d); return; }
  if (!shown) return;
  if (e.key === 'Escape') close();
  else if (d) { const i = (find(shown) + d + projects.length) % projects.length; openProject(idOf(projects[i], i)); }
});

// the screen fills with ink in the same dot pattern as the pictures
const B8 = (x, y) => { let v = 0; for (let i = 0; i < 3; i++) { const a = (x >> i) & 1, b = (y >> i) & 1; v = v * 4 + (((a ^ b) << 1) | b); } return (v + 0.5) / 64; };
let run = 0;
function dissolve(colour, swap) {
  const c = $('wipe'), g = c.getContext('2d'), size = innerWidth < 700 ? 13 : 24, mine = ++run, start = performance.now();
  const W = (c.width = Math.ceil(innerWidth / size)), H = (c.height = Math.ceil(innerHeight / size));
  c.style.width = W * size + 'px';
  c.style.height = H * size + 'px';
  c.hidden = false;
  g.fillStyle = colour;
  let done = 0;
  const frame = (now) => {
    if (mine !== run) { if (!done) { done = 1; swap(); } return; }
    const q = done ? (now - done) / 380 : (now - start) / 380;
    g.clearRect(0, 0, W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = q * 2 - (1 - y / H);
      if (done ? B8(x, y) > k : B8(x, y) < k) g.fillRect(x, y, 1, 1);
    }
    if (q >= 1) { if (done) { c.hidden = true; return; } swap(); done = performance.now(); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* --------------------------- full-size pictures -------------------------- */
let set = [], at = 0, bigName = '';
function view(items, k, name) { set = items; bigName = name; $('big').showModal(); turn(k); }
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

/* ----------------------------------- ink --------------------------------- */
let ink = INKS[0];
try { const saved = localStorage.getItem('signal-ink'); if (INKS.includes(saved)) ink = saved; } catch (_) { /* blue */ }
function setInk(c) {
  ink = c;
  document.documentElement.style.setProperty('--ink', c);
  document.documentElement.style.setProperty('--next', INKS[(INKS.indexOf(c) + 1) % INKS.length]);
  setColours(c, PAPER);
}
setInk(ink);
document.querySelector('.ink').addEventListener('click', () => {
  setInk(INKS[(INKS.indexOf(ink) + 1) % INKS.length]);
  try { localStorage.setItem('signal-ink', ink); } catch (_) { /* this visit only */ }
});

/* ---------------------------------- start -------------------------------- */
await document.fonts.load('800 80px "Anybody"', 'Barton').catch(() => {});
fitAll($('home'));
document.documentElement.classList.add('is-ready');
let seenW = innerWidth, timer;
window.addEventListener('resize', () => { // phones resize as the address bar hides; only width matters
  if (innerWidth === seenW) return;
  seenW = innerWidth;
  clearTimeout(timer);
  timer = setTimeout(() => { fitAll($('home')); if (shown) fitAll($('page')); }, 80);
});
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  drawShots(now, dt, shown && !$('page').hidden ? $('page') : $('home'));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if (find(read()) >= 0) show(read());
else if (read() && $(read())) $(read()).scrollIntoView();
