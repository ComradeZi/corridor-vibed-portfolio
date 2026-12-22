/* What is on the gadget's screen: start-up, home, a project's pictures, a game. */

import { SCREENS } from './screens.js';
import { Blocks } from './blocks.js';
import { Snake } from './snake.js';

const W = 640, H = 480;
const FONT = '"M PLUS Rounded 1c", system-ui, sans-serif';
const INK = '#22282f';
const GAMES = { snake: Snake, blocks: Blocks };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const back = (t) => { t = clamp(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };

export class Screen {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.g = this.canvas.getContext('2d', { alpha: false });
    this.mode = 'off';
    this.at = 0;
    this.pictures = new Map();
    this.best = {};
    try { Object.keys(GAMES).forEach((k) => { this.best[k] = Number(localStorage.getItem('gadget-best-' + k)) || 0; }); } catch (_) { /* no record */ }
  }

  set(mode, now) { this.mode = mode; this.at = now; this.fresh = true; }

  home(now, boot) { this.cart = null; this.set(boot ? 'boot' : 'home', now); }

  load(cart, items, now) {
    this.cart = cart;
    this.items = items.filter((s) => SCREENS[s]);
    this.index = 0;
    this.from = -1;
    this.touched = false;
    this.items.slice(0, 2).forEach((s) => this._picture(s));
    this.set(cart.game ? 'game' : 'project', now);
    if (cart.game) this._reset(false);
    this.turned = now;
  }

  turn(d, now, byHand) {
    if (this.mode !== 'project' || this.items.length < 2) return;
    this.from = this.index;
    this.dir = d;
    this.index = (this.index + d + this.items.length) % this.items.length;
    this.turned = now;
    if (byHand) this.touched = true;
    this._picture(this.items[(this.index + 1) % this.items.length]);
    this.fresh = true;
  }

  _picture(src) {
    if (!this.pictures.has(src)) {
      const im = new Image();
      im.onload = () => { this.fresh = true; if (this.onload) this.onload(); };
      im.src = 'screens/' + SCREENS[src][0];
      this.pictures.set(src, im);
    }
    return this.pictures.get(src);
  }

  // returns true while something on it is moving
  draw(now) {
    const t = (now - this.at) / 1000;
    let moving = false;
    if (this.mode === 'boot') { moving = true; this._boot(t); if (t > 2.6) this.set('home', now); } else if (this.mode === 'home') moving = this._home(t);
    else if (this.mode === 'project') {
      if (!this.touched && this.items.length > 1 && now - this.turned > 3800) this.turn(1, now);
      moving = this._project(now, t);
    } else if (this.mode === 'game') { moving = true; this._game(now); } else if (this.fresh) { this.g.fillStyle = '#15191d'; this.g.fillRect(0, 0, W, H); }
    const did = moving || this.fresh;
    this.fresh = false;
    return did;
  }

  _name(t, lift) {
    const g = this.g, colours = ['#ff5a3c', '#ffb52e', '#22b36b', '#1fa8ff', '#7a4de0', '#ff5fa8'];
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = '900 128px ' + FONT;
    [['BARTON', 212, 0], ['TING', 330, 6]].forEach(([word, y, k]) => {
      const sizes = [...word].map((c) => g.measureText(c).width + 2), all = sizes.reduce((a, b) => a + b, 0);
      let x = (W - all) / 2;
      [...word].forEach((c, i) => { g.fillStyle = colours[(i + k) % 6]; g.fillText(c, x + sizes[i] / 2, y + lift(i + k)); x += sizes[i]; });
    });
  }

  _boot(t) {
    const g = this.g;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    this._name(t, (i) => -(1 - back((t - 0.15 - i * 0.07) / 0.6)) * 380);
  }

  _home(t) {
    const g = this.g, q = t % 5;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    this._name(t, (i) => -Math.max(0, Math.sin((q - i * 0.06) * 7)) * 26 * (q - i * 0.06 < 0.45 && q - i * 0.06 > 0 ? 1 : 0));
    g.fillStyle = INK;
    g.font = '500 32px ' + FONT;
    g.fillText('Pick a cartridge', W / 2, 408);
    return q < 1.4;
  }

  _photo(src, x) {
    const g = this.g, im = this._picture(src);
    g.fillStyle = this.cart.color;
    g.fillRect(x, 0, W, H);
    if (!im.complete || !im.naturalWidth) return;
    const area = H - 86, r = im.naturalWidth / im.naturalHeight, full = r > 1.05;
    const s = full ? Math.max(W / im.naturalWidth, area / im.naturalHeight) : area / im.naturalHeight;
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    g.save();
    g.beginPath();
    g.rect(x, 0, W, area);
    g.clip();
    g.drawImage(im, x + (W - w) / 2, (area - h) / 2, w, h);
    g.restore();
  }

  _project(now, t) {
    const g = this.g, c = this.cart, k = ease((now - this.turned) / 380);
    if (!this.items.length) { g.fillStyle = c.color; g.fillRect(0, 0, W, H); } else {
      if (this.from >= 0 && k < 1) this._photo(this.items[this.from], Math.round(-this.dir * k * W));
      this._photo(this.items[this.index], this.from >= 0 ? Math.round(this.dir * (1 - k) * W) : 0);
    }
    g.fillStyle = '#fff';
    g.fillRect(0, H - 86, W, 86);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    let size = 36;
    do { g.font = '900 ' + size + 'px ' + FONT; size -= 2; } while (g.measureText(c.name).width > 440 && size > 20);
    g.fillText(c.name, 24, H - 41);
    g.fillStyle = '#ffd43b';
    g.beginPath();
    g.arc(508, H - 43, 24, 0, 7);
    g.fill();
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = '900 28px ' + FONT;
    g.fillText('A', 508, H - 41);
    g.textAlign = 'left';
    g.font = '500 28px ' + FONT;
    g.fillText('Open', 542, H - 41);
    if (t < 0.7) { // cartridge name drops in
      const q = t < 0.45 ? 1 : 1 - ease((t - 0.45) / 0.25);
      g.fillStyle = c.color;
      g.fillRect(0, 0, W, H * q);
      if (q > 0.9) { g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 64px ' + FONT; g.fillText(c.label, W / 2, H / 2 - (1 - back(t / 0.35)) * 200); }
      return true;
    }
    return k < 1;
  }

  /* ---------- games ---------- */
  start() {
    if (this.mode !== 'game' || this.game.playing) return false;
    this._reset(true);
    return true;
  }

  press(key) { // true when the game used it
    if (key === 'a' && this.start()) return true;
    return this.mode === 'game' && this.game.press(key);
  }

  _reset(playing) { this.game = new GAMES[this.cart.game](playing, this.game); }

  _game(now) {
    const s = this.game, id = this.cart.game, dt = this.paused ? 0 : Math.min(0.1, (now - (s.last || now)) / 1000);
    s.last = now;
    const event = s.step(dt, this.held || 0, this.soft);
    if (event === 'over' && s.score > (this.best[id] || 0)) { this.best[id] = s.score; try { localStorage.setItem('gadget-best-' + id, s.score); } catch (_) { /* this visit */ } }
    if (event && this.onscore) this.onscore(event !== 'over');
    s.draw(this.g, W, H, this.best[id] || 0);
  }
}
