/* The background music: an original slow tune in D, played live from a score.
   Like on the old consoles, every instrument is a short, low-quality sample that
   is made once and then replayed at other pitches through one shared echo.

   To change the tune: CHORDS and TUNES hold one entry per bar, FORM is the order
   of the parts. Notes are [beat, note number, length in beats]; 60 is middle C. */

const BPM = 72, SWING = 0.07, RATE = 22050; // SWING: how late the off-beats fall, in beats
const BEAT = 60 / BPM, BAR = BEAT * 4;

const CHORDS = {
  a: [[43, 59, 62, 66, 69], [42, 57, 61, 64, 69], [40, 55, 59, 62, 66], [45, 55, 59, 62, 64], [38, 57, 61, 64, 66], [47, 57, 61, 62, 66], [40, 55, 59, 62, 66], [45, 55, 59, 61, 64]],
  b: [[46, 57, 62, 65, 69], [48, 55, 62, 64, 69], [38, 57, 61, 64, 66], [38, 54, 57, 61, 64], [43, 58, 62, 65, 69], [48, 58, 62, 64, 67], [42, 57, 61, 64, 66], [45, 55, 59, 62, 64]],
};
const TUNES = {
  a: [
    [[0, 78, 1.5], [1.5, 76, 0.5], [2, 74, 1], [3, 71, 1]], [[0, 73, 1.5], [1.5, 69, 0.5], [2, 73, 2]],
    [[0, 71, 0.5], [0.5, 74, 0.5], [1, 76, 1], [2, 78, 1], [3, 79, 1]], [[0, 76, 3]],
    [[0, 81, 1.5], [1.5, 78, 0.5], [2, 76, 1], [3, 74, 1]], [[0, 78, 1], [1, 74, 1], [2, 73, 1], [3, 74, 1]],
    [[0, 71, 1], [1, 74, 1], [2, 79, 1.5], [3.5, 78, 0.5]], [[0, 76, 3]],
  ],
  b: [
    [[0, 74, 1], [1, 77, 1], [2, 81, 1.5], [3.5, 79, 0.5]], [[0, 79, 1.5], [1.5, 76, 0.5], [2, 74, 2]],
    [[0, 78, 1], [1, 76, 0.5], [1.5, 74, 0.5], [2, 69, 2]], [[1, 69, 0.5], [1.5, 74, 0.5], [2, 76, 0.5], [2.5, 78, 1.5]],
    [[0, 81, 1.5], [1.5, 79, 0.5], [2, 77, 1], [3, 74, 1]], [[0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 1], [3, 74, 1]],
    [[0, 73, 1], [1, 76, 1], [2, 73, 1.5], [3.5, 74, 0.5]], [[0, 76, 2.5]],
  ],
};
// each part: which chords, who plays the tune, and what plays along
const FORM = [
  { part: 'a', bars: 4, pad: 1 },
  { part: 'a', bars: 8, tune: 'box', pad: 1, bass: 1 },
  { part: 'a', bars: 8, tune: 'box', pad: 1, bass: 1, drums: 1, twinkle: 1 },
  { part: 'b', bars: 8, tune: 'flute', pad: 1, bass: 1, drums: 1 },
  { part: 'a', bars: 8, tune: 'flute', echo: 1, pad: 1, bass: 1, drums: 1 },
  { part: 'a', bars: 8, pad: 1, bass: 1, twinkle: 1 },
  { part: 'b', bars: 8, tune: 'box', pad: 1, bass: 1, drums: 1, twinkle: 1 },
];
const SCORE = FORM.flatMap((f) => Array.from({ length: f.bars }, (_, i) => ({ ...f, i, last: i === f.bars - 1 })));

/* ------------------------------- instruments ----------------------------- */
const TAU = Math.PI * 2, hz = (n) => 440 * 2 ** ((n - 69) / 12), sin = Math.sin, exp = Math.exp;
const VOICES = { // seconds, spacing of the samples in semitones, and the sound at time t
  keys: { len: 3.2, step: 6, wave: (t, f) => (sin(TAU * f * t + sin(TAU * f * t) * (1.5 * exp(-t * 3.2) + 0.25)) * exp(-t * 1.15) + sin(TAU * f * 7 * t) * 0.09 * exp(-t * 16)) * Math.min(1, t * 160) },
  box: { len: 2, step: 5, wave: (t, f) => (sin(TAU * f * t) * exp(-t * 2.6) + sin(TAU * f * 3.98 * t) * 0.22 * exp(-t * 9) + sin(TAU * f * 9.6 * t) * 0.07 * exp(-t * 26)) * Math.min(1, t * 300) },
  flute: { len: 3, step: 4, wave: (t, f) => { const v = Math.min(1, Math.max(0, t - 0.28) * 2.2), p = TAU * f * t + sin(TAU * 4.8 * t) * f * 0.00105 * v; return (sin(p) + sin(2 * p) * 0.13 + sin(3 * p) * 0.055 + (Math.random() - 0.5) * (0.05 + 0.3 * exp(-t * 26))) * Math.min(1, t * 17) * 0.8; } },
  pad: { len: 6, step: 7, wave: (t, f) => { let s = 0; for (const [d, g] of [[0.9972, 1], [1, 0.8], [1.0031, 1]]) { const p = TAU * f * d * t; s += g * (sin(p) + sin(2 * p) * 0.36 + sin(3 * p) * 0.15 + sin(4 * p) * 0.06); } return s * 0.3; } },
  bass: { len: 2.6, step: 6, wave: (t, f) => (sin(TAU * f * t) + sin(TAU * f * 2 * t) * 0.32 * exp(-t * 5) + sin(TAU * f * 3 * t) * 0.12 * exp(-t * 12)) * exp(-t * 0.9) * Math.min(1, t * 90) },
};
const DRUMS = {
  kick: [0.4, (t) => sin(TAU * (48 * t + 5.5 * (1 - exp(-t * 34)))) * exp(-t * 11)],
  snare: [0.3, (t, n) => (n - DRUMS.old * 0.55) * exp(-t * 19) * 0.62 + sin(TAU * 178 * t) * exp(-t * 28) * 0.35],
  hat: [0.09, (t, n) => (n - DRUMS.old) * exp(-t * 62) * 0.6],
  shake: [0.13, (t, n) => (n - DRUMS.old) * Math.min(1, t * 45) * exp(-t * 34) * 0.5],
};

