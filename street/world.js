/* =============================================================================
   The street: one low-resolution canvas, drawn pixel by pixel and scaled up by
   a whole number. x runs along the street, heights are measured up from the
   pavement. The evening passes as you walk: dusk at the start, dawn at the pier.
   ========================================================================== */

import { shopFor } from './shops.js';

const M = 26;        // spare room either side of a building, for hanging signs
const BH = 330;      // height of a building's canvas
const SHOP_W = 132;
const ALLEY = 62;
const HOME_W = 176;
const FLOOR = 28;
const FRONT = 78;    // height of a shopfront including its sign
const TRAM_TOP = 50;

/* ------------------------------ small tools ------------------------------ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const css = (c) => 'rgb(' + c.map(Math.round).join(',') + ')';
const mix = (a, b, t) => css(rgb(a).map((v, i) => lerp(v, rgb(b)[i], t)));

export function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function pen(ctx) {
  const p = {
    ctx,
    signs: [],
    r(col, x, y, w = 1, h = 1) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
    disc(col, cx, cy, rad) {
      for (let y = -Math.floor(rad); y <= rad; y++) {
        const half = Math.floor(Math.sqrt(rad * rad - y * y) + 0.3);
        p.r(col, cx - half, cy + y, half * 2 + 1, 1);
      }
    },
    line(col, x0, y0, x1, y1, w = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= n; i++) p.r(col, lerp(x0, x1, i / n), lerp(y0, y1, i / n), w, w);
    },
    map(rows, colours, x, y, flip) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const col = colours[row[flip ? row.length - 1 - i : i]];
          if (col) p.r(col, x + i, y + j);
        }
      });
    },
    text(str, x, y, col, size = 8, face = 'Silkscreen', align = 0) {
      const s = lettering(str, col, size, face);
      ctx.drawImage(s, Math.round(x - s.width * align), Math.round(y));
      return s.width;
    },
  };
  return p;
}

// type rendered once, then snapped to hard pixels and trimmed
const letters = new Map();
function lettering(str, col, size, face) {
  const key = [str, col, size, face].join('|');
  if (letters.has(key)) return letters.get(key);
  // drawn four times too big, then read back from the middle of each pixel
  const Z = 4, w = size * (str.length + 1), h = size * 2;
  const big = sheet(w * Z, h * Z), g = big.getContext('2d', { willReadFrequently: true });
  g.font = size * Z + 'px "' + face + '"';
  let at = 2 * Z;
  for (const ch of str) { g.fillText(ch, at, Math.round(size * 1.3) * Z); at += Math.round(g.measureText(ch).width / Z) * Z; }
  const d = g.getImageData(0, 0, w * Z, h * Z).data;
  const dots = [];
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[((y * Z + 2) * w * Z + x * Z + 2) * 4 + 3] < 128) continue;
    dots.push([x, y]);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const out = sheet(Math.max(1, x1 - x0 + 1), Math.max(1, y1 - y0 + 1)), o = out.getContext('2d');
  o.fillStyle = col;
  dots.forEach(([x, y]) => o.fillRect(x - x0, y - y0, 1, 1));
  letters.set(key, out);
  return out;
}

/* ------------------------------ time of day ------------------------------ */
const SKY = [
  [0.0, ['#1d2650', '#33386c', '#604b80', '#a8597d', '#ee7a67', '#ffb36b', '#ffe0a0']],
  [0.3, ['#060a20', '#0a1031', '#111a47', '#1b255e', '#2c3176', '#473c86', '#6a4b8d']],
  [0.84, ['#060a20', '#0a1031', '#101a48', '#1a2763', '#273a7d', '#3b4f91', '#5a68a0']],
  [1.0, ['#4d74b4', '#6f98cb', '#9dbfdc', '#cfdadd', '#ffd9bd', '#ffc093', '#ffe0a0']],
];
const AMBIENT = [[0, '#e9bfc6'], [0.3, '#6f78b8'], [0.84, '#6f7fc0'], [1, '#fff0dd']];
const LAMPS = [[0, 0.85], [0.25, 1], [0.86, 1], [1, 0.45]];

function between(stops, t) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [a, b] = [stops[i], stops[i + 1]];
  return [a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)];
}

/* -------------------------------- people --------------------------------- */
const HEAD = [
  '..hhhh....',
  '.hhhhhh...',
  '.hhhhhhh..',
  '.hhsssh...',
  '.hsssks...',
  '.ssssss...',
  '..ssss....',
];
const BODY = [
  '.ptttt....',
  'pptttttt..',
  'pptttttt..',
  'pptttttt..',
  'ppttttss..',
  '.pttttt...',
  '..tttt....',
];
const ARMS_UP = BODY.map((row, i) => (i < 2 ? row.slice(0, 7) + (i ? 'ts.' : 's..') : row.replace('ss', 'tt')));
const LEGS = {
  idle: ['..jjjj....', '..jjjj....', '..j..j....', '..j..j....', '..j..j....', '..ff.ff...'],
  run0: ['..jjjj....', '..jjjjj...', '.jj...jj..', '.j.....j..', 'jj.....ff.', 'f.........'],
  run1: ['..jjjj....', '..jjjj....', '..jjjj....', '...jj.....', '..jj......', '..ffff....'],
  run2: ['..jjjj....', '..jjjjj...', '..jj..jj..', '.jj....j..', '.j.....ff.', 'ff........'],
  run3: ['..jjjj....', '..jjjj....', '..jjjj....', '..jjj.....', '...jj.....', '...fff....'],
  jump: ['..jjjj....', '..jjjjj...', '.jj..jj...', 'jj...ff...', 'f.........', '..........'],
};
const YOU = { h: '#1a1b2c', s: '#f2c19a', k: '#1a1b2c', t: '#ff5a4d', p: '#ffd84d', j: '#2c4a8f', f: '#ffffff' };
const CROWD = [
  { h: '#3a2418', s: '#e8b48c', k: '#1a1b2c', t: '#3fae8d', p: null, j: '#4a4f6d', f: '#e8e8e8' },
  { h: '#d9d9e2', s: '#eebd9a', k: '#1a1b2c', t: '#8a66c9', p: null, j: '#3b3552', f: '#2a2a35' },
  { h: '#15151f', s: '#c98f66', k: '#15151f', t: '#f2f2ee', p: '#2f7fe0', j: '#23273f', f: '#ff5a4d' },
  { h: '#7a2f2f', s: '#f4cba8', k: '#1a1b2c', t: '#f0b437', p: null, j: '#56607f', f: '#ffffff' },
];

function person(p, x, feet, look, pose, flip, up) {
  const bob = pose === 'run1' || pose === 'run3' ? 1 : 0;
  const top = feet - 20 + bob;
  p.map(HEAD, look, x - 5, top, flip);
  p.map(up ? ARMS_UP : BODY, look, x - 5, top + 7, flip);
  p.map(LEGS[pose], look, x - 5, feet - 6, flip);
}

// the visitor's character on its own, for the About page
export function portrait() {
  const c = sheet(12, 21), p = pen(c.getContext('2d'));
  let n = 0;
  const step = () => { p.ctx.clearRect(0, 0, 12, 21); person(p, 6, 21, YOU, 'idle', false, n++ % 8 < 4 ? n % 2 : 1); };
  step();
  const timer = setInterval(() => { if (c.isConnected || n < 3) step(); else clearInterval(timer); }, 170);
  return c;
}

const CAT_SIT = ['..........', '......c.c.', '......ccc.', '......ckc.', '...ccccc..', '..cccccc..', 'c.cccccc..', '.cccc.cc..'];
const CAT_RUN = [
  ['..........', '.......c.c', 'c......ccc', '.c.....ckc', '..ccccccc.', '..cccccc..', '.c.c..c.c.', 'c...c.c..c'],
  ['..........', '.......c.c', '.......ccc', 'cc.....ckc', '..ccccccc.', '..cccccc..', '..cc..cc..', '..c...c...'],
];

