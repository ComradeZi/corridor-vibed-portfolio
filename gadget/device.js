/* =============================================================================
   The gadget itself. Built from code, no model files: a two-part translucent
   shell, a circuit board and parts inside, buttons, and cartridges that slide in
   at the top. Wide windows get a landscape body, tall ones a portrait body.

   The plastic is drawn in two passes: one multiplies its colour over whatever is
   behind it (deeper at the edges, like real tinted plastic) and one adds the
   shine. That looks translucent without the cost of real refraction.
   ========================================================================== */

import * as THREE from 'three';

const FONT = '"M PLUS Rounded 1c", system-ui, sans-serif';
const CART = { w: 1.9, h: 2.1 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (r, dt) => 1 - Math.exp(-r * dt);

const BODY = {
  wide: {
    w: 12.5, h: 5.6, r: [2.05, 2.05], lens: [5.9, 4.5], lensAt: [0, 0], screen: [5.0, 3.75], screenAt: [0, 0.16],
    pad: [-4.6, 0.3], a: [5.2, 0.85], b: [4.0, -0.05], start: [3.75, -1.65], select: [4.85, -1.65], speaker: [-3.85, -1.75], motor: [4.05, 2.05], led: [-3.3, 2.1],
    posts: [[-5.0, 1.72], [5.0, 1.72], [-5.45, -1.42], [5.45, -1.42]],
    chips: [[-5.2, -1.0, 0.75, 0.36], [4.95, -0.72, 0.95, 0.5]],
  },
  tall: {
    w: 6.3, h: 9.9, r: [0.95, 1.7], lens: [5.5, 4.5], lensAt: [0, 2.1], screen: [4.8, 3.6], screenAt: [0, 2.25],
    pad: [-1.6, -1.75], a: [2.15, -1.35], b: [1.05, -2.1], start: [0.55, -3.75], select: [-0.65, -3.75], speaker: [1.95, -3.75], motor: [-2.2, -3.4], led: [-2.25, 4.6],
    posts: [[-2.5, 4.28], [2.5, 4.28], [-2.05, -4.12], [2.6, -2.7]],
    chips: [[-0.25, -0.75, 1.3, 0.62], [0.05, -2.95, 0.95, 0.55]],
  },
};

/* --------------------------------- shapes -------------------------------- */
function rounded(w, h, top, bottom = top) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2, P = Math.PI;
  s.moveTo(-x + bottom, -y);
  s.lineTo(x - bottom, -y); s.absarc(x - bottom, -y + bottom, bottom, -P / 2, 0);
  s.lineTo(x, y - top); s.absarc(x - top, y - top, top, 0, P / 2);
  s.lineTo(-x + top, y); s.absarc(-x + top, y - top, top, P / 2, P);
  s.lineTo(-x, -y + bottom); s.absarc(-x + bottom, -y + bottom, bottom, P, P * 1.5);
  return s;
}
function slab(shape, depth, bevel, segments = 6) { // sits on z = 0, grows to z = depth
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: segments, curveSegments: 20 });
  g.translate(0, 0, bevel);
  return g;
}
function half(shape, depth, bevel) { // a shell half: soft on the outside, flat where it meets the other
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.001, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: depth, bevelSegments: 12, curveSegments: 24 });
  g.scale(1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setZ(i, p.getZ(i) * 0.02);
  g.computeVertexNormals();
  return g;
}

function drawn(w, h, draw, scale = 1) {
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext('2d');
  g.scale(scale, scale);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function print(text, w, h, { color = '#fff', size = 60, weight = 900 } = {}) {
  const map = drawn(w * 100, h * 100, (g, W, H) => { g.fillStyle = color; g.font = weight + ' ' + size + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2, W); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.renderOrder = 20;
  return m;
}

/* --------------------------------- plastic ------------------------------- */
class Plastic {
  constructor(color, milk = 0.2, depth = 0.62) {
    this.milk = milk;
    this.tint = new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color() }, depth: { value: depth } },
      vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform vec3 tint;uniform float depth;varying vec3 n,v;void main(){float e=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(pow(tint,vec3(depth+2.7*e*e)),1.);}',
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    });
    this.shine = new THREE.MeshPhysicalMaterial({ roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, envMapIntensity: 1 });
    // added as plain light: screen encoding would turn every faint glint milky
    this.shine.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(.8));'); };
    this.now = new THREE.Color(color);
    this.to = new THREE.Color(color);
    this.apply();
  }

  apply() {
    // multiplied straight onto the picture, so it uses display values
    const c = this.tint.uniforms.tint.value.copy(this.now).convertLinearToSRGB();
    c.setRGB(Math.min(1, c.r * 0.9 + 0.12), Math.min(1, c.g * 0.9 + 0.12), Math.min(1, c.b * 0.9 + 0.12));
    // pale plastic needs less milkiness, or it turns solid white
    this.shine.color.copy(this.now).multiplyScalar(this.milk * clamp(1.5 - 2.2 * Math.min(this.now.r, this.now.g, this.now.b), 0.1, 1));
  }

  step(dt) {
    if (this.now.equals(this.to)) return false;
    this.now.lerp(this.to, damp(7, dt));
    if (Math.abs(this.now.r - this.to.r) + Math.abs(this.now.g - this.to.g) + Math.abs(this.now.b - this.to.b) < 0.004) this.now.copy(this.to);
    this.apply();
    return true;
  }

  mesh(geometry) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geometry, this.tint), new THREE.Mesh(geometry, this.shine));
    g.order = (n) => { g.children[0].renderOrder = n; g.children[1].renderOrder = n + 0.5; };
    return g;
  }
}

