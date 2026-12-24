/* The whole animation as a function of time. Nothing here remembers the last frame,
   so any moment can be shown directly (add ?t=26 to the address to open at 26 seconds). */
import * as THREE from "three";
import { SIZE, THICK, PIECE } from "./mooncake.js";

export const LENGTH = 41.9;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, f) => a + (b - a) * f;
const smooth = (f) => f * f * (3 - 2 * f);
const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)));
const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));

// Eased value from [time, value] pairs. Values may be numbers or arrays.
function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [ta, a] = keys[i - 1], [tb, b] = keys[i];
      const f = smooth((t - ta) / (tb - ta));
      return Array.isArray(a) ? a.map((v, k) => mix(v, b[k], f)) : mix(a, b, f);
    }
  }
  return keys.at(-1)[1];
}

/* ---- where things are ---- */

const CAKE = { x: 1.2, z: 0, turn: -0.3 };
const FLAT = {   // centre of the cake once it lies on its back
  x: CAKE.x + Math.sin(CAKE.turn) * -(THICK / 2 + SIZE),
  z: Math.cos(CAKE.turn) * -(THICK / 2 + SIZE),
};
const SEAT = { x: 5.75, z: 1.9, turn: -0.12 };
const MOON_TURN = Math.PI - 0.08;

const FALL = 11.25;
const CUTS = [19.4, 21.1];
const SERVE = 22.5, HANDOVER = 25;
const NIBBLES = [26.1, 27.5, 28.9, 30.3, 31.7];
const LOOK_UP = 35.5;

/* ---- the rabbit's path: one entry per hop ---- */

const hops = [];
let here = { x: -15.5, y: 0, z: 4.6, turn: 1.55 };
function hop(start, time, height, to, spin = 0) {
  const next = { ...here, ...to };
  hops.push({ start, time, height, from: here, to: next, spin });
  here = next;
}
hop(0.9, 0.62, 1.5, { x: -11.8, z: 4.6 });
hop(1.52, 0.62, 1.6, { x: -8.2, z: 4.2, turn: 1.75 });
hop(2.14, 0.62, 1.4, { x: -5, z: 2.6, turn: 1.9 });
hop(3.1, 0.55, 0.8, { x: -3.1, z: 1.5, turn: 2.05 });
hop(6.6, 0.5, 0.5, { x: -3.9, z: 0.1, turn: Math.PI / 2 });
// straight over the top with a full twist
hop(9.4, 1.25, 4.7, { x: 5.4, z: 0.4, turn: 0.2 }, -Math.PI * 2);
hop(12.15, 0.42, 0.7, { turn: -0.9 });
hop(13.5, 0.95, 2.9, { x: FLAT.x, y: THICK, z: FLAT.z, turn: 0.25 });
hop(14.65, 0.55, 1.5, { turn: -0.35 });
hop(15.3, 0.6, 1.9, { turn: 0.3 });
hop(16.6, 0.85, 1.5, { x: SEAT.x, y: 0, z: SEAT.z, turn: SEAT.turn });
hop(33.8, 0.6, 1.7, {});
hop(34.55, 0.8, 1.3, { x: 4.4, z: 3, turn: MOON_TURN });

function place(t) {
  let h = null;
  for (const k of hops) if (t >= k.start) h = k;
  if (!h) return { ...hops[0].from, air: 0, f: 0, crouch: anticipation(t), height: 0 };
  const f = clamp((t - h.start) / h.time), air = clamp((f - 0.12) / 0.76);
  const e = air;
  return {
    x: mix(h.from.x, h.to.x, e),
    y: mix(h.from.y, h.to.y, smooth(e)) + h.height * 4 * e * (1 - e),
    z: mix(h.from.z, h.to.z, e),
    turn: mix(h.from.turn, h.to.turn, smooth(e)) + h.spin * smooth(e),
    air: e > 0 && e < 1 ? 1 : 0, f: e, height: h.height,
    crouch: Math.max(anticipation(t), landing(t)),
  };
}
function anticipation(t) {
  let c = 0;
  for (const k of hops) {
    const lead = 0.1 + k.height * 0.06, off = k.start + k.time * 0.12;
    if (t > off - lead && t < off + 0.05) c = Math.max(c, t < off ? smooth(clamp((t - off + lead) / lead)) : 1 - (t - off) / 0.05);
  }
  return c;
}
function landing(t) {
  let c = 0;
  for (const k of hops) {
    const d = t - (k.start + k.time * 0.88);
    if (d > 0 && d < 0.4) c = Math.max(c, Math.sin(Math.min(1, d / 0.09) * Math.PI / 2) * Math.pow(1 - d / 0.4, 1.4) * clamp(0.55 + k.height * 0.14, 0, 1));
  }
  return c;
}

