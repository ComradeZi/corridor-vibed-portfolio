/* Runs a game from ../gadget on the TV: input, pause and best score. Games draw on 640 x 480. */

export const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyZ: 'a', Space: 'a', Enter: 'a', KeyX: 'b' };
const W = 640, H = 480;
const CUES = { eat: 'coin', clear: 'level', over: 'over' };

export class Player {
  constructor(canvas, { store, cue, changed }) {
    Object.assign(this, { canvas, store, cue, changed });
    this.g = canvas.getContext('2d', { alpha: false });
    this.held = {};
    this.def = null;
    this.paused = false;
    this.loop = this.loop.bind(this);
  }

  open(def) {
    this.def = def;
    this.best = Number(this.store.get(def.best)) || 0;
    this.game = new def.play(false); // shows its own start screen
    this.held = {};
    this.paused = false;
    this.told = null;
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  close() { cancelAnimationFrame(this.raf); this.def = null; this.paused = false; }

  resize(w, h) {
    const k = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k);
  }

  get running() { return !!this.def && this.game.playing; }

  pause(on) {
    if (on && !this.running) return;
    this.held = {};
    this.paused = on;
    if (!on && this.game) this.game.stopped = false;
  }

  toggle() { this.pause(!(this.paused || (this.game && this.game.stopped))); }

  input(key, down) {
    if (!this.def) return;
    const was = this.held[key];
    this.held[key] = down;
    if (!down || was) return;
    this.cue('press');
    if (this.paused) { if (key === 'a') this.pause(false); return; }
    if (key === 'a' && !this.game.playing) { this.game = new this.def.play(true, this.game); this.cue('start'); return; }
    this.game.press(key);
  }

  release() { this.held = {}; }

  loop(now) {
    if (!this.def) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)), h = this.held;
    this.last = now;
    if (!this.paused) {
      const e = this.game.step(dt, (h.right ? 1 : 0) - (h.left ? 1 : 0), !!h.down);
      if (e === 'over' && this.game.score > this.best) { this.best = this.game.score; this.store.set(this.def.best, this.best); }
      if (e) this.cue(CUES[e]);
    }
    const state = !this.running ? 'idle' : this.paused || this.game.stopped ? 'pause' : 'play';
    if (state !== this.told) { this.told = state; this.changed(state); }
    this.draw();
  }

  draw() {
    const g = this.g;
    g.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
    this.game.draw(g, W, H, this.best);
    if (!this.paused) return;
    g.fillStyle = 'rgba(14,12,20,.6)'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '54px "Dela Gothic One", sans-serif'; g.fillText('Paused', W / 2, 210);
    g.font = '700 28px "Familjen Grotesk", sans-serif'; g.fillText('Press A to carry on', W / 2, 278);
  }
}
