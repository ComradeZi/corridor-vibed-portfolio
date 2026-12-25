/* The inside of a shop: one project's page. */

import { shopFor } from './shops.js';
import { portrait } from './world.js';

const isVideo = (s) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s);
// projects.js lives one folder up, so its local paths do too
const from = (s) => (/^(https?:|data:|\/)/.test(s) ? s : '../' + s);

export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function media(project) {
  const seen = new Set(), out = [];
  const add = (item) => {
    const src = typeof item === 'string' ? item : item && item.src;
    if (!src || seen.has(src)) return;
    seen.add(src);
    out.push({ src: from(src), video: isVideo(src) || item.type === 'video' });
  };
  if (project.hero) add(project.hero);
  (project.gallery || []).forEach(add);
  if (!out.length && project.media) add(project.media);
  return out;
}

// pictures arrive as big pixels and sharpen once they are on screen
function sharpen(box, source) {
  const cover = el('canvas', 'pic__pixels');
  box.append(cover);
  const g = cover.getContext('2d');
  const w = source.naturalWidth || source.videoWidth, h = source.naturalHeight || source.videoHeight;
  const steps = [9, 16, 30, 56, 104];
  let i = 0;
  const next = () => {
    if (i === steps.length || !w) { cover.remove(); return; }
    cover.width = steps[i];
    cover.height = Math.max(1, Math.round((steps[i] * h) / w));
    g.drawImage(source, 0, 0, cover.width, cover.height);
    i++;
    setTimeout(next, 95);
  };
  next();
  box.classList.add('is-in');
}

const watcher = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    const v = target.querySelector('video');
    if (v) { if (isIntersecting) v.play().catch(() => {}); else v.pause(); }
    if (!isIntersecting || target.dataset.done) return;
    const m = v || target.querySelector('img');
    const ready = v ? v.readyState >= 2 : m.complete && m.naturalWidth;
    const show = () => { if (target.dataset.done) return; target.dataset.done = '1'; sharpen(target, m); };
    if (ready) show(); else m.addEventListener(v ? 'loadeddata' : 'load', show, { once: true });
  });
}, { rootMargin: '0px 0px -8% 0px' });

function picture(item, name, onOpen, eager) {
  const b = el('button', 'pic');
  b.type = 'button';
  b.setAttribute('aria-label', (item.video ? 'Play video from ' : 'Enlarge picture from ') + name);
  let m;
  if (item.video) {
    m = el('video');
    Object.assign(m, { muted: true, loop: true, playsInline: true, preload: 'metadata' });
    m.setAttribute('playsinline', '');
    m.addEventListener('loadedmetadata', () => b.style.setProperty('--r', (m.videoWidth / m.videoHeight).toFixed(3)));
  } else {
    m = el('img');
    m.alt = '';
    m.loading = eager ? 'eager' : 'lazy';
    m.decoding = 'async';
    m.addEventListener('load', () => b.style.setProperty('--r', (m.naturalWidth / m.naturalHeight).toFixed(3)));
  }
  m.addEventListener('error', () => { b.hidden = true; });
  m.src = item.src;
  b.append(m);
  b.addEventListener('click', onOpen);
  watcher.observe(b);
  return b;
}

const frameOf = (html) => { const t = el('template'); t.innerHTML = html; const f = t.content.querySelector('iframe'), s = f && f.getAttribute('src'); if (s && !/^(https?:|\/)/.test(s)) f.src = '../' + s; return f; }; // addresses in projects.js start one folder up

function scan(html, poster, name) { // the 3D model or 3D scan that opens a page
  const box = el('div', 'scan');
  if (poster) { const i = el('img'); i.src = poster; i.alt = ''; box.append(i); }
  const f = frameOf(html);
  f.title = '3D view of ' + name;
  f.loading = 'lazy';
  f.addEventListener('load', () => box.classList.add('is-ready'), { once: true });
  box.append(f);
  // on touch screens the 3D view would swallow scrolling until it is wanted
  if (/mirrorroom|fire16/.test(html)) box.classList.add('is-live'); // these let swipes through by themselves
  else if (matchMedia('(pointer: coarse)').matches) {
    const b = el('button', 'go scan__touch', 'Look around in 3D');
    b.type = 'button';
    b.addEventListener('click', () => { const on = box.classList.toggle('is-live'); b.textContent = on ? 'Done looking' : 'Look around in 3D'; });
    box.append(b);
  }
  return box;
}

function clip(html, name, n) { // YouTube loads only when asked for
  const f = frameOf(html);
  if (!f) return null;
  const src = f.getAttribute('src') || '';
  const id = (src.match(/embed\/([\w-]{11})/) || [])[1];
  const b = el('button', 'clip');
  b.type = 'button';
  b.setAttribute('aria-label', 'Play ' + name + ', video ' + n);
  if (id) { const i = el('img'); i.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; i.alt = ''; i.loading = 'lazy'; b.append(i); }
  b.append(el('span', 'clip__play'));
  b.addEventListener('click', () => {
    f.src = src + (src.includes('?') ? '&' : '?') + 'autoplay=1&playsinline=1';
    const box = el('div', 'clip');
    box.dataset.playing = '1';
    box.append(f);
    b.replaceWith(box);
  });
  return b;
}

