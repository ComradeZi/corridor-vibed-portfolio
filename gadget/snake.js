/* Snake, the way old phones played it. Rules and drawing; screen.js runs it. */

const COLS = 22, ROWS = 14;
const DW = 91, DH = 68, DOT = 7; // the screen in fat LCD dots; a cell is 4 x 4 of them
const LCD = '#a9c23f', SHADE = '#94ab36', INK = '#1f2a12';
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const BONUS_EVERY = 5, BONUS_TICKS = 30;

const MAZES = [
  { name: 'OPEN', wall: () => false },
  { name: 'BOX', wall: (x, y) => x === 0 || y === 0 || x === 21 || y === 13 },
  { name: 'TUNNEL', wall: (x, y) => ((x < 4 || x > 17) && (y === 0 || y === 13)) || ((x === 0 || x === 21) && (y < 3 || y > 10)) || ((y === 4 || y === 9) && x > 5 && x < 16) },
  { name: 'MILL', wall: (x, y) => (x === 7 && y < 6) || (x === 14 && y > 7) || (y === 9 && x < 8) || (y === 4 && x > 13) },
  { name: 'RAILS', wall: (x, y) => (y === 3 || y === 10) && x !== 10 && x !== 11 },
  { name: 'ROOMS', row: 3, wall: (x, y) => (x === 11 && y !== 3 && y !== 10) || (y === 7 && x !== 5 && x !== 16) },
];

const FOOD = ['.#..', '#.#.', '.#..', '....'];
const HEAD = ['.##.', '#.##', '####', '....'], BITE = ['.#.#', '#.#.', '###.', '...#'];
const CRITTERS = [
  ['#..##..#', '.######.', '.######.', '#..##..#'], // spider
  ['.##...#.', '#.####.#', '#######.', '.#.#.#..'], // mouse
  ['#..###..', '##.##.#.', '########', '#..###..'], // fish
  ['..###...', '.#####.#', '#######.', '.#...#..'], // turtle
  ['#.#.#...', '.#####.#', '.######.', '#.#.#...'], // beetle
];
const TITLE = ['.###.#...#..##..#..#.####', '#....##..#.#..#.#.#..#...', '.##..#.#.#.####.##...###.', '...#.#..##.#..#.#.#..#...', '###..#...#.#..#.#..#.####'];
// 3 x 5 letters, one octal digit per row
const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25573', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '71747', 3: '71317', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '<': '12421', '>': '42124' };

const wrap = (v, n) => (v + n) % n;
const same = (a, b) => a.x === b.x && a.y === b.y;

export class Snake {
  constructor(playing, before) {
    this.maze = (before && before.maze) || 0; // keep the maze from last time
    this.playing = playing;
    this.over = this.stopped = this.close = false;
    this.score = this.eaten = this.grow = this.wait = this.dying = 0;
    this.dir = DIRS.right;
    this.turns = [];
    this.bonus = null;
    this.body = [6, 5, 4, 3, 2].map((x) => ({ x, y: MAZES[this.maze].row || 6 })); // head first
    this.food = this._free();
    this.dots = new Uint8Array(DW * DH);
  }

  get level() { return Math.min(9, 1 + Math.floor(this.eaten / 5)); }

  _wall(x, y) { return MAZES[this.maze].wall(x, y); }

  _free(wide) {
    const taken = [...this.body, ...(this.food ? [this.food] : []), ...this._bonusCells()], spots = [];
    const open = (x, y) => x < COLS && !this._wall(x, y) && !taken.some((q) => q.x === x && q.y === y);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (open(x, y) && (!wide || open(x + 1, y))) spots.push({ x, y });
    return spots[Math.floor(Math.random() * spots.length)] || null;
  }

  _bonusCells() { const b = this.bonus; return b ? [b, { x: b.x + 1, y: b.y }] : []; }

  _ahead([dx, dy]) { const h = this.body[0]; return { x: wrap(h.x + dx, COLS), y: wrap(h.y + dy, ROWS) }; }