/* ---- the cake ---- */

function cakeFall(t) {
  const sniffed = t > 4.9 && t < 6.2 ? Math.sin((t - 4.9) * 11) * 0.035 * Math.exp(-(t - 4.9) * 2.6) : 0;
  const land = 9.4 + 1.25 * 0.88;
  if (t < land) return Math.max(0, sniffed);
  if (t < FALL) return Math.sin(((t - land) / (FALL - land)) * Math.PI) * 0.16;
  const down = 0.85, q = Math.PI / 2, d = t - FALL;
  if (d < down) return q * Math.pow(d / down, 2.6);
  const b = d - down;
  if (b < 0.28) return q - Math.sin((b / 0.28) * Math.PI) * 0.1;
  if (b < 0.44) return q - Math.sin(((b - 0.28) / 0.16) * Math.PI) * 0.03;
  return q;
}
function cakePress(t) {   // squeezed a little when the rabbit lands on it
  let s = 0;
  for (const land of [13.5 + 0.95 * 0.88, 14.65 + 0.55 * 0.88, 15.3 + 0.6 * 0.88]) {
    const d = t - land;
    if (d > 0 && d < 0.7) s += Math.sin(d * 16) * Math.exp(-d * 7) * 0.2;
  }
  return 1 - s;
}

const cakeMatrix = (() => {
  const base = new THREE.Matrix4(), tip = new THREE.Matrix4(), up = new THREE.Matrix4(), size = new THREE.Matrix4();
  return (t) => {
    base.makeRotationY(CAKE.turn).setPosition(CAKE.x, 0, CAKE.z);
    const back = new THREE.Vector3(0, 0, -THICK / 2).applyMatrix4(base);
    base.setPosition(back);
    tip.makeRotationX(-cakeFall(t));
    const press = cakePress(t);
    size.makeScale(1, 1, press);
    up.makeTranslation(0, SIZE, (THICK / 2) * press);
    return base.multiply(tip).multiply(up).multiply(size).clone();
  };
})();

const ray = (a) => new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).applyAxisAngle(new THREE.Vector3(0, 1, 0), CAKE.turn);
const MIDDLE = (PIECE[0] + PIECE[1]) / 2;
const OUT = ray(MIDDLE);

/* ---- the knife ---- */