export class Music {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.cache = new Map();
    this.at = 0;        // bar of the score
    this.next = 0;      // when that bar starts
    const node = (kind, set = {}) => { const n = ctx['create' + kind](); for (const k in set) { if (n[k] instanceof AudioParam) n[k].value = set[k]; else n[k] = set[k]; } return n; };
    this.level = node('Gain', { gain: 0 });                                  // fades and ducking
    this.tone = node('BiquadFilter', { type: 'lowpass', frequency: 6200, Q: 0.3 });
    const thin = node('BiquadFilter', { type: 'highpass', frequency: 38 });
    const glue = node('DynamicsCompressor', { threshold: -20, ratio: 2.5, attack: 0.02, release: 0.3, knee: 12 });
    const tape = ctx.createDelay(0.1);                                       // a worn tape, never quite in tune
    tape.delayTime.value = 0.012;
    [[0.43, 0.00055], [3.1, 0.00003]].forEach(([f, d]) => { const o = node('Oscillator', { frequency: f }), g = node('Gain', { gain: d }); o.connect(g).connect(tape.delayTime); o.start(); });
    this.bus = node('Gain', { gain: 1 });
    this.bus.connect(tape).connect(glue).connect(thin).connect(this.tone).connect(this.level).connect(out);

    const hall = node('Convolver', { buffer: this.hall(2.8) }), wet = node('Gain', { gain: 0.5 });
    this.send = node('Gain', { gain: 1 });
    this.send.connect(hall).connect(wet).connect(this.bus);
    const echo = ctx.createDelay(1), back = node('Gain', { gain: 0.3 }), dark = node('BiquadFilter', { type: 'lowpass', frequency: 2300 });
    echo.delayTime.value = BEAT * 0.75;
    this.echo = node('Gain', { gain: 1 });
    this.echo.connect(echo).connect(dark).connect(back).connect(echo);
    dark.connect(this.bus);
    dark.connect(this.send);

