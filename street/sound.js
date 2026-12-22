/* =============================================================================
   BARTON TING — sound
   -----------------------------------------------------------------------------
   Everything is synthesised live with Web Audio, so there is nothing to
   download. One cosy tune plays along the whole street and each shop picks the
   instrument that carries the melody; footsteps, wind and small effects follow
   what happens on screen.
   ========================================================================== */

// lead: who plays the melody, drums: how loud the kit is. Key and tempo never change.
export const TONES = {
  bright: { lead: 'marimba', drums: 1 },
  dark:   { lead: 'keys', drums: 0.7 },
  space:  { lead: 'bell', drums: 0.6 },
  disco:  { lead: 'keys', drums: 1.2 },
  retro:  { lead: 'marimba', drums: 1.1 },
  warm:   { lead: 'keys', drums: 0.9 },
  glass:  { lead: 'bell', drums: 0.7 },
  paper:  { lead: 'whistle', drums: 0.9 },
  night:  { lead: 'whistle', drums: 0.6 },
};
const ORDER = Object.keys(TONES);

/* The tune: F major, 16 steps to a bar. Notes are MIDI numbers. */
const ROOT = 53;
const STEP = 60 / 96 / 4; // 96 beats a minute
const SWING = 0.16;       // how late the in-between steps fall
const CHORDS = {
  F: { bass: 41, keys: [57, 60, 64, 67] },
  Dm: { bass: 38, keys: [53, 57, 60, 64] },
  Gm: { bass: 43, keys: [58, 62, 65, 69] },
  C: { bass: 36, keys: [58, 62, 64, 67] },
  Bb: { bass: 46, keys: [57, 60, 62, 65] },
  Am: { bass: 45, keys: [55, 60, 64, 67] },
};
// each bar: chord, then melody notes as [step, note, length in steps]
const VERSE = [
  ['F', [0, 69, 3], [3, 72, 3], [6, 74, 4], [10, 72, 4]],
  ['Dm', [0, 69, 3], [3, 67, 3], [6, 65, 8]],
  ['Gm', [0, 67, 3], [3, 70, 3], [6, 74, 4], [10, 72, 2], [12, 70, 3]],
  ['C', [0, 67, 3], [3, 69, 3], [6, 67, 8]],
  ['F', [0, 69, 3], [3, 72, 3], [6, 77, 4], [10, 76, 2], [12, 74, 3]],
  ['Dm', [0, 72, 6], [8, 69, 2], [10, 72, 5]],
  ['Gm', [0, 74, 3], [3, 72, 3], [6, 70, 4], [10, 69, 2], [12, 67, 3]],
  ['C', [0, 69, 3], [3, 67, 9]],
];
const BRIDGE = [
  ['Bb', [0, 74, 6], [8, 77, 2], [10, 74, 5]],
  ['Am', [0, 72, 6], [8, 76, 2], [10, 72, 5]],
  ['Gm', [0, 70, 3], [3, 69, 3], [6, 67, 4], [10, 69, 2], [12, 70, 3]],
  ['C', [0, 72, 10]],
  ['Bb', [0, 74, 3], [3, 77, 3], [6, 79, 6], [12, 77, 3]],
  ['Am', [0, 76, 3], [3, 74, 3], [6, 72, 8]],
  ['Gm', [2, 70, 2], [4, 72, 2], [6, 74, 4], [10, 72, 2], [12, 69, 3]],
  ['C', [0, 67, 12]],
];
const REST = [['F'], ['Dm'], ['Gm'], ['C', [8, 72, 2], [10, 74, 5]], ['F'], ['Dm'], ['Gm'], ['C', [8, 67, 2], [10, 72, 5]]];
const SONG = [...VERSE, ...BRIDGE, ...VERSE, ...REST];
const STRUMS = [[[0, 6], [6, 4], [11, 4]], [[2, 4], [6, 5], [12, 4]]]; // [step, length], bars alternate
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

