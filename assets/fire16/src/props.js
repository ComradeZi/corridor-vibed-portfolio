import * as THREE from 'three';
import { canvas, texture, mesh, slab, roundedRect, clearPlastic, rng, noise } from './util.js';
import { Rope } from './rope.js';

const crop = (img, x, y, w, h, size) => texture(canvas(size, size, (g) => {
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, x * img.width, y * img.height, w * img.width, h * img.height, 0, 0, size, size);
}));

// All props are modelled in centimetres.
export function jewelCase(cover) {
  // Trim box of the print sheet, taken from its crop marks (sheet is 2000 x 1136).
  const X = (n) => n / 2000, Y = (n) => n / 1136;
  const front = crop(cover, X(1001), Y(137), X(862), Y(862), 1024);
  const back = crop(cover, X(137), Y(137), X(862), Y(862), 1024);
  const W = 14.2, H = 12.5, S = 12, plastic = clearPlastic({ body: 0.03, edge: 0.34 });
  const print = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.35, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 });
  const paper = new THREE.MeshStandardMaterial({ color: '#30323b', roughness: 0.9 });
  const group = new THREE.Group(), slipX = 0.85;

  const base = new THREE.Group();
  group.add(base);
  mesh(slab(W, H, 0.12, 0.12), plastic, base, 0, 0, -0.26);
  const b = mesh(new THREE.PlaneGeometry(S, S), print(back), base, slipX, 0, -0.19);
  b.rotation.y = Math.PI;
  mesh(new THREE.PlaneGeometry(S, S), paper, base, slipX, 0, -0.18);
  // Empty clear tray: raised spine, disc well and the bare hub.
  mesh(slab(W - 1.6, H - 0.2, 0.06, 0.1), plastic, base, 0.75, 0, -0.1);
  mesh(slab(1.25, H, 0.4, 0.1), plastic, base, -W / 2 + 0.65, 0, -0.06);
  for (let i = 0; i < 26; i++) mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), plastic, base, -W / 2 + 0.65, -H / 2 + 0.6 + i * 0.45, 0.15);
  const ring = (r, tube, z) => mesh(new THREE.TorusGeometry(r, tube, 8, 96), plastic, base, slipX, 0, z);
  ring(6.02, 0.05, -0.05); ring(1.75, 0.05, -0.05); ring(0.95, 0.06, -0.03);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, t = mesh(slab(0.42, 0.24, 0.16, 0.05), plastic, base, slipX + Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.02);
    t.rotation.z = a;
  }

  const lid = new THREE.Group();
  lid.position.set(-W / 2 + 0.15, 0, 0.2);
  group.add(lid);
  mesh(slab(W, H, 0.12, 0.12), plastic, lid, W / 2 - 0.15, 0, 0.08);
  for (const s of [1, -1]) mesh(slab(W, 0.1, 0.42, 0.04), plastic, lid, W / 2 - 0.15, s * (H / 2 - 0.05), -0.14);
  mesh(new THREE.PlaneGeometry(S, S), print(front), lid, W / 2 - 0.15 + slipX, 0, 0.005);
  mesh(new THREE.PlaneGeometry(S, S), paper, lid, W / 2 - 0.15 + slipX, 0, -0.005).rotation.y = Math.PI;
  for (const s of [1, -1]) for (const x of [4.5, 11]) {
    const tab = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 24, 1, false, 0, Math.PI), plastic, lid, x, s * (H / 2 - 0.12), -0.08);
    tab.rotation.set(Math.PI / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
  }
  return { group, lid };
}