    const dust = node('BufferSource', { buffer: this.dust(7), loop: true }), dg = node('Gain', { gain: 0.16 });
    dust.connect(dg).connect(this.bus);
    dust.start();
  }

  make(seconds, fn, channels = 1, rate = RATE) {
    const n = Math.ceil(seconds * rate), b = this.ctx.createBuffer(channels, n, rate);
    for (let c = 0; c < channels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = fn(i / rate, i, c); }
    return b;
  }
  hall(s) { let low = [0, 0]; return this.make(s, (t, i, c) => { low[c] += ((Math.random() * 2 - 1) - low[c]) * (0.1 + 0.4 * exp(-t * 2.5)); return low[c] * exp(-t * 2.3) * Math.min(1, t * 60) * 0.75; }, 2, this.ctx.sampleRate); }
  dust(s) { let pop = 0, low = 0; return this.make(s, () => { if (Math.random() < 9 / RATE) pop = (Math.random() - 0.5) * (0.3 + Math.random() ** 3); pop *= 0.72; low += ((Math.random() * 2 - 1) - low) * 0.12; return pop + low * 0.045; }); }
  sample(name, note) { // nearest recorded pitch, crushed a little like a cartridge sample
    const v = VOICES[name], root = Math.round(note / v.step) * v.step, key = name + root;
    if (!this.cache.has(key)) { const f = hz(root), fade = v.len - 0.06; this.cache.set(key, this.make(v.len, (t) => Math.round(v.wave(t, f) * Math.min(1, (v.len - t) / (v.len - fade)) * 700) / 1400)); }
    return [this.cache.get(key), 2 ** ((note - root) / 12)];
  }
  drum(name) {
    if (!this.cache.has(name)) { DRUMS.old = 0; const [len, fn] = DRUMS[name]; this.cache.set(name, this.make(len, (t) => { const n = Math.random() * 2 - 1, y = fn(t, n); DRUMS.old = n; return y; })); }
    return this.cache.get(name);
  }
  hit(buffer, rate, when, gain, { len = 9, attack = 0, release = 0.25, pan = 0, hall = 0, echo = 0 } = {}) {
    const x = this.ctx, s = x.createBufferSource(), g = x.createGain(), end = when + len;
    s.buffer = buffer;
    s.playbackRate.value = rate;
    if (attack) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + attack); } else g.gain.setValueAtTime(gain, when);
    g.gain.setValueAtTime(gain, Math.max(when + attack, end));
    g.gain.linearRampToValueAtTime(0, Math.max(when + attack, end) + release);
    let to = g;
    if (x.createStereoPanner) { to = x.createStereoPanner(); to.pan.value = pan; g.connect(to); }
    s.connect(g);
    to.connect(this.bus);
    if (hall) { const h = x.createGain(); h.gain.value = hall; to.connect(h).connect(this.send); }
    if (echo) { const e = x.createGain(); e.gain.value = echo; to.connect(e).connect(this.echo); }
    s.start(when);
    s.stop(end + release + attack + 0.05);
  }
  play(name, note, when, beats, gain, more) { const [b, r] = this.sample(name, note); this.hit(b, r, when, gain, { len: beats * BEAT, ...more }); }

  bar(n, t0) { // everything that sounds in bar n
    const s = SCORE[n % SCORE.length], [low, ...chord] = CHORDS[s.part][s.i], tune = s.tune && TUNES[s.part][s.i];
    const time = (beat) => t0 + (beat + (beat % 1 === 0.5 ? SWING : 0)) * BEAT + Math.random() * 0.012, soft = () => 0.88 + Math.random() * 0.24;
    chord.forEach((k, i) => { // electric piano: a slow roll, then a small answer
      this.play('keys', k, time(0) + i * 0.028, 2.3, 0.105 * soft(), { pan: -0.25 + i * 0.14, hall: 0.28, release: 0.5 });
      if (i && (s.i % 2 || !s.tune)) this.play('keys', k, time(2.5) + i * 0.02, 1.2, 0.062 * soft(), { pan: -0.25 + i * 0.14, hall: 0.3, release: 0.5 });
    });
    if (s.pad) chord.slice(0, 3).forEach((k, i) => this.play('pad', k, t0, 3.6, 0.034, { attack: 1, release: 1.3, pan: (i - 1) * 0.5, hall: 0.5 }));
    if (s.bass) { this.play('bass', low, time(0), 1.6, 0.26, { release: 0.12 }); this.play('bass', s.i % 4 === 3 ? low + 7 : low, time(2.5), 1.1, 0.19, { release: 0.12 }); }
    if (tune) tune.forEach(([b, k, l]) => {
      const box = s.tune === 'box';
      this.play(s.tune, k, time(b), box ? 4 : l * 0.96, (box ? 0.17 : 0.112) * soft(), { pan: 0.08, hall: box ? 0.42 : 0.6, echo: 0.22, attack: box ? 0 : 0.03, release: box ? 0.3 : 0.16 });
      if (s.echo && b % 2 === 0) this.play('box', k + 12, time(b), 3, 0.036, { pan: 0.4, hall: 0.6 });
    });
    if (s.twinkle) [0, 1, 2, 3, 2, 1].forEach((c, i) => { if (Math.random() < 0.82) this.play('box', chord[c] + 12, time(1 + i * 0.5), 2, 0.03 * soft(), { pan: i % 2 ? 0.55 : -0.55, hall: 0.6, echo: 0.3 }); });
    if (s.drums) {
      const d = (name, b, g, pan = 0, hall = 0.05) => this.hit(this.drum(name), 1, time(b), g * soft(), { pan, hall });
      d('kick', 0, 0.36); d('kick', 2.5, 0.27); if (s.i % 4 === 3) d('kick', 3.5, 0.17);
      d('snare', 1, 0.15, 0.05, 0.22); d('snare', 3, 0.16, 0.05, 0.22);
      for (let b = 0; b < 4; b += 0.5) d(b % 1 ? 'shake' : 'hat', b, b % 1 ? 0.075 : 0.05, 0.3);
    }
  }

  start() {
    if (this.timer) return;
    this.next = this.ctx.currentTime + 0.12;
    const fill = () => { while (this.next < this.ctx.currentTime + 1.4) { this.bar(this.at, Math.max(this.next, this.ctx.currentTime)); this.at = (this.at + 1) % SCORE.length; this.next += BAR; } };
    fill();
    this.timer = setInterval(fill, 250);
  }
  stop() { clearInterval(this.timer); this.timer = 0; }
  mood(level, bright, seconds = 1.2) { // louder or softer, clear or as if from the next room
    const t = this.ctx.currentTime;
    this.level.gain.cancelScheduledValues(t);
    this.level.gain.setTargetAtTime(level, t, seconds / 3);
    this.tone.frequency.setTargetAtTime(bright, t, seconds / 3);
  }
}
export const LENGTH = SCORE.length * BAR;