export function toneFor(project, index) {
  const name = project && project.world && project.world.sound;
  return TONES[name] ? name : ORDER[((index % ORDER.length) + ORDER.length) % ORDER.length];
}

export class Sound {
  constructor() {
    this.on = false;
    this.ctx = null;
    this.tone = '';
  }

  get supported() { return !!(window.AudioContext || window.webkitAudioContext); }

  // must be called from a click or key press the first time
  setOn(on) {
    this.on = on && this.supported;
    if (this.on && !this.ctx) this._build(new (window.AudioContext || window.webkitAudioContext)());
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    clearTimeout(this._sleep);
    if (this.on) {
      this.ctx.resume();
      this.next = t + 0.1;
      this.step -= this.step % 16; // come back in at the start of a bar
      this.master.gain.setTargetAtTime(0.8, t, 0.25);
    } else {
      this.master.gain.setTargetAtTime(0, t, 0.08);
      this._sleep = setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 600);
    }
  }

  _build(ctx) {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.ratio.value = 8;
    this.master.connect(limit).connect(ctx.destination);

    // music goes through a filter that closes while a project page is open
    this.music = ctx.createBiquadFilter();
    this.music.type = 'lowpass';
    this.music.frequency.value = 9000;
    this.musicGain = ctx.createGain();
    this.music.connect(this.musicGain).connect(this.master);

    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = STEP * 3;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.25;
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.22;
    this.echo.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(this.music);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = noise;
    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.Q.value = 0.9;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();

    this.next = ctx.currentTime + 0.1;
    this.step = 0;
  }

  // per frame. speed 0..1, quiet: 0 full music, 1 page open, 2 silent (a video plays)
  update({ tone, speed = 0, quiet = 0 }) {
    if (!this.on || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (tone) this.tone = tone;
    if (quiet !== this.quiet) {
      this.quiet = quiet;
      this.music.frequency.setTargetAtTime(quiet ? 900 : 9000, t, 0.25);
      this.musicGain.gain.setTargetAtTime(quiet === 2 ? 0 : quiet ? 0.5 : 1, t, 0.3);
    }
    this.windFilter.frequency.setTargetAtTime(260 + speed * 1500, t, 0.08);
    this.windGain.gain.setTargetAtTime(quiet ? 0 : speed * speed * 0.3, t, 0.1);

    // notes are booked slightly ahead so they stay in time
    const T = TONES[this.tone];
    if (!T) return;
    if (this.next < t - 0.2) this.next = t + 0.05; // back from a hidden tab
    while (this.next < t + 0.18) {
      this._playStep(T, this.next + (this.step % 2 ? STEP * SWING : 0));
      this.next += STEP;
      this.step++;
    }
  }

  _playStep(T, at) {
    const bar = Math.floor(this.step / 16) % SONG.length, s = this.step % 16;
    const [name, ...melody] = SONG[bar], chord = CHORDS[name], out = this.music;

    STRUMS[bar % 2].forEach(([on, len]) => {
      if (on === s) chord.keys.forEach((n, i) => this._keys(n, at + i * 0.012, len * STEP * 2, 0.034));
    });
    const low = { 0: [0, 6], 6: [7, 2], 8: [0, 5], 14: [7, 2] }[s];
    if (low) {
      this._note(hz(chord.bass + low[0]), at, { gain: low[0] ? 0.09 : 0.14, len: low[1] * STEP * 1.5, out });
      this._note(hz(chord.bass + low[0] + 12), at, { wave: 'triangle', gain: 0.025, len: low[1] * STEP, out }); // so small speakers have a bass too
    }
    melody.forEach(([on, n, len]) => { if (on === s) this._lead(T.lead, n, at, len * STEP); });

    if (s === 0 || s === 10) this._thump(at, 110, 0.2 * T.drums, out);
    if (s === 4 || s === 12) this._hiss(at, 1900, 0.06 * T.drums, 0.11, out);
    if (s % 2 === 0) this._hiss(at, 7500, (s % 4 ? 0.028 : 0.014) * T.drums, 0.045, out);
  }

  _keys(n, at, len, gain, echo = false) { // a soft electric piano
    const out = this.music;
    this._note(hz(n), at, { gain, len, out, echo });
    this._note(hz(n + 12), at, { gain: gain * 0.3, len: len * 0.5, out });
    this._note(hz(n + 28), at, { gain: gain * 0.07, len: 0.12, out });
  }

  _lead(kind, n, at, len) {
    const out = this.music;
    if (kind === 'marimba') {
      this._note(hz(n), at, { gain: 0.11, len: 0.5, out, echo: true });
      this._note(hz(n + 24), at, { gain: 0.025, len: 0.09, out });
    } else if (kind === 'bell') {
      this._note(hz(n + 12), at, { gain: 0.05, len: 1.1, out, echo: true });
      this._note(hz(n + 24), at, { gain: 0.012, len: 0.5, out });
    } else if (kind === 'whistle') this._note(hz(n), at, { wave: 'triangle', gain: 0.075, len: len * 1.6 + 0.15, out, echo: true });
    else this._keys(n, at, len * 1.6 + 0.3, 0.085, true);
  }

  _note(freq, at, { wave = 'sine', gain = 0.1, len = 0.3, to = 0, out = this.master, echo = false } = {}) {
    const { ctx } = this;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(out);
    if (echo) g.connect(this.echo);
    o.start(at);
    o.stop(at + len + 0.05);
  }

  _thump(at, freq, gain, out = this.master) {
    this._note(freq, at, { gain, len: 0.16, to: 38, out });
  }

  _hiss(at, freq, gain, len, out = this.master) {
    const { ctx } = this;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.7;
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random() * 1.5);
    s.stop(at + len + 0.02);
  }

  /* one-shot effects */
  play(name, value = 0) {
    if (!this.on || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'step':
        this._hiss(t, 900 + Math.random() * 500, value ? 0.07 : 0.035, 0.05);
        this._thump(t, 90 + Math.random() * 20, value ? 0.09 : 0.045);
        break;
      case 'jump': this._note(value > 1 ? 420 : 260, t, { wave: 'triangle', gain: 0.12, len: 0.24, to: value > 1 ? 1150 : 700 }); break;
      case 'land': this._thump(t, 130, 0.2); this._hiss(t, 600, 0.09, 0.09); break;
      case 'wave': [0, 4, 7].forEach((n, i) => this._note(hz(ROOT + 24 + n), t + i * 0.09, { gain: 0.07, len: 0.25, echo: true })); break;
      case 'collect': [0, 7, 12, 19, 24].forEach((n, i) => this._note(hz(ROOT + 24 + n), t + i * 0.055, { wave: 'triangle', gain: 0.1, len: 0.5, echo: true })); break;
      case 'finale': [0, 4, 7, 12, 16, 19, 24, 28, 31, 36].forEach((n, i) => this._note(hz(ROOT + 12 + n), t + i * 0.09, { wave: 'triangle', gain: 0.11, len: 1.1, echo: true })); break;
      case 'open': this._note(180, t, { gain: 0.12, len: 0.4, to: 540 }); this._hiss(t, 2400, 0.05, 0.35); break;
      case 'close': this._note(480, t, { gain: 0.09, len: 0.3, to: 160 }); break;
      case 'gather': this._note(520, t, { gain: 0.1, len: 0.6, to: 70 }); this._hiss(t, 1200, 0.08, 0.6); break;
      case 'tick': this._note(1100, t, { gain: 0.035, len: 0.05 }); break;
      case 'bell': [0, 0.16].forEach((d) => { this._note(1568, t + d, { gain: 0.07, len: 0.6, echo: true }); this._note(2350, t + d, { gain: 0.03, len: 0.4 }); }); break;
      case 'meow': this._note(560, t, { wave: 'sawtooth', gain: 0.03, len: 0.13, to: 900 }); this._note(880, t + 0.12, { wave: 'sawtooth', gain: 0.035, len: 0.28, to: 480 }); break;
      default:
    }
  }
}