function circuitBoard() {
  return texture(canvas(768, 1024, (g, w, h) => {
    const r = rng(16);
    g.fillStyle = '#1f5645'; g.fillRect(0, 0, w, h);
    g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < 120; i++) {
      let x = Math.round(r() * w / 16) * 16, y = Math.round(r() * h / 16) * 16;
      g.strokeStyle = i % 4 ? '#2f7159' : '#3d8268'; g.lineWidth = 3 + r() * 4;
      g.beginPath(); g.moveTo(x, y);
      const start = [x, y];
      for (let k = 0; k < 4; k++) {
        const d = 24 + r() * 130, a = Math.floor(r() * 8) * Math.PI / 4;
        x += Math.cos(a) * d; y += Math.sin(a) * d; g.lineTo(x, y);
      }
      g.stroke();
      for (const [px, py] of [start, [x, y]]) {
        g.fillStyle = '#c9b27a'; g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill();
        g.fillStyle = '#12382c'; g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill();
      }
    }
    g.fillStyle = '#d6e4da'; g.font = '17px sans-serif';
    for (let i = 0; i < 46; i++) {
      const x = r() * w, y = r() * h;
      g.fillText('RCUQL'[Math.floor(r() * 5)] + Math.ceil(r() * 48), x, y);
      g.fillStyle = '#b8bcb9'; g.fillRect(x, y + 6, 9, 13); g.fillRect(x + 24, y + 6, 9, 13);
      g.fillStyle = '#26282a'; g.fillRect(x + 9, y + 6, 15, 13); g.fillStyle = '#d6e4da';
    }
  }));
}