/* ------------------------------- buildings ------------------------------- */
// p draws the unlit building, g everything that glows at night. y = 0 is the
// pavement and heights are negative.
function floors(p, g, x, w, n, wall, seed, y0 = 0) {
  const dark = mix(wall, '#10142c', 0.35), light = mix(wall, '#ffffff', 0.22);
  const cols = Math.floor((w - 8) / 24);
  const gap = (w - cols * 15) / (cols + 1);
  for (let i = 0; i < n; i++) {
    const y = y0 - (i + 1) * FLOOR;
    p.r(wall, x, y, w, FLOOR);
    p.r(dark, x, y + FLOOR - 3, w, 3);
    p.r(light, x, y + FLOOR - 4, w, 1);
    for (let k = 0; k < cols; k++) {
      const wx = Math.round(x + gap + k * (15 + gap)), wy = y + 6, s = seed * 31 + i * 7 + k * 3;
      p.r(dark, wx - 1, wy - 1, 17, 16);
      p.r('#27305a', wx, wy, 15, 14);
      if (rnd(s) > 0.42) {
        const lamp = ['#ffd98a', '#ffc46b', '#bfe6ff', '#ffe9b8'][Math.floor(rnd(s + 1) * 4)];
        g.r(lamp, wx, wy, 15, 14);
        g.r(mix(lamp, '#7a4a3a', 0.35), wx, wy, 15, 3);
        if (rnd(s + 2) > 0.6) g.r(mix(lamp, '#3a2a40', 0.6), wx + 3 + rnd(s + 3) * 6, wy + 6, 4, 8);
        g.r(dark, wx + 7, wy, 1, 14);
      }
      p.r(dark, wx + 7, wy, 1, 14);
      if (rnd(s + 4) > 0.55) { // air conditioner
        p.r('#c9ced6', wx + 2, wy + 13, 11, 7);
        p.r('#8a909c', wx + 4, wy + 15, 6, 4);
      } else if (rnd(s + 5) > 0.7) { // washing on a pole
        p.r('#8a909c', wx - 1, wy + 14, 18, 1);
        ['#ff7d6b', '#ffffff', '#7cc4ff', '#ffd84d'].forEach((c, q) => { if (rnd(s + q * 9) > 0.35) p.r(c, wx + q * 4, wy + 15, 3, 4 + rnd(s + q) * 3); });
      }
    }
  }
  const top = y0 - n * FLOOR;
  p.r(dark, x - 1, top - 5, w + 2, 5);
  p.r(light, x - 1, top - 5, w + 2, 1);
  if (rnd(seed) > 0.4) { // water tank
    const tx = x + 8 + rnd(seed + 1) * (w - 34);
    p.r('#59607c', tx, top - 19, 16, 11);
    p.r('#737a97', tx, top - 19, 16, 2);
    p.r('#3b4160', tx + 1, top - 8, 2, 3);
    p.r('#3b4160', tx + 13, top - 8, 2, 3);
  }
  if (rnd(seed + 2) > 0.3) {
    const ax = x + w - 12;
    p.r('#3b4160', ax, top - 24, 1, 19);
    p.r('#3b4160', ax - 4, top - 22, 9, 1);
    p.r('#3b4160', ax - 3, top - 18, 7, 1);
  }
  return top - 5;
}

// a sign sticking out over the pavement, with upright characters
function hanging(p, g, x, bottom, chars, col) { p.signs.push([x, bottom, chars, col]); }
function hangingSign(p, x, bottom, chars, col) {
  const g = p, box = '#141a35';
  const h = chars.length * 18 + 5;
  p.r('#3b4160', x - 6, bottom - h + 4, 8, 1);
  p.r('#3b4160', x - 6, bottom - 6, 8, 1);
  g.r(box, x, bottom - h, 21, h);
  g.r(col, x, bottom - h, 21, 1); g.r(col, x, bottom - 1, 21, 1);
  g.r(col, x, bottom - h, 1, h); g.r(col, x + 20, bottom - h, 1, h);
  [...chars].forEach((ch, i) => g.text(ch, x + 11, bottom - h + 4 + i * 18, col, 16, 'DotGothic16', 0.5));
}

function awning(p, s, x, w, y) {
  for (let i = 0; i < w; i += 8) {
    const c = (i / 8) % 2 ? s.b : s.a, n = Math.min(8, w - i);
    p.r(c, x + i, y, n, 7);
    p.r(mix(c, '#10142c', 0.25), x + i, y + 7, n, 2);
    if (n > 4) p.r(c, x + i + 1, y + 9, n - 2, 1);
  }
  p.r(mix(s.a, '#ffffff', 0.5), x, y, w, 1);
}

function signband(p, g, s, x, w, y, h = 15) {
  p.r(s.trim, x, y, w, h);
  g.r(s.trim, x + 1, y + 1, w - 2, h - 2);
  g.text(s.sign, x + w / 2, y + 5, '#ffffff', 8, 'Silkscreen', 0.5);
}

// ground floor of an ordinary shop: window for the project's pictures, door
function front(p, g, s, w) {
  p.r(s.wall, 0, -FRONT, w, FRONT);
  p.r(mix(s.wall, '#ffffff', 0.25), 0, -FRONT, 1, FRONT);
  p.r(s.trim, 0, -6, w, 6);
  p.r(s.trim, 7, -52, 70, 48);
  g.r('#10142c', 10, -49, 64, 42);
  p.r(mix(s.trim, '#ffffff', 0.25), 7, -5, 70, 1);
  p.r(s.trim, 88, -46, 32, 46);
  g.r('#ffd98a', 91, -43, 26, 43);
  g.r('#fff0c4', 91, -43, 26, 5);
  g.r(mix(s.wall, '#ffd98a', 0.45), 94, -26, 8, 10);
  g.r(mix(s.trim, '#ffd98a', 0.4), 107, -20, 8, 20);
  g.r(s.trim, 103, -43, 2, 43);
  p.r('#ffffff', 101, -22, 1, 5);
  p.r('#ffffff', 106, -22, 1, 5);
  awning(p, s, -2, w + 4, -FRONT + 15);
  signband(p, g, s, 0, w, -FRONT);
}
const WINDOW = { x: 10, y: -49 };

