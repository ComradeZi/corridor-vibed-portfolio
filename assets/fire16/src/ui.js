import { FILTERS } from './post.js';

const SONG = 'forever-is-tomorrow.m4a';
const el = (id) => document.getElementById(id);

// Buttons that open a small panel above the row, one at a time.
const panels = [];
function opener(button, panel) {
  const open = (yes) => {
    if (yes) for (const other of panels) if (other !== open) other(false);
    panel.hidden = !yes;
    button.setAttribute('aria-expanded', yes);
  };
  panels.push(open);
  button.addEventListener('click', () => open(panel.hidden));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { open(false); button.focus(); } });
}

export function filterPanel(post) {
  const panel = el('filters'), inputs = {};
  for (const [key, name] of FILTERS) {
    const label = document.createElement('label'), input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = post.on[key];
    input.onchange = () => { post.on[key] = input.checked; };
    label.append(input, name);
    panel.append(label);
    inputs[key] = input;
  }
  opener(el('filters-toggle'), panel);
  let kept = null;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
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

// Plays the song, and returns a reader that hands its live samples to the wave.
export function music() {
  const song = el('song'), button = el('music-toggle'), key = soundSwitch();
  const allowed = () => { try { return !key || localStorage.getItem(key) !== '0'; } catch { return true; } };
  let wanted = allowed();

  // The song passes through Web Audio, for the wave and because iPhones ignore an element's own volume. It is only wired in
  // once the context runs, as a held-back context would silence it. Pages opened from disk can't be wired at all.
  const Ctx = location.protocol.startsWith('http') && (window.AudioContext || window.webkitAudioContext);
  let ctx = null, gain = null, ears = null;
  const awake = () => !Ctx || ctx?.state === 'running';
  const wake = () => {
    if (!Ctx) return;
    if (!ctx) { ctx = new Ctx(); ctx.onstatechange = wire; }
    if (ctx.state === 'running') wire(); else ctx.resume().catch(() => {});
  };
  const wire = () => {
    if (ctx.state !== 'running') return;
    if (!song.paused) listen(false);
    if (gain) return;
    gain = ctx.createGain(); ears = ctx.createAnalyser();
    ears.fftSize = 2048;
    ctx.createMediaElementSource(song).connect(ears).connect(gain).connect(ctx.destination);
    setVolume();
  };

  const slider = el('volume-slider'), speaker = el('volume-toggle');
  const setVolume = () => {
    const v = slider.value / 100, loud = v * v; // squared, as ears hear it
    if (gain) { song.volume = 1; gain.gain.setTargetAtTime(loud, ctx.currentTime, 0.015); } else song.volume = loud;
    el('volume-value').textContent = slider.value + '%';
    speaker.dataset.level = v === 0 ? 0 : v < 0.5 ? 1 : 2;
  };
  try { slider.value = localStorage.getItem('fire16-volume') ?? 100; } catch { /* full */ }
  slider.oninput = () => { setVolume(); try { localStorage.setItem('fire16-volume', slider.value); } catch { /* this visit only */ } };
  setVolume();
  opener(speaker, el('volume'));

  // Browsers may hold sound back until the visitor does something, so the first click or key anywhere on the page starts it.
  const places = [window];
  try { if (window.parent !== window && window.parent.document) places.push(window.parent); } catch { /* another site's page */ }
  const first = (e) => { if (wanted && allowed() && !e.target.closest?.('#ui, a')) play(); };
  const listen = (yes) => { for (const place of places) for (const n of ['click', 'keydown']) place[yes ? 'addEventListener' : 'removeEventListener'](n, first); };
  const play = () => { wake(); return song.play().then(() => listen(!awake()), () => { if (wanted) listen(true); }); };
  addEventListener('pagehide', () => listen(false));

  // The page around the animation hushes its own music while the song plays. It listens for the mirror room's message.
  const tell = (on) => { if (window.parent !== window) window.parent.postMessage({ mirrorRoom: 'sound', on }, location.origin === 'null' ? '*' : location.origin); };
  song.onplay = () => { button.textContent = 'Pause music'; tell(true); };
  song.onpause = () => { if (document.hidden) return; button.textContent = 'Play music'; tell(false); };
  song.onerror = () => { button.hidden = speaker.hidden = el('volume').hidden = true; listen(false); tell(false); };

  button.onclick = () => { wanted = song.paused; if (wanted) play(); else { listen(false); song.pause(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) song.pause(); else if (wanted) play(); });
  let muted = !wanted;
  addEventListener('storage', (e) => {
    if (!key || e.key !== key) return;
    if (e.newValue === '0') { muted = wanted; wanted = false; listen(false); song.pause(); } else if (muted) { muted = false; wanted = true; play(); }
  });

  // Safari only streams from servers that can send part of a file, and the site's can't, so the song is fetched whole.
  (async () => {
    try {
      const res = await fetch(SONG);
      if (!res.ok) throw new Error(res.status);
      song.src = URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: 'audio/mp4' }));
    } catch { song.src = SONG; } // pages opened from disk can't fetch
    button.disabled = false;
    if (wanted && !document.hidden) play();
  })();

  return { read(data) { if (!ears || song.paused || !awake()) return false; ears.getFloatTimeDomainData(data); return true; } };
}