export function walkman(face) {
  const W = 16.4, H = 13.8, X = -1.75;
  const group = new THREE.Group();
  const shell = clearPlastic({ body: 0.05, edge: 0.6 }), lidMat = clearPlastic({ body: 0.02, edge: 0.6, roughness: 0.03 });
  const orange = new THREE.MeshPhysicalMaterial({ color: '#ff8c0a', roughness: 0.42, clearcoat: 0.4 });
  const black = new THREE.MeshStandardMaterial({ color: '#131316', roughness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 1, roughness: 0.28 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d2a94f', metalness: 1, roughness: 0.3 });

  mesh(slab(W, H, 1.7, 1.1, 0.16), shell, group, 0, 0, -0.35).renderOrder = 1;
  mesh(slab(W - 0.5, H - 0.5, 0.08, 0.9), shell, group, 0, 0, -1.05);

  const board = new THREE.ShapeGeometry(roundedRect(9.6, 12.9, 0.5));
  const uv = board.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 9.6 + 0.5, uv.getY(i) / 12.9 + 0.5);
  mesh(slab(9.6, 12.9, 0.14, 0.5), new THREE.MeshStandardMaterial({ color: '#17463a', roughness: 0.6 }), group, 3.05, 0, -0.72);
  mesh(board, new THREE.MeshPhysicalMaterial({ map: circuitBoard(), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 }), group, 3.05, 0, -0.64);

  // Laser sled and motor plate, peeking out under the disc.
  const plate = new THREE.Shape([[-2.6, -1.2], [2.2, -1.2], [3, 0.2], [2.4, 7.2], [-1.6, 7.4], [-3.1, 0.6]].map((p) => new THREE.Vector2(...p)));
  mesh(new THREE.ExtrudeGeometry(plate, { depth: 0.22, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 2 }), orange, group, X - 0.3, -5.1, -0.52);
  mesh(slab(1.1, 5.2, 0.2, 0.2), black, group, X + 0.9, -3.6, -0.2);
  mesh(slab(0.8, 0.8, 0.3, 0.15), steel, group, X + 0.9, -5.6, -0.12);
  for (const [x, y] of [[-6.6, 5.6], [-6.8, -5.5]]) mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 24), steel, group, x, y, -0.5).rotation.x = Math.PI / 2;
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.3, 16), steel, group, x * (W / 2 - 0.75), y * (H / 2 - 0.75), -0.3).rotation.x = Math.PI / 2;
  }

  // Parts on the exposed strip of the board.
  mesh(slab(1.5, 1.5, 0.22, 0.05), black, group, 3.9, 5.4, -0.5);
  mesh(slab(1.2, 0.7, 0.3, 0.12), steel, group, 6.7, 5.5, -0.48);
  mesh(slab(1.7, 1.0, 0.2, 0.05), black, group, 2.9, -5.6, -0.52);
  for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 20), i % 2 ? steel : black, group, 4.5 + i * 0.62, -2.35, -0.4).rotation.x = Math.PI / 2;
  mesh(slab(0.5, 0.9, 0.2, 0.05), gold, group, 5.7, 5.5, -0.5);

  // Twin bank of keys with the looping orange membrane around it.
  const keys = new THREE.Group();
  keys.position.set(6.25, 1.6, 0);
  group.add(keys);
  const loop = roundedRect(2.7, 5.9, 0.9).getPoints(12).map((p) => new THREE.Vector3(p.x + 0.12 * Math.sin(p.y * 3), p.y, 0.05));
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 160, 0.09, 8, true), orange, keys);
  for (let r = 0; r < 6; r++) for (const c of [-0.58, 0.58]) {
    const y = 2.2 - r * 0.88;
    mesh(slab(0.92, 0.6, 1.15, 0.12, 0.07), orange, keys, c, y, 0.1);
    if (c < 0) mesh(slab(1.6, 0.14, 0.08, 0.05), orange, keys, 0, y, -0.1);
  }

  const lcd = new THREE.MeshPhysicalMaterial({ color: '#050608', roughness: 0.2 });
  mesh(slab(3, 3.1, 0.3, 0.12), steel, group, 6.05, -4.75, -0.3);
  mesh(slab(2.75, 2.85, 0.3, 0.08), lcd, group, 6.05, -4.75, -0.24);

  // Disc. The print's outer and inner guide rings fall outside the kept area.
  const D = 6, kept = 308;
  const art = crop(face, (332 - kept) / 666, (326 - kept) / 664, kept * 2 / 666, kept * 2 / 664, 1024);
  const disc = new THREE.Group();
  disc.position.set(X, 0.1, 0.24);
  group.add(disc);
  const printed = new THREE.MeshPhysicalMaterial({
    map: art, roughness: 0.4, clearcoat: 0.12, clearcoatRoughness: 0.15, iridescence: 0.6, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 200, iridescenceThicknessMaximum: 500,
    emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0.22,
  });
  mesh(new THREE.RingGeometry(1.36, D, 128), printed, disc);
  const mirror = new THREE.MeshPhysicalMaterial({ color: '#dfe6ea', metalness: 1, roughness: 0.16, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessMinimum: 250, iridescenceThicknessMaximum: 700 });
  mesh(new THREE.RingGeometry(1.36, D, 128), mirror, disc, 0, 0, -0.1).rotation.y = Math.PI;
  mesh(new THREE.CylinderGeometry(D, D, 0.1, 128, 1, true), mirror, disc, 0, 0, -0.05).rotation.x = Math.PI / 2;
  mesh(new THREE.RingGeometry(0.75, 1.36, 64), clearPlastic({ body: 0.16, edge: 0.6 }), disc);
  mesh(new THREE.TorusGeometry(1.36, 0.035, 8, 64), steel, disc);
  mesh(new THREE.CylinderGeometry(1.28, 1.28, 0.16, 48), orange, disc, 0, 0, -0.2).rotation.x = Math.PI / 2;
  const hub = mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.36, 40), black, disc, 0, 0, 0.06);
  hub.rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.42, 24), steel, disc, 0, 0, 0.08).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; mesh(new THREE.SphereGeometry(0.11, 12, 10), steel, disc, Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.12); }

  // Clear lid with the round rim that follows the disc, hinged on the left.
  const lid = new THREE.Group();
  lid.position.z = 0.78;
  group.add(lid);
  mesh(slab(12.7, H - 0.1, 0.14, 1.05, 0.06), lidMat, lid, X - 0.05, 0, 0).renderOrder = 3;
  const wall = mesh(new THREE.CylinderGeometry(6.28, 6.28, 0.5, 128, 1, true), lidMat, lid, X, 0.1, -0.24);
  wall.rotation.x = Math.PI / 2; wall.renderOrder = 2;
  for (const [r, z] of [[6.28, 0.07], [6.28, -0.45], [1.5, 0.07]]) mesh(new THREE.TorusGeometry(r, 0.055, 8, 128), lidMat, lid, X, 0.1, z).renderOrder = 3;
  for (const y of [-4, 4]) mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.8, 20), shell, lid, -W / 2 + 0.05, y, -0.05).renderOrder = 3;
  mesh(slab(0.25, 2, 0.3, 0.1), shell, lid, X + 6.4, 0, 0.05).renderOrder = 3;

  // Headphone socket with the plug pushed home.
  const jack = new THREE.Group();
  jack.position.set(5.2, H / 2, -0.35);
  group.add(jack);
  mesh(slab(1.3, 1.5, 1, 0.12), black, jack, 0, -1, 0);
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 28), steel, jack, 0, 0.02, 0);
  mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 20), gold, jack, 0, 0.2, 0);
  mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.5, 28), black, jack, 0, 1.05, 0);
  mesh(new THREE.CylinderGeometry(0.13, 0.26, 0.9, 20), black, jack, 0, 2.2, 0);
  for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(0.345 - i * 0.008, 0.025, 8, 28), steel, jack, 0, 0.55 + i * 0.14, 0).rotation.x = Math.PI / 2;
  return { group, disc, lid, dim: [printed, lcd], plug: new THREE.Vector3(5.2, H / 2 + 2.5, -0.35) };
}

