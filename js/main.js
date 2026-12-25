/* =============================================================================
   BARTON TING — bootstrap, theme + UI wiring
   ========================================================================== */

import { Corridor } from './corridor.js';
import { initTuningEditor } from './tuning-editor.js';
import { initGsplat } from './gsplat.js';
import { Overview } from './overview.js';
import { Sound, toneFor } from './sound.js';

const THEMES = {
  green: {
    label: 'Neon Green',
    accent: '#00ff9c',
    accentDim: '#0a5c46',
    accentSoft: 'rgba(0, 255, 156, 0.55)',
    text: '#00ff9c',
    textDim: 'rgba(0, 255, 156, 0.6)',
    bg: '#02050a',
    solid: '#07160e',
  },
  orange: {
    label: 'Neon Orange',
    accent: '#ff9e1f',
    accentDim: '#5c3a10',
    accentSoft: 'rgba(255, 158, 31, 0.55)',
    text: '#ff9e1f',
    textDim: 'rgba(255, 158, 31, 0.6)',
    bg: '#0a0502',
    solid: '#170d04',
  },
  cyan: {
    label: 'Neon Cyan',
    accent: '#22e0ff',
    accentDim: '#0b4a5e',
    accentSoft: 'rgba(34, 224, 255, 0.55)',
    text: '#22e0ff',
    textDim: 'rgba(34, 224, 255, 0.6)',
    bg: '#020609',
    solid: '#06141c',
  },
};

let projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];

// UI effects tunables (main.js)
const UI_FX = {
  pickerTilt: -18,
  pickerOpacity: 0.14,
  scrambleDuration: 640,
};
let currentAccent = '#00ff9c';

const el = (id) => document.getElementById(id);
const viewport = el('viewport');
const boot = el('boot');
const popup = el('popup');
const fullscreen = el('fullscreen');

const corridor = new Corridor(viewport, projects);
const gsplat = await initGsplat(corridor);
const sound = new Sound();

// apply persisted tunings (tunings.js) if present
if (window.__TUNINGS) {
  const T = window.__TUNINGS;
  ['eyeHeight', 'fov', 'fogNear', 'fogFar', 'idleDrift', 'scrollGain', 'dragGain', 'friction', 'maxVel', 'bloomStrength', 'bloomRadius', 'bloomThreshold']
    .forEach((k) => { if (typeof T[k] === 'number') corridor.cfg[k] = T[k]; });
  Object.keys(corridor.fx).forEach((k) => { if (typeof T[k] === 'number') corridor.fx[k] = T[k]; });
  ['pickerTilt', 'pickerOpacity', 'scrambleDuration'].forEach((k) => { if (typeof T[k] === 'number') UI_FX[k] = T[k]; });
  corridor.applyTunings();
  if (typeof T.accentHex === 'string') applyAccent(T.accentHex);
}

const themeApi = { applyAccent, getAccent: () => currentAccent, isCustom: () => document.documentElement.dataset.theme === 'custom' };
const tuningEditor = initTuningEditor(corridor, UI_FX, themeApi);

/* ----------------------------- theme ------------------------------- */
function applyTheme(key) {
  const t = THEMES[key] || THEMES.green;
  document.documentElement.dataset.theme = key;
  const s = document.documentElement.style;
  s.setProperty('--accent', t.accent);
  s.setProperty('--accent-dim', t.accentDim);
  s.setProperty('--accent-soft', t.accentSoft);
  s.setProperty('--text', t.text);
  s.setProperty('--text-dim', t.textDim);
  s.setProperty('--bg', t.bg);
  corridor.setTheme(t);
  gsplat.setTheme(t.accent);
  currentAccent = t.accent;

  document.querySelectorAll('.theme-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.theme === key));
  });
  try { localStorage.setItem('gridloop-theme', key); } catch (_) { /* ignore */ }
}

document.querySelectorAll('.theme-btn').forEach((b) => {
  b.addEventListener('click', () => { applyTheme(b.dataset.theme); glitch(); });
});

/* ---- custom accent (color wheel) ---- */
function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
function applyAccent(hex) {
  const [r, g, b] = hexToRgb(hex);
  const t = {
    label: 'Custom',
    accent: hex,
    accentDim: rgbToHex(r * 0.35, g * 0.35, b * 0.35),
    accentSoft: rgba(hex, 0.55),
    text: hex,
    textDim: rgba(hex, 0.6),
    bg: rgbToHex(r * 0.04, g * 0.04, b * 0.04),
    solid: rgbToHex(r * 0.12, g * 0.12, b * 0.12),
  };
  currentAccent = hex;
  document.documentElement.dataset.theme = 'custom';
  const s = document.documentElement.style;
  s.setProperty('--accent', t.accent);
  s.setProperty('--accent-dim', t.accentDim);
  s.setProperty('--accent-soft', t.accentSoft);
  s.setProperty('--text', t.text);
  s.setProperty('--text-dim', t.textDim);
  s.setProperty('--bg', t.bg);
  corridor.setTheme(t);
  gsplat.setTheme(t.accent);
  document.querySelectorAll('.theme-btn').forEach((b) => b.setAttribute('aria-pressed', 'false'));
}

/* ----------------------------- popup ------------------------------- */
const popupKicker = el('popup-kicker');
const popupTitle = el('popup-title');
const popupDesc = el('popup-desc');
const popupTags = el('popup-tags');
const popupLink = el('popup-link');
const popupScroll = el('popup-scroll');
const popupHero = el('popup-hero');
const popupEmbeds = el('popup-embeds');
const popupPrev = el('popup-prev');
const popupNext = el('popup-next');
const popupMedia = el('popup-media');
const popupRole = el('popup-role');
const popupClient = el('popup-client');
const popupTools = el('popup-tools');
const popupDuration = el('popup-duration');
const popupCase = el('popup-case');
const fullscreenContent = el('fullscreen-content');
const fullscreenHint = el('fullscreen-hint');
const fullscreenBackdrop = el('fullscreen-backdrop');
const fsPrev = el('fs-prev');
const fsNext = el('fs-next');
const fullscreenCount = el('fullscreen-count');
const editor = el('editor');
const picker = el('picker');
const viewAllBtn = el('view-all');
const pickerViewport = el('picker-viewport');
const pickerWheel = el('picker-wheel');
const nearTitleEl = el('near-title');
const nearSubEl = el('near-sub');

function resolveGalleryItems(project) {
  const list = Array.isArray(project.gallery) ? project.gallery : [];
  return list
    .map((item) => {
      if (typeof item === 'string') {
        const isVideo = /\.(mp4|webm|mov|m4v|ogv|ogg)([?#]|$)/i.test(item);
        return { type: isVideo ? 'video' : 'image', src: item, thumb: null, title: '' };
      }
      if (item && typeof item === 'object') {
        return {
          type: item.type === 'video' ? 'video' : 'image',
          src: item.src || '',
          thumb: item.thumb || null,
          title: item.title || '',
        };
      }
      return null;
    })
    .filter((item) => item && item.src);
}

// preview tiles only download and play while they are on screen
const videoWatcher = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) { target.pause(); return; }
    if (!target.src) target.src = target.dataset.src;
    const p = target.play();
    if (p && p.catch) p.catch(() => { /* autoplay blocked: tap still opens it */ });
  });
}, { root: popupScroll, rootMargin: '200px' });

// muted auto-playing preview tile (no controls, no poster) — tap to expand
function previewVideo(gallery, index, fallbackTitle) {
  const v = document.createElement('video');
  v.dataset.src = gallery[index].src;
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('muted', '');
  v.addEventListener('click', () => openFullscreen(gallery, index, fallbackTitle));
  videoWatcher.observe(v);
  return v;
}

// one gallery item as an <img> or preview <video>; onRatio gets width / height once known
function mediaTile(gallery, index, project, onRatio) {
  const item = gallery[index];
  if (item.type === 'video') {
    const v = previewVideo(gallery, index, project.title);
    v.addEventListener('loadedmetadata', () => onRatio(v.videoWidth / v.videoHeight));
    return v;
  }
  const img = document.createElement('img');
  img.addEventListener('load', () => onRatio(img.naturalWidth / img.naturalHeight));
  img.alt = item.title || project.title || '';
  img.draggable = false;
  img.addEventListener('click', () => openFullscreen(gallery, index, project.title));
  img.loading = 'lazy';
  img.src = item.src;
  return img;
}

