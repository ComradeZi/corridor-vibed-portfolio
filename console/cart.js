/* The cartridges: moulded plastic, printed labels and the drawing of both. */

import * as THREE from 'three';

export const CW = 1.25, CT = 0.26; // width and thickness, when the height is 1
// labels stay on the flat plastic: below the curved shoulders and above the notch
const LW = 0.86, LH = 0.645, LY = 0.018, SW = CT - 0.085, SH = 0.52, SY = 0.012;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });

/* -------------------------------- printing ------------------------------- */
function tinted(img, color) { // one-ink art is a mask: white is where ink goes
  const c = canvas(img.width, img.height), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i];
  g.putImageData(d, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
export function stamp(g, x, y, r, ink, ground) {
  g.fillStyle = ground;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = ink;
  g.font = r * 0.92 + 'px "Dela Gothic One"';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('BT', x, y + r * 0.06);
}
export function logo(g, game, w, h) { // the title as a chunky outlined game logo
  const s = game.set, px = s.size * w, lines = s.one ? [game.logo.join(' ')] : game.logo;
  g.save();
  g.font = px + 'px "Dela Gothic One"';
  const wide = Math.max(...lines.map((l) => g.measureText(l).width)) + px * 0.5, fit = Math.min(1, (w * 0.94) / wide), half = (wide * fit) / 2 + w * 0.025;
  g.translate(clamp(s.x * w, half, w - half), s.y * h); // never off the edge of the label
  g.rotate((s.tilt * Math.PI) / 180);
  g.scale(fit, fit);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const at = (i) => (i - (lines.length - 1) / 2) * px * 1.02;
  g.strokeStyle = g.fillStyle = s.edge;
  g.lineWidth = px * 0.3;
  lines.forEach((l, i) => { for (const d of [0, 0.05, 0.1]) g.strokeText(l, 0, at(i) + px * d); });
  lines.forEach((l, i) => {
    const f = g.createLinearGradient(0, at(i) - px * 0.42, 0, at(i) + px * 0.42);
    f.addColorStop(0.15, s.fill[0]); f.addColorStop(0.9, s.fill[1]);
    g.fillStyle = f;
    g.fillText(l, 0, at(i));
  });
  g.restore();
}
export function drawLabel(game, art, width) {
  const w = width, h = Math.round((width * LH) / LW), c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = game.paper || (game.ink ? game.shell : '#d9d9d9');
  g.fillRect(0, 0, w, h);
  if (art) g.drawImage(game.ink ? tinted(art, game.ink) : art, 0, 0, w, h);
  else if (game.id === 'about') { // sunrays instead of a picture
    g.fillStyle = '#ffc22e';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - 0.09; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, w, a, a + Math.PI / 12); g.fill(); }
  }
  logo(g, game, w, h);
  const shine = g.createLinearGradient(0, 0, w, h);
  shine.addColorStop(0, 'rgba(255,255,255,.12)'); shine.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.fillStyle = shine;
  g.fillRect(0, 0, w, h);
  return c;
}
export function drawFront(game, width) { // the whole cartridge, flat, for the All Work page
  const k = width / 28, c = canvas(width, 22.9 * k), g = c.getContext('2d'), body = new Path2D('M4 27v-4l-2-1V9q0-2 2-2.600Q16 2 28 6.400 30 7 30 9v13l-2 1v4z'), lw = (28 * LW) / CW, lh = (lw * LH) / LW, x = 16 - lw / 2, y = 15 - lh / 2;
  g.scale(k, k);
  g.translate(-2, -4.15);
  g.clip(body);
  g.fillStyle = game.shell;
  g.fill(body);
  g.lineWidth = 0.7;
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.stroke(body);
  g.translate(0, 0.35); g.lineWidth = 0.3; g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke(body); g.translate(0, -0.35);
  g.fillStyle = 'rgba(0,0,0,.62)';
  g.beginPath(); g.roundRect(x - 0.35, y - 0.35, lw + 0.7, lh + 0.7, 1); g.fill();
  g.beginPath(); g.roundRect(x, y, lw, lh, 0.7); g.clip();
  g.drawImage(drawLabel(game, game.art, 640), x, y, lw, lh);
  return c;
}
function drawSpine(game, height) {
  const h = height, w = Math.round((height * SW) / SH), c = canvas(w, h), g = c.getContext('2d'), s = game.set;
  g.fillStyle = s.edge;
  g.fillRect(0, 0, w, h);
  g.fillStyle = s.fill[1];
  g.fillRect(0, 0, w, h * 0.035);
  g.save();
  g.translate(w / 2, h * 0.09);
  g.rotate(Math.PI / 2);
  let px = w * 0.46;
  g.font = px + 'px "Dela Gothic One"';
  px *= Math.min(1, (h * 0.85) / g.measureText(game.name).width);
  g.font = px + 'px "Dela Gothic One"';
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = s.fill[0];
  g.fillText(game.name, 0, px * 0.06);
  g.restore();
  return c;
}
function drawBack(game) {
  const c = canvas(512, 384), g = c.getContext('2d');
  g.fillStyle = '#dedbd2'; g.fillRect(0, 0, 512, 384);
  g.fillStyle = '#222'; g.textBaseline = 'top';
  g.font = '34px "Dela Gothic One"'; g.fillText(game.name, 30, 30, 452);
  g.font = '500 24px "Familjen Grotesk"';
  ['Made in Hong Kong by Barton Ting.', 'Blowing on the contacts is', 'not needed, but it feels right.'].forEach((l, i) => g.fillText(l, 30, 96 + i * 34));
  for (let x = 30, i = 0; x < 300; i++) { const b = 2 + ((i * 7) % 5) * 1.6; g.fillRect(x, 270, b, 80); x += b + 2 + ((i * 5) % 4) * 1.5; }
  return c;
}