  press(key) { // true when the game used it
    if (!this.playing) {
      if (key !== 'left' && key !== 'right') return false;
      this.maze = wrap(this.maze + (key === 'left' ? -1 : 1), MAZES.length);
      this.over = false;
      return true;
    }
    if (key === 'a') { if (!this.dying) this.stopped = !this.stopped; return true; }
    const d = DIRS[key];
    if (!d) return false;
    const last = this.turns[this.turns.length - 1] || this.dir;
    if (!this.stopped && this.turns.length < 3 && d[0] * last[0] + d[1] * last[1] === 0) this.turns.push(d); // quick double turns are remembered
    return true;
  }

  // returns 'eat' or 'over' when that has just happened
  step(dt) {
    if (!this.playing || this.stopped) return '';
    if (this.dying) {
      this.dying = Math.max(0, this.dying - dt);
      if (!this.dying) { this.playing = false; this.over = true; }
      return '';
    }
    this.wait += dt;
    const pace = 0.18 * Math.pow(0.895, this.level - 1);
    if (this.wait < pace) return '';
    this.wait = Math.min(this.wait - pace, pace);
    return this._tick();
  }

  _tick() {
    const turn = this.turns.shift();
    if (turn && !same(this._ahead(turn), this.body[1])) this.dir = turn;
    if (this.bonus && --this.bonus.left <= 0) this.bonus = null;
    const next = this._ahead(this.dir), solid = this.grow ? this.body : this.body.slice(0, -1); // the tail tip moves out of the way
    if (this._wall(next.x, next.y) || solid.some((q) => same(q, next))) {
      if (!this.close) { this.close = true; return ''; } // one beat to save yourself
      this.dying = 1.3;
      return 'over';
    }
    this.close = false;
    this.body.unshift(next);
    if (this.grow) this.grow--; else this.body.pop();
    if (this._bonusCells().some((q) => same(q, next))) {
      this.score += 10 + this.bonus.left * 2;
      this.bonus = null;
      next.fat = true;
      return 'eat';
    }
    if (!this.food || !same(this.food, next)) return '';
    this.score += this.level;
    this.eaten++;
    this.grow++;
    next.fat = true;
    this.food = this._free();
    if (!this.food) { this.playing = false; this.over = true; return 'over'; } // the whole screen is snake
    if (this.eaten % BONUS_EVERY === 0) {
      const at = this._free(true);
      if (at) this.bonus = { ...at, left: BONUS_TICKS, kind: Math.floor(Math.random() * CRITTERS.length) };
    }
    return 'eat';
  }

  /* ---------- drawing ---------- */
  _dot(x, y, on = 1) { if (x >= 0 && y >= 0 && x < DW && y < DH) this.dots[y * DW + x] = on; }

  _box(x, y, w, h, on = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this._dot(x + i, y + j, on); }

  _frame(x, y, w, h) { this._box(x, y, w, h); this._box(x + 1, y + 1, w - 2, h - 2, 0); }