// a 3D scan or model opens the page. It starts loading as the page opens and is
// removed again on close, so only one 3D viewer ever runs at a time
function renderHero3D(html, posterSrc) {
  const info = embedInfo(html);
  popupHero.innerHTML = '';
  popupHero.className = 'popup__hero popup__hero--3d';
  popupHero.hidden = false;
  if (posterSrc) {
    const poster = document.createElement('img');
    poster.alt = '';
    poster.src = posterSrc;
    popupHero.appendChild(poster);
  }
  const status = document.createElement('span');
  status.className = 'popup__hero-status';
  status.textContent = info.loading;
  popupHero.appendChild(status);
  const holder = document.createElement('div');
  holder.innerHTML = html.trim();
  const frame = holder.querySelector('iframe');
  if (!frame) return;
  frame.loading = 'lazy';
  frame.addEventListener('load', () => frame.classList.add('is-loaded'));
  popupHero.appendChild(frame);
}

function renderHero(gallery, index, project) {
  popupHero.innerHTML = '';
  popupHero.className = 'popup__hero';
  popupHero.hidden = index < 0;
  if (index < 0) return;
  // tall artwork (posters, covers) is shown whole; wide photos fill the frame
  popupHero.appendChild(mediaTile(gallery, index, project, (r) => {
    popupHero.classList.toggle('is-tall', r < 1.2);
  }));
}

// rows of equal height, every item at its own ratio
function renderGallery(gallery, skipIndex, project) {
  popupMedia.innerHTML = '';
  gallery.forEach((item, i) => {
    if (i === skipIndex) return;
    const cell = document.createElement('div');
    cell.className = 'gallery__cell';
    cell.appendChild(mediaTile(gallery, i, project, (r) => {
      if (r > 0) cell.style.setProperty('--ratio', r.toFixed(4));
    }));
    popupMedia.appendChild(cell);
  });
  popupMedia.hidden = !popupMedia.children.length;
}

function embedInfo(html) {
  const src = (html.match(/src=["']([^"']+)["']/i) || [])[1] || '';
  const yt = src.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/i);
  if (yt) return { label: 'PLAY VIDEO', poster: 'https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg', youtube: true };
  if (/lumalabs\.ai/i.test(src)) return { label: 'EXPLORE 3D SCAN', loading: 'LOADING 3D SCAN', is3D: true };
  if (/sketchfab\.com/i.test(src)) return { label: 'EXPLORE 3D MODEL', loading: 'LOADING 3D MODEL', is3D: true };
  if (/mirrorroom/i.test(src)) return { label: 'STEP INSIDE', loading: 'LOADING MIRROR ROOM', is3D: true };
  if (/papertruck/i.test(src)) return { label: 'FOLD THE TRUCK', loading: 'LOADING PAPER TRUCK', is3D: true };
  if (/mooncake-bunny/i.test(src)) return { label: 'MEET THE RABBIT', loading: 'LOADING MOONCAKE', is3D: true };
  if (/fire16/i.test(src)) return { label: 'WAIT ON FOREVER', loading: 'LOADING FIRE16', is3D: true };
  return { label: 'LOAD EMBED' };
}

// the remaining embeds load on click, so the page itself opens fast
function renderEmbeds(embeds, gallery) {
  popupEmbeds.innerHTML = '';
  const images = gallery.filter((g) => g.type === 'image');
  const fallbackPoster = images.length ? images[images.length - 1].src : '';
  embeds.forEach((html, i) => {
    const info = embedInfo(html);
    const wrap = document.createElement('div');
    wrap.className = 'popup__embed';
    const btn = document.createElement('button');
    btn.className = 'popup__embed-load';
    const poster = document.createElement('img');
    poster.alt = '';
    poster.loading = 'lazy';
    poster.src = info.poster || fallbackPoster;
    const label = document.createElement('span');
    label.textContent = info.label + (embeds.length > 1 ? ' ' + (i + 1) : '');
    if (poster.src) btn.appendChild(poster);
    btn.appendChild(label);
    btn.addEventListener('click', () => {
      wrap.innerHTML = html.trim();
      const frame = wrap.querySelector('iframe');
      if (!frame) return;
      frame.loading = 'eager';
      if (info.youtube) frame.src += (frame.src.includes('?') ? '&' : '?') + 'autoplay=1';
    });
    wrap.appendChild(btn);
    popupEmbeds.appendChild(wrap);
  });
  popupEmbeds.hidden = !embeds.length;
}

// "Role: names" lines become a credit list, anything else stays a paragraph
function renderCaseStudy(project) {
  popupCase.innerHTML = '';
  const lines = Array.isArray(project.caseStudy) ? project.caseStudy : (project.caseStudy ? [project.caseStudy] : []);
  let credits = null;
  lines.forEach((text) => {
    const m = String(text).match(/^([^:.]{2,40}):\s+(.+)$/);
    if (!m) {
      credits = null;
      const p = document.createElement('p');
      p.textContent = text;
      popupCase.appendChild(p);
      return;
    }
    if (!credits) {
      credits = document.createElement('dl');
      credits.className = 'popup__credits';
      popupCase.appendChild(credits);
    }
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = m[1];
    dd.textContent = m[2];
    row.append(dt, dd);
    credits.appendChild(row);
  });
  popupCase.hidden = !lines.length;
}

let openIndex = -1;

function openPopup(project) {
  if (!project) return;
  glitch();
  videoWatcher.disconnect();
  corridor.idlePaused = true; // stay at this frame while its page is open
  openIndex = projects.indexOf(project);

  popupKicker.textContent = [project.category, project.year].filter(Boolean).join('  \u2014  ');
  popupTitle.textContent = project.title || '';
  popupDesc.textContent = project.description || '';

  popupTags.innerHTML = '';
  (project.tags || []).forEach((tag) => {
    const li = document.createElement('li');
    li.textContent = tag;
    popupTags.appendChild(li);
  });

  const setFact = (dd, value) => {
    const fact = dd.closest('.popup__fact');
    if (value) { dd.textContent = value; fact.style.display = ''; }
    else fact.style.display = 'none';
  };
  setFact(popupRole, project.role);
  setFact(popupClient, project.client);
  setFact(popupTools, Array.isArray(project.tools) ? project.tools.join(', ') : project.tools);
  setFact(popupDuration, project.duration);

  if (project.link) {
    popupLink.href = project.link;
    popupLink.textContent = (project.linkLabel || 'Open').toUpperCase() + '\u00a0\u2197';
    popupLink.hidden = false;
  } else {
    popupLink.hidden = true;
  }

  const gallery = resolveGalleryItems(project);
  if (!gallery.length && project.media) gallery.push(...resolveGalleryItems({ gallery: [project.media] }));
  let heroIndex = gallery.length ? 0 : -1;
  if (project.hero) {
    heroIndex = gallery.findIndex((g) => g.src === project.hero);
    if (heroIndex < 0) {
      gallery.unshift(...resolveGalleryItems({ gallery: [project.hero] }));
      heroIndex = 0;
    }
  }
  const embeds = (Array.isArray(project.embeds) ? project.embeds : [])
    .filter((html) => html && typeof html === 'string');
  const scan = embeds.find((html) => embedInfo(html).is3D);
  if (scan) {
    const poster = gallery[heroIndex];
    renderHero3D(scan, poster && poster.type === 'image' ? poster.src : '');
    renderGallery(gallery, -1, project);
  } else {
    renderHero(gallery, heroIndex, project);
    renderGallery(gallery, heroIndex, project);
  }
  renderEmbeds(embeds.filter((html) => html !== scan), gallery);
  renderCaseStudy(project);

  const n = projects.length;
  const steppable = n > 1 && openIndex >= 0;
  popupPrev.parentElement.hidden = !steppable;
  if (steppable) {
    el('popup-prev-title').textContent = projects[(openIndex - 1 + n) % n].title || '';
    el('popup-next-title').textContent = projects[(openIndex + 1) % n].title || '';
  }

  sound.play('open');
  popup.setAttribute('aria-hidden', 'false');
  popupScroll.scrollTop = 0;
  popupScroll.focus({ preventScroll: true });
  if (project.id) history.replaceState(null, '', '#' + project.id);
}

// previous / next project from inside an open page; the corridor follows along
function stepPopup(dir) {
  const n = projects.length;
  if (n < 2 || openIndex < 0) return;
  const i = (openIndex + dir + n) % n;
  corridor.moveToProject(i);
  openPopup(projects[i]);
}

function closePopup() {
  if (popup.getAttribute('aria-hidden') === 'false') sound.play('close');
  popup.setAttribute('aria-hidden', 'true');
  popup.classList.remove('popup--flown');
  videoWatcher.disconnect();
  popup.querySelectorAll('video').forEach((v) => { v.pause(); });
  popupEmbeds.innerHTML = ''; // stops any playing embed
  popupHero.querySelectorAll('iframe').forEach((f) => f.remove());
  corridor.idlePaused = false;
  corridor.flyBack(); // no-op unless the camera flew in to open it
}

let fullscreenCtx = null;