export function headphones() {
  const group = new THREE.Group(), BR = 6.5;
  const steel = new THREE.MeshStandardMaterial({ color: '#dfe3e6', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.42 });
  const speck = texture(canvas(256, 256, (g, w, h) => {
    const r = rng(7), img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const c = 90 + r() * 130; img.data.set([c, c, c, 255], i * 4); }
    g.putImageData(img, 0, 0);
  }), { srgb: false, repeat: true });
  speck.repeat.set(5, 2);
  const foam = new THREE.MeshPhysicalMaterial({ color: '#ff9210', roughness: 1, bumpMap: speck, bumpScale: 2, sheen: 0.35, sheenColor: '#ffb050', sheenRoughness: 0.6, emissive: '#ff7a00', emissiveIntensity: 0.16 });

  const arc = (r0, r1, a0, a1, depth) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 90 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  mesh(arc(BR, BR + 0.06, -0.12, Math.PI + 0.12, 0.62), steel, group);
  mesh(arc(BR - 0.08, BR + 0.16, -0.22, 0.3, 0.78), black, group);
  mesh(arc(BR - 0.08, BR + 0.16, Math.PI - 0.3, Math.PI + 0.22, 0.78), black, group);

  const profile = [[0, 0.35], [0.7, 0.4], [1.3, 0.75], [1.9, 1.05], [2.5, 1], [2.95, 0.55], [3.08, 0], [2.9, -0.5], [2.4, -0.85], [1.6, -0.95], [0, -0.95]].reverse();
  const pad = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map((p) => new THREE.Vector2(...p))).getPoints(50).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 72);
  // Slightly squashed foam reads softer than a perfect lathe.
  const pos = pad.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), k = 1 + 0.025 * noise(x * 0.8 + 4, z * 0.8);
    pos.setXYZ(i, x * k, pos.getY(i) * k, z * k);
  }
  pad.computeVertexNormals();

  const pads = []; // the hollow in the middle of each pad, where the sound comes out
  const outlets = [1, -1].map((s) => {
    const cup = new THREE.Group();
    cup.position.set(s * (BR - 0.35), -2.1, 0);
    cup.rotation.set(0.12, s > 0 ? 0.55 : -0.2, s > 0 ? -0.1 : 0.16);
    group.add(cup);
    const axis = new THREE.Group();
    axis.rotation.z = s * Math.PI / 2;
    cup.add(axis);
    mesh(pad, foam, axis);
    mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.5, 48), black, axis, 0, -1.05, 0);
    mesh(new THREE.TorusGeometry(1.7, 0.07, 10, 64), steel, axis, 0, -1.3, 0).rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(1.15, 1.2, 0.12, 48), steel, axis, 0, -1.33, 0);
    mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.14, 48), black, axis, 0, -1.35, 0);
    mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.8, 16), black, cup, s * 1.05, -2.1, 0);
    const link = mesh(slab(0.3, 1.8, 0.6, 0.14), black, group, s * (BR + 0.35), -1.35, 0);
    link.rotation.z = s * 0.1;
    const o = new THREE.Object3D();
    o.position.set(s * 1.05, -2.45, 0);
    cup.add(o);
    pads.push(new THREE.Vector3(-s * 0.4, 0, 0).applyEuler(cup.rotation).add(cup.position));
    return o;
  });
  return { group, outlets, pads };
}

