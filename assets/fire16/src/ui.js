import { FILTERS } from './post.js';

const SONG = 'forever-is-tomorrow.m4a';
const el = (id) => document.getElementById(id);

export function filterPanel(post) {
  const panel = el('filters'), button = el('filters-toggle'), inputs = {};
  for (const [key, name] of FILTERS) {
    const label = document.createElement('label'), input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = post.on[key];
    input.onchange = () => { post.on[key] = input.checked; };
    label.append(input, name);
    panel.append(label);
    inputs[key] = input;
  }
  const open = (yes) => { panel.hidden = !yes; button.setAttribute('aria-expanded', yes); };
  button.onclick = () => open(panel.hidden);
  let kept = null;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && !panel.hidden) { open(false); button.focus(); }
    // F flips the whole set off and back on, to compare.
    if (e.key.toLowerCase() === 'f') {
      const any = Object.values(post.on).some(Boolean), next = any ? {} : kept;
      if (any) kept = { ...post.on };
      for (const k in inputs) inputs[k].checked = post.on[k] = !!next?.[k];
    }
  });
}

// Each version of the site remembers its own sound switch.
const SWITCHES = { console: 'console-music', street: 'street-sound', gadget: 'gadget-sound', signal: '' };
function soundSwitch() {
  if (window.parent === window) return '';
  try { return SWITCHES[window.parent.location.pathname.split('/').find((part) => part in SWITCHES)] ?? 'gridloop-sound'; } catch { return ''; }
}

export async function music() {
  const song = el('song'), button = el('music-toggle'), key = soundSwitch();
  const allowed = () => { try { return !key || localStorage.getItem(key) !== '0'; } catch { return true; } };
  let wanted = allowed();

  // Browsers may hold sound back until the visitor does something, so the first click or key anywhere on the page starts it.
  const places = [window];
  try { if (window.parent !== window && window.parent.document) places.push(window.parent); } catch { /* another site's page */ }
  const first = (e) => { if (wanted && allowed() && !e.target.closest?.('#ui, a')) play(); };
  const listen = (yes) => { for (const place of places) for (const n of ['click', 'keydown']) place[yes ? 'addEventListener' : 'removeEventListener'](n, first); };
  const play = () => song.play().then(() => listen(false), () => { if (wanted) listen(true); });
  addEventListener('pagehide', () => listen(false));

  // The page around the animation hushes its own music while the song plays. It listens for the mirror room's message.
  const tell = (on) => { if (window.parent !== window) window.parent.postMessage({ mirrorRoom: 'sound', on }, location.origin === 'null' ? '*' : location.origin); };
  song.onplay = () => { button.textContent = 'Pause music'; tell(true); };
  song.onpause = () => { if (document.hidden) return; button.textContent = 'Play music'; tell(false); };
  song.onerror = () => { button.hidden = true; listen(false); tell(false); };

  button.onclick = () => { wanted = song.paused; if (wanted) play(); else { listen(false); song.pause(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) song.pause(); else if (wanted) play(); });
  let muted = !wanted;
  addEventListener('storage', (e) => {
    if (!key || e.key !== key) return;
    if (e.newValue === '0') { muted = wanted; wanted = false; listen(false); song.pause(); } else if (muted) { muted = false; wanted = true; play(); }
  });

  // Safari only streams from servers that can send part of a file, and the site's can't, so the song is fetched whole.
  try {
    const res = await fetch(SONG);
    if (!res.ok) throw new Error(res.status);
    song.src = URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: 'audio/mp4' }));
  } catch { song.src = SONG; } // pages opened from disk can't fetch
  button.disabled = false;
  if (wanted && !document.hidden) play();
}