function openFullscreen(gallery, index, fallbackTitle) {
  fullscreenCtx = {
    gallery: Array.isArray(gallery) ? gallery : [],
    index: Math.max(0, Math.min(index || 0, (gallery || []).length - 1)),
    fallbackTitle: fallbackTitle || '',
  };
  renderFullscreen();
  fullscreen.setAttribute('aria-hidden', 'false');
}

function renderFullscreen() {
  fullscreenContent.innerHTML = '';
  const ctx = fullscreenCtx;
  if (!ctx || !ctx.gallery.length) return;
  const item = ctx.gallery[ctx.index];
  if (!item) return;
  const n = ctx.gallery.length;
  const multi = n > 1;

  if (item.type === 'video') {
    const v = document.createElement('video');
    v.src = item.src;
    v.controls = true;
    v.autoplay = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    const p = v.play();
    if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); });
    fullscreenContent.appendChild(v);
    fullscreenHint.textContent = multi ? '\u2190 / \u2192 TO BROWSE \u00b7 ESC TO CLOSE' : 'ESC / CLICK OUTSIDE TO CLOSE';
  } else {
    const img = document.createElement('img');
    img.src = item.src;
    img.alt = item.title || ctx.fallbackTitle || '';
    img.draggable = false;
    fullscreenContent.appendChild(img);
    fullscreenHint.textContent = multi ? '\u2190 / \u2192 / SWIPE TO BROWSE \u00b7 CLICK TO CLOSE' : 'CLICK ANYWHERE TO CLOSE';
  }

  fsPrev.hidden = !multi;
  fsNext.hidden = !multi;
  fullscreenCount.style.display = multi ? '' : 'none';
  fullscreenCount.textContent = (ctx.index + 1) + ' / ' + n;
  if (multi) showFsNav();
}

function fullscreenStep(dir) {
  const ctx = fullscreenCtx;
  if (!ctx || ctx.gallery.length <= 1) return;
  ctx.index = (ctx.index + dir + ctx.gallery.length) % ctx.gallery.length;
  renderFullscreen();
}

function closeFullscreen() {
  fullscreen.setAttribute('aria-hidden', 'true');
  fullscreenContent.innerHTML = '';
  hideFsNav();
}

el('popup-close').addEventListener('click', closePopup);
popupPrev.addEventListener('click', () => stepPopup(-1));
popupNext.addEventListener('click', () => stepPopup(1));
document.querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', closePopup));

fsPrev.addEventListener('click', () => fullscreenStep(-1));
fsNext.addEventListener('click', () => fullscreenStep(1));

/* gallery arrows: auto-fade after 1s, reappear when the cursor nears an edge */
let fsNavTimer = null;
function showFsNav() {
  fsPrev.classList.remove('fs-nav--hidden');
  fsNext.classList.remove('fs-nav--hidden');
  clearTimeout(fsNavTimer);
  fsNavTimer = setTimeout(() => {
    fsPrev.classList.add('fs-nav--hidden');
    fsNext.classList.add('fs-nav--hidden');
  }, 1000);
}
function hideFsNav() {
  clearTimeout(fsNavTimer);
  fsPrev.classList.add('fs-nav--hidden');
  fsNext.classList.add('fs-nav--hidden');
}
if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
  window.addEventListener('pointermove', (e) => {
    if (fullscreen.getAttribute('aria-hidden') !== 'false') return;
    if (fsPrev.hidden) return;
    const edge = 90;
    if (e.clientX < edge || e.clientX > window.innerWidth - edge) showFsNav();
  });
}

// fullscreen backdrop: tap to close (or step near the edges), swipe to step
let fsTouch = null;
fullscreenBackdrop.addEventListener('pointerdown', (e) => {
  fsTouch = { x: e.clientX, y: e.clientY, dx: 0, moved: false };
});
fullscreenBackdrop.addEventListener('pointermove', (e) => {
  if (!fsTouch) return;
  fsTouch.dx = e.clientX - fsTouch.x;
  if (Math.abs(fsTouch.dx) > 20 || Math.abs(e.clientY - fsTouch.y) > 20) fsTouch.moved = true;
});
fullscreenBackdrop.addEventListener('pointerup', () => {
  if (!fsTouch) return;
  const t = fsTouch;
  fsTouch = null;
  if (t.moved && Math.abs(t.dx) > 60) {
    fullscreenStep(t.dx < 0 ? 1 : -1);
  } else if (!t.moved) {
    const edge = 70;
    const multi = fullscreenCtx && fullscreenCtx.gallery.length > 1;
    if (multi && t.x < edge) fullscreenStep(-1);
    else if (multi && t.x > window.innerWidth - edge) fullscreenStep(1);
    else closeFullscreen();
  }
});

/* ----------------------------- input ------------------------------- */
let active = false;
let moved = false;
let lastX = 0;
let lastY = 0;
let startX = 0;
let startY = 0;
let startTime = 0;
let onAvatar = false;
let holdTimer = null;

viewport.addEventListener('pointerdown', (e) => {
  active = true;
  moved = false;
  startX = lastX = e.clientX;
  startY = lastY = e.clientY;
  startTime = performance.now();
  onAvatar = corridor.player.hit(e.clientX, e.clientY);
  clearTimeout(holdTimer);
  if (onAvatar) holdTimer = setTimeout(() => { if (active && !moved) corridor.player.wave(); }, 520);
});

window.addEventListener('pointermove', (e) => {
  if (!active) return;
  if (gsplat.isFocused()) return;
  const dy = e.clientY - lastY;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  lastY = e.clientY;
  const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
  if (dist > 8) moved = true;
  if (!moved) return;
  clearTimeout(holdTimer);
  if (e.pointerType !== 'mouse' && Math.abs(dx) > Math.abs(dy)) corridor.player.nudge(dx * 0.035);
  else corridor.addScroll(-dy * corridor.cfg.dragGain);
});
window.addEventListener('pointercancel', () => { active = false; clearTimeout(holdTimer); });

window.addEventListener('pointerup', (e) => {
  if (!active) return;
  active = false;
  clearTimeout(holdTimer);
  if (gsplat.isFocused()) return; // the gsplat module closes itself on empty click
  const quick = performance.now() - startTime < 500;
  if (!moved && quick && popup.getAttribute('aria-hidden') === 'true') {
    if (onAvatar) { corridor.player.jump(); return; }
    if (gsplat.handlePick(e.clientX, e.clientY)) return;
    if (corridor.isFlying()) return;
    const index = corridor.pickIndex(e.clientX, e.clientY);
    if (index >= 0) {
      const project = corridor.projects[index];
      corridor.setFrameHighlight(-1);
      corridor.flyToProject(index, () => {
        popup.classList.add('popup--flown');
        openPopup(project);
      });
    }
  }
});

// Wheel: a short gesture (one notch, a trackpad flick) snaps one frame. Keep the
// wheel going and it becomes a free momentum glide, which settles onto the
// nearest frame once it slows (see corridor.wheelGlide). Trackpad inertia
// decays quickly, so a flick stays a single step.
const wheel = { start: 0, last: 0, dir: 0, peak: 0, accum: 0, stepped: false, spinning: false, sinceStep: 0 };
const WHEEL_STEP = 30;          // px of wheel travel that triggers the first snap
const WHEEL_QUIET = 180;        // ms of no wheel events that ends a gesture
const WHEEL_SPIN_TIME = 300;    // ms a gesture must last before it can become a glide
const WHEEL_SPIN_TRAVEL = 150;  // px of travel after the snap needed to start gliding
const WHEEL_SPIN_KEEP = 0.55;   // deltas must stay above this fraction of the peak (inertia decays below)

window.addEventListener('wheel', (e) => {
  if (gsplat.isFocused()) return;
  if (editor.getAttribute('aria-hidden') === 'false') return;
  if (popup.getAttribute('aria-hidden') === 'false') return;
  if (picker.getAttribute('aria-hidden') === 'false') return;
  if (overview.isOpen()) return;

  const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
  const dy = e.deltaY * scale;
  if (!dy) return;
  const abs = Math.abs(dy);
  const dir = Math.sign(dy);
  const now = performance.now();

  // a pause or a change of direction starts a new gesture
  if (now - wheel.last > WHEEL_QUIET || dir !== wheel.dir) {
    Object.assign(wheel, { start: now, dir, peak: 0, accum: 0, stepped: false, spinning: false, sinceStep: 0 });
  }
  wheel.last = now;
  wheel.peak = Math.max(wheel.peak, abs);

  if (wheel.spinning) {
    corridor.wheelGlide(dy * corridor.cfg.scrollGain);
    return;
  }
  if (!wheel.stepped) {
    wheel.accum += dy;
    if (Math.abs(wheel.accum) >= WHEEL_STEP) {
      corridor.snapStep(dir);
      wheel.stepped = true;
    }
    return;
  }
  wheel.sinceStep += abs;
  if (now - wheel.start >= WHEEL_SPIN_TIME
      && abs >= wheel.peak * WHEEL_SPIN_KEEP
      && wheel.sinceStep >= WHEEL_SPIN_TRAVEL) {
    wheel.spinning = true;
    corridor.wheelGlide(dy * corridor.cfg.scrollGain);
  }
}, { passive: true });