const BUILD = {
  plain: {
    draw(p, g, s, w, seed, extra) { front(p, g, s, w); return floors(p, g, 0, w, 2 + extra, s.wall, seed, -FRONT); },
  },

  flowers: {
    draw(p, g, s, w, seed, extra) {
      front(p, g, s, w);
      const top = floors(p, g, 0, w, 1 + extra, '#ffb3d0', seed, -FRONT);
      p.r('#ffffff', 0, top - 3, w, 3);
      return top - 3;
    },
    live(p, b, t) {
      const petals = ['#ff5a4d', '#ffd84d', '#4bb8ff', '#7ddc6b', '#b98cff', '#ff9d3c'];
      [[24, 15], [66, 22], [108, 15]].forEach(([x, r], i) => {
        const cy = b.top - r - 7 + Math.round(Math.sin(t * 2 + i * 2) * 1.4);
        p.r('#2ea06d', x, cy, 2, b.top - cy);
        for (let k = 0; k < 10; k++) {
          const a = t * (i % 2 ? -0.5 : 0.5) + (k * Math.PI) / 5;
          p.disc(petals[k % 6], x + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68, r * 0.3);
        }
        p.disc('#fff3b0', x, cy, r * 0.46);
        const q = Math.round(r * 0.17), blink = Math.sin(t * 1.3 + i * 5) > 0.97;
        p.r('#2a1430', x - q - 1, cy - 2, 2, blink ? 1 : 3);
        p.r('#2a1430', x + q, cy - 2, 2, blink ? 1 : 3);
        p.r('#e0324f', x - q, cy + 3, q * 2 + 1, 2); p.r('#e0324f', x - q - 1, cy + 2, 1, 1); p.r('#e0324f', x + q + 1, cy + 2, 1, 1); p.r('#e0324f', x - q + 1, cy + 5, q * 2 - 1, 1);
      });
    },
  },

  mech: {
    draw(p, g, s, w) {
      // a very large visitor, looking over the shop
      const P = '#6a45c9', D = '#43298c', G = '#8dff4a', K = '#1d1440';
      p.r(D, 4, -128, 30, 56); p.r(D, 98, -128, 30, 56);
      p.r(P, 8, -144, 22, 62); p.r(P, 102, -144, 22, 62);
      p.r(G, 8, -112, 22, 3); p.r(G, 102, -112, 22, 3);
      p.r(K, 36, -110, 60, 40); p.r(P, 42, -104, 48, 32); p.r('#ff8b2e', 60, -96, 12, 12);
      p.r(K, 54, -122, 24, 16);
      p.r(P, 46, -160, 40, 34); p.r(D, 46, -138, 40, 6);
      p.r(P, 52, -128, 28, 8); p.r(D, 56, -120, 20, 4);
      p.r(K, 48, -149, 36, 7);
      p.r(P, 63, -168, 6, 10); p.r(P, 64, -184, 4, 16); p.r(P, 65, -196, 2, 12);
      p.r(G, 46, -132, 8, 2); p.r(G, 78, -132, 8, 2); p.r(G, 60, -156, 12, 2);
      g.r('#fff27a', 51, -147, 10, 3); g.r('#fff27a', 71, -147, 10, 3);
      front(p, g, s, w);
      for (let i = -8; i < w; i += 12) for (let k = 0; k < 7; k++) p.r((i / 12) % 1 === 0 ? '#ffd21f' : '#1a1433', clamp(i + k + 8, 0, w - 5), -FRONT - 1 - k, 5, 1);
      return -196;
    },
    live(p, b, t) {
      const on = Math.sin(t * 2.4) > -0.2;
      p.r(on ? '#ff4632' : '#5a1420', 9, -150, 3, 3);
      p.r(on ? '#5a1420' : '#ff4632', 120, -150, 3, 3);
      const x = 51 + Math.round((Math.sin(t * 0.7) + 1) * 3);
      p.r('#ffffff', x, -147, 3, 3); p.r('#ffffff', x + 20, -147, 3, 3);
    },
  },

  ship: {
    draw(p, g, s, w) {
      front(p, g, s, w);
      for (let i = 0; i < 48; i++) { // domed hull
        const inset = Math.round(62 - Math.sqrt(Math.max(0, 62 * 62 - (i * 1.28) ** 2)));
        p.r(i % 12 === 0 ? s.trim : s.wall, inset, -FRONT - 1 - i, w - inset * 2, 1);
        p.r('#b4bdcc', inset, -FRONT - 1 - i, 2, 1);
      }
      for (let i = 0; i < 16; i++) p.r(i % 2 ? '#6f7a90' : '#a3adbd', 8 + rnd(i) * 108, -84 - rnd(i + 20) * 24, 3 + rnd(i + 40) * 7, 2);
      p.disc(s.trim, 66, -104, 19);
      p.r('#6f7a90', 110, -140, 2, 30); p.r('#6f7a90', 102, -141, 18, 3); p.disc('#a3adbd', 111, -146, 5);
      g.r('#ff6a4d', 111, -153, 1, 2);
      return -150;
    },
    live(p, b, t) {
      p.disc('#050a22', 66, -104, 16);
      for (let i = 0; i < 26; i++) { // jump to light speed
        const a = rnd(i) * 6.283, q = (rnd(i + 50) + t * 0.55) % 1, r0 = q * q * 15.5, r1 = Math.min(15.5, r0 + 1 + q * 5);
        p.line(q > 0.55 ? '#ffffff' : '#7fb0ff', 66 + Math.cos(a) * r0, -104 + Math.sin(a) * r0, 66 + Math.cos(a) * r1, -104 + Math.sin(a) * r1);
      }
      for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; p.line('#3a4358', 66 - Math.cos(a) * 16, -104 - Math.sin(a) * 16, 66 + Math.cos(a) * 16, -104 + Math.sin(a) * 16); }
    },
  },

  disco: {
    draw(p, g, s, w) {
      front(p, g, s, w);
      for (let x = 2; x < w; x += 10) p.r('#c4cdd8', x, -FRONT - 6, 6, 6);
      p.r('#8a95a3', 0, -FRONT - 7, w, 1);
      p.r('#8a95a3', 26, -170, 2, 90); p.r('#8a95a3', 104, -170, 2, 90); p.r('#8a95a3', 26, -170, 80, 2);
      for (let y = -166; y < -90; y += 12) { p.line('#8a95a3', 22, y, 32, y + 10); p.line('#8a95a3', 100, y, 110, y + 10); }
      p.r('#59616d', 65, -168, 2, 22);
      return -172;
    },
    live(p, b, t) {
      const R = 25, cy = -120;
      for (let y = -R; y <= R; y += 4) {
        const half = Math.sqrt(Math.max(0, R * R - y * y));
        for (let i = 0; i < 16; i++) { // mirror tiles going round
          const a = ((i / 16 + t * 0.07) % 1) * Math.PI, x = 66 - Math.cos(a) * half, tw = Math.max(1, Math.sin(a) * half * 0.19 - 0.6);
          const v = rnd(i * 13 + y * 7 + Math.floor(t * 3 + i * 0.37));
          p.r(v > 0.86 ? '#ffffff' : v > 0.6 ? '#ffd9a0' : v > 0.35 ? '#aebbd0' : '#5f6c86', x - tw / 2, cy + y, tw, 3);
        }
      }
      for (let i = 0; i < 9; i++) { // LED arch over the door
        const on = (Math.floor(t * 9) - i + 90) % 9 < 4;
        const c = on ? '#ffffff' : '#7f8ba0';
        p.r(c, 86, -4 - i * 5, 2, 4); p.r(c, 120, -4 - i * 5, 2, 4);
        if (i < 8) p.r(c, 88 + i * 4, -48, 3, 2);
      }
    },
    street(p, x, gy, t, W) { // reflected light sweeping over everything
      const cols = ['#ffffff', '#ffd9a0', '#ff9ecb', '#9fd6ff'];
      for (let i = 0; i < 24; i++) {
        const a = (rnd(i) + t * 0.035 * (i % 2 ? 1 : -1) + 10) % 1;
        const sx = x + 66 + (a - 0.5) * 360, sy = gy - 8 - rnd(i + 30) * 150;
        if (sx < 0 || sx > W) continue;
        p.ctx.globalAlpha = 0.4;
        p.r(cols[i % 4], sx, sy, 4, 2); p.r(cols[i % 4], sx + 1, sy - 1, 2, 4);
      }
      p.ctx.globalAlpha = 1;
    },
  },

  cube: {
    draw(p, g, s, w) {
      front(p, g, s, w);
      p.r(s.trim, 14, -FRONT - 6, 104, 6);
      p.r('#3d4473', 10, -186, 112, 102); p.r('#5a63a0', 10, -186, 112, 2); p.r('#5a63a0', 10, -186, 2, 102);
      p.r('#12152c', 15, -181, 102, 92);
      return -186;
    },
    live(p, b, t) { // the mirrored room: squares inside squares
      const cols = ['#ff5a4d', '#ffd84d', '#4bb8ff', '#8dff9a', '#d06bff'];
      const beat = t * 0.42, step = Math.floor(beat), f = beat - step;
      p.r('#0b0d1e', 16, -180, 100, 90);
      for (let i = 7; i >= 0; i--) {
        const k = 1 / (1 + (i + 1 - f) * 0.75) / 0.62;
        if (k > 1) continue;
        const hw = 50 * k, hh = 45 * k, c = cols[(step + i) % 5];
        const cx = 66 + Math.sin(t * 0.8) * 12 * (1 - k), cy = -135 + Math.cos(t * 0.6) * 9 * (1 - k), q = Math.max(1, Math.round(k * 4));
        p.r(c, cx - hw, cy - hh, hw * 2, q); p.r(c, cx - hw, cy + hh - q, hw * 2, q);
        p.r(c, cx - hw, cy - hh, q, hh * 2); p.r(c, cx + hw - q, cy - hh, q, hh * 2);
      }
    },
  },

  truck: {
    platform: { y: 80, x0: 6, x1: 98 },
    draw(p, g, s, w, seed) {
      // a little park behind the truck
      [[8, 44], [44, 56], [92, 60], [128, 42]].forEach(([x, h], i) => {
        p.r('#5a4038', x, -h, 4, h);
        p.disc('#2c7a58', x + 2, -h - 12, 20); p.disc('#3f9c6c', x - 3, -h - 17, 13); p.disc('#5cbb80', x - 6, -h - 21, 6);
        if (i % 2) p.disc('#3f9c6c', x + 12, -h - 8, 9);
      });
      p.r('#6d5b63', -8, -26, w + 16, 26);
      for (let y = -26; y < 0; y += 5) for (let x = -8 + (y % 2 ? 0 : 6); x < w + 4; x += 12) p.r('#8a7680', x, y, 11, 4);
      // the truck
      p.r(s.wall, 4, -78, 96, 66); p.r('#ffffff', 4, -78, 96, 3); p.r(s.b, 4, -20, 124, 8);
      p.r(s.wall, 100, -58, 26, 46); p.r('#ffffff', 100, -58, 20, 2);
      g.r('#9fdcff', 106, -54, 18, 18); g.r('#e4f7ff', 108, -52, 4, 14); p.r(s.trim, 112, -34, 1, 14);
      g.r('#fff3b0', 124, -27, 4, 5);
      p.r(s.trim, 7, -61, 70, 46); g.r('#10142c', 10, -58, 64, 42);
      awning(p, s, 2, 80, -70);
      p.r('#c9ced6', 4, -14, 76, 2);
      [24, 106].forEach((x) => { p.disc('#1d2030', x, -8, 9); p.disc('#c9ced6', x, -8, 4); p.r('#1d2030', x, -8, 1, 1); });
      p.r(s.trim, 28, -92, 44, 14); g.r(s.trim, 29, -91, 42, 12); g.text(s.sign, 50, -87, '#ffffff', 8, 'Silkscreen', 0.5);
      p.r('#8a909c', 88, -86, 6, 8);
      return -106;
    },
    window: { x: 10, y: -58 },
    live(p, b, t) {
      for (let i = 0; i < 6; i++) { // steam
        const q = (t * 0.4 + i / 6) % 1;
        p.ctx.globalAlpha = 0.75 * (1 - q);
        p.disc('#ffffff', 91 + Math.sin(q * 6 + i) * 4, -88 - q * 34, 1 + q * 4);
      }
      p.ctx.globalAlpha = 1;
      for (let i = 0; i < 12; i++) p.r(['#ff5a4d', '#ffd84d', '#7ddc6b'][(i + Math.floor(t * 2)) % 3], -4 + i * 12.5, -112 + Math.abs(i - 5.5) * -1.6 + 9, 3, 3);
      for (let x = -4; x < 136; x += 2) p.r('#3b4160', x, -104 - Math.abs((x + 4) / 12.5 - 5.5) * 1.6, 2, 1);
    },
  },

  moon: {
    draw(p, g, s, w) {
      front(p, g, s, w);
      const top = floors(p, g, 0, w, 1, s.wall, 5, -FRONT);
      for (let i = 0; i < 16; i++) { // glazed roof with lifted eaves
        const wide = w + 24 - i * 5;
        p.r(i % 3 === 0 ? '#0b5c44' : '#169068', (w - wide) / 2, top - i, wide, 1);
      }
      [-1, 1].forEach((d) => { const x = d < 0 ? -14 : w + 8; p.r('#169068', x, top - 5, 6, 3); p.r('#ffd46b', x + (d < 0 ? -2 : 4), top - 9, 3, 5); });
      p.r('#ffd46b', 36, top - 18, 60, 2);
      return top - 18;
    },
    live(p, b, t) {
      const y = b.top; // mooncake, and the rabbit that jumps over it
      p.r('#a3561c', 52, y - 13, 30, 13); p.r('#d98634', 54, y - 15, 26, 13); p.r('#f0ab57', 56, y - 14, 22, 3); p.r('#a3561c', 62, y - 9, 10, 1); p.r('#a3561c', 66, y - 11, 1, 6);
      const q = (t * 0.45) % 2, go = q % 1, back = q >= 1;
      const x = back ? lerp(96, 30, smooth(0.35, 0.95, go)) : lerp(30, 96, smooth(0.35, 0.95, go));
      const up = Math.sin(smooth(0.35, 0.95, go) * Math.PI) * 26;
      const bunny = ['.w..w....', '.w..w....', '.wp.wp...', '.wwwww...', 'wwwkwww..', 'wwwwwwp..', '.wwwwwww.', '.wwwwwwww', '..wwwwwww', '..ww..ww.'];
      p.map(bunny, { w: '#ffffff', p: '#ff9ecb', k: '#2a1430' }, x - 4, y - 10 - up, !back);
      for (let i = 0; i < 4; i++) { // lanterns
        const lx = 12 + i * 36 + Math.sin(t * 1.4 + i) * 1.5, ly = -FRONT - 29;
        p.r('#3b1a22', lx + 3, ly - 3, 1, 3); p.r('#ff4b3a', lx, ly, 7, 7); p.r('#ff8a5c', lx + 2, ly, 2, 7); p.r('#ffd46b', lx + 1, ly - 1, 5, 1); p.r('#ffd46b', lx + 1, ly + 7, 5, 1); p.r('#ffd46b', lx + 3, ly + 8, 1, 3);
      }
    },
  },

  posters: {
    draw(p, g, s, w, seed, extra) {
      front(p, g, s, w);
      const top = floors(p, g, 0, w, 2 + extra, '#2aa79b', seed, -FRONT);
      [['#f0503c', '#ffffff'], ['#1d2c6b', '#ffd84d'], ['#ffd84d', '#111111'], ['#7a2fb0', '#66f0ff']].forEach(([a, b], i) => { // fly-posting
        const x = 80 + (i % 2) * 24, y = -FRONT - 54 + Math.floor(i / 2) * 27;
        p.r(a, x, y, 20, 24); p.r(b, x + 3, y + 3, 14, 3); p.disc(b, x + 10, y + 13, 5); p.r(b, x + 3, y + 20, 9, 1);
      });
      hanging(p, g, w - 1, -FRONT - 6, '冰室', '#8dfff0');
      return top;
    },
    live(p, b, t) { // neon fork with twirling pasta
      const x = 40, y = -FRONT - 14, on = rnd(Math.floor(t * 5)) > 0.07;
      const c = on ? '#ff6f91' : '#5a2438', d = on ? '#ffe066' : '#5a4a20';
      p.r('#12302f', x - 20, y - 40, 42, 48);
      p.r(c, x, y - 18, 2, 22); [-6, 0, 6].forEach((k) => p.r(c, x + k, y - 36, 2, 12)); p.r(c, x - 6, y - 24, 14, 2);
      for (let i = 0; i < 4; i++) { const s2 = Math.sin(t * 5 + i * 1.1) * 3; p.r(d, x - 9 + s2, y - 20 + i * 4, 19, 2); }
    },
  },

  swarm: {
    draw(p, g, s, w) {
      front(p, g, s, w);
      p.r('#e6f5ec', 0, -190, w, 112); p.r('#ffffff', 0, -190, w, 2); p.r('#9fcbb4', 0, -80, w, 2); p.r('#b9dcc9', w - 3, -188, 3, 108);
      p.r('#5a4038', -16, -40, 4, 40); p.disc('#4a9c6d', -14, -50, 13); p.disc('#7cc794', -18, -54, 7);
      return -190;
    },
    live(p, b, t) { // folded paper, moving like a school of fish
      const cols = ['#2b3a9c', '#f58a3c', '#2b3a9c', '#e8502e', '#1f9c8d'];
      const dart = [['cc...', '.ccc.', '..ccc', '.ccc.', 'cc...'], ['..c..', '.ccc.', '.ccc.', 'cc.cc', 'c...c']];
      for (let i = 0; i < 46; i++) {
        const q = (rnd(i) + t * (0.045 + rnd(i + 9) * 0.02)) % 1, a = q * 6.283;
        const spread = (rnd(i + 70) - 0.5) * 34;
        const x = 66 + Math.sin(a) * (62 + spread) , y = -138 + Math.sin(a * 2) * 34 + spread * 0.7 + Math.sin(t * 2 + i) * 1.5;
        const dx = Math.cos(a), dy = Math.cos(a * 2);
        const upright = Math.abs(dy) > Math.abs(dx) * 1.1;
        if (upright) { const m = dy < 0 ? dart[1] : [...dart[1]].reverse(); p.map(m, { c: cols[i % 5] }, x, y); } else p.map(dart[0], { c: cols[i % 5] }, x, y, dx < 0);
      }
    },
  },

  theatre: {
    draw(p, g, s, w) {
      front(p, g, s, w);
      p.r(s.wall, 12, -170, w - 24, 92); p.r(s.wall, 26, -184, w - 52, 14); p.r(s.trim, 26, -186, w - 52, 3); p.r(s.trim, 10, -172, w - 20, 3);
      for (let i = 0; i < 5; i++) { p.r(s.trim, 18 + i * 21, -166, 12, 60); p.r('#a8465a', 20 + i * 21, -164, 8, 56); }
      p.r('#12142e', 22, -148, w - 44, 38); g.r('#12142e', 23, -147, w - 46, 36);
      g.text('LIVE', 66, -142, '#ffcf57', 16, 'Silkscreen', 0.5);
      g.text('TONIGHT', 66, -122, '#ffffff', 8, 'Silkscreen', 0.5);
      p.r(s.trim, -6, -FRONT - 6, w + 12, 24); g.r('#fff3cf', -4, -FRONT - 3, w + 8, 18);
      g.text('NIGHT UNDER THE', 66, -FRONT, '#4a1524', 8, 'Silkscreen', 0.5); g.text('STARS', 66, -FRONT + 8, '#c42b1a', 8, 'Silkscreen', 0.5);
      return -186;
    },
    live(p, b, t) {
      for (let i = 0; i < 46; i++) { // chasing bulbs
        const on = (i + Math.floor(t * 8)) % 3 === 0, c = on ? '#fff6c9' : '#c9822e';
        if (i < 36) { p.r(c, -4 + i * 4, -FRONT - 5, 2, 2); p.r(c, -4 + i * 4, -FRONT + 15, 2, 2); }
        if (i < 22) { p.r(c, 23 + i * 4, -150, 2, 2); p.r(c, 23 + i * 4, -110, 2, 2); }
      }
    },
  },

  record: {
    draw(p, g, s, w, seed, extra) {
      front(p, g, s, w);
      const top = floors(p, g, 0, w, 1 + extra, '#454a60', seed, -FRONT);
      hanging(p, g, -20, -FRONT - 4, '唱片', '#7dffb0');
      return top;
    },
    live(p, b, t) {
      const x = 60, y = b.top - 28; // the record on the roof, on its rope
      p.r('#171923', x - 3, y + 20, 8, 10);
      p.disc('#0b0c12', x, y, 28); p.disc('#1d2029', x, y, 24); p.disc('#0b0c12', x, y, 20); p.disc('#1d2029', x, y, 16); p.disc('#0b0c12', x, y, 13);
      p.disc('#2ea06d', x, y, 9); p.disc('#e9edf5', x, y, 2);
      for (let k = 0; k < 2; k++) { const a = t * 1.8 + k * Math.PI; for (let r = 11; r < 27; r += 1) p.r(r % 4 < 2 ? '#8e97ad' : '#4a5064', x + Math.cos(a) * r, y + Math.sin(a) * r); p.r('#0b0c12', x + Math.cos(a) * 5, y + Math.sin(a) * 5, 2, 2); }
      let px = x + 26, py = y + 6;
      for (let i = 1; i < 70; i++) { // white rope looping down the wall
        const q = i / 69, nx = x + 26 + q * 34 + Math.sin(q * 15 + t * 0.8) * 8 * q, ny = y + 6 + q * (-FRONT - y - 10) + Math.cos(q * 15 + t * 0.8) * 7 * q;
        p.line(i % 3 ? '#e9edf5' : '#aab2c4', px, py, nx, ny, 2);
        px = nx; py = ny;
      }
    },
  },

  home: {
    draw(p, g, s, w) {
      // BARTON TING on the roof: the biggest sign on the street
      front(p, g, s, SHOP_W);
      p.r(s.wall, SHOP_W, -FRONT, w - SHOP_W, FRONT); p.r(s.trim, SHOP_W, -6, w - SHOP_W, 6);
      p.r(s.trim, SHOP_W, -FRONT, w - SHOP_W, 15); awning(p, s, SHOP_W + 4, w - SHOP_W - 2, -FRONT + 15);
      p.r('#ffffff', 142, -46, 24, 30); p.r(s.trim, 144, -44, 20, 26); p.r('#ffe066', 146, -41, 16, 9); p.r('#ffffff', 146, -30, 12, 1); p.r('#ffffff', 146, -27, 15, 1); p.r('#ffffff', 146, -24, 9, 1);
      const top = floors(p, g, 0, w, 1, s.wall, 3, -FRONT);
      for (let x = 12; x < w; x += 25) { p.r('#3b4160', x, top - 76, 2, 76); p.line('#3b4160', x, top, x + 24, top - 20); }
      p.r('#141a35', 2, top - 76, w - 4, 68);
      return top - 76;
    },
    live(p, b, t) {
      const y = b.top, on = t > 0.5 ? 1 : 0;
      const flick = (k) => on && (t > 1.6 || rnd(Math.floor(t * 18) + k) > 0.45);
      const put = (str, yy, col, k) => {
        p.text(str, 89, yy + 1, '#5a1a2c', 40, 'Jersey 10', 0.5);
        if (flick(k)) p.text(str, 88, yy, col, 40, 'Jersey 10', 0.5);
      };
      put('BARTON', y + 9, '#ff6a5c', 1);
      put('TING', y + 38, '#ffe066', 2);
      for (let i = 0; i < 43; i++) { const c = (i + Math.floor(t * 5)) % 4 ? '#3f8f9c' : '#a8f5ff'; p.r(c, 4 + i * 4, y + 2, 2, 1); p.r(c, 4 + i * 4, y + 65, 2, 1); }
    },
  },
};
export const HOME = { name: 'Barton Ting', sign: 'BARTON TING STUDIO', wall: '#f2b84b', trim: '#0b5c44', a: '#ffffff', b: '#0f7a5a' };