const BLADE = 3.6;
const REST = { p: [9.2, 0.06, 5.6], yaw: 0.22, roll: Math.PI / 2 };
// The blade points along its own +x, so aim it back towards the middle of the cake.
function knifeAt(angle, height, back = 0) {
  const d = ray(angle), reach = BLADE - 0.12 + back;
  return { p: [FLAT.x + d.x * reach, height, FLAT.z + d.z * reach], yaw: Math.atan2(d.z, -d.x), roll: 0 };
}
function under(slide, height, shift = [0, 0]) {
  const reach = BLADE + slide;
  return { p: [FLAT.x + OUT.x * reach + shift[0], height, FLAT.z + OUT.z * reach + shift[1]], yaw: Math.atan2(OUT.z, -OUT.x), roll: Math.PI / 2 };
}
const TRAVEL = [SEAT.x - 0.35 - (FLAT.x + OUT.x * 1), SEAT.z + 2.2 - (FLAT.z + OUT.z * 1)];
const knifeKeys = [
  [17.6, REST], [18.6, knifeAt(PIECE[0], 3.6)], [19, knifeAt(PIECE[0], 1.9)],
  [CUTS[0], knifeAt(PIECE[0], 0.9, 0.3)], [CUTS[0] + 0.22, knifeAt(PIECE[0], 0.45, -0.1)], [CUTS[0] + 0.45, knifeAt(PIECE[0], 0.03, 0.1)],
  [CUTS[0] + 0.95, knifeAt(PIECE[0], 2.1)], [CUTS[1] - 0.3, knifeAt(PIECE[1], 2.1)],
  [CUTS[1], knifeAt(PIECE[1], 0.9, 0.3)], [CUTS[1] + 0.22, knifeAt(PIECE[1], 0.45, -0.1)], [CUTS[1] + 0.45, knifeAt(PIECE[1], 0.03, 0.1)],
  [CUTS[1] + 0.9, knifeAt(PIECE[1], 1.7, 0.6)],
  [SERVE, under(2, 0.12)], [SERVE + 0.5, under(0.35, 0.04)], [SERVE + 0.65, under(0.35, 0.04)],
  [SERVE + 1.35, under(0.35, 1.9, [TRAVEL[0] * 0.45, TRAVEL[1] * 0.5])],
  [HANDOVER - 0.45, under(0.35, 1.15, TRAVEL)], [HANDOVER, under(0.35, 0.95, TRAVEL)],
  [HANDOVER + 0.7, under(3.4, 1.4, TRAVEL)], [HANDOVER + 1.7, REST],
];
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), euler = new THREE.Euler();
const turnOf = (k, q) => q.setFromEuler(euler.set(k.roll, k.yaw, 0, "YXZ"));
function knife(t) {
  let a = knifeKeys[0], b = a;
  for (let i = 0; i < knifeKeys.length; i++) if (t >= knifeKeys[i][0]) { a = knifeKeys[i]; b = knifeKeys[i + 1] ?? a; }
  const f = a === b ? 0 : smooth(clamp((t - a[0]) / (b[0] - a[0])));
  return {
    position: new THREE.Vector3(...a[1].p.map((v, i) => mix(v, b[1].p[i], f))),
    quaternion: turnOf(a[1], qa).clone().slerp(turnOf(b[1], qb), f),
  };
}

/* ---- the piece: on the cake, on the knife, then in the rabbit's paws ---- */

const eaten = (t) => NIBBLES.filter((n) => t > n + 0.55).length;

function piece(t) {
  const m = cakeMatrix(t);
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3();
  const slide = 0.3 * ramp(t, CUTS[1] + 0.45, CUTS[1] + 0.95);
  m.decompose(pos, quat, scale);
  pos.addScaledVector(OUT, slide);
  if (t > SERVE) {
    const k = knife(Math.max(t, SERVE + 0.65)).position, k0 = knife(SERVE + 0.65).position;
    if (t > SERVE + 0.65) pos.add(k.sub(k0));
  }
  const held = ramp(t, HANDOVER - 0.25, HANDOVER + 0.45);
  if (held > 0) {
    const lift = track(t, NIBBLES.flatMap((n, i) => [[n - 0.35, [0, 0.36, 0.66, 0.9, 1.08][i]], [n + 0.7, [0, 0.36, 0.66, 0.9, 1.08][i]]]));
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), SEAT.turn);
    const hold = new THREE.Vector3(0, 2.72 + lift + Math.sin(t * 2.1) * 0.015, 2.02).applyQuaternion(turn).add(new THREE.Vector3(SEAT.x, 0, SEAT.z));
    const upright = turn.multiply(new THREE.Quaternion().setFromEuler(euler.set(-0.1, 0, -Math.PI / 2 - MIDDLE, "XYZ")));
    const from = held < 1 ? pos : hold;
    pos.lerpVectors(from, hold, held);
    quat.slerp(upright, held);
  }
  return { position: pos, quaternion: quat, scale, bites: eaten(t), visible: eaten(t) < NIBBLES.length };
}

/* ---- the rabbit's body language ---- */

