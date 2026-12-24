import * as THREE from 'three';
import { canvas, texture, mesh, clamp, lerp, smooth, fract, noise, slab } from './util.js';
import { Rope, ropeMaterials, knot } from './rope.js';

// Sandal space: toe at -y, heel at +y, tread and badge face +z, footbed faces -z.
const TOE = -2.3, HEEL = 2.3, THICK = 0.25, R = 0.1, SCALE = 3.5;
const BADGE = { x: 0, y: 0.66, turn: -0.5 };
const HOLES = [{ x: -0.02, y: -1.2, r: 0.17 }, { x: -0.5, y: 0.98, r: 0.12 }, { x: 0.53, y: 0.34, r: 0.12 }];
const [TOE_HOLE, LEFT_HOLE, RIGHT_HOLE] = HOLES;
const HALF_W = 1.25, HALF_L = 2.4;

const halfWidth = (y) => {
  const body = lerp(1.03, 0.66, smooth(-1.25, 1.1, y));
  const toe = y < -1.15 ? Math.sqrt(Math.max(0, 1 - ((-1.15 - y) / 1.15) ** 2)) : 1;
  const heel = y > 1.65 ? Math.sqrt(Math.max(0, 1 - ((y - 1.65) / 0.65) ** 2)) : 1;
  return body * toe * heel;
};
const centre = (y) => 0.09 * Math.cos(((y - TOE) / (HEEL - TOE)) * Math.PI * 2);

const wave = (x, y) => Math.abs(fract((y + 0.42 * x + 0.05 * noise(x * 2 + 5, y * 2)) / 0.33) - 0.5) * 2;
const arch = (x, y) => { const k = y + 0.42 * x; return smooth(0.02, 0.08, k) * (1 - smooth(1.24, 1.3, k)); };
const tread = (x, y) => THICK - 0.13 * (1 - smooth(0.28, 0.58, wave(x, y))) * (1 - arch(x, y));

function paint(w, h, shade) {
  return canvas(w, h, (g) => {
    const img = g.createImageData(w, h);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const x = ((px + 0.5) / w * 2 - 1) * HALF_W, y = (1 - (py + 0.5) / h * 2) * HALF_L;
      const c = shade(x, y), i = (py * w + px) * 4;
      const hole = HOLES.some((o) => Math.hypot(x - o.x, y - o.y) < o.r);
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = hole ? 0 : 255;
    }
    g.putImageData(img, 0, 0);
  });
}

const INK = [15, 15, 18];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const stroke = (d, w) => 1 - smooth(w * 0.7, w * 1.3, d);
const holeInk = (x, y) => Math.max(...HOLES.map((o) => stroke(Math.abs(Math.hypot(x - o.x, y - o.y) - o.r - 0.015), 0.022)));

function treadPaint(x, y) {
  const a = arch(x, y), w = wave(x, y), n = noise(x * 5, y * 5);
  let c = mix([172, 170, 172], [216, 229, 235], Math.max(a, smooth(0.36, 0.5, w)));
  const line = stroke(Math.abs(w - 0.43) * 0.165, 0.014 + 0.007 * n);
  const scratch = stroke(Math.abs(w - 0.72 - 0.12 * n) * 0.165, 0.005) * (noise(x * 2.3 + 20, y * 6) > 0.15 ? 0.8 : 0);
  const k = y + 0.42 * x;
  const edges = Math.max(stroke(Math.abs(k - 0.05), 0.014), stroke(Math.abs(k - 1.27), 0.014));
  const rim = stroke(halfWidth(y) - Math.abs(x - centre(y)), 0.022 + 0.01 * n);
  return mix(c, INK, Math.max((1 - a) * Math.max(line, scratch), edges, rim, holeInk(x, y)));
}