function filler(p, g, seed, extra) {
  const walls = ['#c98f6b', '#7f95b8', '#b9a3c9', '#8fb39a', '#d1b06a', '#b87878'];
  const words = ['藥房', '大牌檔', '茶餐廳', '麵粥', '夜市', '冰室'];
  const neon = ['#ff6f91', '#8dfff0', '#ffe066', '#7dffb0', '#ff9d5c', '#b6a6ff'];
  const wall = walls[seed % 6], w = 50;
  p.r(mix(wall, '#10142c', 0.3), 0, -44, w, 44);
  for (let y = -38; y < -2; y += 3) p.r(mix(wall, '#10142c', 0.45), 4, y, 30, 1); // shutter
  p.r('#1d2340', 37, -34, 11, 34); g.r('#ffc46b', 38, -33, 9, 8);
  p.r('#c9ced6', 4, -44, 42, 2);
  const top = floors(p, g, 0, w, 3 + (seed % 2) + extra, wall, seed * 5 + 2, -44);
  hanging(p, g, seed % 2 ? w - 2 : -18, -52 - (seed % 3) * 8, words[seed % 6], neon[seed % 6]);
  return top;
}

/* --------------------------------- street -------------------------------- */
export class Street {
  constructor(canvas, projects, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.on = hooks || {};
    this.projects = projects;
    this.t = 0;
    this.cam = 0;
    this.keys = { left: false, right: false };
    this.goal = null;
    this.paused = false;
    this.you = { x: 96, y: 0, vx: 0, vy: 0, face: 1, jumps: 0, step: 0, foot: 0, wave: 0, spin: 0 };
    this.trail = [];
    this.puffs = [];
    this.tint = -1;
    this.art = new Image();
    this.art.src = 'art/windows.png';
    this.near = undefined;

    let x = 14;
    this.places = [{ kind: 'home', id: 'about', x, w: HOME_W, door: x + 104, shop: HOME, index: -1 }];
    x += HOME_W + ALLEY;
    projects.forEach((project, index) => {
      this.places.push({ kind: 'shop', id: project.id || 'p' + index, project, index, x, w: SHOP_W, door: x + 104, shop: shopFor(project, index) });
      x += SHOP_W + ALLEY;
    });
    this.pier = x - 6;
    this.places.push({ kind: 'pier', id: 'contact', x: this.pier + 40, w: 60, door: this.pier + 76, shop: { ...HOME, name: 'Say hello' }, index: -2 });
    this.length = this.pier + 210;

    this.cats = [
      { c: '#f2a24a', at: 1, up: true }, { c: '#f4f4f0', at: 3, up: false }, { c: '#2b2d42', at: 6, up: true },
      { c: '#a8a9b8', at: 8, up: false }, { c: '#e8c07a', at: 10, up: true },
    ].map((c) => {
      const b = this.places[Math.min(c.at, this.places.length - 2)];
      return { ...c, x: c.up ? b.x + 40 : b.x - 28, y: c.up ? this._deck(b).y : 0, home: b.x, found: false, hop: 0, run: 0, face: 1, love: 0 };
    });
    this.crowd = CROWD.map((look, i) => ({ look, x: 240 + rnd(i) * (this.pier - 300), v: (i % 2 ? 1 : -1) * (14 + rnd(i + 5) * 12), rest: 0 }));
    this.tram = { x: -300, v: 0, wait: 4, ride: null };
    this.taxi = { x: -200, v: 0, wait: 9 };
  }