function rabbit(t) {
  const p = place(t), before = place(t - 0.07);
  const rise = (p.y - before.y) / 0.07;
  const big = clamp(p.height / 2.5, 0.35, 1);
  const flight = p.air ? Math.cos(p.f * Math.PI) : 0;
  const lookAround = pulse(t, 2.95, 3.05, 3.1, 3.2);

  let nibble = 0, chew = 0;
  for (const n of NIBBLES) {
    nibble = Math.max(nibble, pulse(t, n - 0.3, n, n + 0.6, n + 0.85));
    chew = Math.max(chew, pulse(t, n + 0.7, n + 0.85, n + 1.15, n + 1.4));
  }
  const eating = pulse(t, HANDOVER, HANDOVER + 0.5, 32.6, 33.3);
  const awake = 1 - ramp(t, LOOK_UP, LOOK_UP + 1.2);
  const flinch = CUTS.reduce((s, c) => Math.max(s, pulse(t, c + 0.3, c + 0.4, c + 0.5, c + 1)), pulse(t, 11.95, 12.05, 12.3, 13.1));

  let look = track(t, [
    [3.6, 0], [4, -0.1], [5.6, -0.1], [6.2, 0], [7, 0], [7.4, -0.75], [8, -0.75], [8.4, 0.15], [9.1, 0],
    [10.7, 0], [11.1, -0.9], [12.2, -0.8], [12.7, 0], [15.9, 0], [16.1, 0.35], [16.5, 0.1], [17.4, 0],
    [17.8, 0.7], [18.6, -0.5], [22.1, -0.55], [23.1, -0.5], [24.6, -0.1], [25.3, 0], [32.9, 0], [33.3, 0.25], [33.7, 0], [LOOK_UP + 0.3, 0], [36.9, -0.06], [LENGTH, 0.04],
  ]);
  let nod = track(t, [
    [3.6, 0], [4.1, 0.3], [5.9, 0.3], [6.4, 0], [7, 0], [7.4, 0.1], [8.5, 0.12], [9.1, 0],
    [10.7, 0], [11.1, 0.25], [12.1, 0.4], [13.1, 0.1], [15.8, 0], [16.2, 0.35], [16.6, 0],
    [17.8, 0.1], [18.7, -0.05], [19.5, 0.3], [22.2, 0.25], [23.8, 0], [24.9, 0.25], [25.7, 0.15], [32.3, 0.12], [32.9, -0.12], [33.6, 0], [LOOK_UP, 0], [36.9, -0.26],
  ]);
  nod += nibble * (0.17 + Math.sin(t * 38) * 0.05) + chew * Math.sin(t * 24) * 0.025 + p.crouch * 0.12;

  const sniffAt = pulse(t, 3.9, 4.2, 5.9, 6.3);
  const lean = sniffAt * (0.2 + Math.sin(t * 5) * 0.03) + nibble * 0.05 - flinch * 0.09 + p.crouch * 0.12;
  const blinkAt = [2.9, 5.5, 8.1, 11.1, 16.25, 18.2, 23.5, 25.5, 28.4, 31.2, 33.1];
  const blink = Math.max(...blinkAt.map((b) => pulse(t, b, b + 0.05, b + 0.1, b + 0.17)), pulse(t, 32.6, 32.7, 32.95, 33.05));

  const drag = clamp(-rise * 0.055, -0.75, 0.6);
  const idle = Math.sin(t * 1.7) * 0.03;
  const perk = pulse(t, 10.8, 11, 12.9, 13.5) + flinch * 0.6;
  const twitch = (at) => pulse(t, at, at + 0.06, at + 0.1, at + 0.24) * 0.35;
  const calm = eating * -0.22 + (1 - awake) * 0.2;
  const breath = Math.sin(t * 3.1) * 0.006;

  return {
    x: p.x, y: p.y, z: p.z, turn: p.turn,
    pitch: -flight * 0.42 * big,
    squash: 1 - p.crouch * 0.13 + (p.air ? Math.abs(flight) * 0.07 : 0) + breath,
    crouch: p.crouch * 0.3,
    lean, sway: Math.sin(t * 1.3) * 0.012,
    look, nod, tilt: track(t, [[7.1, 0], [7.6, 0.16], [8.6, 0.16], [9, 0], [15.9, 0], [16.2, -0.15], [16.6, 0], [32.7, 0], [33.1, 0.12], [33.6, 0], [36.5, 0], [37.9, 0.07]]),
    sniff: Math.sin(t * 21) * clamp(0.35 + sniffAt + nibble + chew - p.air, 0, 1.4) + lookAround,
    earL: drag + idle + calm + perk * 0.12 - twitch(5) - twitch(7.9) - twitch(27.2) - twitch(37.5),
    earR: drag - idle + calm + perk * 0.12 - twitch(4.4) - twitch(23.1) - twitch(30) - twitch(38.9),
    earOut: 0.03 + clamp(Math.abs(rise) * 0.012, 0, 0.16) + eating * 0.1 - perk * 0.05,
    earFlop: -0.12 * eating,
    kick: p.air ? clamp(Math.sin(p.f * Math.PI) * 0.75 * big, 0, 0.75) : 0,
    tail: Math.sin(t * 17) * 0.25 * pulse(t, HANDOVER, HANDOVER + 0.4, 33.3, 33.9) ,
    hold: Math.max(eating, pulse(t, HANDOVER - 0.8, HANDOVER, 32.5, 33.3)),
    pawUp: track(t, [[NIBBLES[0], 0], [NIBBLES[4], 0.62]]) * eating,
    blink,
  };
}

