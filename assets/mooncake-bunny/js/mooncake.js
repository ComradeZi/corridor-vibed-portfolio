import * as THREE from "three";

export const SIZE = 1.65;   // centre to edge
export const THICK = 1.15;
export const PIECE = [-Math.PI / 2, -Math.PI / 4];   // the piece that gets cut, as angles on the emblem
export const BITES = [0, 0.58, 0.9, 1.18, 1.4];      // how far each bite reaches from the tip

// One quarter of the scalloped edge, from the middle of a side to the middle of the next.
const QUARTER = [
  [0.95, 0], [0.99, 0.09], [1, 0.23], [0.99, 0.37], [0.95, 0.46],
  [0.995, 0.56], [1, 0.68], [0.955, 0.81], [0.885, 0.885],
];
const OUTLINE = (() => {
  const quarter = [...QUARTER, ...QUARTER.slice(1, -1).reverse().map(([x, y]) => [y, x])];
  const points = [];
  for (let q = 0; q < 4; q++) {
    for (const [x, y] of quarter) {
      const p = [[x, y], [-y, x], [-x, -y], [y, -x]][q];
      points.push({ a: (Math.atan2(p[1], p[0]) + Math.PI * 2) % (Math.PI * 2), x: p[0] * SIZE, y: p[1] * SIZE });
    }
  }
  return points.sort((a, b) => a.a - b.a);
})();

const TAU = Math.PI * 2;

function edgeBetween(from, to) {
  const span = to - from;
  const pts = [];
  for (const p of OUTLINE) {
    for (const lap of [-TAU, 0, TAU]) {
      const a = p.a + lap;
      if (a > from - 1e-4 && a < to + 1e-4) pts.push({ a, x: p.x, y: p.y });
    }
  }
  pts.sort((p, q) => p.a - q.a);
  if (span > TAU - 1e-3 && pts.length > OUTLINE.length) pts.length = OUTLINE.length + 1;
  return pts;
}

/* Builds the part of the cake between two angles. `bite` is the radius eaten away from the tip.
   Material slots: 0 stamped top, 1 plain crust, 2 cut face. */
function cakeGeometry(from, to, bite = 0) {
  const buckets = [[], [], []];
  const uvs = [[], [], []];
  const h = THICK / 2, bevel = 0.11, inset = 0.945;
  const tri = (slot, a, b, c, ua = [0, 0], ub = [0, 0], uc = [0, 0]) => {
    buckets[slot].push(...a, ...b, ...c);
    uvs[slot].push(...ua, ...ub, ...uc);
  };
  const quad = (slot, a, b, c, d, ua, ub, uc, ud) => { tri(slot, a, b, c, ua, ub, uc); tri(slot, a, c, d, ua, uc, ud); };
  const stamp = (p) => [0.5 + p[0] / (SIZE * 2.1), 0.5 + p[1] / (SIZE * 2.1)];
  const paste = (r, z) => [r / 2.2, 0.5 + z / THICK];

  let edge = edgeBetween(from, to);
  if (bite) {
    edge = edge.flatMap((p, i) => {
      const n = edge[i + 1];
      return n ? [p, { a: (p.a + n.a) / 2, x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 }] : [p];
    });
  }
  const inner = edge.map((p, i) => {
    if (!bite) return [0, 0];
    const r = bite + (i % 4 === 2 ? 0.07 : i % 2 ? 0.045 : -0.03);
    return [Math.cos(p.a) * r, Math.sin(p.a) * r];
  });

  for (let i = 0; i < edge.length - 1; i++) {
    const p = edge[i], q = edge[i + 1], pi = inner[i], qi = inner[i + 1];
    const P = (e, k, z) => [e.x * k, e.y * k, z];
    const top = [[...pi, h], P(p, inset, h), P(q, inset, h), [...qi, h]];
    const low = [[...pi, -h], P(p, inset, -h), P(q, inset, -h), [...qi, -h]];
    tri(0, top[0], top[1], top[2], stamp(top[0]), stamp(top[1]), stamp(top[2]));
    tri(1, low[0], low[2], low[1]);
    if (bite) {
      tri(0, top[0], top[2], top[3], stamp(top[0]), stamp(top[2]), stamp(top[3]));
      tri(1, low[0], low[3], low[2]);
      const u = 0.5 + (i % 3) * 0.06;
      quad(2, top[0], top[3], low[3], low[0], [u, 1], [u + 0.05, 1], [u + 0.05, 0], [u, 0]);
    }
    quad(1, P(p, 1, h - bevel), P(q, 1, h - bevel), P(q, inset, h), P(p, inset, h));
    quad(1, P(p, 1, bevel - h), P(q, 1, bevel - h), P(q, 1, h - bevel), P(p, 1, h - bevel));
    quad(1, P(p, inset, -h), P(q, inset, -h), P(q, 1, bevel - h), P(p, 1, bevel - h));
  }

  if (to - from < TAU - 1e-3) {
    const walls = [[edge[0], inner[0], false], [edge.at(-1), inner.at(-1), true]];
    for (const [e, tip, flip] of walls) {
      const len = Math.hypot(e.x, e.y), dir = [e.x / len, e.y / len], start = Math.hypot(...tip);
      const at = (r, z) => [dir[0] * r, dir[1] * r, z];
      const face = (slot, a, b, c, d, uv) => (flip ? quad(slot, d, c, b, a, uv[3], uv[2], uv[1], uv[0]) : quad(slot, a, b, c, d, ...uv));
      const crust = 0.08, r1 = len * inset - crust, r2 = len - crust;
      const none = [[0, 0], [0, 0], [0, 0], [0, 0]];
      const strip = (ra, rb, ha, hb, slot) => face(slot, at(ra, -ha), at(rb, -hb), at(rb, hb), at(ra, ha),
        slot === 2 ? [paste(ra, -ha), paste(rb, -hb), paste(rb, hb), paste(ra, ha)] : none);
      strip(start, r1, h, h, 2);
      strip(r1, r2, h, h - bevel, 2);
      face(1, at(r1, h), at(r2, h - bevel), at(len, h - bevel), at(len * inset, h), none);
      face(1, at(r2, bevel - h), at(len, bevel - h), at(len, h - bevel), at(r2, h - bevel), none);
      face(1, at(r1, -h), at(len * inset, -h), at(len, bevel - h), at(r2, bevel - h), none);
    }
  }

  const g = new THREE.BufferGeometry();
  let offset = 0;
  buckets.forEach((b, slot) => { g.addGroup(offset, b.length / 3, slot); offset += b.length / 3; });
  g.setAttribute("position", new THREE.Float32BufferAttribute(buckets.flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs.flat(), 2));
  g.computeVertexNormals();
  return g;
}

export function makeCakes({ stamp, relief, filling }) {
  const materials = [
    new THREE.MeshStandardMaterial({ map: stamp, bumpMap: relief, bumpScale: 1.6, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xcf741c, roughness: 0.5, flatShading: true }),
    new THREE.MeshStandardMaterial({ map: filling, roughness: 0.72 }),
  ];
  const solid = (geometry) => {
    const m = new THREE.Mesh(geometry, materials);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const [a, b] = PIECE;
  const whole = cakeGeometry(0, TAU);
  const piece = new THREE.Group();
  const stages = BITES.map((bite) => solid(cakeGeometry(a, b, bite)));
  piece.add(...stages);
  return {
    whole: () => solid(whole),
    main: solid(cakeGeometry(b, a + TAU)),
    piece,
    showBites(n) { stages.forEach((s, i) => { s.visible = i === n; }); },
  };
}