/* frame hover highlight (desktop mouse) */
function anyOverlayOpen() {
  return popup.getAttribute('aria-hidden') === 'false'
    || editor.getAttribute('aria-hidden') === 'false'
    || picker.getAttribute('aria-hidden') === 'false'
    || fullscreen.getAttribute('aria-hidden') === 'false'
    || overview.isOpen()
    || ['about', 'help', 'play'].some((id) => el(id).getAttribute('aria-hidden') === 'false');
}
if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
  window.addEventListener('pointermove', (e) => {
    if (anyOverlayOpen() || corridor.isFlying()) return;
    const inter = e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, video');
    corridor.setFrameHighlight(inter ? -1 : corridor.pickIndex(e.clientX, e.clientY));
  });
  document.documentElement.addEventListener('mouseleave', () => {
    if (!anyOverlayOpen()) corridor.setFrameHighlight(-1);
  });
}

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'E' || e.key === 'e')) {
    e.preventDefault();
    toggleEditor();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
    e.preventDefault();
    tuningEditor.toggle();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'G' || e.key === 'g')) {
    e.preventDefault();
    gsplat.toggleEditor();
    return;
  }
  if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !isTypingTarget(e.target)) { toggleSound(); return; }
  if (e.key === '?' || e.key === 'h' || e.key === 'H') {
    if (!isTypingTarget(e.target)) { e.preventDefault(); toggleHelp(); }
    return;
  }
  if (e.key === 'Escape') {
    if (fullscreen.getAttribute('aria-hidden') === 'false') closeFullscreen();
    else if (gsplat.isFocused()) gsplat.closeFocus();
    else if (editor.getAttribute('aria-hidden') === 'false') closeEditor();
    else if (tuningEditor.isOpen()) tuningEditor.close();
    else if (el('gs-editor').getAttribute('aria-hidden') === 'false') gsplat.closeEditor();
    else if (picker.getAttribute('aria-hidden') === 'false') closePicker();
    else if (el('play').getAttribute('aria-hidden') === 'false') closePlay();
    else if (overview.isOpen()) overview.close();
    else if (el('about').getAttribute('aria-hidden') === 'false') closeAbout();
    else if (el('help').getAttribute('aria-hidden') === 'false') closeHelp();
    else closePopup();
    return;
  }
  if (editor.getAttribute('aria-hidden') === 'false') return;
  if (tuningEditor.isOpen()) return;
  if (picker.getAttribute('aria-hidden') === 'false') {
    if (e.key === 'ArrowDown') { e.preventDefault(); setPickerIndex(pickerIndex + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPickerIndex(pickerIndex - 1); }
    return;
  }
  if (fullscreen.getAttribute('aria-hidden') === 'false') {
    if (e.key === 'ArrowLeft') { e.preventDefault(); fullscreenStep(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); fullscreenStep(1); }
    return;
  }
  if (overview.isOpen()) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) { e.preventDefault(); overview.move(step[0], step[1]); }
    else if (e.code === 'KeyO') overview.close();
    return;
  }
  if (popup.getAttribute('aria-hidden') === 'false') {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepPopup(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepPopup(1); }
    return;
  }
  if (anyOverlayOpen()) return;
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !isTypingTarget(e.target)) {
    if (corridor.player.key(e.code, true)) return;
    const onButton = e.target.closest && e.target.closest('button, a');
    if (e.code === 'Space' && !onButton) { e.preventDefault(); if (!e.repeat) corridor.player.jump(); return; }
    if (e.code === 'KeyF') { if (!e.repeat) corridor.player.wave(); return; }
    if (e.code === 'KeyO') { overview.open(); return; }
  }
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    corridor.snapStep(-1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    corridor.snapStep(1);
  } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    corridor.addScroll(60 * corridor.cfg.scrollGain);
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    corridor.addScroll(-60 * corridor.cfg.scrollGain);
  }
});

window.addEventListener('keyup', (e) => corridor.player.key(e.code, false));
window.addEventListener('blur', () => corridor.player.release());

window.addEventListener('resize', () => corridor.resize());
window.addEventListener('orientationchange', () => corridor.resize());

/* ------------------------------ boot ------------------------------- */
function siteName() {
  return ((window.ABOUT && window.ABOUT.name) || 'BARTON TING').toUpperCase();
}

function applyBrand() {
  el('brand-title').textContent = siteName();
  el('brand-sub').textContent = (window.ABOUT && window.ABOUT.role) || '';
}

function buildTicker() {
  const track = el('ticker-track');
  if (!track) return;
  const parts = [siteName()];
  projects.forEach((p) => { if (p && p.title) parts.push(p.title); });
  parts.push('SCROLL  //  SWIPE  TO  TRAVERSE');
  const line = parts.join('   ///   ') + '   ///   ';
  const repeated = line.repeat(3);
  track.textContent = '';
  [0, 1].forEach((k) => {
    const span = document.createElement('span');
    span.className = 'ticker__item';
    span.textContent = repeated;
    if (k === 1) span.setAttribute('aria-hidden', 'true');
    track.appendChild(span);
  });
}

el('hud-count').textContent = String(projects.length);
applyBrand();
buildTicker();

let savedTheme = 'green';
try { savedTheme = localStorage.getItem('gridloop-theme') || 'green'; } catch (_) { /* ignore */ }
if (!THEMES[savedTheme]) savedTheme = 'green';
applyTheme(savedTheme);

/* ---------- nearest-project heading (cypher scramble on switch) ---------- */
const SCRAMBLE_CHARS = '!<>-_\\/[]{}—=+*^?#ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
let nearProject = null;

function scrambleText(node, target, duration = UI_FX.scrambleDuration) {
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!node) return;
  if (node._scrambleRaf) cancelAnimationFrame(node._scrambleRaf);
  if (reduced || !target) { node.textContent = target || ''; return; }
  const len = target.length;
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min((now - start) / duration, 1);
    const reveal = Math.floor(p * len);
    let out = '';
    for (let i = 0; i < len; i++) {
      const ch = target[i];
      if (i < reveal) out += ch;
      else if (ch === ' ') out += ' ';
      else out += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
    }
    node.textContent = out;
    if (p < 1) node._scrambleRaf = requestAnimationFrame(tick);
    else { node.textContent = target; node._scrambleRaf = null; }
  };
  node._scrambleRaf = requestAnimationFrame(tick);
}

function updateNearProject() {
  const p = corridor.getClosestProject();
  if (!p) return;
  if (nearProject && nearProject.id === p.id) return;
  nearProject = p;
  scrambleText(nearTitleEl, p.title || '');
  scrambleText(nearSubEl, [p.category, p.year].filter(Boolean).join(' — '), 500);
}

/* ---------------- live reload + drag-and-drop + admin editor ---------------- */
let draft = [];
let toastTimer = null;

function toast(msg) {
  const t = el('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

function galleryToText(g) {
  return (g || []).map((it) => (typeof it === 'string' ? it : JSON.stringify(it))).join('\n');
}
function textToGallery(text) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      if (line[0] === '{') { try { return JSON.parse(line); } catch (_) { return null; } }
      return line;
    })
    .filter((x) => x !== null);
}

function loadProjects(data) {
  const arr = Array.isArray(data) ? data : (data && Array.isArray(data.projects) ? data.projects : null);
  if (!arr) { toast('INVALID PROJECTS FILE'); return false; }
  closePopup();
  overview.abort();
  projects = arr;
  window.PROJECTS = arr;
  corridor.setProjects(arr);
  nearProject = null;
  el('hud-count').textContent = String(arr.length);
  applyBrand();
  buildTicker();
  buildMinimap();
  updateGems();
  toast('LOADED ' + arr.length + ' PROJECTS');
  return true;
}

// drop a projects.json (or any JSON array) anywhere on the page
window.addEventListener('dragover', (e) => { e.preventDefault(); });
window.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try { loadProjects(JSON.parse(reader.result)); }
    catch (_) { toast('INVALID JSON'); }
  };
  reader.readAsText(file);
});