  _deck(b) {
    const own = b.shop.build && BUILD[b.shop.build].platform;
    return own ? { y: own.y, x0: b.x + own.x0, x1: b.x + own.x1 } : { y: FRONT - 15, x0: b.x - 2, x1: b.x + b.w + 2 };
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const cw = window.innerWidth, ch = window.innerHeight;
    const low = ch < 520;
    this.px = Math.max(1, Math.floor(Math.min((ch * dpr) / (low ? 148 : ch > cw ? 200 : 236), (cw * dpr) / (cw > 700 ? 210 : 150))));
    this.W = Math.ceil((cw * dpr) / this.px);
    this.H = Math.ceil((ch * dpr) / this.px);
    this.unit = this.px / dpr; // css pixels per street pixel
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.canvas.style.width = this.W * this.unit + 'px';
    this.canvas.style.height = this.H * this.unit + 'px';
    this.gy = this.H - Math.round((low ? 112 : cw > 700 ? 164 : 212) / this.unit);
    this.ctx.imageSmoothingEnabled = false;
    const extra = this.H > this.W && this.gy > 225 ? 2 : 0;
    if (extra !== this.extra) { this.extra = extra; this._build(); }
    this.tint = -1;
    this.cam = this._aim();
    this.back = null;
  }

  _build() {
    const make = (draw) => {
      const base = sheet(SHOP_W, BH), glow = sheet(SHOP_W, BH);
      base.width = glow.width = HOME_W + M * 2;
      const p = pen(base.getContext('2d')), g = pen(glow.getContext('2d'));
      p.ctx.translate(M, BH); g.ctx.translate(M, BH);
      const top = draw(p, g);
      return { base, glow, top, signs: p.signs, lit: sheet(base.width, BH) };
    };
    this.places.forEach((b, i) => {
      if (b.kind === 'pier') return;
      const kit = BUILD[b.kind === 'home' ? 'home' : b.shop.build];
      Object.assign(b, make((p, g) => kit.draw(p, g, b.shop, b.w, i * 3 + 1, this.extra)), { kit });
    });
    this.fill = [];
    for (let i = 0; i < this.places.length - 1; i++) {
      const b = this.places[i];
      if (i % 3 === 2) continue; // leave some gaps for the skyline
      this.fill.push({ x: b.x + b.w + 6, w: 50, ...make((p, g) => filler(p, g, i, this.extra)) });
    }
  }

  /* ------------------------------- controls ------------------------------ */
  _aim() { return clamp(this.you.x - this.W * 0.5 + this.you.face * Math.min(18, this.W * 0.06), 0, Math.max(0, this.length - this.W)); }

  push(units) {
    if (this.tram.ride) return;
    this.goal = clamp((this.goal == null ? this.you.x : this.goal) + units, 20, this.length - 16);
    this.goal = clamp(this.goal, this.you.x - 420, this.you.x + 420);
    this.arrive = null;
  }

  walkTo(x, then) { this.goal = x; this.arrive = then || null; }

  jump() {
    const y = this.you;
    if (this.tram.ride || y.jumps >= 2) return;
    y.jumps++;
    y.vy = 194;
    if (y.jumps === 2) y.spin = 1;
    if (this.on.jump) this.on.jump(y.jumps);
  }

  wave() { this.you.wave = 1.6; if (this.on.wave) this.on.wave(); }

  jumpTo(id) { // silently, behind an open page
    const b = this.places.find((q) => q.id === id);
    if (!b) return;
    Object.assign(this.you, { x: b.door, y: 0, vx: 0, vy: 0 });
    this.goal = null;
    this.tram.ride = null;
    this.trail = [];
    this.cam = this._aim();
  }

  // hop on the tram for longer trips
  travel(id) {
    const b = this.places.find((q) => q.id === id);
    if (!b || this.tram.ride) return;
    const dist = Math.abs(b.door - this.you.x);
    if (dist < 260) { this.walkTo(b.door); return; }
    this.goal = null;
    this.keys.left = this.keys.right = false;
    this.tram.ride = { from: this.you.x, to: b.door, t: 0, dur: clamp(dist / 620, 1.1, 3) };
    this.you.face = Math.sign(b.door - this.you.x);
    if (this.on.tram) this.on.tram();
  }

  // what is under a point given in css pixels?
  pick(cx, cy) {
    const x = cx / this.unit + this.cam, y = this.gy - cy / this.unit;
    const cat = this.cats.find((c) => !c.found && Math.abs(c.x - x) < 14 && y > c.y - 8 && y < c.y + 20);
    if (cat) return { cat };
    if (Math.abs(this.you.x - x) < 12 && y > this.you.y - 6 && y < this.you.y + 28) return { you: true };
    const place = this.places.find((b) => x > b.x - 4 && x < b.x + b.w + 4 && y > -10 && y < -(b.top || -70) + 24);
    return { place, x };
  }