// Contour-line wood grain, like the drawn footbed.
const grain = (x, y) => {
  const d1 = Math.hypot((x + 0.1) * 1.25, (y + 1.35) * 0.85), d2 = Math.hypot((x - 0.2) * 1.5, (y - 0.3) * 0.9), d3 = Math.hypot(x * 1.7, (y - 1.9) * 0.8);
  const k = 5, blend = -Math.log(Math.exp(-k * d1) + Math.exp(-k * d2) + Math.exp(-k * d3)) / k;
  return blend * 7 + 0.9 * noise(x * 1.7 + 3, y * 1.7);
};
function footbedPaint(x, y) {
  const inset = halfWidth(y) - Math.abs(x - centre(y)), e = 0.01;
  const end = Math.min(y - TOE, HEEL - y);
  const border = Math.min(inset, end);
  const f = grain(x, y), slope = Math.hypot(grain(x + e, y) - f, grain(x, y + e) - f) / e;
  const line = stroke(Math.abs(fract(f) - 0.5) / Math.max(slope, 1.5), 0.012 + 0.005 * noise(x * 4, y * 4));
  const inside = smooth(0.1, 0.11, border);
  const c = mix([214, 226, 232], mix([216, 207, 176], [198, 187, 152], 0.5 + 0.5 * noise(x * 1.4, y * 1.4 + 8)), inside);
  return mix(c, INK, Math.max(line * inside, stroke(Math.abs(border - 0.105), 0.015), stroke(border, 0.02), holeInk(x, y)));
}

function grid(rows, cols, at) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const y = lerp(TOE, HEEL, (1 - Math.cos((i / rows) * Math.PI)) / 2);
    for (let j = 0; j <= cols; j++) {
      const [x, z] = at(y, j / cols);
      pos.push(x, y, z);
      uv.push((x / HALF_W + 1) / 2, (y / HALF_L + 1) / 2);
      if (i < rows && j < cols) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Edge of the sole: rubber lugs drawn with ink, laid out along the length and down the wall.
const sidePaint = (s) => texture(canvas(2048, 64, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let px = 0; px < w; px++) {
    const y = lerp(TOE, HEEL, (px + 0.5) / w), x = centre(y) + s * halfWidth(y);
    const lug = wave(x, y), flat = arch(x, y);
    for (let py = 0; py < h; py++) {
      const q = (py + 0.5) / h, n = noise(y * 6, q * 3);
      const cut = (1 - flat) * (1 - smooth(0.5, 0.58, q + 0.05 * n));
      const c = mix([205, 219, 226], [150, 152, 158], cut * (1 - smooth(0.38, 0.48, lug)));
      const ink = Math.max(cut * stroke(Math.abs(lug - 0.43) * 0.165, 0.013), stroke(Math.abs(q - 0.56 - 0.03 * n), 0.022), stroke(1 - q, 0.05), stroke(q, 0.05));
      img.data.set([...mix(c, INK, ink), 255], (py * w + px) * 4);
    }
  }
  g.putImageData(img, 0, 0);
}));

function soleParts() {
  const at = (y, s) => centre(y) + s * halfWidth(y);
  const side = (s) => {
    const g = grid(420, 5, (y, v) => {
      const q = s > 0 ? v : 1 - v, x = at(y, s);
      return [x + s * 0.035 * Math.sin(q * Math.PI) * Math.min(1, halfWidth(y) * 3), lerp(tread(x, y), -THICK, q)];
    });
    const { position: p, normal: n, uv } = g.attributes, e = 0.004;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), y0 = Math.max(TOE, y - e), y1 = Math.min(HEEL, y + e);
      const dx = at(y1, s) - at(y0, s), dy = y1 - y0, l = Math.hypot(dx, dy), q = (i % 6) / 5;
      n.setXYZ(i, (s * dy) / l, (-s * dx) / l, 0);
      uv.setXY(i, (y - TOE) / (HEEL - TOE), 1 - (s > 0 ? q : 1 - q));
    }
    return g;
  };
  return {
    tread: grid(420, 110, (y, v) => { const x = at(y, v * 2 - 1); return [x, tread(x, y)]; }),
    footbed: grid(120, 24, (y, v) => [at(y, 1 - v * 2), -THICK]),
    sides: [side(1), side(-1)],
  };
}

const infinityCurve = new (class extends THREE.Curve {
  getPoint(u, out = new THREE.Vector3()) {
    const t = u * Math.PI * 2, d = 1 + Math.sin(t) ** 2, a = 0.27;
    return out.set((a * Math.cos(t)) / d, (a * 1.3 * Math.sin(t) * Math.cos(t)) / d, 0.022 * Math.sin(t));
  }
})();

const glowMap = texture(canvas(256, 256, (g) => {
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(60,255,95,.75)'); r.addColorStop(0.25, 'rgba(40,225,75,.32)'); r.addColorStop(0.6, 'rgba(25,170,60,.08)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
}));

