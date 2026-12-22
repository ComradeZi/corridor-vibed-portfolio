/* =============================================================================
   BARTON TING — sound
   -----------------------------------------------------------------------------
   Everything is synthesised live with Web Audio, so there is nothing to
   download. A soft chord and scattered notes change with each project's world;
   footsteps, wind and small effects follow what happens on screen.
   ========================================================================== */

// chord: semitones above root (4 pad voices), scale: notes for the melody
export const TONES = {
  bright: { root: 53, chord: [0, 7, 16, 23], scale: [0, 2, 4, 7, 9, 12, 14, 16], bpm: 104, density: 0.55, wave: 'triangle', cut: 1500 },
  dark:   { root: 45, chord: [0, 7, 12, 15], scale: [0, 1, 3, 7, 8, 12, 13], bpm: 76, density: 0.3, wave: 'sawtooth', cut: 620 },
  space:  { root: 48, chord: [0, 7, 14, 19], scale: [0, 7, 12, 14, 19, 24], bpm: 60, density: 0.35, wave: 'sine', cut: 1100 },
  disco:  { root: 50, chord: [0, 7, 15, 22], scale: [0, 3, 5, 7, 10, 12, 15], bpm: 116, density: 0.5, wave: 'triangle', cut: 1200, beat: true },
  retro:  { root: 55, chord: [0, 7, 12, 16], scale: [0, 4, 7, 11, 12, 16, 19], bpm: 126, density: 0.75, wave: 'square', cut: 900 },
  warm:   { root: 52, chord: [0, 7, 11, 16], scale: [0, 2, 4, 7, 11, 12], bpm: 84, density: 0.4, wave: 'triangle', cut: 950 },
  glass:  { root: 57, chord: [0, 7, 14, 21], scale: [0, 2, 4, 7, 9, 12, 14], bpm: 72, density: 0.45, wave: 'sine', cut: 1800 },
  paper:  { root: 55, chord: [0, 5, 12, 16], scale: [0, 2, 5, 7, 9, 12], bpm: 96, density: 0.5, wave: 'triangle', cut: 1300 },
  night:  { root: 46, chord: [0, 10, 15, 19], scale: [0, 3, 5, 7, 10, 12, 15], bpm: 68, density: 0.35, wave: 'sine', cut: 800 },
};
const ORDER = Object.keys(TONES);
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
    delay.delayTime.value = 0.36;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.42;
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.45;
    this.echo.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(this.music);

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.Q.value = 0.8;
    this.padFilter.frequency.value = 700;
    this.padFilter.connect(this.music);
    this.pad = [0, 1, 2, 3].map((i) => {
      const gain = ctx.createGain();
      gain.gain.value = i === 0 ? 0.075 : 0.04;
      gain.connect(this.padFilter);
      return [-5, 5].map((cents) => {
        const o = ctx.createOscillator();
        o.type = i === 0 ? 'triangle' : 'sawtooth';
        o.detune.value = cents;
        o.frequency.value = 110;
        o.connect(gain);
        o.start();
        return o;
      });
    });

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
    if (tone && tone !== this.tone) this._setTone(tone, t);
    if (quiet !== this.quiet) {
      this.quiet = quiet;
      this.music.frequency.setTargetAtTime(quiet ? 420 : 9000, t, 0.25);
      this.musicGain.gain.setTargetAtTime(quiet === 2 ? 0 : quiet ? 0.5 : 1, t, 0.3);
    }
    this.windFilter.frequency.setTargetAtTime(260 + speed * 1500, t, 0.08);
    this.windGain.gain.setTargetAtTime(quiet ? 0 : speed * speed * 0.3, t, 0.1);

    // notes are booked slightly ahead so they stay in time
    const T = TONES[this.tone];
    if (!T) return;
    if (this.next < t - 0.2) this.next = t + 0.05; // back from a hidden tab
    while (this.next < t + 0.18) {
      this._beatStep(T, this.next);
      this.next += 30 / T.bpm;
      this.step++;
    }
  }

  _setTone(name, t) {
    this.tone = name;
    const T = TONES[name];
    this.pad.forEach((pair, i) => pair.forEach((o) => {
      o.frequency.setTargetAtTime(hz(T.root - 12 + T.chord[i]), t, 0.35);
    }));
    this.padFilter.frequency.setTargetAtTime(T.cut, t, 0.5);
  }

  _beatStep(T, at) {
    if (Math.random() < T.density * (this.step % 2 ? 0.55 : 0.9)) {
      const note = T.scale[Math.floor(Math.random() * T.scale.length)];
      this._note(hz(T.root + 12 + note), at, { wave: T.wave, gain: T.wave === 'square' ? 0.02 : 0.05, len: 0.7, out: this.music, echo: true });
    }
    if (T.beat) {
      if (this.step % 2 === 0) this._thump(at, 120, 0.22, this.music);
      else this._hiss(at, 7000, 0.035, 0.05, this.music);
    }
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
    const T = TONES[this.tone] || TONES.bright;
    switch (name) {
      case 'step':
        this._hiss(t, 900 + Math.random() * 500, value ? 0.07 : 0.035, 0.05);
        this._thump(t, 90 + Math.random() * 20, value ? 0.09 : 0.045);
        break;
      case 'jump': this._note(value > 1 ? 420 : 260, t, { wave: 'triangle', gain: 0.12, len: 0.24, to: value > 1 ? 1150 : 700 }); break;
      case 'land': this._thump(t, 130, 0.2); this._hiss(t, 600, 0.09, 0.09); break;
      case 'wave': [0, 4, 7].forEach((n, i) => this._note(hz(T.root + 24 + n), t + i * 0.09, { gain: 0.07, len: 0.25, echo: true })); break;
      case 'collect': [0, 7, 12, 19, 24].forEach((n, i) => this._note(hz(T.root + 24 + n), t + i * 0.055, { wave: 'triangle', gain: 0.1, len: 0.5, echo: true })); break;
      case 'finale': [0, 4, 7, 12, 16, 19, 24, 28, 31, 36].forEach((n, i) => this._note(hz(60 + n), t + i * 0.09, { wave: 'triangle', gain: 0.11, len: 1.1, echo: true })); break;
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
