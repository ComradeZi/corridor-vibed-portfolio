/* The table with the TV and the console. The TV screen is 1 unit high and sits at 0,0,0. */

import * as THREE from 'three';
import { block, plate, stamp, CT, CW } from './cart.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
export const TABLE = -0.76;
export const CART = 0.4; // cartridge height next to the TV
const DECK = 0.255;      // height of the console at the slot

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function holes() { // speaker grille
  const c = canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#26262a';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 16 + 8, y * 16 + 8, 4.6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function blob() {
  const c = canvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  r.addColorStop(0, 'rgba(10,8,14,.75)'); r.addColorStop(0.55, 'rgba(10,8,14,.42)'); r.addColorStop(1, 'rgba(10,8,14,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const d = g.getImageData(0, 0, 128, 128); // a little noise hides the steps in the fade
  for (let i = 3; i < d.data.length; i += 4) if (d.data[i]) d.data[i] = Math.max(0, d.data[i] + Math.random() * 5 - 2.5);
  g.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
}
function badge(draw, w, h) { const c = canvas(w, h); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

/* The console is one moulded surface: a height map over a rounded footprint. */
const HW = 0.52, HD = 0.36;
function height(x, z) {
  const u = x / HW, v = z / HD; // v = 1 is the front
  const hump = smooth((0.8 - Math.abs(u)) / 0.32), back = smooth((0.72 - v) / 0.62);
  const wing = smooth((Math.abs(u) - 0.62) / 0.3) * 0.022 * (1 - v * 0.4);
  return 0.105 + 0.15 * hump * back + 0.03 * hump * (1 - back) + 0.018 * (1 - v) * (1 - hump) + wing;
}
function shell() {
  const N = 84, pos = [], idx = [], n = 6;
  const ring = (a) => { const c = Math.cos(a), s = Math.sin(a), r = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n); return [c * r, s * r]; };
  const rows = 26, side = 7;
  for (let i = 0; i <= rows + side; i++) for (let k = 0; k <= N; k++) {
    const [cx, cz] = ring((k / N) * Math.PI * 2);
    if (i <= rows) { const q = i / rows, e = 1 - Math.max(0, (q - 0.93) / 0.07) ** 2.2 * 0.16, x = cx * q * HW, z = cz * q * HD; pos.push(x, height(x, z) * e, z); } else { const q = (i - rows) / side, x = cx * HW, z = cz * HD, y = height(x, z) * 0.84, o = 1 + Math.sin(q * Math.PI * 0.8) * 0.012; pos.push(x * o, lerp(y, 0.012, q), z * o); }
  }
  const W = N + 1;
  for (let i = 0; i < rows + side; i++) for (let k = 0; k < N; k++) { const a = i * W + k; idx.push(a, a + W + 1, a + 1, a, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx.map((v, i) => idx[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]));
  g.computeVertexNormals();
  return g;
}

export class Room extends THREE.Group {
  constructor(aspect, wide) {
    super();
    const std = (color, roughness = 0.55, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
    const put = (to, geo, mat, x, y, z, rx = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); to.add(m); return m; };
    this.aspect = aspect;
    const ivory = std('#d8d4c8', 0.5), dark = std('#1b1b1f', 0.42), coal = std('#3b3d44', 0.44), black = std('#0d0d10', 0.7);

    /* table */
    this.wood = std('#888', 0.6);
    const top = put(this, new THREE.BoxGeometry(30, 4, 2.7), this.wood, 0, TABLE - 2, 0.05);
    top.name = 'table';
    const shade = new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false });
    const smudge = (w, d, x, z) => { const m = put(this, new THREE.PlaneGeometry(w, d), shade, x, TABLE + 0.002, z, -Math.PI / 2); m.renderOrder = 1; return m; };

    /* TV */
    const side = wide ? 0.27 : 0.09, bw = aspect + side * 2, bh = 1.3, cy = -0.055, tv = this.tv = new THREE.Group();
    this.outer = bw;
    this.add(tv);
    smudge(bw * 1.35, 1.35, 0, -0.32);
    put(tv, block(bw, bh, 0.3, 0.075, 14), ivory, 0, cy, -0.32);
    put(tv, block(bw * 0.86, bh * 0.86, 0.55, 0.08), std('#b9b5aa', 0.6), 0, cy, -0.78);
    put(tv, block(aspect + 0.11, 1.11, 0.05, 0.05, 10), dark, 0, 0, -0.045);
    if (wide) {
      const grid = holes(), spk = plate(0.17, 0.98, 0.03);
      grid.repeat.set(1.6, 9.2);
      for (const s of [-1, 1]) put(tv, spk, std('#c9c5b8', 0.6, { map: grid }), s * (aspect / 2 + 0.162), 0, -0.0185);
    }
    for (const s of [-1, 1]) put(tv, block(0.3, 0.06, 0.4, 0.02), dark, s * bw * 0.3, -0.725, -0.5);
    const brand = badge((g, w, h) => { g.fillStyle = '#4a4841'; g.font = '40px "Dela Gothic One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BARTON TING', w / 2, h / 2); }, 384, 64);
    put(tv, new THREE.PlaneGeometry(0.27, 0.045), new THREE.MeshBasicMaterial({ map: brand, transparent: true }), 0, -0.632, -0.017);
    for (let i = 0; i < 4; i++) put(tv, block(0.045, 0.026, 0.018, 0.008), dark, aspect / 2 - 0.02 - i * 0.065, -0.632, -0.022);
    this.led = put(tv, new THREE.CircleGeometry(0.0085, 16), new THREE.MeshBasicMaterial({ color: '#3a0d0a' }), -aspect / 2, -0.632, -0.017);

    this.glass = new THREE.ShaderMaterial({
      uniforms: { boot: { value: null }, words: { value: null }, on: { value: 0 }, noise: { value: 0 }, show: { value: 0 }, time: { value: 0 }, a: { value: aspect }, tint: { value: new THREE.Color('#222') } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D boot,words;uniform float on,noise,show,time,a;uniform vec3 tint;varying vec2 u;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=(u-.5)*vec2(a,1.);vec2 d=abs(q)-vec2(a,1.)*.5+.06;float edge=length(max(d,0.))-.06;
if(edge>0.){gl_FragColor=vec4(.035,.035,.04,1.);return;}
float open=smoothstep(0.,1.,on),tall=mix(.004,.5,open*open),line=1.-smoothstep(tall*.96,tall,abs(u.y-.5));
vec2 w=u;w.x+=(h(vec2(floor(u.y*90.),floor(time*30.)))-.5)*.05*noise;
vec3 c=mix(tint*.55,tint,1.-length(q)*.7);
vec4 b=texture2D(boot,w);c=mix(c,pow(b.rgb,vec3(.4545)),b.a*show);
vec4 t=texture2D(words,w);c=mix(c,t.rgb,t.a*show);
float s=h(floor(u*vec2(a,1.)*170.)+floor(time*24.)*1.37);float roll=smoothstep(.75,1.,sin(u.y*5.-time*9.)*.5+.5);
c=mix(c,vec3(s*.85+roll*.12),noise);
c*=.86+.14*sin(u.y*1400.);c*=1.1-dot(q,q)*.38;
c=mix(vec3(1.),c,smoothstep(.2,.95,on));
vec3 off=vec3(.075,.085,.085)+.05*smoothstep(.55,-.4,q.x*.5-q.y+.1);
c=mix(off,c+.02,line*step(.001,on));
c+=.05*smoothstep(.02,.0,abs(q.y*.9-q.x*.45-.33)-.07)*(1.-.6*on);
gl_FragColor=vec4(c,1.);}`,
    });
    put(tv, plate(aspect, 1, 0.055), this.glass, 0, 0, 0.0065);
    this.glow = new THREE.PointLight('#fff', 0, 0, 0);
    this.glow.position.set(0, -0.1, 0.35);
    tv.add(this.glow);

    /* console */
    const box = this.box = new THREE.Group();
    box.position.set(0, TABLE, 0.68);
    this.add(box);
    this.under = smudge(1.4, 1.02, 0, 0.7);
    put(box, shell(), coal, 0, 0, 0);
    const slotZ = this.slotZ = -0.05;
    put(box, block(CW * CART + 0.09, CT * CART + 0.075, 0.016, 0.03), coal, 0, DECK - 0.009, slotZ, -Math.PI / 2);
    put(box, plate(CW * CART + 0.022, CT * CART + 0.018, 0.012), black, 0, DECK + 0.0085, slotZ, -Math.PI / 2);
    const slope = -0.98; // the controls sit on the front slope
    const knob = (x, color) => { const g = new THREE.Group(); g.position.set(x, 0.165, 0.175); g.rotation.x = slope + 0.12; box.add(g); put(g, plate(0.13, 0.062, 0.028), black, 0, 0, 0.014); return put(g, block(0.062, 0.044, 0.034, 0.014), std(color, 0.42), 0, 0, 0.012); };
    this.power = knob(-0.245, '#e8412b');
    this.reset = knob(0.245, '#8e9299');
    this.reset.scale.x = 1.35;
    const face = badge((g, w) => stamp(g, w / 2, w / 2, w / 2 - 4, '#26272c', '#ffc22e'), 256, 256);
    put(box, new THREE.CircleGeometry(0.052, 40), std('#fff', 0.35, { map: face }), 0, 0.182, 0.176, slope + 0.12);
    this.lamp = put(box, new THREE.SphereGeometry(0.0095, 12, 8), new THREE.MeshBasicMaterial({ color: '#40100c' }), 0, 0.128, 0.27);
    const tones = ['#e8412b', '#ffc22e', '#33b06f', '#3d7ff0'];
    tones.forEach((c, i) => { // four controller ports
      const x = -0.27 + i * 0.18;
      put(box, block(0.125, 0.076, 0.02, 0.03), dark, x, 0.056, HD - 0.012);
      put(box, plate(0.088, 0.044, 0.021), black, x, 0.056, HD + 0.0085);
      for (let k = -1; k < 2; k++) put(box, new THREE.CircleGeometry(0.005, 10), std('#d6b35a', 0.3, { metalness: 0.8 }), x + k * 0.021, 0.055, HD + 0.0095);
      put(box, new THREE.CircleGeometry(0.0062, 14), std(c, 0.5), x, 0.103, HD + 0.0045);
    });
    for (const s of [-1, 1]) put(box, block(0.17, 0.12, 0.05, 0.03), coal, s * 0.43, 0.015, 0.295, -Math.PI / 2);
    const plug = put(box, block(0.074, 0.04, 0.08, 0.016), std('#6a6d75', 0.5), -0.27, 0.056, HD + 0.004);
    plug.name = 'plug';
    const path = new THREE.CatmullRomCurve3([[-0.27, 0.056, HD + 0.08], [-0.27, 0.05, HD + 0.13], [-0.31, 0.014, HD + 0.22], [-0.46, 0.012, HD + 0.27], [-0.72, 0.012, HD + 0.2], [-0.98, 0.012, HD + 0.26], [-1.12, 0.012, HD + 0.36], [-1.2, -0.1, HD + 0.43], [-1.22, -0.9, HD + 0.45]].map((p) => new THREE.Vector3(...p)));
    put(box, new THREE.TubeGeometry(path, 90, 0.0105, 8), std('#2a2b30', 0.5), 0, 0, 0);
  }
  dock(out, depth) { // where the cartridge stands; depth 1 is fully in
    return out.set(0, TABLE + DECK + CART * (0.5 - 0.33 * depth) + 0.012, this.box.position.z + this.slotZ);
  }
}