/* ---- crumbs ---- */

const crumbs = [];
{
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const scatter = (time, at, n, push, floor = 0.04) => {
    for (let i = 0; i < n; i++) {
      crumbs.push({
        time: time + rand() * 0.35, floor, size: 0.025 + rand() * 0.04, spin: rand() * 6,
        p: [at[0] + (rand() - 0.5) * 0.3, at[1], at[2] + (rand() - 0.5) * 0.3],
        v: [(rand() - 0.5) * push, rand() * push * 0.9, (rand() - 0.3) * push],
      });
    }
  };
  CUTS.forEach((c, i) => { const d = ray(PIECE[i]); scatter(c + 0.2, [FLAT.x + d.x * 1.75, 0.6, FLAT.z + d.z * 1.75], 9, 1.6); });
  const mouth = [SEAT.x + Math.sin(SEAT.turn) * 2, 2.75, SEAT.z + Math.cos(SEAT.turn) * 2];
  for (const n of NIBBLES) scatter(n + 0.05, mouth, 9, 1.5);
}
export const CRUMBS = crumbs.length;
export function crumb(i, t, out) {
  const c = crumbs[i], d = t - c.time;
  if (d < 0) return 0;
  const g = 9.5 * 1.6, fall = (c.v[1] + Math.sqrt(c.v[1] ** 2 + 2 * g * (c.p[1] - c.floor))) / g, k = Math.min(d, fall);
  out.set(c.p[0] + c.v[0] * k, c.p[1] + c.v[1] * k - 0.5 * g * k * k, c.p[2] + c.v[2] * k);
  return c.size;
}

/* ---- the camera ---- */

const shots = [
  [0, [0, 7.6, 32, 0, 4.7, 0]], [1, [0, 7.4, 31, 0, 4.6, 0]],
  [4.1, [-1.4, 4.6, 17.5, -0.9, 2.7, 0.4]], [6.2, [-0.6, 4.4, 16.5, -0.7, 2.6, 0.4]],
  [9.2, [0.8, 3.4, 25, 0.8, 4.6, 0]], [10.6, [1.6, 3.6, 25, 1.4, 4.4, 0]],
  [13.3, [4.6, 7.4, 22, 2.6, 3.6, -0.8]], [15.8, [3.8, 7.6, 21, 2.5, 3.6, -1]], [17.3, [4.4, 7.8, 19, 3, 2.8, -0.4]],
  [18.5, [4.9, 8.2, 14, 3.4, 1.5, 0]], [22.3, [4.4, 8, 13, 3.5, 1.3, 0]],
  [25.5, [5.4, 4.9, 15, 4.9, 2.6, 1.4]], [31.3, [4.6, 4, 13, 4.9, 2.8, 1.8]],
  [33.5, [4.4, 4.4, 14.5, 4.8, 2.8, 1.8]], [38.5, [0, 7.6, 32, 0, 4.7, 0]],
];

const FADE = 1.1;

export function story(t) {
  const c = track(t, shots);
  return {
    rabbit: rabbit(t), cake: cakeMatrix(t), piece: piece(t), knife: knife(t),
    camera: { from: c.slice(0, 3), to: c.slice(3) },
    light: ramp(t, 0, FADE) * (1 - ramp(t, LENGTH - FADE, LENGTH - 0.05)),
  };
}