function studio(renderer) { // soft boxes to reflect in the plastic
  const s = new THREE.Scene();
  const add = (w, h, x, y, z, v, c = '#ffffff') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(v), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: '#8d989e', side: THREE.BackSide })));
  add(9, 3.4, -3, 8.5, 5, 9);
  add(2.2, 10, -11, 1, 3, 4);
  add(3, 8, 11, 2, 4, 3, '#e9f4ff');
  add(10, 2, 0, -10, 4, 2.4, '#fff1e2');
  add(12, 3, 0, 7, -9, 2);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.015).texture;
  p.dispose();
  return t;
}

/* --------------------------------- board --------------------------------- */
function boardMap(w, h, seed) {
  let n = seed;
  const R = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  return drawn(w * 110, h * 110, (g, W, H) => {
    g.fillStyle = '#3fa07c';
    g.fillRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    const S = 13, used = new Set(), key = (x, y) => x + '_' + y;
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    for (let i = 0; i < 230; i++) { // traces that never cross
      let x = Math.floor(R() * (W / S)), y = Math.floor(R() * (H / S)), d = Math.floor(R() * 4) * 2;
      if (used.has(key(x, y))) continue;
      const pts = [[x, y]];
      used.add(key(x, y));
      for (let k = 0; k < 26; k++) {
        if (R() < 0.16) d = (d + (R() < 0.5 ? 1 : 7)) % 8;
        const nx = x + dirs[d][0], ny = y + dirs[d][1];
        if (used.has(key(nx, ny)) || nx < 1 || ny < 1 || nx > W / S - 1 || ny > H / S - 1) break;
        x = nx; y = ny;
        used.add(key(x, y));
        pts.push([x, y]);
      }
      if (pts.length < 4) continue;
      g.strokeStyle = '#a5e3c6';
      g.lineWidth = i % 9 === 0 ? 6 : 3.2;
      g.beginPath();
      pts.forEach(([a, b], k) => (k ? g.lineTo(a * S, b * S) : g.moveTo(a * S, b * S)));
      g.stroke();
      [pts[0], pts[pts.length - 1]].forEach(([a, b]) => {
        g.fillStyle = '#f0c75e';
        g.beginPath(); g.arc(a * S, b * S, 6, 0, 7); g.fill();
        g.fillStyle = '#23614a';
        g.beginPath(); g.arc(a * S, b * S, 2.4, 0, 7); g.fill();
      });
    }
  });
}

const solid = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, ...o });

export class Device {
  constructor(canvas, screenCanvas, carts, shell) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dfe6e9');
    this.scene.environment = studio(this.renderer);
    this.scene.environmentIntensity = 0.95;
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
    const sun = new THREE.DirectionalLight('#ffffff', 2.3);
    sun.position.set(-4, 7, 9);
    const rear = new THREE.DirectionalLight('#ffffff', 1);
    rear.position.set(4, 5, -9);
    this.scene.add(sun, rear);