  _art(rows, x, y, size = 1) { rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') this._box(x + i * size, y + j * size, size, size); })); }

  _text(text, x, y, size = 1) { // x null: centred
    let at = x == null ? Math.round((DW - (text.length * 4 - 1) * size) / 2) : x;
    for (const c of text) {
      [...(FONT[c] || '')].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row & (4 >> i)) this._box(at + i * size, y + j * size, size, size); });
      at += 4 * size;
    }
  }

  _part(i) { // one piece of the snake, shaped by its neighbours
    const q = this.body[i], x = 1 + q.x * 4, y = 10 + q.y * 4;
    if (i === 0) {
      const [dx, dy] = this.dir, next = this._ahead(this.dir);
      const rows = [this.food, ...this._bonusCells()].some((f) => f && same(f, next)) ? BITE : HEAD;
      for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) if (rows[v][u] === '#') this._dot(x + (dx ? (dx > 0 ? u : 3 - u) : v), y + (dy ? (dy > 0 ? u : 3 - u) : v));
      return;
    }
    const links = [this.body[i - 1], this.body[i + 1]].filter(Boolean).map((n) => Object.values(DIRS).find(([dx, dy]) => same(n, { x: wrap(q.x + dx, COLS), y: wrap(q.y + dy, ROWS) })) || [0, 0]);
    if (q.fat) { this._box(x, y + 1, 4, 2); this._box(x + 1, y, 2, 4); } else if (links.length > 1) this._box(x + 1, y + 1, 2, 2);
    links.forEach(([dx, dy]) => { if (dx) this._box(x + (dx > 0 ? 2 : 0), y + 1, 2, 2); else if (dy) this._box(x + 1, y + (dy > 0 ? 2 : 0), 2, 2); });
    if (links.length < 2) return;
    const [a, b] = links;
    if (a[0] + b[0] === 0 && a[1] + b[1] === 0) { this._dot(x + 1, y + 2, 0); if (q.fat) this._dot(x + 2, y + 1, 0); } // scales
    else this._dot(x + (a[0] + b[0] > 0 ? 1 : 2), y + (a[1] + b[1] > 0 ? 1 : 2), 0); // rounded corner
  }

  _menu(best) {
    this._art(TITLE, 8, 4, 3);
    this._frame(33, 24, 24, 16);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (this._wall(x, y)) this._dot(34 + x, 25 + y);
    const name = MAZES[this.maze].name;
    this._text(name, null, 44);
    this._text('<', 22, 44);
    this._text('>', 66, 44);
    this._text('A TO START', null, 53);
    if (best) this._text('BEST ' + best, null, 61);
  }

  _field() {
    this._text(String(this.score).padStart(4, '0'), 1, 1);
    if (this.bonus) {
      this._art(CRITTERS[this.bonus.kind], 72, 2);
      this._text(String(this.bonus.left).padStart(2, '0'), 82, 1);
      this._art(CRITTERS[this.bonus.kind], 1 + this.bonus.x * 4, 10 + this.bonus.y * 4);
    } else this._text('LEVEL ' + this.level, 62, 1);
    this._box(0, 7, 90, 1);
    this._frame(0, 9, 90, 58);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (this._wall(x, y)) { this._box(1 + x * 4, 10 + y * 4, 4, 4); this._dot(2 + x * 4, 11 + y * 4, 0); this._dot(3 + x * 4, 12 + y * 4, 0); }
    if (this.food) this._art(FOOD, 1 + this.food.x * 4, 10 + this.food.y * 4);
    if (Math.floor(this.dying * 7) % 2 === 0) for (let i = this.body.length - 1; i >= 0; i--) this._part(i);
  }

  _notice(lines) {
    const h = lines.length * 8 + 5, y = 38 - (h >> 1);
    this._box(17, y - 1, 57, h + 2, 0);
    this._frame(18, y, 55, h);
    lines.forEach((t, i) => this._text(t, null, y + 4 + i * 8));
  }

  draw(g, W, H, best) {
    this.dots.fill(0);
    if (!this.playing && !this.over) this._menu(best);
    else {
      this._field();
      if (this.over) this._notice(['GAME OVER', 'SCORE ' + this.score, 'BEST ' + best, 'A AGAIN']);
      else if (this.stopped) this._notice(['PAUSED', 'A TO GO ON']);
    }
    g.fillStyle = LCD;
    g.fillRect(0, 0, W, H);
    [[SHADE, 3], [INK, 0]].forEach(([colour, off]) => { // the dots throw a faint shadow on the glass
      g.fillStyle = colour;
      for (let y = 0; y < DH; y++) {
        for (let x = 0; x < DW; x++) {
          if (!this.dots[y * DW + x]) continue;
          const from = x;
          while (x < DW && this.dots[y * DW + x]) x++;
          g.fillRect(1 + from * DOT + off, 2 + y * DOT + off, (x - from) * DOT, DOT);
        }
      }
    });
  }
}