function makeInput(value, onInput, placeholder) {
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.value = value || '';
  if (placeholder) inp.placeholder = placeholder;
  inp.addEventListener('input', onInput);
  return inp;
}
function makeField(label, input) {
  const wrap = document.createElement('div');
  wrap.className = 'editor-field';
  const lab = document.createElement('label');
  lab.textContent = label;
  wrap.appendChild(lab);
  wrap.appendChild(input);
  return wrap;
}

function linksToText(links) {
  return (links || []).map((l) => [l.label || '', l.value || '', l.url || ''].join(' | ')).join('\n');
}
function textToLinks(text) {
  return text.split('\n').map((s) => s.trim()).filter(Boolean).map((line) => {
    const parts = line.split('|').map((s) => s.trim());
    const label = parts[0] || '';
    const value = parts[1] || '';
    const url = parts[2] || (/^[a-z]+:/i.test(value) ? value : '');
    return { label, value, url };
  });
}

function aboutCard() {
  const about = (window.ABOUT = window.ABOUT || {});
  const card = document.createElement('div');
  card.className = 'editor-card editor-card--about';

  const head = document.createElement('div');
  head.className = 'editor-card__head';
  const idx = document.createElement('span');
  idx.className = 'editor-card__index';
  idx.textContent = 'AB';
  const title = document.createElement('span');
  title.className = 'editor-card__title-input';
  title.textContent = 'ABOUT / PROFILE';
  head.append(idx, title);
  card.appendChild(head);

  const grid = document.createElement('div');
  grid.className = 'editor-grid';
  grid.appendChild(makeField('Name', makeInput(about.name, (e) => { about.name = e.target.value; }, 'Name')));
  grid.appendChild(makeField('Role', makeInput(about.role, (e) => { about.role = e.target.value; }, 'Role')));
  grid.appendChild(makeField('Status', makeInput(about.status, (e) => { about.status = e.target.value; }, 'e.g. AVAILABLE FOR WORK')));

  const bio = document.createElement('textarea');
  bio.value = (about.bio || []).join('\n');
  bio.placeholder = 'bio — one paragraph per line';
  bio.addEventListener('input', () => { about.bio = bio.value.split('\n').map((s) => s.trim()).filter(Boolean); });
  const bioField = makeField('Bio (one paragraph per line)', bio); bioField.classList.add('full'); grid.appendChild(bioField);

  const links = document.createElement('textarea');
  links.value = linksToText(about.links);
  links.placeholder = 'LABEL | value | url  (one per line)';
  links.addEventListener('input', () => { about.links = textToLinks(links.value); });
  const linksField = makeField('Links (one per line: LABEL | value | url)', links); linksField.classList.add('full'); grid.appendChild(linksField);

  card.appendChild(grid);
  return card;
}

function projectCard(p, i) {
  const card = document.createElement('div');
  card.className = 'editor-card';

  const head = document.createElement('div');
  head.className = 'editor-card__head';
  const idx = document.createElement('span');
  idx.className = 'editor-card__index';
  idx.textContent = String(i + 1).padStart(2, '0');
  const titleInput = makeInput(p.title, (e) => { draft[i].title = e.target.value; }, 'Title');
  titleInput.className = 'editor-card__title-input';
  const btns = document.createElement('div');
  btns.className = 'editor-card__btns';
  const up = document.createElement('button'); up.textContent = '\u25B2'; up.title = 'Move up'; up.onclick = () => moveProject(i, -1);
  const dn = document.createElement('button'); dn.textContent = '\u25BC'; dn.title = 'Move down'; dn.onclick = () => moveProject(i, 1);
  const del = document.createElement('button'); del.textContent = '\u2715'; del.title = 'Delete'; del.onclick = () => deleteProject(i);
  btns.append(up, dn, del);
  head.append(idx, titleInput, btns);
  card.appendChild(head);

  const grid = document.createElement('div');
  grid.className = 'editor-grid';
  grid.appendChild(makeField('ID', makeInput(p.id, (e) => { draft[i].id = e.target.value; })));
  grid.appendChild(makeField('Category', makeInput(p.category, (e) => { draft[i].category = e.target.value; })));
  grid.appendChild(makeField('Year', makeInput(p.year, (e) => { draft[i].year = e.target.value; })));
  const sel = document.createElement('select');
  sel.innerHTML = '<option value="image">image</option><option value="video">video</option>';
  sel.value = p.type === 'video' ? 'video' : 'image';
  sel.addEventListener('change', () => { draft[i].type = sel.value; });
  grid.appendChild(makeField('Type', sel));
  grid.appendChild(makeField('Thumb (wall frame)', makeInput(p.thumb, (e) => { draft[i].thumb = e.target.value; })));
  grid.appendChild(makeField('Media (cover)', makeInput(p.media, (e) => { draft[i].media = e.target.value; })));
  grid.appendChild(makeField('Hero (project page)', makeInput(p.hero, (e) => { draft[i].hero = e.target.value; }, 'optional — defaults to first gallery item')));
  grid.appendChild(makeField('Link', makeInput(p.link, (e) => { draft[i].link = e.target.value; })));
  grid.appendChild(makeField('Role', makeInput(p.role, (e) => { draft[i].role = e.target.value; })));
  grid.appendChild(makeField('Client', makeInput(p.client, (e) => { draft[i].client = e.target.value; })));
  grid.appendChild(makeField('Duration', makeInput(p.duration, (e) => { draft[i].duration = e.target.value; })));
  grid.appendChild(makeField('Tools (comma)', makeInput((p.tools || []).join(', '), (e) => { draft[i].tools = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); })));
  grid.appendChild(makeField('Tags (comma)', makeInput((p.tags || []).join(', '), (e) => { draft[i].tags = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); })));

  const world = document.createElement('textarea');
  world.value = p.world ? JSON.stringify(p.world) : '';
  world.placeholder = '{"line":"#ff6fcf","floor":"flowers","particles":"flowers"} — empty = from cover image';
  world.addEventListener('input', () => {
    const text = world.value.trim();
    if (!text) { delete draft[i].world; world.style.borderColor = ''; return; }
    try { draft[i].world = JSON.parse(text); world.style.borderColor = ''; }
    catch (_) { world.style.borderColor = '#ff5a5a'; }
  });
  const worldField = makeField('World (corridor look, JSON)', world); worldField.classList.add('full'); grid.appendChild(worldField);

  const desc = document.createElement('textarea');
  desc.value = p.description || '';
  desc.addEventListener('input', () => { draft[i].description = desc.value; });
  const descField = makeField('Description', desc); descField.classList.add('full'); grid.appendChild(descField);

  const cs = document.createElement('textarea');
  cs.value = (p.caseStudy || []).join('\n');
  cs.placeholder = 'case study — one paragraph per line';
  cs.addEventListener('input', () => { draft[i].caseStudy = cs.value.split('\n').map((s) => s.trim()).filter(Boolean); });
  const csField = makeField('Case study (one paragraph per line)', cs); csField.classList.add('full'); grid.appendChild(csField);

  const gal = document.createElement('textarea');
  gal.value = galleryToText(p.gallery);
  gal.placeholder = 'one per line: URL  |  {"type":"video","src":"...","thumb":"..."}';
  gal.addEventListener('input', () => { draft[i].gallery = textToGallery(gal.value); });
  const galField = makeField('Gallery (one per line)', gal); galField.classList.add('full'); grid.appendChild(galField);

  const emb = document.createElement('textarea');
  emb.value = (p.embeds || []).join('\n');
  emb.placeholder = 'one <iframe ...> embed per line (YouTube, Vimeo, Figma, Sketchfab…)';
  emb.addEventListener('input', () => { draft[i].embeds = emb.value.split('\n').map((s) => s.trim()).filter(Boolean); });
  const embField = makeField('Embeds (one iframe per line)', emb); embField.classList.add('full'); grid.appendChild(embField);

  card.appendChild(grid);
  return card;
}