/* --------------------------------- moulding ------------------------------ */
function outline(k = 0) { // front view, with the stepped feet and arched top
  const s = new THREE.Shape(), a = CW / 2 - k, n = CW / 2 - 0.075 - k, b = -0.5 + k, r = 0.07;
  s.moveTo(-n, b);
  s.lineTo(n, b); s.lineTo(n, -0.33); s.lineTo(a, -0.29);
  s.lineTo(a, 0.32 - k); s.quadraticCurveTo(a, 0.32 + r * 1.3 - k, a - r, 0.32 + r * 1.55 - k);
  s.quadraticCurveTo(0, 0.575 - k, -a + r, 0.32 + r * 1.55 - k);
  s.quadraticCurveTo(-a, 0.32 + r * 1.3 - k, -a, 0.32 - k);
  s.lineTo(-a, -0.29); s.lineTo(-n, -0.33);
  s.closePath();
  return s;
}
export function plate(w, h, r) { // flat sheet with rounded corners and a picture that fits it
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new THREE.ShapeGeometry(s, 5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, clamp(p.getX(i) / w + 0.5), clamp(p.getY(i) / h + 0.5));
  return g;
}
export function block(w, h, d, r, fine = 4) { // box with soft edges, standing on z = 0
  const k = Math.min(r, d / 2 - 0.001), s = new THREE.Shape(), x = w / 2 - k, y = h / 2 - k, q = Math.min(r, x, y);
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y);
  s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * k, bevelSize: k, bevelThickness: k, bevelSegments: fine, curveSegments: fine + 1 });
  g.translate(0, 0, k);
  return g;
}

export class Moulds { // shapes shared by every cartridge
  constructor() {
    const bev = 0.022;
    this.body = new THREE.ExtrudeGeometry(outline(bev), { depth: CT - 2 * bev, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 10 });
    this.body.translate(0, 0, -CT / 2 + bev);
    this.rim = plate(LW + 0.036, LH + 0.036, 0.06);
    this.label = plate(LW, LH, 0.045);
    this.spine = plate(SW, SH, 0.02);
    this.back = plate(0.62, 0.465, 0.02);
    this.grip = block(0.016, 0.3, 0.012, 0.005);
    this.mouth = new THREE.PlaneGeometry(CW - 0.32, CT - 0.1);
    this.dark = new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.8 });
    this.gold = new THREE.MeshStandardMaterial({ color: '#e8b64a', roughness: 0.3, metalness: 1 });
  }
}

export class Cart extends THREE.Group {
  constructor(moulds, game) {
    super();
    const m = moulds, add = (geo, x, y, z, ry = 0, rx = 0) => { const q = new THREE.Mesh(geo, m.dark); q.position.set(x, y, z); q.rotation.set(rx, ry, 0); this.add(q); return q; };
    this.body = add(m.body, 0, 0, 0);
    this.label = add(m.label, 0, LY, CT / 2 + 0.002);
    this.rim = add(m.rim, 0, LY, CT / 2 + 0.0008);
    this.spine = add(m.spine, -CW / 2 - 0.0015, SY, 0, -Math.PI / 2);
    this.note = add(m.back, 0, 0.02, -CT / 2 - 0.0015, Math.PI);
    this.grips = [];
    for (let i = 0; i < 4; i++) { const g = add(m.grip, CW / 2 - 0.002, 0, -0.06 + i * 0.04, Math.PI / 2); g.scale.y = 1.7; this.grips.push(g); }
    add(m.mouth, 0, -0.5005, 0, 0, Math.PI / 2);
    const pins = add(m.mouth, 0, -0.501, 0, 0, Math.PI / 2);
    pins.scale.set(0.9, 0.3, 1);
    pins.material = m.gold;
    this.visible = false;
    if (game) this.wear(game);
  }
  wear(game) { // put on another game's plastic and labels
    this.game = game;
    this.body.material = game.mat.shell;
    this.grips.forEach((g) => { g.material = game.mat.shell; });
    this.label.material = game.mat.label;
    this.spine.material = game.mat.spine;
    this.note.material = game.mat.note;
  }
}

const picture = (c, sharp) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = sharp; return t; };
export function materials(game, bump, sharp) {
  game.mat = {
    shell: new THREE.MeshStandardMaterial({ color: game.shell, roughness: game.metal ? 0.34 : 0.5, metalness: game.metal ? 0.75 : 0, bumpMap: bump, bumpScale: game.metal ? 0.3 : 0.9 }),
    label: new THREE.MeshStandardMaterial({ roughness: 0.34 }),
    spine: new THREE.MeshStandardMaterial({ roughness: 0.4, map: picture(drawSpine(game, 600), sharp) }),
    note: new THREE.MeshStandardMaterial({ roughness: 0.6, map: picture(drawBack(game), 2) }),
  };
}
export function printLabel(game, art, width, sharp) {
  if (game.mat.label.map) game.mat.label.map.dispose();
  game.face = drawLabel(game, art, width);
  game.mat.label.map = picture(game.face, sharp);
  game.mat.label.needsUpdate = true;
}