    this.plastic = new Plastic(shell, 0.2);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.lcd = new THREE.CanvasTexture(screenCanvas);
    this.lcd.minFilter = THREE.LinearFilter;
    this.lcd.generateMipmaps = false;
    this.ray = new THREE.Raycaster();
    this.yaw = 0; this.pitch = 0; this.turn = 0; this.lean = 0;
    this.face = 0;           // half turns: even shows the front
    this.tilt = [0, 0];
    this.shake = 0;
    this.spin = 0;
    this.pressed = {};
    this.zoom = 0; this.zoomTo = 0;
    this.rect = null;
    this.inserted = -1;
    this.carts = carts.map((c, i) => this._cart(c, i));
    this._shadow();
  }

  /* ------------------------------ building ------------------------------- */
  build(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.root.clear();
    const L = (this.L = BODY[kind]), root = this.root;
    const add = (geometry, material, x, y, z, parent = root) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); parent.add(m); return m; };

    const outline = rounded(L.w, L.h, L.r[0], L.r[1]);
    this.front = this.plastic.mesh(half(outline, 0.72, 0.5));
    this.back = this.plastic.mesh(half(outline, 0.72, 0.5));
    this.back.rotation.y = Math.PI;
    if (L.r[0] !== L.r[1]) this.back.scale.x = 1; // outline is symmetric left to right
    root.add(this.front, this.back);

    // circuit board
    const bw = L.w - 0.75, bh = L.h - 0.75;
    const shape = rounded(bw, bh, Math.max(0.4, L.r[0] - 0.35), Math.max(0.4, L.r[1] - 0.35));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 12 });
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / bw + 0.5, pos.getY(i) / bh + 0.5);
    add(g, solid('#ffffff', { map: boardMap(bw, bh, kind === 'wide' ? 41 : 97), roughness: 0.5 }), 0, 0, -0.04);

    const black = solid('#22262c', { roughness: 0.5 }), metal = solid('#c9d0d6', { metalness: 1, roughness: 0.28 }), gold = solid('#e8bd55', { metalness: 1, roughness: 0.3 });
    L.chips.forEach(([x, y, w, h], i) => {
      add(new THREE.BoxGeometry(w, h, 0.16), black, x, y, 0.12);
      const n = Math.round(w / 0.13);
      for (let k = 0; k < n; k++) [-1, 1].forEach((d) => add(new THREE.BoxGeometry(0.05, 0.12, 0.05), metal, x - w / 2 + (k + 0.5) * (w / n), y + d * (h / 2 + 0.04), 0.06));
      const p = print(i ? 'BOOTLEG' : 'BT 1992', w * 0.85, 0.24, { color: '#dfe6ea', size: 20 });
      p.position.set(x, y, 0.205);
      p.renderOrder = 0;
      root.add(p);
    });
    [[0.2, '#2f6fe0'], [0.15, '#e8502e'], [0.18, '#2f6fe0'], [0.12, '#f0b437']].forEach(([r, c], i) => { // capacitors
      const x = L.pad[0] + (kind === 'wide' ? -0.3 + i * 0.42 : -0.7 + i * 0.5), y = L.pad[1] + (kind === 'wide' ? 1.72 : 1.42) - (i % 2) * 0.08;
      const m = add(new THREE.CylinderGeometry(r, r, 0.42, 20), solid(c), x, y, 0.22);
      m.rotation.x = Math.PI / 2;
      add(new THREE.CircleGeometry(r * 0.8, 20), metal, x, y, 0.435);
    });
    const coil = add(new THREE.TorusGeometry(0.22, 0.085, 10, 26), solid('#d5762f', { metalness: 0.7, roughness: 0.35 }), L.b[0] + 0.05, L.b[1] + (kind === 'wide' ? 1.3 : 0.95), 0.14);
    coil.rotation.z = 0.4;

    // speaker
    const sp = new THREE.Group();
    sp.position.set(L.speaker[0], L.speaker[1], 0.06);
    root.add(sp);
    [[0.66, 0.2, metal], [0.56, 0.24, black]].forEach(([r, d, m]) => { const c = add(new THREE.CylinderGeometry(r, r, d, 40), m, 0, 0, d / 2, sp); c.rotation.x = Math.PI / 2; });
    this.cone = add(new THREE.SphereGeometry(0.24, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), solid('#454c55', { roughness: 0.8 }), 0, 0, 0.24, sp);
    this.cone.rotation.x = Math.PI / 2;
    this.cone.scale.y = 0.5;
    const hole = new THREE.CircleGeometry(0.055, 14), dark = new THREE.MeshBasicMaterial({ color: '#20252b', transparent: true, opacity: 0.55, depthWrite: false });
    for (let r = 0; r < 3; r++) for (let k = 0; k < (r ? r * 6 : 1); k++) { const a = (k / (r * 6 || 1)) * Math.PI * 2; add(hole, dark, L.speaker[0] + Math.cos(a) * r * 0.2, L.speaker[1] + Math.sin(a) * r * 0.2, 0.735).renderOrder = 20; }

    // rumble motor
    const motor = new THREE.Group();
    motor.position.set(L.motor[0], L.motor[1], 0.2);
    root.add(motor);
    const can = add(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 24), metal, 0, 0, 0, motor);
    can.rotation.z = Math.PI / 2;
    this.weight = add(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 20, 1, false, 0, Math.PI), gold, 0.45, 0, 0, motor);
    this.weight.rotation.z = Math.PI / 2;

    // wires from the batteries round the edge of the board
    [['#e23b2e', 0], ['#23282e', 0.09]].forEach(([c, o]) => {
      const x = -L.w / 2 + 0.42 + o, y = L.h / 2 - L.r[0] - 0.1;
      const path = new THREE.CatmullRomCurve3([[x + 0.5, -y * 0.95, -0.2], [x - 0.08, -y * 0.6, 0.12], [x - 0.05, 0, 0.14], [x - 0.05, y * 0.7, 0.12], [x + 0.32, y + 0.55, 0.1]].map((p) => new THREE.Vector3(...p)));
      add(new THREE.TubeGeometry(path, 40, 0.038, 8), solid(c, { roughness: 0.4 }), 0, 0, 0);
    });

    // cartridge slot with its row of contacts
    add(new THREE.BoxGeometry(2.3, 0.26, 0.5), solid('#e9edf0'), 0, L.h / 2 - 1.12, -0.33);
    for (let i = 0; i < 16; i++) add(new THREE.BoxGeometry(0.06, 0.3, 0.03), gold, -0.9 + i * 0.12, L.h / 2 - 1.12, -0.065);
    [-1, 1].forEach((d) => add(new THREE.BoxGeometry(0.07, 1.15, 0.4), metal, d * 1.06, L.h / 2 - 0.68, -0.32));

    // batteries, seen from the back
    [0, 1].forEach((i) => {
      const y = (kind === 'wide' ? -1.05 : -2.2) - i * 0.72;
      const len = kind === 'wide' ? 3.2 : 3.0;
      const cell = add(new THREE.CylinderGeometry(0.31, 0.31, len, 32), solid(i ? '#22282f' : '#22282f', { roughness: 0.3 }), 0, y, -0.34);
      cell.rotation.z = Math.PI / 2;
      const top = add(new THREE.CylinderGeometry(0.313, 0.313, len * 0.3, 32), solid('#e88b3a', { metalness: 0.6, roughness: 0.3 }), (i ? -1 : 1) * len * 0.35, y, -0.34);
      top.rotation.z = Math.PI / 2;
      const nub = add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16), metal, (i ? -1 : 1) * (len / 2 + 0.05), y, -0.34);
      nub.rotation.z = Math.PI / 2;
    });

    // screw posts
    L.posts.forEach(([x, y]) => {
      add(new THREE.CylinderGeometry(0.15, 0.15, 1.1, 20), solid('#f4f6f7', { roughness: 0.35 }), x, y, 0).rotation.x = Math.PI / 2;
      const s = add(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20), metal, x, y, -0.7);
      s.rotation.x = Math.PI / 2;
      add(new THREE.BoxGeometry(0.17, 0.035, 0.02), black, x, y, -0.735); add(new THREE.BoxGeometry(0.035, 0.17, 0.02), black, x, y, -0.735);
    });

    // window and screen
    add(slab(rounded(L.lens[0], L.lens[1], 0.42), 0.13, 0.05), solid('#191d22', { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }), L.lensAt[0], L.lensAt[1], 0.7).renderOrder = 12;
    add(new THREE.BoxGeometry(L.lens[0] - 0.5, L.lens[1] - 0.5, 0.5), solid('#aeb7bd', { metalness: 0.6, roughness: 0.4 }), L.lensAt[0], L.lensAt[1], 0.3);
    const lcd = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.lcd } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D map;varying vec2 u;void main(){vec3 c=texture2D(map,u).rgb;vec2 g=u*vec2(320.,240.);vec2 w=fwidth(g);vec2 l=smoothstep(vec2(.12)+w,vec2(.0),abs(fract(g)-.5)*-1.+.5);float k=(1.-smoothstep(.25,.6,max(w.x,w.y)))*.28;gl_FragColor=vec4(c*(1.-k*max(l.x,l.y)),1.);}',
    });
    this.glass = add(new THREE.PlaneGeometry(L.screen[0], L.screen[1]), lcd, L.screenAt[0], L.screenAt[1], 0.836);
    const brand = print('BARTON TING', 2.4, 0.3, { size: 21, color: '#c6d0d6' });
    brand.position.set(L.lensAt[0], L.lensAt[1] - L.lens[1] / 2 + (L.screenAt[1] - L.lensAt[1] > 0.15 ? 0.29 : 0.27), 0.84);
    root.add(brand);
    this.led = add(new THREE.SphereGeometry(0.08, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff3b2e' }), L.led[0], L.led[1], 0.62);

    // buttons
    this.hits = [];
    const button = (name, group, w, h) => {
      const hit = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(group.position);
      hit.position.z = 1;
      hit.name = name;
      root.add(hit);
      this.hits.push(hit);
      this.parts[name] = group;
      root.add(group);
    };
    this.parts = {};
    const rubber = solid('#2a3037', { roughness: 0.38, clearcoat: 0.5 });
    const pad = new THREE.Group();
    pad.position.set(L.pad[0], L.pad[1], 0.6);
    const plus = new THREE.Shape(), A = 0.95, B = 0.32;
    [[-B, A], [B, A], [B, B], [A, B], [A, -B], [B, -B], [B, -A], [-B, -A], [-B, -B], [-A, -B], [-A, B], [-B, B]].forEach(([x, y], i) => (i ? plus.lineTo(x, y) : plus.moveTo(x, y)));
    add(slab(plus, 0.42, 0.09), rubber, 0, 0, 0, pad);
    const dent = add(new THREE.CircleGeometry(0.2, 24), solid('#1c2127'), 0, 0, 0.422, pad);
    dent.renderOrder = 13;
    [0, 1, 2, 3].forEach((i) => { const t = new THREE.Shape(); t.moveTo(0, 0.09); t.lineTo(0.09, -0.06); t.lineTo(-0.09, -0.06); const m = add(new THREE.ShapeGeometry(t), solid('#59636d'), -Math.sin((i * Math.PI) / 2) * 0.68, Math.cos((i * Math.PI) / 2) * 0.68, 0.423, pad); m.rotation.z = (i * Math.PI) / 2; });
    const well = add(new THREE.TorusGeometry(1.14, 0.045, 10, 60), this.plastic.shine, L.pad[0], L.pad[1], 0.72);
    well.renderOrder = 19;
    button('pad', pad, 2.5, 2.5);
    [['a', '#ffd43b', '#6b5200'], ['b', '#3fb2f5', '#07405f']].forEach(([n, c, ink]) => {
      const grp = new THREE.Group();
      grp.position.set(L[n][0], L[n][1], 0.6);
      const dome = new THREE.CylinderGeometry(0.43, 0.46, 0.4, 40);
      add(dome, solid(c, { roughness: 0.22, clearcoat: 1 }), 0, 0, 0.2, grp).rotation.x = Math.PI / 2;
      const letter = print(n.toUpperCase(), 0.6, 0.6, { color: ink, size: 40 });
      letter.position.z = 0.41;
      grp.add(letter);
      add(new THREE.TorusGeometry(0.56, 0.04, 10, 44), this.plastic.shine, L[n][0], L[n][1], 0.72).renderOrder = 19;
      button(n, grp, 1.2, 1.2);
    });
    [['start', 'Sound'], ['select', 'Color']].forEach(([n, label]) => {
      const grp = new THREE.Group();
      grp.position.set(L[n][0], L[n][1], 0.64);
      const pill = add(new THREE.CapsuleGeometry(0.12, 0.42, 8, 20), rubber, 0, 0, 0.12, grp);
      pill.rotation.z = Math.PI / 2 + 0.35;
      const t = print(label, 1, 0.3, { size: 21, color: '#2a3037' });
      t.position.set(L[n][0], L[n][1] - 0.42, 0.735);
      root.add(t);
      button(n, grp, 1, 0.95);
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(L.screen[0], L.screen[1]), new THREE.MeshBasicMaterial({ visible: false }));
    face.position.set(L.screenAt[0], L.screenAt[1], 0.9);
    face.name = 'screen';
    const body = new THREE.Mesh(new THREE.BoxGeometry(L.w, L.h, 1), new THREE.MeshBasicMaterial({ visible: false }));
    body.name = 'body';
    root.add(face, body);
    this.hits.push(face, body);

    // sticker on the back
    const sticker = drawn(520, 260, (c, W, H) => {
      c.fillStyle = '#ffffff';
      c.beginPath(); c.roundRect(4, 4, W - 8, H - 8, 24); c.fill();
      c.fillStyle = '#22282f';
      c.font = '900 62px ' + FONT;
      c.fillText('Barton Ting', 30, 78);
      c.font = '500 26px ' + FONT;
      c.fillText('Multimedia designer', 32, 122);
      c.fillText('Designed in Hong Kong', 32, 156);
      c.fillText('Contains 11 projects and two games', 32, 190);
      let x = 32;
      for (let i = 0; i < 62; i++) { const w = 2 + ((i * 7) % 5); if (i % 2) c.fillRect(x, 208, w, 30); x += w + 1; }
    }, 2);
    const st = add(new THREE.PlaneGeometry(3.7, 1.85), solid('#ffffff', { map: sticker, transparent: true, roughness: 0.4 }), 0, kind === 'wide' ? 0.62 : 0.6, -0.735);
    st.rotation.y = Math.PI;
    st.renderOrder = 21;
  }

  _shadow() {
    const map = drawn(256, 256, (g) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 256, 256);
      g.shadowColor = '#000';
      g.shadowBlur = 40;
      g.shadowOffsetX = 600;
      g.beginPath(); g.roundRect(58 - 600, 58, 140, 140, 34); g.fill();
    });
    map.colorSpace = THREE.NoColorSpace;
    const make = () => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, color: { value: new THREE.Color() }, power: { value: 1 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D map;uniform vec3 color;uniform float power;varying vec2 u;void main(){float d=1.-texture2D(map,u).r;gl_FragColor=vec4(mix(vec3(1.),color,d*power),1.);}',
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    }));
    this.shade = make(); // dark and close
    this.pool = make();  // light that went through the plastic
    this.shade.material.uniforms.color.value.set('#8a98a5').convertLinearToSRGB();
    this.shade.material.uniforms.power.value = 0.42;
    this.shade.renderOrder = -2;
    this.pool.renderOrder = -3;
    this.scene.add(this.shade, this.pool);
  }

  _cart(c, i) {
    if (!this.cartGeo) {
      this.cartGeo = slab(rounded(CART.w, CART.h, 0.2, 0.12), 0.34, 0.07, 4);
      this.cartGeo.translate(0, 0, -0.17);
      this.cartBoard = new THREE.BoxGeometry(CART.w - 0.3, CART.h - 0.3, 0.05);
      this.cartBoardMat = solid('#3fa07c');
      this.cartPin = new THREE.BoxGeometry(0.07, 0.26, 0.02);
      this.cartGold = solid('#e8bd55', { metalness: 1, roughness: 0.3 });
      this.cartLabel = new THREE.PlaneGeometry(1.56, 1.42);
    }
    const g = new THREE.Group();
    const plastic = new Plastic(c.color, 0.1, 1.15), shell = plastic.mesh(this.cartGeo);
    g.add(shell, new THREE.Mesh(this.cartBoard, this.cartBoardMat));
    for (let k = 0; k < 10; k++) { const p = new THREE.Mesh(this.cartPin, this.cartGold); p.position.set(-0.63 + k * 0.14, -0.78, 0.035); g.add(p); }
    const canvas = document.createElement('canvas');
    canvas.width = 312; canvas.height = 284;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const label = new THREE.Mesh(this.cartLabel, solid('#ffffff', { map, transparent: true, roughness: 0.35, clearcoat: 0.6 }));
    label.position.set(0, 0.2, 0.178);
    g.add(label);
    const paint = (im) => {
      const p = canvas.getContext('2d');
      p.clearRect(0, 0, 312, 284);
      p.save();
      p.beginPath(); p.roundRect(2, 2, 308, 280, 20); p.clip();
      p.fillStyle = '#fff';
      p.fillRect(0, 0, 312, 284);
      if (im) { const s = Math.max(312 / im.naturalWidth, 218 / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; p.save(); p.beginPath(); p.rect(0, 66, 312, 218); p.clip(); p.drawImage(im, (312 - w) / 2, 66 + (218 - h) / 2, w, h); p.restore(); } else if (c.game === 'blocks') {
        p.fillStyle = '#2b323b'; p.fillRect(0, 66, 312, 218);
        [['#a274f2', [[2, 0], [1, 1], [2, 1], [3, 1]]], ['#1fc3ff', [[0, 3], [1, 3], [2, 3], [3, 3]]], ['#ff5a3c', [[4, 2], [5, 2], [4, 3], [5, 3]]]].forEach(([colour, cells]) => {
          p.fillStyle = colour;
          cells.forEach(([x, y]) => { p.beginPath(); p.roundRect(9 + x * 49, 78 + y * 49, 46, 46, 10); p.fill(); });
        });
      } else if (c.game === 'snake') {
        p.fillStyle = '#a9c23f'; p.fillRect(0, 66, 312, 218);
        p.strokeStyle = '#1f2a12'; p.lineWidth = 26; p.lineJoin = 'miter'; p.lineCap = 'butt';
        p.beginPath(); p.moveTo(40, 246); p.lineTo(40, 190); p.lineTo(130, 190); p.lineTo(130, 118); p.lineTo(214, 118); p.stroke();
        p.fillStyle = '#1f2a12'; p.fillRect(200, 96, 44, 44);
        p.fillStyle = '#a9c23f'; p.fillRect(222, 106, 11, 11);
        p.fillStyle = '#1f2a12'; [[262, 204], [244, 222], [280, 222], [262, 240]].forEach(([x, y]) => p.fillRect(x - 9, y - 9, 18, 18));
      } else {
        p.fillStyle = '#e8edf0'; p.fillRect(0, 66, 312, 218);
      }
      p.fillStyle = '#22282f';
      p.textAlign = 'center';
      p.textBaseline = 'middle';
      let size = 46;
      do { p.font = '900 ' + size + 'px ' + FONT; size -= 2; } while (p.measureText(c.label).width > 280 && size > 20);
      p.fillText(c.label, 156, 37);
      p.restore();
      map.needsUpdate = true;
      if (this.wake) this.wake(400);
    };
    paint(null);
    if (c.picture) { const im = new Image(); im.onload = () => paint(im); im.src = c.picture; }
    this.scene.add(g);
    return { g, shell, label, p: 0, to: 0, hover: 0, i };
  }

  /* ------------------------------- actions ------------------------------- */
  insert(i, instant) {
    this.inserted = i;
    this.carts.forEach((c, k) => { c.to = k === i ? 1 : 0; if (instant) c.p = c.to; });
    this.wake(1600);
  }

  setShell(color) {
    this.plastic.to.set(color);
    this.wake(1200);
  }

  pick(x, y) { // which part is under this point? pad also says which way
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera);
    const hit = this.ray.intersectObjects(this.hits, false)[0];
    if (!hit) return null;
    if (hit.object.name === 'body' || Math.cos(this.yaw) < 0.3) return { part: 'body' };
    if (hit.object.name !== 'pad') return { part: hit.object.name };
    const p = hit.object.worldToLocal(hit.point.clone());
    return { part: Math.abs(p.x) > Math.abs(p.y) ? (p.x < 0 ? 'left' : 'right') : p.y > 0 ? 'up' : 'down' };
  }

  press(part, down) {
    this.pressed[part] = down ? 1 : 0;
    if (down) this.spin = Math.max(this.spin, 0.22);
    this.wake(500);
  }

  rumble(power = 1) { this.shake = power; this.spin = 0.7; this.wake(900); }

  drag(dx, dy) {
    this.turn += dx * 0.008;
    this.lean = clamp(this.lean + dy * 0.005, -0.6, 0.6);
    this.wake(400);
  }

  release(speed) { // settle on whichever side is nearest
    this.face += Math.round((this.turn + speed * 0.12) / Math.PI);
    this.yawBase = this.face * Math.PI;
    this.turn = 0;
    this.lean = 0;
    this.wake(1800);
  }

  show(front) {
    if ((this.face % 2 === 0) === front) return;
    this.face += front ? -1 : 1;
    this.wake(1800);
  }

  wake(ms) { this.awake = Math.max(this.awake || 0, performance.now() + ms); }

  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.rect = null;
    this.wake(600);
  }

  /* -------------------------------- frame -------------------------------- */
  // stage: free space for the gadget; slots: where each cartridge rests (css px)
  frame(dt, stage, slots) {
    const now = performance.now();
    this.build(this.w / this.h > 1.05 ? 'wide' : 'tall');
    const L = this.L, k = damp(6, dt);
    if (!this.rect) this.rect = { x: stage.x, y: stage.y, width: stage.width, height: stage.height };
    for (const q of ['x', 'y', 'width', 'height']) this.rect[q] += (stage[q] - this.rect[q]) * k;
    const R = this.rect, head = 1.2; // head room for the cartridge
    const ppu = Math.min(R.width / (L.w + 0.5), R.height / (L.h + head + 0.35));
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const D = this.h / ppu / 2 / tan;
    const cx = (R.x + R.width / 2 - this.w / 2) / ppu, cy = (this.h / 2 - R.y - R.height / 2) / ppu - head / 2 + 0.1;

    // the gadget
    const yaw = this.face * Math.PI + this.turn + this.tilt[0] * 0.16, pitch = this.lean + this.tilt[1] * 0.11;
    this.yaw += (yaw - this.yaw) * damp(this.turn ? 18 : 6, dt);
    this.pitch += (pitch - this.pitch) * damp(8, dt);
    this.shake *= 1 - damp(6, dt);
    const j = this.shake * 0.05;
    this.root.position.set(cx + Math.sin(now * 0.09) * j, cy + Math.cos(now * 0.11) * j - this.shake * 0.05, Math.sin(Math.abs(Math.sin(this.yaw)) * 1.5) * 1.2);
    this.root.rotation.set(this.pitch, this.yaw, 0);
    this.root.updateMatrixWorld(true);
    const facing = Math.cos(this.yaw) > 0;
    this.back.order(facing ? 1 : 9);
    this.front.order(facing ? 9 : 1);

    // buttons
    const P = this.pressed, down = (n) => (P[n] ? 1 : 0);
    ['a', 'b', 'start', 'select'].forEach((n) => { const o = this.parts[n], base = n.length > 1 ? 0.64 : 0.6; o.position.z += (base - down(n) * (n.length > 1 ? 0.1 : 0.2) - o.position.z) * damp(30, dt); });
    const pad = this.parts.pad;
    pad.rotation.y += ((down('right') - down('left')) * 0.13 - pad.rotation.y) * damp(26, dt);
    pad.rotation.x += ((down('down') - down('up')) * 0.13 - pad.rotation.x) * damp(26, dt);
    this.spin = Math.max(0, this.spin - dt);
    if (this.spin) this.weight.rotation.x += dt * 46;
    this.cone.position.z = 0.24 + (this.beat ? Math.sin(now * 0.05) * 0.025 : 0);
    const busy = this.plastic.step(dt);

    // cartridges
    let flying = false;
    const world = new THREE.Vector3(), quat = new THREE.Quaternion(), rest = new THREE.Vector3(), restQ = new THREE.Quaternion();
    this.carts.forEach((c, i) => {
      const was = c.p;
      c.p = clamp(c.p + clamp(c.to - c.p, -dt / 0.75, dt / 0.95), 0, 1);
      if (c.p !== c.to) flying = true;
      if (was < 1 && c.p === 1 && this.onclick) this.onclick(i);
      const s = slots[i];
      c.hover += ((s.hot ? 1 : 0) - c.hover) * damp(14, dt);
      if (Math.abs((s.hot ? 1 : 0) - c.hover) > 0.01) flying = true;
      const scale = s.width / ppu / (CART.w + 0.22);
      rest.set((s.x + s.width / 2 - this.w / 2) / ppu, (this.h / 2 - s.y - s.height / 2) / ppu + c.hover * 0.22 * scale, 0.1 + c.hover * 0.5);
      restQ.setFromEuler(new THREE.Euler(-0.12 - c.hover * 0.12, c.hover * 0.28, 0));
      const up = smooth(0, 0.6, c.p), into = smooth(0.62, 0.97, c.p);
      world.set(0, L.h / 2 + 0.17 + (1 - into) * 1.5, -0.33 + (1 - smooth(0.4, 0.66, c.p)) * 2.4);
      this.root.localToWorld(world);
      c.g.position.lerpVectors(rest, world, up);
      c.g.quaternion.slerpQuaternions(restQ, this.root.getWorldQuaternion(quat), smooth(0.1, 0.62, c.p));
      c.g.scale.setScalar(scale + (1 - scale) * up);
      const inside = c.p > 0.62;
      c.shell.order(inside ? 5 : 30);
      c.label.renderOrder = inside ? 6 : 31;
      const off = !inside && (s.x > this.w + 80 || s.x + s.width < -80);
      c.g.visible = !off && !(s.hidden && c.p === 0);
    });

    // light on the table
    const turned = Math.abs(Math.cos(this.yaw)) * 0.85 + 0.15;
    this.pool.material.uniforms.color.value.copy(this.plastic.now).convertLinearToSRGB().lerp(new THREE.Color(1, 1, 1), 0.12);
    this.pool.position.set(cx + 0.35, cy - 0.75, -1.4);
    this.pool.scale.set((L.w + 0.2) * 1.8 * turned, (L.h + 0.2) * 1.8, 1);
    this.pool.material.uniforms.power.value = 0.85;
    this.shade.position.set(cx + 0.1, cy - 0.35, -1.3);
    this.shade.scale.set(L.w * 1.78 * turned, L.h * 1.78, 1);

    // camera, and the move into the screen
    if (this.zoom !== this.zoomTo) { this.zoom = clamp(this.zoom + Math.sign(this.zoomTo - this.zoom) * (dt / 0.62), 0, 1); flying = true; }
    const z = this.zoom * this.zoom * (3 - 2 * this.zoom);
    world.set(L.screenAt[0], L.screenAt[1], 0.84);
    this.root.localToWorld(world);
    const near = Math.min(L.screen[1] / 2 / tan, L.screen[0] / 2 / tan / this.camera.aspect) * 0.96;
    this.camera.position.set(world.x * z, world.y * z, D + (world.z + near - D) * z);
    this.camera.near = Math.max(0.1, this.camera.position.z * 0.2);
    this.camera.updateProjectionMatrix();
    if (this.zoomTo) { this.tilt = [0, 0]; }
    if (busy || flying) this.wake(120);
    this.renderer.render(this.scene, this.camera);
  }
}
