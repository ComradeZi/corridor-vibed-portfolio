/* Block Drop: the falling-block game. Rules and drawing; screen.js runs it. */

const COLS = 10, ROWS = 18, CELL = 26, LEFT = 22, TOP = 6;
const FONT = '"M PLUS Rounded 1c", system-ui, sans-serif';
const INK = '#22282f', WELL = '#2b323b';
const PIECES = [
  { c: '#1fc3ff', m: ['....', '####', '....', '....'] },
  { c: '#ffd43b', m: ['##', '##'] },
  { c: '#a274f2', m: ['.#.', '###', '...'] },
  { c: '#3ccf7e', m: ['.##', '##.', '...'] },
  { c: '#ff5a3c', m: ['##.', '.##', '...'] },
  { c: '#5b8cff', m: ['#..', '###', '...'] },
  { c: '#ff9a3c', m: ['..#', '###', '...'] },
].map(({ c, m }) => ({ c, m: m.map((r) => [...r].map((q) => q === '#')) }));
const POINTS = [0, 100, 300, 500, 800];

export class Blocks {
  constructor(playing) {
    this.playing = playing;
    this.over = false;
    this.score = this.lines = 0;
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.bag = [];
    this.next = this._deal();
    this.full = [];
    this.piece = null;
    this.hold = 0;
    this.softReady = false;
    if (playing) this._spawn();
  }

  get level() { return 1 + Math.floor(this.lines / 10); }

  _deal() { // every shape once per round of seven
    if (!this.bag.length) {
      this.bag = [...PIECES];
      for (let i = 6; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
    }
    return this.bag.pop();
  }

  _spawn() {
    const { c, m } = this.next, p = { c, m, x: Math.floor((COLS - m.length) / 2), y: m.length === 4 ? -1 : 0 };
    this.next = this._deal();
    this.fall = this.rest = this.nudges = 0;
    this.piece = p;
    if (!this._fits(p.m, p.x, p.y)) { this.playing = false; this.over = true; }
  }

  _fits(m, x, y) {
    return m.every((r, j) => r.every((q, i) => !q || (x + i >= 0 && x + i < COLS && y + j < ROWS && (y + j < 0 || !this.grid[y + j][x + i]))));
  }

  _place(m, x, y) {
    const p = this.piece;
    if (!p || !this._fits(m, x, y)) return false;
    Object.assign(p, { m, x, y });
    if (this.nudges++ < 12) this.rest = 0; // a little more time to settle, but not for ever
    return true;
  }

  move(d) { this.hold = 0; if (this.piece) this._place(this.piece.m, this.piece.x + d, this.piece.y); }

  rotate() {
    const p = this.piece;
    if (!p) return;
    const n = p.m.length, m = p.m.map((r, j) => r.map((_, i) => p.m[n - 1 - i][j]));
    [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]].some(([x, y]) => this._place(m, p.x + x, p.y + y));
  }

  _lock() {
    const p = this.piece;
    p.m.forEach((r, j) => r.forEach((q, i) => { if (q && p.y + j >= 0) this.grid[p.y + j][p.x + i] = p.c; }));
    this.piece = null;
    this.softReady = false; // let go of down before it speeds up the next one
    this.full = this.grid.map((r, j) => (r.every(Boolean) ? j : -1)).filter((j) => j >= 0);
    this.flash = 0.24;
    if (!this.full.length) this._spawn();
    return this.full.length;
  }

  press(key) { // true when the game used it
    if (!this.playing) return false;
    if (key === 'left' || key === 'right') this.move(key === 'left' ? -1 : 1);
    else if (key === 'a' || key === 'up') this.rotate();
    else return key === 'down';
    return true;
  }