function renderEditor() {
  const list = el('editor-list');
  list.innerHTML = '';
  list.appendChild(aboutCard());
  draft.forEach((p, i) => list.appendChild(projectCard(p, i)));
}
function moveProject(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= draft.length) return;
  const tmp = draft[i]; draft[i] = draft[j]; draft[j] = tmp;
  renderEditor();
}
function deleteProject(i) {
  draft.splice(i, 1);
  renderEditor();
}
function addProject() {
  draft.push({ id: 'project-' + (draft.length + 1), title: 'NEW PROJECT', category: '', year: '', type: 'image', thumb: '', media: '', gallery: [], embeds: [], description: '', role: '', client: '', tools: [], duration: '', caseStudy: [], tags: [], link: '' });
  renderEditor();
  const list = el('editor-list');
  if (list.lastElementChild) list.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function downloadProjects() {
  const header = [
    '/* =============================================================================',
    ' *  BARTON TING — PROJECT DATA',
    ' *  -----------------------------------------------------------------------------',
    ' *  This is the ONLY file you need to touch to change your portfolio.',
    ' *  Add, remove, reorder or edit entries below and the corridor rebuilds itself',
    ' *  automatically.  The HTML / CSS / 3D code never needs to change.',
    ' *',
    ' *  Keep the top-level variable name exactly `window.PROJECTS`.',
    ' *',
    ' *  ASPECT RATIOS ARE AUTOMATIC.',
    " *  Wall frames scale to each cover's real ratio, and the popup gallery shows",
    ' *  every image at its natural ratio (portrait / square / wide), so mixed',
    ' *  dimensions like 4:6, 16:9, 9:16 and 1:1 all display without stretching.',
    ' *',
    ' *  FIELD GUIDE',
    ' *  -----------------------------------------------------------------------------',
    ' *  id           string   unique short slug (used as a key; avoid spaces)',
    ' *  title        string   project name shown in the popup',
    ' *  category     string   e.g. "Brand", "Motion", "3D", "Editorial"',
    ' *  year         string   e.g. "2025"',
    ' *  type         "image"  -> the "cover" kind; affects the wall-frame fallback',
    ' *               "video"  -> same, for video-led projects',
    ' *  thumb        string   image shown on the corridor wall frame (the cover).',
    ' *                        Any aspect ratio works — the frame fits it.',
    ' *  media        string   single cover image/video URL (fallback when no gallery)',
    ' *  hero         string   (optional) large opening image/video of the project page.',
    ' *                        Defaults to the first gallery item. Projects with a 3D',
    ' *                        scan or model open with that instead.',
    ' *  world        object   (optional) how the corridor looks around this project;',
    ' *                        anything left out is picked from the cover image.',
    ' *                        { line, accent, spark, surface, fog, floor, particles }',
    ' *                        floor: none, flowers, hazard, lanes, disco, tiles',
    ' *                        particles: none, motes, flowers, hex, warp, glints, paper, bubbles',
    ' *                        sound: bright, dark, space, disco, retro, warm, glass, paper, night',
    ' *  gallery      array    (optional) rows of images/videos on the project page. Items',
    ' *                        can be a URL string (video auto-detected by extension) or',
    ' *                        { type, src, thumb }.',
    ' *  embeds       string[] (optional) raw <iframe> embed snippets. The first 3D',
    ' *                        scan or model opens the page; the rest load on click.',
    ' *  description  string   short paragraph shown under the title.',
    ' *  role         string   your role on the project (e.g. "Designer / Developer")',
    ' *  client       string   who the project was for',
    ' *  tools        string[] tools / software used',
    ' *  duration     string   how long it took (e.g. "3 weeks", "Q1 2025")',
    ' *  caseStudy    string[] paragraphs, or "Role: names" lines shown as a credit list',
    ' *  tags         string[] short keywords shown as chips.',
    ' *  link         string   (optional) external URL; shown as a button when set.',
    ' *  linkLabel    string   (optional) words on that button.',
    ' *',
    ' *  `window.ABOUT` holds the profile / contact panel (edited in the ABOUT card).',
    ' *  `window.CHARACTERS` now lives in tunings.js (avatar list for the tuning editor).',
    ' * ========================================================================== */',
    '',
  ].join('\n');
  const demo = [
    '// Shared demo video used across the sample galleries — delete this and write',
    '// your own URLs directly if you prefer.',
    'const DEMO_VIDEO = {',
    '  type: "video",',
    '  src: "assets/07_IGF.mp4",',
    '  thumb: "assets/thumb-5-motion.png"',
    '};',
    '',
  ].join('\n');
  const about = '// About / contact panel (opened by the ABOUT button in the top-right, or #about).\nwindow.ABOUT = ' + JSON.stringify(window.ABOUT || {}, null, 2) + ';\n\n// Filters in the overview: by tag, or by a category containing the label.\nwindow.FILTERS = ' + JSON.stringify(window.FILTERS || [], null, 2) + ';\n';
  const text = header + '\n' + demo + '\n' + about + '\nwindow.PROJECTS = ' + JSON.stringify(draft, null, 2) + ';\n';
  const blob = new Blob([text], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'projects.js';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('DOWNLOADED projects.js');
}
function applyEditor() {
  const data = JSON.parse(JSON.stringify(draft));
  closeEditor();
  loadProjects(data);
}
function openEditor() {
  draft = JSON.parse(JSON.stringify(projects));
  renderEditor();
  editor.setAttribute('aria-hidden', 'false');
}
function closeEditor() {
  editor.setAttribute('aria-hidden', 'true');
}
function toggleEditor() {
  if (editor.getAttribute('aria-hidden') === 'false') closeEditor();
  else openEditor();
}

el('editor-close').addEventListener('click', closeEditor);
document.querySelectorAll('[data-editor-close]').forEach((n) => n.addEventListener('click', closeEditor));
el('editor-add').addEventListener('click', addProject);
el('editor-download').addEventListener('click', downloadProjects);
el('editor-apply').addEventListener('click', applyEditor);

// avatar character selector + random-each-visit toggle
const characterSelect = el('character-select');
const characterRandom = el('character-random');
if (characterSelect && window.CHARACTERS) {
  window.CHARACTERS.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.url;
    opt.textContent = c.label;
    characterSelect.appendChild(opt);
  });
  let randomOn = true;
  try { randomOn = localStorage.getItem('gridloop-character-random') !== '0'; } catch (_) { /* default on */ }
  if (characterRandom) characterRandom.checked = randomOn;
  // reflect whichever avatar the corridor actually loaded (random or saved)
  if (corridor._characterUrl) characterSelect.value = corridor._characterUrl;

  characterSelect.addEventListener('change', () => {
    corridor.setCharacter(characterSelect.value);
    try { localStorage.setItem('gridloop-character', characterSelect.value); } catch (_) { /* ignore */ }
    // an explicit pick pins the choice, so turn random off
    if (characterRandom && characterRandom.checked) {
      characterRandom.checked = false;
      try { localStorage.setItem('gridloop-character-random', '0'); } catch (_) { /* ignore */ }
    }
    toast('CHARACTER SET');
  });

  if (characterRandom) {
    characterRandom.addEventListener('change', () => {
      try { localStorage.setItem('gridloop-character-random', characterRandom.checked ? '1' : '0'); } catch (_) { /* ignore */ }
      if (characterRandom.checked) {
        const pick = window.CHARACTERS[Math.floor(Math.random() * window.CHARACTERS.length)];
        corridor.setCharacter(pick.url);
        characterSelect.value = pick.url;
        toast('RANDOM AVATAR ON');
      } else {
        toast('RANDOM AVATAR OFF');
      }
    });
  }
}

if (location.hash === '#admin') openEditor();

/* ---------------- glitch transition + custom cursor ---------------- */
function glitch() {
  const g = el('glitch');
  if (!g) return;
  g.classList.remove('active');
  void g.offsetWidth; // restart the animation
  g.classList.add('active');
  clearTimeout(g._t);
  g._t = setTimeout(() => g.classList.remove('active'), 340);
}

const cursorEl = el('cursor');
if (cursorEl) {
  if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      cursorEl.style.transform = 'translate(' + (e.clientX - 11) + 'px, ' + (e.clientY - 11) + 'px)';
      const inter = e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, video, .popup, .editor, .fullscreen, .theme-btn');
      if (inter) {
        cursorEl.classList.add('cursor--hidden');
        document.body.classList.remove('cursor-none');
      } else {
        cursorEl.classList.remove('cursor--hidden');
        document.body.classList.add('cursor-none');
      }
    });
    document.documentElement.addEventListener('mouseleave', () => {
      cursorEl.classList.add('cursor--hidden');
      document.body.classList.remove('cursor-none');
    });
  } else {
    cursorEl.style.display = 'none';
  }
}

/* ---------------- project picker (iOS-style drum wheel) ---------------- */
const PICKER_ITEM_H = 44;
let pickerItems = [];
let pickerIndex = 0;

function renderPicker() {
  pickerItems.forEach((item, i) => {
    const off = i - pickerIndex;
    const tilt = Math.max(-65, Math.min(65, off * UI_FX.pickerTilt));
    item.style.transform = 'translateY(' + (off * PICKER_ITEM_H) + 'px) rotateX(' + tilt + 'deg)';
    item.style.opacity = String(Math.max(0.04, 1 - Math.abs(off) * UI_FX.pickerOpacity));
    if (off === 0) item.classList.add('is-selected');
    else item.classList.remove('is-selected');
  });
}

function setPickerIndex(i) {
  const n = projects.length;
  if (!n) return;
  pickerIndex = Math.max(0, Math.min(n - 1, i));
  renderPicker();
  corridor.teleportToProject(pickerIndex);
  corridor.setFrameHighlight(pickerIndex);
}

