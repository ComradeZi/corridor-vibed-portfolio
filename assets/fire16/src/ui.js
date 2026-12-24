import { FILTERS } from './post.js';

const SONG = '85Yf10LUjz4';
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

// YouTube's own player, kept visible as its terms ask. It refuses pages opened from disk, so those get a link instead.
export function music() {
  const button = el('music-toggle'), link = el('music-link'), card = el('music');
  const fail = () => { card.hidden = button.hidden = true; link.hidden = false; };
  if (!location.protocol.startsWith('http')) { fail(); return; }

  let player, playing = false;
  const first = (e) => { if (!el('ui').contains(e.target)) player?.playVideo?.(); };
  const settle = () => { removeEventListener('click', first); removeEventListener('keydown', first); };
  window.onYouTubeIframeAPIReady = () => {
    const made = new YT.Player('music-player', {
      width: 200, height: 200, videoId: SONG,
      playerVars: { autoplay: 1, loop: 1, playlist: SONG, playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => { player = made; button.disabled = false; made.playVideo(); },
        onStateChange: ({ data }) => {
          playing = data === YT.PlayerState.PLAYING || data === YT.PlayerState.BUFFERING;
          if (data === YT.PlayerState.PLAYING) settle();
          button.textContent = playing ? 'Pause music' : 'Play music';
        },
        onError: fail,
      },
    });
  };
  button.onclick = () => { settle(); if (playing) player.pauseVideo(); else player.playVideo(); };
  // Browsers hold sound back until the visitor does something, so the first click or key starts it.
  addEventListener('click', first);
  addEventListener('keydown', first);
  const api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  api.onerror = fail;
  document.head.append(api);
}