// Rope wound around the forefoot at changing angles, then back out through the side hole.
function wrapCurve() {
  const pts = [new THREE.Vector3(TOE_HOLE.x, TOE_HOLE.y, -0.1), new THREE.Vector3(TOE_HOLE.x + 0.05, TOE_HOLE.y - 0.02, THICK + 0.1)];
  const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e, steps = 44, turns = 2.75;
  for (let i = 3; i <= steps - 2; i++) {
    const q = i / steps, a = Math.PI * 0.5 - turns * Math.PI * 2 * q;
    const y = lerp(-1.25, -0.15, q) + 0.62 * Math.sin(q * 7.5 + 0.6) * Math.cos(a);
    const loose = 1 + 0.16 * (1 + Math.sin(q * 23));
    pts.push(new THREE.Vector3(centre(y) + (halfWidth(y) + 0.19) * loose ** 0.6 * pow(Math.cos(a), 0.32), y, (THICK + 0.15) * loose * pow(Math.sin(a), 0.35)));
  }
  pts.push(new THREE.Vector3(RIGHT_HOLE.x + 0.12, RIGHT_HOLE.y - 0.12, -THICK - 0.14), new THREE.Vector3(RIGHT_HOLE.x, RIGHT_HOLE.y, 0));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

// The strap a foot would slip under, standing slack above the footbed.
const strapCurve = () => new THREE.CatmullRomCurve3([
  [TOE_HOLE.x, TOE_HOLE.y, 0.05], [TOE_HOLE.x, TOE_HOLE.y + 0.05, -0.55], [0.35, -0.55, -1.05], [0.85, 0.1, -0.85], [0.92, 0.75, -0.6],
  [0.75, 1.75, -0.75], [0, 2.4, -0.85], [-0.78, 1.8, -0.7], [-0.95, 1.05, -0.62], [-0.7, 0.9, -0.42], [LEFT_HOLE.x, LEFT_HOLE.y, -0.05],
].map((p) => new THREE.Vector3(...p)), false, 'centripetal');

const ROUTES = [
  { from: [-62, -30, -32], bend: [-6, 9, -25], to: [2, 52, -32] },
  { from: [70, 14, -34], bend: [6, 10, -25], to: [-74, -8, -28] },
  { from: [34, -34, -120], bend: [-9, 24, -12], to: [-22, 36, 62] },
];
const FIRST = 10, EVERY = 27, FLIGHT = 19;

const e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(), centreAt = new THREE.Vector3();

export class Sandals {
  constructor(scene) {
    const parts = soleParts();
    const glow = canvas(256, 492, (g, w, h) => {
      const x = (BADGE.x / HALF_W + 1) / 2 * w, y = (1 - BADGE.y / HALF_L) / 2 * h;
      const r = g.createRadialGradient(x, y, 0, x, y, w * 0.56);
      r.addColorStop(0, '#2bd84a'); r.addColorStop(0.35, '#168a30'); r.addColorStop(0.7, '#06300f'); r.addColorStop(1, '#000');
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
    const treadMap = texture(paint(768, 1474, treadPaint)), bedMap = texture(paint(768, 1474, footbedPaint)), glowTex = texture(glow);
    const wrap = wrapCurve(), strap = strapCurve();
    const local = ropeMaterials(R), world = ropeMaterials(R * SCALE);
    const inkHull = new THREE.MeshBasicMaterial({ color: '#08080a', side: THREE.BackSide });
    inkHull.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.022;');
    };
    const walls = [1, -1].map((s) => new THREE.MeshStandardMaterial({ map: sidePaint(s), roughness: 0.8 }));
    const bore = new THREE.MeshStandardMaterial({ color: '#111114', roughness: 1, side: THREE.DoubleSide });

    this.group = new THREE.Group();
    scene.add(this.group);
    this.shoes = [0, 1].map((i) => {
      const shoe = new THREE.Group(), flip = i ? -1 : 1;
      shoe.matrixAutoUpdate = false;
      this.group.add(shoe);

      const treadMat = new THREE.MeshStandardMaterial({ map: treadMap, alphaTest: 0.5, roughness: 0.75, emissive: '#ffffff', emissiveMap: glowTex });
      mesh(parts.tread, treadMat, shoe);
      mesh(parts.footbed, new THREE.MeshStandardMaterial({ map: bedMap, alphaTest: 0.5, roughness: 0.8, emissive: '#ffffff', emissiveMap: bedMap, emissiveIntensity: 0.3 }), shoe);
      parts.sides.forEach((g, k) => { mesh(g, walls[k], shoe); mesh(g, inkHull, shoe).castShadow = false; });
      for (const o of HOLES) mesh(new THREE.CylinderGeometry(o.r, o.r, THICK * 2 - 0.02, 24, 1, true), bore, shoe, o.x, o.y, 0).rotation.x = Math.PI / 2;

      const badge = new THREE.Group();
      badge.position.set(BADGE.x, BADGE.y, THICK);
      badge.rotation.z = BADGE.turn;
      shoe.add(badge);
      const plate = new THREE.MeshStandardMaterial({ color: '#0c5a1f', roughness: 0.5, emissive: '#0c8a28' });
      const sign = new THREE.MeshStandardMaterial({ color: '#2fbf49', roughness: 0.35, emissive: '#22ff4e' });
      const ink = new THREE.MeshBasicMaterial({ color: '#04140a' });
      mesh(slab(0.8, 0.46, 0.05, 0.03), ink, badge, 0, 0, 0.02);
      mesh(slab(0.75, 0.41, 0.07, 0.02), plate, badge, 0, 0, 0.03);
      const under = mesh(new THREE.TubeGeometry(infinityCurve, 120, 0.062, 8, true), ink, badge, 0, 0, 0.055);
      under.scale.z = 0.7;
      mesh(new THREE.TubeGeometry(infinityCurve, 120, 0.043, 10, true), sign, badge, 0, 0, 0.088);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      halo.position.set(BADGE.x, BADGE.y, THICK + 0.35);
      halo.scale.setScalar(3.4);
      shoe.add(halo);
      const lamp = new THREE.PointLight('#2dff58', 0, 20, 1.7);
      lamp.position.set(BADGE.x, BADGE.y, THICK + 0.9);
      shoe.add(lamp);

      new Rope(shoe, 420, R, local).fromCurve(wrap);
      new Rope(shoe, 220, R, local).fromCurve(strap);

      return { shoe, flip, treadMat, plate, sign, halo, lamp, tail: new Rope(this.group, 260, R * SCALE, world), knot: knot(this.group, R * SCALE, world) };
    });
    this.twine = [0, 1].map(() => new Rope(this.group, 300, R * SCALE, world));
    this.M = [new THREE.Matrix4(), new THREE.Matrix4()];
    this.tmp = new THREE.Matrix4();
    this.ends = Array.from({ length: 6 }, () => new THREE.Vector3());
  }

  // Where shoe i is at time t. A pure function of time, so laces can look up where their anchor used to be.
  pose(i, route, t, out) {
    const u = t / FLIGHT, w = 1 - u, mid = t - FLIGHT / 2;
    centreAt.set(0, 0, 0);
    ['x', 'y', 'z'].forEach((k, n) => { centreAt[k] = w * w * route.from[n] + 2 * w * u * (2 * route.bend[n] - (route.from[n] + route.to[n]) / 2) + u * u * route.to[n]; });
    const orbit = 0.35 + mid * 0.13, s = i ? -1 : 1;
    v.set(Math.cos(orbit) * 8 * s, Math.sin(orbit) * 6.5 * s, Math.sin(mid * 0.31 + 1) * 3.5 * s).add(centreAt);
    if (i) e.set(0.35 + 0.25 * Math.sin(mid * 0.4), Math.PI * smooth(2.5, 9, mid) + Math.PI + 0.35, -0.7 - mid * 0.1);
    else e.set(-0.3 + 0.35 * Math.sin(mid * 0.33), -0.3 + 0.55 * Math.sin(mid * 0.29), -0.35 + mid * 0.085);
    one.set(SCALE * (i ? -1 : 1), SCALE, SCALE);
    return out.compose(v, q.setFromEuler(e), one);
  }

  update(time, camera, steady) {
    const since = time - FIRST, lap = Math.floor(since / EVERY), t = since - lap * EVERY;
    const on = since >= 0 && t < FLIGHT + 2;
    this.group.visible = on;
    if (!on) { for (const s of this.shoes) s.lamp.intensity = 0; return; }
    const route = ROUTES[lap % ROUTES.length];

    this.shoes.forEach((s, i) => {
      this.pose(i, route, t, this.M[i]);
      s.shoe.matrix.copy(this.M[i]);
      s.shoe.matrixWorldNeedsUpdate = true;

      // Slow neon swell with a double wink, kept well under flashing-light limits.
      const p = fract(time / 3.4 + i * 0.37);
      const dip = (c) => 1 - 0.92 * Math.exp(-(((p - c) / 0.035) ** 2));
      const lit = steady ? 0.8 : (0.78 + 0.22 * Math.sin(p * Math.PI * 2)) * dip(0.6) * dip(0.76);
      s.sign.emissiveIntensity = 0.08 + 1.9 * lit;
      s.plate.emissiveIntensity = 0.05 + 0.32 * lit;
      s.treadMat.emissiveIntensity = 0.42 * lit;
      s.lamp.intensity = 16 * lit;
      v.set(0, 0, 1).transformDirection(this.M[i]);
      one.setFromMatrixPosition(this.M[i]).sub(camera.position).normalize();
      s.halo.material.opacity = 0.55 * lit * smooth(0, 0.6, -v.dot(one));

      // Loose end: each point follows where the shoe was a moment earlier, so it trails and whips.
      const n = s.tail.count, reach = 7.4;
      for (let k = 0; k < n; k++) {
        const a = k / (n - 1), d = a * reach, amp = 0.95 * smooth(0, 0.5, a);
        this.pose(i, route, t - a * 2.1, this.tmp);
        const up = smooth(0, 0.1, a);
        s.tail.points[k].set(
          LEFT_HOLE.x - d * 0.62 + amp * Math.sin(a * 6.8 - time * 0.55 + i),
          LEFT_HOLE.y + d * 0.55 * up + amp * 0.9 * Math.cos(a * 5.6 - time * 0.42),
          -0.1 + 0.55 * up + amp * 0.7 * Math.sin(a * 6 + time * 0.38 + i * 2),
        ).applyMatrix4(this.tmp);
      }
      s.tail.update();
      const end = s.tail.points[n - 1];
      s.knot.position.copy(end);
      s.knot.quaternion.setFromUnitVectors(v.set(0, 1, 0), one.subVectors(end, s.tail.points[n - 6]).normalize());
    });

    // Two laces run shoe to shoe, twisting round each other on the way.
    const E = this.ends;
    [TOE_HOLE, RIGHT_HOLE].forEach((hole, k) => {
      for (let i = 0; i < 2; i++) {
        E[k * 2 + i].set(hole.x, hole.y, 0).applyMatrix4(this.M[i]);
      }
    });
    const c1 = E[4].set(0.6, -1.9, 1.7).applyMatrix4(this.M[0]), c2 = E[5].set(0.9, -1.5, 1.7).applyMatrix4(this.M[1]);
    const n = this.twine[0].count;
    for (let r = 0; r < 2; r++) for (let k = 0; k < n; k++) {
      const u = k / (n - 1), w = 1 - u, a = E[r * 2], b = E[r * 2 + 1];
      const point = this.twine[r].points[k];
      const b0 = w * w * w, b1 = 3 * w * w * u, b2 = 3 * w * u * u, b3 = u * u * u;
      point.set(0, 0, 0).addScaledVector(a, b0).addScaledVector(c1, b1).addScaledVector(c2, b2).addScaledVector(b, b3);
      const mid = Math.sin(u * Math.PI), hold = smooth(0.04, 0.24, u) * smooth(0.04, 0.24, w);
      point.x += mid * 1.6 * Math.sin(u * 7 + time * 0.4); point.y += mid * 1.9 * Math.sin(u * 6 - time * 0.33 + 1); point.z += mid * 1.5 * Math.cos(u * 5 + time * 0.3);
      const axis = one.subVectors(E[1], E[0]).normalize(), side = v.set(0.2, 0.3, 1).cross(axis).normalize(), lift = centreAt.crossVectors(axis, side);
      const twist = u * Math.PI * 2 * 4.5 + r * Math.PI + time * 0.12;
      const rad = R * SCALE * hold * (1.2 + 2.2 * smooth(0.3, 1, Math.sin(u * 9 + 0.6)));
      point.addScaledVector(side, Math.cos(twist) * rad).addScaledVector(lift, Math.sin(twist) * rad);
    }
    this.twine.forEach((t) => t.update());
  }
}