function openPicker() {
  pickerWheel.innerHTML = '';
  projects.forEach((p, i) => {
    const item = document.createElement('div');
    item.className = 'picker__item';
    item.textContent = p.title || ('PROJECT ' + (i + 1));
    item.addEventListener('click', () => {
      if (i === pickerIndex) {
        closePicker();
        openPopup(projects[pickerIndex]);
      } else {
        setPickerIndex(i);
      }
    });
    pickerWheel.appendChild(item);
  });
  pickerItems = Array.from(pickerWheel.children);
  const cur = corridor.getClosestProject();
  pickerIndex = cur ? Math.max(0, projects.indexOf(cur)) : 0;
  renderPicker();
  picker.setAttribute('aria-hidden', 'false');
  corridor.idlePaused = true;
  corridor.setFrameHighlight(pickerIndex);
}

function closePicker() {
  picker.setAttribute('aria-hidden', 'true');
  corridor.idlePaused = false;
  corridor.setFrameHighlight(-1);
}

document.querySelectorAll('[data-picker-close]').forEach((n) => n.addEventListener('click', closePicker));

pickerViewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  setPickerIndex(pickerIndex + (e.deltaY > 0 ? 1 : -1));
}, { passive: false });

let pickerTouchY = null;
pickerViewport.addEventListener('touchstart', (e) => { pickerTouchY = e.touches[0].clientY; }, { passive: true });
pickerViewport.addEventListener('touchmove', (e) => {
  if (pickerTouchY == null) return;
  const dy = e.touches[0].clientY - pickerTouchY;
  if (Math.abs(dy) > PICKER_ITEM_H * 0.6) {
    setPickerIndex(pickerIndex + (dy > 0 ? -1 : 1));
    pickerTouchY = e.touches[0].clientY;
  }
}, { passive: true });

/* ---------------- overview (all projects) ---------------- */
let wheelAfterClose = false;
const overview = new Overview(corridor, el('overview'), {
  onOpen() { viewAllBtn.setAttribute('aria-expanded', 'true'); sound.play('gather'); },
  onFilter() { sound.play('tick'); },
  onClosed() {
    viewAllBtn.setAttribute('aria-expanded', 'false');
    if (wheelAfterClose) { corridor.endOpening(); openPicker(); }
    wheelAfterClose = false;
  },
  onPick(index) {
    viewAllBtn.setAttribute('aria-expanded', 'false');
    popup.classList.add('popup--flown');
    openPopup(projects[index]);
  },
});
viewAllBtn.addEventListener('click', () => {
  if (overview.isOpen()) overview.close();
  else overview.open();
});
el('overview-wheel').addEventListener('click', () => { wheelAfterClose = true; overview.close(); });

/* ---------------- sound ---------------- */
const soundBtn = el('sound-toggle');
function setSound(on) {
  sound.setOn(on);
  soundBtn.textContent = sound.on ? 'SOUND ON' : 'SOUND OFF';
  soundBtn.setAttribute('aria-pressed', String(sound.on));
}
function toggleSound() {
  setSound(!sound.on);
  try { localStorage.setItem('gridloop-sound', sound.on ? '1' : '0'); } catch (_) { /* ignore */ }
}
soundBtn.hidden = !sound.supported;
soundBtn.addEventListener('click', toggleSound);
// on unless the visitor turned it off; browsers hold it back until a first click, tap or key
let wantSound = true;
try { wantSound = localStorage.getItem('gridloop-sound') !== '0'; } catch (_) { /* on */ }
setSound(wantSound);
const wakeSound = () => { if (sound.on && sound.ctx.state !== 'running') sound.ctx.resume(); };
window.addEventListener('pointerup', wakeSound, true);
window.addEventListener('keydown', wakeSound, true);
document.addEventListener('visibilitychange', () => {
  if (!sound.ctx || !sound.on) return;
  if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume();
});

window.addEventListener('message', (e) => { // the mirror room has its own sound
  const f = e.origin === location.origin && e.data && e.data.mirrorRoom === 'sound' && [...document.querySelectorAll('iframe')].find((q) => q.contentWindow === e.source);
  if (f) f.toggleAttribute('data-loud', e.data.on);
});
function updateSound() {
  if (!sound.on) return;
  const open = popup.getAttribute('aria-hidden') === 'false';
  const watching = fullscreenContent.querySelector('video') || (open && (popupEmbeds.querySelector('iframe') || popupHero.querySelector('iframe[data-loud]')));
  const p = open && openIndex >= 0 ? projects[openIndex] : corridor.getClosestProject();
  sound.update({
    tone: toneFor(p, projects.indexOf(p)),
    quiet: watching ? 2 : open || overview.isOpen() ? 1 : 0,
  });
}

/* ---------------- playable avatar + diamonds ---------------- */
const play = el('play');
const player = corridor.player;
const UNLOCK_EVERY = 2; // one more avatar per this many diamonds

function avatarNeeds(i) {
  // the last avatar never needs more diamonds than there are
  return Math.min(i * UNLOCK_EVERY, Math.max(0, player.total - 1));
}
function updateGems() {
  el('gem-count').textContent = player.count + '/' + player.total;
}
function renderPlay() {
  const { count, total } = player;
  const done = total > 0 && count >= total;
  el('play-lead').textContent = done
    ? 'All ' + total + ' diamonds found. The gold finish is yours.'
    : 'One diamond hides near every project. You have ' + count + ' of ' + total + '. Find them to unlock avatars.';
  const list = el('play-list');
  list.innerHTML = '';
  (window.CHARACTERS || []).forEach((c, i) => {
    const current = corridor._characterUrl === c.url;
    const locked = !current && count < avatarNeeds(i);
    const b = document.createElement('button');
    b.className = 'play__avatar';
    b.disabled = locked;
    b.setAttribute('aria-pressed', String(current));
    const name = document.createElement('b');
    name.textContent = c.label;
    const note = document.createElement('span');
    const left = avatarNeeds(i) - count;
    note.textContent = current ? 'Playing now' : locked ? left + ' more diamond' + (left > 1 ? 's' : '') : 'Unlocked';
    b.append(name, note);
    b.addEventListener('click', () => {
      corridor.setCharacter(c.url);
      if (characterSelect) characterSelect.value = c.url;
      if (characterRandom) characterRandom.checked = false;
      try {
        localStorage.setItem('gridloop-character', c.url);
        localStorage.setItem('gridloop-character-random', '0');
      } catch (_) { /* this visit only */ }
      sound.play('tick');
      renderPlay();
    });
    list.appendChild(b);
  });
  el('play-tools').hidden = !done;
  el('play-gold').setAttribute('aria-pressed', String(player.gold));
}
function setGold(on) {
  player.setGold(on);
  try { localStorage.setItem('gridloop-gold', on ? '1' : '0'); } catch (_) { /* ignore */ }
}
function openPlay() { renderPlay(); play.setAttribute('aria-hidden', 'false'); }
function closePlay() { play.setAttribute('aria-hidden', 'true'); }
el('play-open').addEventListener('click', openPlay);
el('play-close').addEventListener('click', closePlay);
document.querySelectorAll('[data-play-close]').forEach((n) => n.addEventListener('click', closePlay));
el('play-gold').addEventListener('click', () => { setGold(!player.gold); renderPlay(); });
el('play-reset').addEventListener('click', () => { player.resetItems(); setGold(false); updateGems(); renderPlay(); });

player.on = {
  jump: (n) => sound.play('jump', n),
  land: () => sound.play('land'),
  wave: () => sound.play('wave'),
  collect(count, total) {
    updateGems();
    const btn = el('play-open');
    btn.classList.remove('is-new');
    void btn.offsetWidth; // restart the pulse
    btn.classList.add('is-new');
    if (count >= total) {
      setGold(true);
      sound.play('finale');
      glitch();
      toast('ALL ' + total + ' DIAMONDS FOUND / GOLD FINISH UNLOCKED');
      return;
    }
    sound.play('collect');
    const i = (window.CHARACTERS || []).findIndex((c, k) => k > 0 && avatarNeeds(k) === count);
    toast('DIAMOND ' + count + ' / ' + total + (i > 0 ? ' / ' + window.CHARACTERS[i].label.toUpperCase() + ' UNLOCKED' : ''));
  },
};
corridor.onStep = (run) => sound.play('step', run ? 1 : 0);
let savedGold = false;
try { savedGold = localStorage.getItem('gridloop-gold') === '1'; } catch (_) { /* off */ }
if (savedGold && player.count >= player.total) player.setGold(true);
updateGems();

// a mouse click shouldn't leave a header button focused, or SPACE would press it
document.querySelectorAll('.hud button').forEach((b) => b.addEventListener('click', (e) => { if (e.detail) b.blur(); }));