export class Cable {
  constructor(scene) {
    const fill = new THREE.MeshStandardMaterial({ color: '#3a3b42', roughness: 0.32 });
    this.main = new Rope(scene, 460, 0.13, { fill }, 10);
    this.ears = [0, 1].map(() => new Rope(scene, 200, 0.09, { fill }, 8));
    this.yoke = mesh(new THREE.CapsuleGeometry(0.2, 0.7, 6, 16), fill, scene);
    this.p = Array.from({ length: 17 }, () => new THREE.Vector3());
    this.curve = new THREE.CatmullRomCurve3([], false, 'chordal');
  }

  // A long slack line: out of the plug, round a loose floating coil, up to a Y-split and on to each ear cup.
  update(t, player, phones, slack) {
    const [a, a1, a2, m, j1, j, eL, eR, dL, dR, dir, tmp, ...coil] = this.p;
    a.copy(player.plug).applyMatrix4(player.group.matrixWorld);
    dir.set(0, 1, 0).transformDirection(player.group.matrixWorld);
    phones.outlets[0].getWorldPosition(eR); phones.outlets[1].getWorldPosition(eL);
    dR.set(0, -1, 0).transformDirection(phones.outlets[0].matrixWorld); dL.set(0, -1, 0).transformDirection(phones.outlets[1].matrixWorld);
    j.addVectors(eL, eR).multiplyScalar(0.5);
    j.x += -1.5 * slack + 0.7 * Math.sin(t * 0.31); j.y += -3.2 + 0.6 * Math.sin(t * 0.4 + 1); j.z += 6.5 + 0.8 * Math.sin(t * 0.27);
    a1.copy(a).addScaledVector(dir, 1.6);
    const sway = (p, x, y, z, k) => p.copy(a).add(tmp.set(x * slack + 0.6 * Math.sin(t * 0.29 + k), y + 0.6 * Math.sin(t * 0.33 + k * 1.3), z + 0.5 * Math.sin(t * 0.25 + k)));
    sway(a2, 3.2, 4.4, 1, 0);
    sway(coil[0], 7, 0.6, 2, 0.6);
    sway(coil[1], 7.2, -7.4, 3.4, 1.2);
    sway(coil[2], 3.6, -11, 5, 1.8);
    sway(coil[3], 1.2, -6, 6.4, 2.4);
    sway(coil[4], 4, 0.4, 6.8, 3);
    sway(m, 4.4, 6, 6, 3.6);
    j1.copy(j).add(tmp.set(3.4 * slack, -0.9 + 0.3 * Math.sin(t * 0.5), 0.6));
    this.curve.points = [a, a1, a2, ...coil, m, j1, j];
    this.main.fromCurve(this.curve);
    const flow = tmp.subVectors(j, j1).normalize();
    this.yoke.position.copy(j);
    this.yoke.quaternion.setFromUnitVectors(dir.set(0, 1, 0), flow);
    [[eL, dL], [eR, dR]].forEach(([ear, down], i) => {
      a1.copy(j).addScaledVector(flow, 1.6);
      a2.copy(ear).addScaledVector(down, 2.2);
      m.lerpVectors(a1, a2, 0.55); m.y -= 3.4 + 0.5 * Math.sin(t * 0.37 + i * 2); m.z += 1.6;
      this.curve.points = [j, a1, m, a2, ear];
      this.ears[i].fromCurve(this.curve);
    });
  }
}