function receipt(project) {
  const box = el('div', 'receipt');
  const paper = el('div', 'receipt__paper');
  const rows = el('dl');
  const add = (k, v) => { if (!v) return; const r = el('div'); r.append(el('dt', '', k), el('dd', '', v)); rows.append(r); };
  add('Client', project.client);
  add('Role', project.role);
  add('Year', project.year);
  add('Time', project.duration);
  add('Tools', (project.tools || []).join(', '));
  (project.caseStudy || []).forEach((line) => {
    const cut = line.indexOf(':');
    if (cut > 0) add(line.slice(0, cut).trim(), line.slice(cut + 1).trim()); else add('Note', line);
  });
  paper.append(el('h3', '', 'Receipt'), rows);
  if (project.tags && project.tags.length) paper.append(el('p', 'receipt__tags', project.tags.join(', ')));
  paper.append(el('div', 'receipt__bars'));
  box.append(paper);
  return box;
}

function shell(root, shop, onClose) {
  root.replaceChildren();
  Object.entries({ '--room': shop.room, '--ink': shop.ink, '--pop': shop.pop, '--wa': shop.a, '--wb': shop.b, '--trim': shop.trim }).forEach(([k, v]) => root.style.setProperty(k, v));
  const bar = el('div', 'page__bar');
  const back = el('button', 'chip', 'Back to the street');
  back.type = 'button';
  back.addEventListener('click', onClose);
  bar.append(back);
  root.append(el('div', 'page__awning'), bar);
}

export function renderProject(root, projects, index, { onClose, onStep, onView }) {
  const project = projects[index], shop = shopFor(project, index), n = projects.length;
  watcher.disconnect();
  shell(root, shop, onClose);

  const items = media(project);
  const embeds = (project.embeds || []).filter(Boolean);
  const model = embeds.find((h) => /lumalabs|sketchfab|spline|polycam|mirrorroom|papertruck|mooncake-bunny|fire16/i.test(h));
  const open = (k) => () => onView(items, k, shop.name);

  const head = el('header', 'page__head');
  head.append(el('h2', '', shop.name));
  const intro = el('div', 'page__intro');
  const words = el('div', 'page__words');
  words.append(el('p', '', project.description || ''));
  if (project.link) { const a = el('a', 'go', project.linkLabel || 'See it live'); a.href = project.link; a.target = '_blank'; a.rel = 'noopener'; words.append(a); }
  intro.append(words, receipt(project));

  const hero = el('div', 'page__hero');
  let rest = items.map((it, k) => ({ it, k }));
  if (model) hero.append(scan(model, items[0] && !items[0].video ? items[0].src : '', shop.name));
  else if (items.length) { hero.append(picture(items[0], shop.name, open(0), true)); rest = rest.slice(1); }

  const wall = el('div', 'wall');
  rest.forEach(({ it, k }) => wall.append(picture(it, shop.name, open(k))));

  const clips = el('div', 'clips');
  embeds.filter((h) => h !== model).forEach((h, i) => { const c = clip(h, shop.name, i + 1); if (c) clips.append(c); });

  const nav = el('nav', 'doors');
  nav.setAttribute('aria-label', 'Next door');
  [[-1, 'Shop to the left'], [1, 'Shop to the right']].forEach(([d, label]) => {
    const to = (index + d + n) % n, s = shopFor(projects[to], to);
    const b = el('button', 'door');
    b.type = 'button';
    b.style.setProperty('--room', s.room); b.style.setProperty('--ink', s.ink); b.style.setProperty('--wa', s.a); b.style.setProperty('--wb', s.b);
    b.append(el('small', '', label), el('strong', '', s.name));
    b.addEventListener('click', () => onStep(d));
    nav.append(b);
  });

  root.append(head, hero, intro);
  if (clips.childElementCount) root.append(clips);
  if (rest.length) root.append(wall);
  if (n > 1) root.append(nav);
}

export function renderAbout(root, about, shop, onClose) {
  watcher.disconnect();
  shell(root, shop, onClose);
  const head = el('header', 'page__head');
  const me = portrait();
  me.className = 'page__me';
  head.classList.add('page__head--me');
  head.append(el('h2', '', 'Barton Ting'), me);
  const intro = el('div', 'page__intro');
  const words = el('div', 'page__words');
  (about.bio || []).forEach((t) => words.append(el('p', '', t)));
  const links = el('ul', 'links');
  (about.links || []).forEach((l) => {
    const li = el('li'), a = el('a');
    a.href = l.url;
    if (/^http/.test(l.url)) { a.target = '_blank'; a.rel = 'noopener'; }
    const name = l.label.charAt(0) + l.label.slice(1).toLowerCase();
    a.append(el('strong', '', { Linkedin: 'LinkedIn' }[name] || name), el('span', '', l.value));
    li.append(a);
    links.append(li);
  });
  intro.append(words, links);
  root.append(head, intro);
}

export function stopPage(root) {
  watcher.disconnect();
  root.querySelectorAll('video').forEach((v) => v.pause());
  root.replaceChildren(); // also stops any 3D view or YouTube video
}