  call(cat) {
    cat.found = true;
    cat.love = 1.6;
    if (this.on.cat) this.on.cat(this.cats.filter((c) => c.found).length, this.cats.length);
  }

  /* ------------------------------- movement ------------------------------ */
  update(dt) {
    this.t += dt;
    const you = this.you, tram = this.tram;
    const wasX = you.x;

    if (tram.ride) {
      const r = tram.ride;
      r.t += dt / r.dur;
      const q = clamp(r.t, 0, 1), e = q * q * q * (q * (q * 6 - 15) + 10);
      you.x = lerp(r.from, r.to, e);
      you.y = TRAM_TOP; you.vy = 0; you.jumps = 0;
      tram.x = you.x - 42;
      tram.face = you.face;
      if (q >= 1) { tram.ride = null; tram.v = you.face * 60; you.vy = 60; you.jumps = 1; this.trail = []; }
    } else {
      const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      let want = dir * 135;
      if (dir) { this.goal = null; this.arrive = null; } else if (this.goal != null) {
        const d = this.goal - you.x;
        want = clamp(d * 5, -330, 330);
        if (Math.abs(d) < 1.5) {
          this.goal = null; want = 0;
          const then = this.arrive;
          this.arrive = null;
          if (then) then();
        }
      }
      you.vx += (want - you.vx) * (1 - Math.exp(-dt * 11));
      if (!want && Math.abs(you.vx) < 2) you.vx = 0;
      you.x = clamp(you.x + you.vx * dt, 20, this.length - 16);
      if (Math.abs(you.vx) > 6) you.face = Math.sign(you.vx);

      const before = you.y;
      you.vy -= 430 * dt;
      you.y += you.vy * dt;
      let ground = 0;
      if (you.vy <= 0) this.places.forEach((b) => {
        if (b.kind === 'pier') return;
        const d = this._deck(b);
        if (you.x > d.x0 && you.x < d.x1 && before >= d.y - 0.5) ground = Math.max(ground, d.y);
      });
      if (you.y <= ground) {
        if (you.jumps && you.vy < -60) { for (let i = 0; i < 6; i++) this.puffs.push({ x: you.x, y: ground, vx: (i - 2.5) * 9, t: 0 }); if (this.on.land) this.on.land(); }
        you.y = ground; you.vy = 0; you.jumps = 0; you.spin = 0;
      } else if (you.vy < -40 && !you.jumps) you.jumps = 1;
    }
    you.spin = Math.max(0, you.spin - dt * 2.2);
    you.wave = Math.max(0, you.wave - dt);
    you.step += Math.abs(you.x - wasX) / 9;
    const foot = Math.floor(you.step / 2);
    if (foot !== you.foot && !you.jumps && !tram.ride) { you.foot = foot; if (this.on.step) this.on.step(); }

    const aim = this._aim();
    this.cam += (aim - this.cam) * (1 - Math.exp(-dt * (tram.ride ? 12 : 6)));
    this.speed = Math.abs(you.x - wasX) / Math.max(dt, 0.001);

    // cats that have been called walk in your footsteps
    if (!this.trail.length || Math.abs(this.trail[0].x - you.x) > 1.5) {
      this.trail.unshift({ x: you.x, y: you.y });
      if (this.trail.length > 90) this.trail.pop();
    }
    let place = 0;
    this.cats.forEach((c) => {
      c.love = Math.max(0, c.love - dt);
      if (!c.found) {
        if (!tram.ride && Math.abs(c.x - you.x) < 11 && Math.abs(c.y - you.y) < 14) this.call(c);
        return;
      }
      place++;
      if (tram.ride) c.x += you.x - wasX; // carried along on the roof
      const spot = this.trail[Math.min(this.trail.length - 1, place * 10)] || you;
      const tx = tram.ride ? you.x - you.face * place * 8 : spot.x, ty = tram.ride ? TRAM_TOP : spot.y;
      const nx = c.x + (tx - c.x) * (1 - Math.exp(-dt * (tram.ride ? 45 : 9)));
      if (Math.abs(nx - c.x) > 0.15) { c.face = Math.sign(nx - c.x); c.run += Math.abs(nx - c.x) / 7; c.still = 0; } else c.still = (c.still || 0) + dt;
      c.x = nx;
      c.y += (ty - c.y) * (1 - Math.exp(-dt * (tram.ride ? 30 : 10)));
    });

    this.crowd.forEach((q) => {
      q.rest -= dt;
      if (q.rest > 0) return;
      q.x += q.v * dt;
      if (q.x < 60 || q.x > this.pier - 20) q.v *= -1;
      if (rnd(Math.floor(this.t * 2) + q.x) > 0.994) q.rest = 2 + rnd(q.x) * 4;
    });
    if (!tram.ride) {
      if (tram.v) {
        tram.v += Math.sign(tram.v) * dt * 25;
        tram.x += tram.v * dt;
        if (tram.x < this.cam - 260 || tram.x > this.cam + this.W + 260) { tram.v = 0; tram.wait = 14 + rnd(this.t) * 12; }
      } else if ((tram.wait -= dt) < 0) { tram.v = -48; tram.face = -1; tram.x = this.cam + this.W + 40; }
    }
    const taxi = this.taxi;
    if (taxi.v) { taxi.x += taxi.v * dt; if (taxi.x > this.cam + this.W + 200 || taxi.x > this.pier) { taxi.v = 0; taxi.wait = 8 + rnd(this.t) * 10; } } else if ((taxi.wait -= dt) < 0) { taxi.v = 120; taxi.x = this.cam - 60; }
    this.puffs = this.puffs.filter((f) => { f.t += dt * 2.6; f.x += f.vx * dt; f.y += dt * 8; return f.t < 1; });

    let near = null, best = 58;
    this.places.forEach((b) => { const d = Math.abs(b.x + b.w / 2 + 12 - you.x); if (d < best) { best = d; near = b; } });
    if (tram.ride) near = null;
    if (near !== this.near) { this.near = near; if (this.on.near) this.on.near(near); }
  }

  get progress() { return clamp((this.you.x - this.places[0].door) / (this.length - 60 - this.places[0].door), 0, 1); }

  /* ------------------------------- backdrop ------------------------------ */
  _backdrop(q) {
    const { W, gy } = this, H = gy + 6;
    if (!this.back) this.back = { sky: sheet(W, H), far: sheet(620, 150), mid: sheet(540, 130), farLit: sheet(620, 150), midLit: sheet(540, 130) };
    const B = this.back, T = q / 72;
    const [a, b, f] = between(SKY, T);
    const cols = a.map((c, i) => rgb(c).map((v, k) => Math.round(lerp(v, rgb(b[i])[k], f))));
    const g = B.sky.getContext('2d'), d = g.createImageData(W, H);
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < H; y++) {
      const s = Math.pow(y / H, 1.12) * 6;
      const i = Math.min(5, Math.floor(s)), k = clamp((s - i - 0.28) / 0.44, 0, 1) * 16;
      for (let x = 0; x < W; x++) {
        const c = cols[BAYER[(y % 4) * 4 + (x % 4)] < k ? i + 1 : i], o = (y * W + x) * 4;
        d.data[o] = c[0]; d.data[o + 1] = c[1]; d.data[o + 2] = c[2]; d.data[o + 3] = 255;
      }
    }
    g.putImageData(d, 0, 0);
    const hex = (c, t, u) => css(c.map((v, i) => lerp(v, u[i], t)));
    const farCol = hex(cols[4], 0.5, cols[1]), midCol = hex(cols[2], 0.55, cols[0]);
    const skyline = (sheetTo, litTo, col, w, h, seed, peaks) => {
      const p = pen(sheetTo.getContext('2d')), l = pen(litTo.getContext('2d'));
      p.ctx.clearRect(0, 0, w, h); l.ctx.clearRect(0, 0, w, h);
      if (peaks) for (let x = 0; x < w; x++) { // the Peak
        const y = 58 + Math.sin((x / w) * 6.283) * 26 + Math.sin((x / w) * 6.283 * 3 + 1) * 11 + Math.sin((x / w) * 6.283 * 7) * 3;
        p.r(hex(cols[5], 0.45, cols[2]), x, h - y, 1, y);
      }
      for (let i = 0, x = 0; x < w - 10; i++) {
        const bw = 12 + Math.floor(rnd(i + seed) * 15), bh = (peaks ? 28 : 34) + rnd(i + seed + 40) * (peaks ? 56 : 52), y = h - bh;
        p.r(col, x, y, bw, bh);
        const kind = Math.floor(rnd(i + seed + 80) * 5);
        if (kind === 0) for (let k = 0; k < 12; k++) p.r(col, x + k * 0.5, y - k, Math.max(1, bw - k), 1);
        if (kind === 1) { p.r(col, x + bw / 2, y - 14, 1, 14); p.r(col, x + bw / 2 - 2, y - 6, 5, 6); }
        if (kind === 2) p.r(col, x + 3, y - 5, bw - 6, 5);
        for (let wy = y + 4; wy < h - 4; wy += 5) for (let wx = x + 2; wx < x + bw - 2; wx += 4) if (rnd(wx * 3 + wy * 7 + seed) > 0.62) l.r(rnd(wx + wy) > 0.8 ? '#9fe0ff' : '#ffcf7d', wx, wy, 2, 2);
        x += bw + (rnd(i + seed + 9) > 0.7 ? 5 : 0);
      }
    };
    skyline(B.far, B.farLit, farCol, 620, 150, 3, true);
    skyline(B.mid, B.midLit, midCol, 540, 130, 57, false);
    B.cols = cols;
    this.water = [css(cols[4]), css(cols[2]), css(cols[1])];

