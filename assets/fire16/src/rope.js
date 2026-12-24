import * as THREE from 'three';
import { canvas, texture, fract, noise } from './util.js';

const STRANDS = 3, TILE = 4;

// One tile of the hand-inked rope: off-white strands split by uneven black strokes.
const ropeMap = texture(canvas(512, 256, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h, a = u * Math.PI * 2, b = v * Math.PI * 2;
    const wob = 0.035 * noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + Math.cos(b) * 2) + 0.02 * Math.sin(b);
    const ph = fract(v * STRANDS + u * TILE + wob);
    const d = Math.min(ph, 1 - ph);
    const width = 0.05 + 0.03 * noise(Math.cos(b) * 2 + 4, Math.sin(b) * 2 + Math.sin(a) * 2);
    const ink = Math.min(1, Math.max(0, (d - width) / 0.035));
    const shade = 0.8 + 0.2 * Math.min(1, d * 3.2);
    const i = (y * w + x) * 4;
    img.data[i] = 14 + 234 * ink * shade;
    img.data[i + 1] = 14 + 235 * ink * shade;
    img.data[i + 2] = 17 + 233 * ink * Math.min(1, shade + 0.03);
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}), { repeat: true });

const groove = (radius, grow) => (s) => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float ph = abs(fract(uv.y * ${STRANDS}.0 + uv.x * ${TILE}.0) - 0.5) * 2.0;
    transformed += normalize(normal) * ${radius.toFixed(4)} * (${grow.toFixed(3)} - 0.24 * pow(ph, 5.0));
  `);
};

export function ropeMaterials(radius) {
  const fill = new THREE.MeshStandardMaterial({ map: ropeMap, roughness: 0.85, emissive: '#ffffff', emissiveMap: ropeMap, emissiveIntensity: 0.07 });
  fill.onBeforeCompile = groove(radius, 0);
  fill.customProgramCacheKey = () => `rope${radius}`;
  const ink = new THREE.MeshBasicMaterial({ color: '#08080a', side: THREE.BackSide });
  // MeshBasicMaterial only declares uv/normal when it needs them, so ask for both.
  ink.defines = { USE_UV: '' };
  ink.onBeforeCompile = groove(radius, 0.17);
  ink.customProgramCacheKey = () => `ropeink${radius}`;
  return { fill, ink };
}

const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();

// A tube whose centre line can be rewritten every frame.
export class Rope {
  constructor(parent, count, radius, materials, radial = 12) {
    this.count = count; this.radius = radius; this.radial = radial;
    const verts = count * (radial + 1);
    this.pos = new Float32Array(verts * 3);
    this.nor = new Float32Array(verts * 3);
    this.uv = new Float32Array(verts * 2);
    const index = [];
    for (let i = 0; i < count - 1; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = this.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    g.setIndex(index);
    this.meshes = [];
    for (const m of [materials.fill, materials.ink]) {
      if (!m) continue;
      const k = new THREE.Mesh(g, m);
      k.frustumCulled = false;
      k.castShadow = k.receiveShadow = m === materials.fill;
      parent.add(k);
      this.meshes.push(k);
    }
    this.points = Array.from({ length: count }, () => new THREE.Vector3());
  }

  set visible(v) { for (const m of this.meshes) m.visible = v; }

  fromCurve(curve) {
    for (let i = 0; i < this.count; i++) curve.getPoint(i / (this.count - 1), this.points[i]);
    return this.update();
  }

  update() {
    const { points: p, count: n, radial, radius, pos, nor, uv } = this;
    let len = 0;
    T.subVectors(p[1], p[0]).normalize();
    N.set(0.31, 0.2, 0.93).cross(T).normalize();
    for (let i = 0; i < n; i++) {
      T.subVectors(p[Math.min(n - 1, i + 1)], p[Math.max(0, i - 1)]).normalize();
      N.addScaledVector(T, -N.dot(T)).normalize();
      B.crossVectors(T, N);
      if (i) len += P.subVectors(p[i], p[i - 1]).length();
      const r = i === 0 || i === n - 1 ? 0.001 : radius;
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const k = i * (radial + 1) + j;
        const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s;
        pos[k * 3] = p[i].x + nx * r; pos[k * 3 + 1] = p[i].y + ny * r; pos[k * 3 + 2] = p[i].z + nz * r;
        nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
        uv[k * 2] = len / (radius * 1.75 * TILE); uv[k * 2 + 1] = j / radial;
      }
    }
    for (const a of ['position', 'normal', 'uv']) this.geometry.attributes[a].needsUpdate = true;
    return this;
  }
}

// A tight overhand knot that ends a loose lace, with a short stub poking out.
export function knot(parent, radius, materials) {
  const group = new THREE.Group();
  const pts = [];
  for (let i = 0; i < 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    pts.push(new THREE.Vector3(
      Math.sin(t) + 1.7 * Math.sin(2 * t),
      Math.cos(t) - 1.7 * Math.cos(2 * t),
      -1.25 * Math.sin(3 * t),
    ).multiplyScalar(radius * 0.92));
  }
  new Rope(group, 110, radius, materials).fromCurve(new THREE.CatmullRomCurve3(pts, true));
  new Rope(group, 24, radius, materials).fromCurve(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.4, 1.2, 0.4).multiplyScalar(radius), new THREE.Vector3(2.6, 3.4, 0.2).multiplyScalar(radius), new THREE.Vector3(2.4, 5.2, 0).multiplyScalar(radius),
  ]));
  parent.add(group);
  return group;
}