  // returns 'clear' or 'over' when that has just happened
  step(dt, held, soft) {
    if (!this.playing) return '';
    if (!soft) this.softReady = true;
    if (this.full.length) {
      this.flash -= dt;
      if (this.flash > 0) return '';
      this.score += POINTS[this.full.length] * this.level;
      this.lines += this.full.length;
      this.grid = this.grid.filter((_, j) => !this.full.includes(j));
      while (this.grid.length < ROWS) this.grid.unshift(Array(COLS).fill(null));
      this.full = [];
      this._spawn();
      return this.over ? 'over' : '';
    }
    const p = this.piece;
    if (held) {
      this.hold += dt;
      while (this.hold > 0.22) { this.hold -= 0.055; this._place(p.m, p.x + held, p.y); }
    } else this.hold = 0;
    const slow = 0.8 * Math.pow(0.84, this.level - 1), fast = soft && this.softReady, wait = Math.max(0.05, fast ? Math.min(slow, 0.05) : slow);
    this.fall += dt;
    while (this.fall >= wait && this._fits(p.m, p.x, p.y + 1)) { this.fall -= wait; p.y++; this.rest = 0; }
    if (this._fits(p.m, p.x, p.y + 1)) return '';
    this.fall = 0;
    this.rest += dt;
    if (this.rest < (fast ? 0.12 : 0.45)) return '';
    const rows = this._lock();
    return this.over ? 'over' : rows ? 'clear' : '';
  }

  _cell(g, x, y, s, c) {
    g.fillStyle = c;
    g.beginPath(); g.roundRect(x + 1, y + 1, s - 2, s - 2, s * 0.22); g.fill();
    g.fillStyle = 'rgba(255,255,255,.42)';
    g.beginPath(); g.roundRect(x + s * 0.2, y + s * 0.16, s * 0.6, s * 0.2, s * 0.1); g.fill();
  }

  draw(g, W, H, best) {
    g.fillStyle = '#fff3bf';
    g.fillRect(0, 0, W, H);
    g.fillStyle = WELL;
    g.beginPath(); g.roundRect(LEFT - 6, 0, COLS * CELL + 12, H, 10); g.fill();
    this.grid.forEach((r, j) => r.forEach((c, i) => { if (c) this._cell(g, LEFT + i * CELL, TOP + j * CELL, CELL, this.full.includes(j) ? '#ffffff' : c); }));
    const p = this.piece;
    if (p) {
      let y = p.y;
      while (this._fits(p.m, p.x, y + 1)) y++;
      const each = (fn) => p.m.forEach((r, j) => r.forEach((q, i) => { if (q) fn(LEFT + (p.x + i) * CELL, j); }));
      g.strokeStyle = p.c;
      g.lineWidth = 2;
      g.globalAlpha = 0.6; // where it will land
      each((x, j) => { if (y + j >= 0) { g.beginPath(); g.roundRect(x + 3, TOP + (y + j) * CELL + 3, CELL - 6, CELL - 6, 5); g.stroke(); } });
      g.globalAlpha = 1;
      each((x, j) => { if (p.y + j >= 0) this._cell(g, x, TOP + (p.y + j) * CELL, CELL, p.c); });
    }

    const x = 322;
    const text = (t, y, size, weight = 900) => { g.font = weight + ' ' + size + 'px ' + FONT; g.fillText(t, x, y, W - x - 16); };
    g.fillStyle = INK;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    text('Next', 38, 30, 500);
    text('Score', 192, 30, 500);
    text(String(this.score), 240, 62);
    text('Level ' + this.level, 308, 34);
    text('Best ' + Math.max(best, this.score), 352, 30, 500);
    text('Turn', 434, 30, 500);
    g.fillStyle = '#ffd43b';
    g.beginPath(); g.arc(422, 432, 24, 0, 7); g.fill();
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = '900 28px ' + FONT;
    g.fillText('A', 422, 434);
    const rows = this.next.m.filter((r) => r.some(Boolean));
    rows.forEach((r, j) => r.forEach((q, i) => { if (q) this._cell(g, x + i * 36, 72 + j * 36, 36, this.next.c); }));
    if (!this.playing) this._card(g, W, this.over ? this.score + ' points' : 'Block Drop', 'Press A to ' + (this.over ? 'play again' : 'start') + (best ? '. Best: ' + best : ''));
  }

  _card(g, W, title, note) {
    g.fillStyle = '#fff';
    g.beginPath(); g.roundRect(90, 130, W - 180, 190, 26); g.fill();
    g.fillStyle = INK;
    g.font = '900 58px ' + FONT;
    g.fillText(title, W / 2, 192, W - 220);
    g.font = '500 28px ' + FONT;
    g.fillText(note, W / 2, 262);
  }
}