    const [c0, c1, cf] = between(AMBIENT, T);
    this.ambient = mix(c0, c1, cf);
    const [l0, l1, lf] = between(LAMPS, T);
    this.lamps = lerp(l0, l1, lf);
    this.night = smooth(0.02, 0.28, T) * (1 - smooth(0.86, 1, T));
    [...this.places, ...this.fill].forEach((o) => { o.stale = true; });
  }

  _shade(o) { // building in the light of the hour
    if (!o.stale) return o.lit;
    o.stale = false;
    const g = o.lit.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, o.lit.width, BH);
    g.drawImage(o.base, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = this.ambient;
    g.fillRect(0, 0, o.lit.width, BH);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(o.base, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = this.lamps;
    g.drawImage(o.glow, 0, 0);
    g.globalAlpha = 1;
    return o.lit;
  }

  /* --------------------------------- draw -------------------------------- */
  draw() {
    const { ctx, W, H, gy, t } = this;
    const cam = Math.round(this.cam);
    const p = this.p || (this.p = pen(ctx));
    const q = Math.round(this.progress * 72);
    if (q !== this.tint || !this.back) { this._backdrop(q); this.tint = q; }
    const T = q / 72, B = this.back;
    ctx.drawImage(B.sky, 0, 0);

    if (this.night > 0.05) for (let i = 0; i < 90; i++) {
      const x = Math.floor(rnd(i) * W), y = Math.floor(rnd(i + 200) * gy * 0.62);
      ctx.globalAlpha = this.night * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i)));
      p.r(i % 7 ? '#ffffff' : '#ffe3a1', x, y);
      if (i % 19 === 0) { p.r('#ffffff', x - 1, y, 3, 1); p.r('#ffffff', x, y - 1, 1, 3); }
    }
    ctx.globalAlpha = 1;
    // setting sun, the moon over the middle, sunrise at the pier
    if (T < 0.24) p.disc('#fff0c0', W * 0.72, gy - 66 + T * 340, 13);
    if (T > 0.2 && T < 0.92) {
      const m = smooth(0.2, 0.4, T) * (1 - smooth(0.8, 0.92, T)), mx = W * (0.95 - T * 0.75), my = gy - 100 - m * Math.min(60, gy - 150);
      p.disc('#fff6d8', mx, my, 11); p.disc('#ece0b8', mx - 4, my - 3, 2); p.disc('#ece0b8', mx + 4, my + 3, 3);
    }
    if (T > 0.88) p.disc('#fff3c9', W * 0.68, gy - 20 - smooth(0.88, 1, T) * 44, 15);
    for (let i = 0; i < 6; i++) { // clouds
      const w = 34 + rnd(i) * 40, x = ((rnd(i + 3) * (W + 160) + t * (1 + rnd(i) * 2) - cam * 0.05) % (W + 160) + W + 160) % (W + 160) - 90, y = 10 + rnd(i + 8) * gy * 0.36;
      ctx.globalAlpha = 0.5;
      const c = css(B.cols[4]);
      p.r(c, x, y, w, 3); p.r(c, x + 7, y - 3, w * 0.55, 3); p.r(c, x + w * 0.3, y + 3, w * 0.6, 2);
    }
    ctx.globalAlpha = 1;
    [[B.far, B.farLit, 620, 150, 0.14], [B.mid, B.midLit, 540, 130, 0.3]].forEach(([s, lit, w, h, k]) => {
      for (let x = -((cam * k) % w); x < W; x += w) {
        ctx.drawImage(s, Math.round(x), gy - h);
        ctx.globalAlpha = this.lamps * (0.35 + 0.65 * this.night);
        ctx.drawImage(lit, Math.round(x), gy - h);
        ctx.globalAlpha = 1;
      }
    });

    const pier = this.pier - cam;
    if (pier < W) this._harbour(p, pier);

    // pavement and road
    const end = Math.min(W, pier);
    if (end > 0) {
      const shade = (c) => mix(c, '#10142c', 0.15 + this.night * 0.4);
      const road = shade('#4a5072');
      p.r(shade('#8f93b0'), 0, gy, end, 9);
      p.r(shade('#c4c7da'), 0, gy, end, 1);
      for (let x = -(cam % 18); x < end; x += 18) p.r(shade('#767b9c'), x, gy + 1, 1, 7);
      p.r(shade('#5e6386'), 0, gy + 9, end, 2);
      p.r(road, 0, gy + 11, end, H - gy);
    }

    const seen = (o) => o.x + o.w + M > cam && o.x - M < cam + W;
    this.fill.forEach((o) => { if (seen(o)) ctx.drawImage(this._shade(o), o.x - M - cam, gy - BH); });
    this.places.forEach((b, i) => {
      if (b.kind === 'pier' || !seen(b)) return;
      ctx.drawImage(this._shade(b), b.x - M - cam, gy - BH);
      ctx.save();
      ctx.translate(b.x - cam, gy);
      this._pictures(b, i);
      if (b.kit.live) b.kit.live(p, b, t);
      ctx.restore();
    });

    // neon signs hang in front of whatever is next door
    [...this.fill, ...this.places].forEach((o) => {
      if (!o.signs || !o.signs.length || !seen(o)) return;
      ctx.save();
      ctx.translate(o.x - cam, gy);
      o.signs.forEach((s) => hangingSign(p, ...s));
      ctx.restore();
    });

    for (let x = Math.floor(cam / 97) * 97; x < cam + W + 97; x += 97) { // street furniture in the alleys
      const at = x - cam;
      if (x > this.pier - 10 || this.places.some((b) => x > b.x - 6 && x < b.x + b.w + 6)) continue;
      p.r('#e8502e', at, gy - 14, 7, 14); p.r('#ffb09c', at, gy - 14, 7, 2); p.r('#2a1430', at + 1, gy - 10, 5, 1); // letter box
    }

    const flip = (x) => x - cam;
    this.crowd.forEach((c, i) => { if (Math.abs(flip(c.x) - W / 2) < W) person(p, flip(c.x), gy + 4, c.look, c.rest > 0 ? 'idle' : 'run' + (Math.floor(t * 6 + i) % 4), c.v < 0); });

    this.places.forEach((b) => { if (b.kit && b.kit.street && seen(b)) b.kit.street(p, b.x - cam, gy, t, W); });

    const you = this.you;
    const riding = !!this.tram.ride;
    if (!riding) this._party(p, cam);
    this._reflect(p, end, cam);
    const tx = Math.round(this.tram.x - cam);
    if (riding || this.tram.v) this._tram(p, tx, gy + 22);
    if (riding) this._party(p, cam);
    if (this.taxi.v) this._taxi(p, Math.round(this.taxi.x - cam), gy + 33);
    this.puffs.forEach((f) => { ctx.globalAlpha = 1 - f.t; p.r('#ffffff', f.x - cam, gy + 5 - f.y, 2, 2); });
    ctx.globalAlpha = 1;

    if (this.near && !you.y && !riding) { // the door you would go through
      const dx = this.near.door - cam, y = gy - (this.near.kind === 'pier' ? 66 : 60) - Math.abs(Math.sin(t * 4)) * 3;
      if (this.near.kind !== 'pier') { p.map(['ooooooooo', 'owwwwwwwo', '.owwwwwo.', '..owwwo..', '...owo...', '....o....'], { o: '#151a33', w: '#ffe066' }, dx - 4, y); }
    }
  }

  _party(p, cam) {
    const { gy, you, ctx } = this;
    const lane = gy + 6 + (this.tram.ride ? 16 : 0);
    this.cats.forEach((c) => {
      const x = Math.round(c.x - cam), y = Math.round(lane - (c.found && !this.tram.ride ? c.y : c.found ? c.y : c.y + 4)) - 8;
      if (x < -20 || x > this.W + 20) return;
      const sit = !c.found || (c.still || 0) > 0.25;
      const rows = sit ? CAT_SIT : CAT_RUN[Math.floor(c.run) % 2];
      p.map(rows, { c: c.c, k: c.c === '#2b2d42' ? '#ffe066' : '#1a1b2c' }, x - 5, y, c.face < 0);
      if (sit && Math.sin(this.t * 3 + c.home) > 0.3) p.r(c.c, x + (c.face < 0 ? 5 : -6), y + 4, 1, 2);
      if (c.love > 0) p.map(['.r.r.', 'rrrrr', '.rrr.', '..r..'], { r: '#ff5a7a' }, x - 2, y - 8 - (1.6 - c.love) * 8);
    });
    const x = Math.round(you.x - cam), feet = Math.round(lane - you.y);
    if (!you.y) { ctx.globalAlpha = 0.3; p.r('#0a0d20', x - 5, feet, 11, 1); ctx.globalAlpha = 1; }
    const air = you.jumps > 0;
    const run = Math.abs(you.vx) > 8 && !this.tram.ride;
    const pose = air ? 'jump' : run ? 'run' + (Math.floor(you.step) % 4) : 'idle';
    const up = you.wave > 0 && Math.sin(this.t * 16) > -0.4;
    if (you.spin > 0) { // second jump: quarter-turn flips keep the pixels square
      ctx.save();
      ctx.translate(x, feet - 11);
      ctx.rotate(Math.floor((1 - you.spin) * 4) * (Math.PI / 2) * you.face);
      person(p, 0, 11, YOU, pose, you.face < 0, false);
      ctx.restore();
    } else person(p, x, feet, YOU, pose, you.face < 0, up);
  }

  _pictures(b, i) { // the shop window cycles through real photos of the project
    const at = b.kit.window || WINDOW, { ctx, t } = this;
    if (b.kind === 'home') {
      const c = ['#ff5a4d', '#ffd84d', '#4bb8ff', '#8dff9a'];
      for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) this.p.r(c[Math.floor((Math.sin(x * 0.7 + t) + Math.cos(y * 0.9 - t * 0.7) + 2) * 1.99) % 4], at.x + 1 + x * 7, at.y + 1 + y * 7, 6, 5);
      return;
    }
    if (b.shop.art < 0 || !this.art.complete || !this.art.naturalWidth) return;
    const time = t / 3.6 + i * 0.37, n = Math.floor(time) % 3, f = time % 1, row = b.shop.art * 42;
    ctx.drawImage(this.art, n * 64, row, 64, 42, at.x, at.y, 64, 42);
    if (f > 0.84) {
      const k = (f - 0.84) / 0.16, m = (n + 1) % 3;
      for (let y = 0; y < 42; y += 6) for (let x = 0; x < 64; x += 8) if (rnd(x * 3 + y * 11) < k) ctx.drawImage(this.art, m * 64 + x, row + y, 8, 6, at.x + x, at.y + y, 8, 6);
    }
  }

  _reflect(p, end, cam) { // wet road
    if (end <= 0) return;
    const { ctx, gy, H, t } = this;
    const top = gy + 13, n = H - top;
    for (let i = 0; i < n; i++) {
      const src = gy - 2 - Math.floor(i * 1.5);
      if (src < 0) break;
      const fade = 1 - i / (n * 1.05);
      ctx.globalAlpha = (0.16 + 0.34 * this.night) * fade;
      const shift = Math.round(Math.sin(i * 0.8 + t * 2.2) * (0.6 + i * 0.05));
      ctx.drawImage(this.canvas, 0, src, end, 1, shift, top + i, end, 1);
    }
    ctx.globalAlpha = 0.55;
    [18, 27].forEach((y) => { p.r('#b9bfda', 0, gy + y, end, 1); p.r('#1d2240', 0, gy + y + 1, end, 1); }); // tram rails
    ctx.globalAlpha = 0.8;
    for (let x = -(cam % 26); x < end; x += 26) p.r('#e8d9a0', x, gy + 40, 12, 1);
    ctx.globalAlpha = 1;
  }

  _tram(p, x, y) {
    const w = 84, h = TRAM_TOP, L = this.tram.face > 0 ? x + w - 3 : x;
    p.r('#0b5c44', x, y - h, w, h - 4); p.r('#12805f', x, y - h, w, 3); p.r('#f6fff9', x, y - 27, w, 3); p.r('#ffd84d', x, y - 8, w, 2);
    for (let i = 0; i < 7; i++) {
      p.r('#06382a', x + 3 + i * 11.4, y - h + 6, 10, 14); p.r('#ffedb0', x + 4 + i * 11.4, y - h + 7, 8, 12);
      if (i !== 5) { p.r('#06382a', x + 3 + i * 11.4, y - 22, 10, 12); p.r('#ffedb0', x + 4 + i * 11.4, y - 21, 8, 10); }
      if (rnd(i + 4) > 0.45) { p.disc('#2b2440', x + 8 + i * 11.4, y - h + 14, 2); p.r('#2b2440', x + 5 + i * 11.4, y - h + 16, 6, 3); }
    }
    p.r('#06382a', x + 60, y - 22, 10, 18); p.r('#ffedb0', x + 61, y - 21, 8, 16);
    p.r('#ffffff', L, y - 12, 3, 3);
    p.r('#141a35', x + 28, y - 28, 28, 5); p.text('120', x + 42, y - 28, '#ffe066', 8, 'Silkscreen', 0.5);
    [14, 62].forEach((k) => { p.r('#141a35', x + k, y - 4, 10, 4); p.r('#8a909c', x + k + 3, y - 3, 4, 2); });
    if (this.tram.ride) { this.ctx.globalAlpha = 0.6; for (let i = 0; i < 6; i++) p.r('#ffffff', x - this.tram.face * (20 + rnd(i + Math.floor(this.t * 20)) * 60) + (this.tram.face < 0 ? w : 0), y - 6 - i * 8, 18, 1); this.ctx.globalAlpha = 1; }
  }

  _taxi(p, x, y) {
    p.r('#e0342b', x, y - 9, 40, 7); p.r('#e0342b', x + 8, y - 16, 22, 7); p.r('#dfe5ee', x + 9, y - 17, 20, 2);
    p.r('#bfe6ff', x + 11, y - 14, 7, 5); p.r('#bfe6ff', x + 20, y - 14, 8, 5); p.r('#ffffff', x + 15, y - 20, 8, 3);
    p.r('#fff3b0', x + 38, y - 8, 2, 3); p.r('#ff9d8a', x, y - 8, 2, 2); p.r('#f7f7f7', x + 2, y - 4, 36, 1);
    [7, 29].forEach((k) => { p.disc('#14172a', x + k, y - 2, 3); p.r('#c9ced6', x + k, y - 2, 1, 1); });
  }

  _harbour(p, x) {
    const { gy, W, H, t } = this, from = Math.max(0, x);
    p.r(this.water[1], from, gy - 14, W - from, H - gy + 14);
    for (let i = 0; i < 90; i++) { // light on the water
      const y = gy - 13 + Math.pow(rnd(i), 1.6) * (H - gy + 12), w = 3 + rnd(i + 5) * 12;
      const wx = x + ((rnd(i + 9) * 420 + Math.sin(t * 0.7 + i) * 6) % 420);
      if (wx > from) p.r(i % 3 ? this.water[0] : '#ffe9c4', wx, y, w, 1);
    }
    const fx = x + 128 + Math.sin(t * 0.12) * 34, fy = gy - 6 + Math.round(Math.sin(t * 1.1)); // the Star Ferry
    p.r('#0f6e4f', fx, fy - 9, 74, 9); p.r('#0b5038', fx + 4, fy, 66, 2); p.r('#ffffff', fx + 3, fy - 18, 68, 9); p.r('#ffffff', fx + 10, fy - 27, 54, 9); p.r('#0f6e4f', fx + 9, fy - 28, 56, 2);
    for (let i = 0; i < 9; i++) p.r('#ffd98a', fx + 7 + i * 7, fy - 16, 4, 5);
    for (let i = 0; i < 7; i++) p.r('#ffd98a', fx + 13 + i * 7, fy - 24, 4, 4);
    p.r('#e8502e', fx + 33, fy - 37, 8, 9); p.r('#ffffff', fx + 33, fy - 34, 8, 2);
    // pier
    p.r('#8a6248', x, gy, 134, 4); p.r('#b98a68', x, gy, 134, 1); p.r('#6b4a38', x, gy + 4, 134, 6);
    for (let i = 0; i < 134; i += 9) p.r('#5a3d2e', x + i, gy, 1, 10);
    for (let i = 4; i < 134; i += 24) { p.r('#4d3428', x + i, gy + 10, 5, 34); p.r('#6b4a38', x + i, gy + 10, 1, 34); }
    for (let i = 98; i < 134; i += 11) p.r('#e9edf5', x + i, gy - 12, 2, 12);
    p.r('#e9edf5', x + 98, gy - 12, 36, 2);
    // phone box: the way to say hello
    const bx = x + 62;
    p.r('#c42b1a', bx, gy - 50, 28, 50); p.r('#f0503c', bx, gy - 50, 28, 3); p.r('#8a1a10', bx + 24, gy - 47, 4, 47);
    p.r('#fff6dc', bx + 3, gy - 46, 21, 8); p.text('TEL', bx + 14, gy - 45, '#c42b1a', 8, 'Silkscreen', 0.5);
    p.r('#ffe9a8', bx + 4, gy - 35, 19, 31);
    [10, 17].forEach((k) => p.r('#c42b1a', bx + k, gy - 35, 1, 31)); [26, 17, 8].forEach((k) => p.r('#c42b1a', bx + 4, gy - k, 19, 1));
    if (Math.sin(t * 9) > 0 && t % 4 < 1.4) { p.r('#ffffff', bx - 5, gy - 44, 3, 1); p.r('#ffffff', bx - 4, gy - 49, 2, 2); p.r('#ffffff', bx + 30, gy - 44, 3, 1); p.r('#ffffff', bx + 30, gy - 49, 2, 2); }
    p.r('#141a35', x + 8, gy - 44, 44, 20); p.r('#3b4160', x + 14, gy - 24, 2, 24); p.r('#3b4160', x + 44, gy - 24, 2, 24);
    p.text('PIER', x + 30, gy - 40, '#ffffff', 8, 'Silkscreen', 0.5); p.text('THE END', x + 30, gy - 32, '#ffe066', 8, 'Silkscreen', 0.5);
  }
}