/* ---------------- minimap rail + help overlay ---------------- */
let minimapDots = [];

function buildMinimap() {
  const container = el('minimap-dots');
  container.innerHTML = '';
  minimapDots = [];
  const n = projects.length;
  projects.forEach((p, i) => {
    const dot = document.createElement('span');
    dot.className = 'minimap__dot';
    dot.title = p.title || ('Project ' + (i + 1));
    dot.style.top = ((i / Math.max(1, n)) * 100) + '%';
    container.appendChild(dot);
    minimapDots.push(dot);
  });
}

// Drag (or click) the rail to scrub through the corridor; on release the camera
// snaps to the nearest frame. A plain click on a dot glides to that project.
(function initMinimapDrag() {
  const minimap = el('minimap');
  const rail = minimap.querySelector('.minimap__rail');
  let dragging = false;
  const fractionAt = (clientY) => {
    const r = rail.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientY - r.top) / (r.height || 1)));
  };
  const end = () => {
    if (!dragging) return;
    dragging = false;
    minimap.classList.remove('is-dragging');
    corridor.endScrub();
  };
  minimap.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !projects.length) return;
    e.preventDefault();
    e.stopPropagation();
    dragging = true;
    minimap.classList.add('is-dragging');
    try { minimap.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointer */ }
    corridor.scrubTo(fractionAt(e.clientY));
  });
  minimap.addEventListener('pointermove', (e) => {
    if (dragging) corridor.scrubTo(fractionAt(e.clientY));
  });
  minimap.addEventListener('pointerup', end);
  minimap.addEventListener('pointercancel', end);
  minimap.addEventListener('lostpointercapture', end);
})();

function updateMinimap() {
  const marker = el('minimap-marker');
  const n = projects.length;
  if (!n) { marker.style.top = '0%'; return; }
  const twoPi = Math.PI * 2;
  const look = corridor.angle + corridor.fx.viewOffset; // marker sits on a dot when resting at a frame
  const p = (((look % twoPi) + twoPi) % twoPi) / twoPi;
  marker.style.top = (p * 100) + '%';
  const cur = corridor.getClosestProject();
  const idx = cur ? projects.indexOf(cur) : -1;
  minimapDots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
}

function isTypingTarget(node) {
  return !!(node && node.closest && node.closest('input, textarea, select'));
}
function openHelp() { el('help').setAttribute('aria-hidden', 'false'); }
function closeHelp() { el('help').setAttribute('aria-hidden', 'true'); }
function toggleHelp() {
  if (el('help').getAttribute('aria-hidden') === 'false') closeHelp();
  else openHelp();
}

el('help-close').addEventListener('click', closeHelp);
document.querySelectorAll('[data-help-close]').forEach((n) => n.addEventListener('click', closeHelp));
el('help-open-tuning').addEventListener('click', () => { closeHelp(); tuningEditor.open(); });
el('help-open-editor').addEventListener('click', () => { closeHelp(); openEditor(); });

/* ---------------- about / contact panel ---------------- */
const about = el('about');
const aboutName = el('about-name');
const aboutRole = el('about-role');
const aboutStatus = el('about-status');
const aboutStatusText = el('about-status-text');
const aboutBio = el('about-bio');
const aboutLinks = el('about-links');

function openAbout() {
  const a = window.ABOUT || {};
  aboutName.textContent = a.name || siteName();
  aboutRole.textContent = a.role || '';
  aboutBio.innerHTML = '';
  (a.bio || []).forEach((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    aboutBio.appendChild(p);
  });
  const status = (a.status || '').trim();
  aboutStatus.hidden = !status;
  if (status) aboutStatusText.textContent = status;
  aboutLinks.innerHTML = '';
  (a.links || []).forEach((link) => {
    const li = document.createElement('li');
    const a2 = document.createElement('a');
    a2.href = link.url || '#';
    if (/^https?:/i.test(link.url || '')) { a2.target = '_blank'; a2.rel = 'noopener'; }
    const label = document.createElement('span');
    label.className = 'about__link-label';
    label.textContent = link.label || '';
    const value = document.createElement('span');
    value.className = 'about__link-value';
    value.textContent = link.value || link.url || '';
    const arrow = document.createElement('span');
    arrow.className = 'about__link-arrow';
    arrow.textContent = '\u2197';
    a2.append(label, value, arrow);
    li.appendChild(a2);
    aboutLinks.appendChild(li);
  });
  about.setAttribute('aria-hidden', 'false');
}
function closeAbout() { about.setAttribute('aria-hidden', 'true'); }
function toggleAbout() {
  if (about.getAttribute('aria-hidden') === 'false') closeAbout();
  else openAbout();
}

el('about-open').addEventListener('click', toggleAbout);
el('about-close').addEventListener('click', closeAbout);
document.querySelectorAll('[data-about-close]').forEach((n) => n.addEventListener('click', closeAbout));

buildMinimap();

/* ---------------- deep links (#project-id) ---------------- */
function currentHashId() {
  try { return decodeURIComponent(location.hash.slice(1)); }
  catch (_) { return location.hash.slice(1); }
}
function flyToProjectById(id) {
  const p = projects.find((x) => x.id === id);
  if (!p) return false;
  overview.abort();
  corridor.teleportToProject(projects.indexOf(p));
  openPopup(p);
  return true;
}
function handleHash() {
  const id = currentHashId();
  if (!id) return;
  if (id === 'about') { openAbout(); return; }
  if (id === 'all') { setTimeout(() => overview.open(), 500); return; } // once the camera is placed
  flyToProjectById(id);
}
window.addEventListener('hashchange', () => {
  const id = currentHashId();
  if (!id) return;
  if (id === 'about') { openAbout(); return; }
  if (id === 'all') { setTimeout(() => overview.open(), 500); return; } // once the camera is placed
  flyToProjectById(id);
});
handleHash();

/* ---------------- opening sequence ---------------- */
// First visit: a line of light, the name, then the corridor lights up while the
// name docks into the header. Later visits only get the light wave. Any input
// skips it, and links straight to a project never see it. #intro replays it.
const intro = el('intro');
const introName = el('intro-name');
const introRole = el('intro-role');
let introState = 'off'; // 'off' | 'full' | 'short'
let introTimers = [];

function prepareIntro() {
  const hash = currentHashId();
  if (hash && hash !== 'intro') return;
  let seen = false;
  try { seen = localStorage.getItem('intro-seen') === '1'; } catch (_) { /* play it */ }
  introState = seen && hash !== 'intro' ? 'short' : 'full';
  corridor.prepareOpening();
  document.body.classList.add('is-intro');
  if (introState === 'full') intro.hidden = false;
}

function dockIntroName() {
  const title = el('brand-title');
  const from = introName.getBoundingClientRect();
  const to = title.getBoundingClientRect();
  const scale = parseFloat(getComputedStyle(title).fontSize) / parseFloat(getComputedStyle(introName).fontSize);
  introName.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale})`;
}

function playIntro() {
  if (introState === 'off') return;
  const at = (ms, fn) => introTimers.push(setTimeout(fn, ms));
  if (introState === 'short') {
    at(150, () => corridor.playOpening({ duration: 1.5, push: 4 }));
    at(700, endIntro);
    return;
  }
  introName.textContent = '\u00a0';
  introRole.textContent = '\u00a0';
  at(350, () => intro.classList.add('is-line'));
  at(850, () => scrambleText(introName, siteName(), 900));
  at(1350, () => scrambleText(introRole, el('brand-sub').textContent, 700));
  at(2650, () => {
    intro.classList.add('is-open');
    corridor.playOpening({ duration: 2.6, push: 7 });
    dockIntroName();
  });
  at(3700, endIntro);
}

function endIntro() {
  introTimers.forEach(clearTimeout);
  introTimers = [];
  introState = 'off';
  intro.hidden = true;
  document.body.classList.remove('is-intro');
  try { localStorage.setItem('intro-seen', '1'); } catch (_) { /* ignore */ }
}

['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((type) => {
  window.addEventListener(type, (e) => {
    if (introState !== 'full' || e.ctrlKey || e.metaKey) return;
    e.stopPropagation();
    corridor.endOpening();
    endIntro();
  }, { capture: true, passive: true });
});

prepareIntro();

let firstFrame = true;
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  overview.update(dt);
  corridor.tick(dt);
  updateSound();
  gsplat.update(dt);
  updateNearProject();
  updateMinimap();
  if (firstFrame) {
    firstFrame = false;
    window.__GRIDLOOP_READY__ = true;
    if (window.__gridloopTimer) clearTimeout(window.__gridloopTimer);
    boot.classList.add('is-done');
    playIntro();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
