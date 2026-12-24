// Everything around the rabbit: table, boxes, lanterns, grass, sky and moon.
import * as THREE from "three";
import { THICK } from "./mooncake.js";

const GROUND = -12.5;
const MOON = new THREE.Vector3(33, 59, -376);

let seed = 20;
const rand = (a = 1, b) => {
  seed = (seed * 16807) % 2147483647;
  const v = seed / 2147483647;
  return b === undefined ? v * a : a + v * (b - a);
};

const matte = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra });

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// A plank with chamfered long edges.
function plank(length, thick, width, material) {
  const c = 0.12, w = width / 2, h = thick / 2;
  const s = new THREE.Shape([[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
  g.translate(0, 0, -length / 2).rotateY(Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, off = rand(), row = rand();
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 22 + off, (p.getZ(i) + p.getY(i)) / 7 + row);
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function table(wood) {
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  const group = new THREE.Group();
  const tones = [0xffffff, 0xe6d6c8, 0xf4e6d4, 0xd9c6b6].map((c) => new THREE.MeshStandardMaterial({ map: wood, color: c, roughness: 0.78 }));
  const legs = new THREE.MeshStandardMaterial({ map: wood, color: 0xb59c88, roughness: 0.85 });
  for (let i = 0; i < 7; i++) {
    const p = plank(38 + rand(-0.25, 0.25), 0.7, 2.14, tones[(i * 3) % 4]);
    p.position.set(rand(-0.15, 0.15), -0.35, (i - 3) * 2.26);
    group.add(p);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const p = plank(38, 0.7, 2.2, tones[(i + side + 4) % 4]);
      p.position.set(0, -6, side * (12.6 + i * 2.3));
      group.add(p);
    }
  }
  for (const x of [-13, 13]) {
    group.add(box(1.1, 1, 15, legs, x, -1.2, 0), box(1.1, 1, 30, legs, x, -6.85, 0));
    for (const side of [-1, 1]) {
      const leg = box(1.2, 13.6, 1.3, legs, x + 1.1, -6.6, side * 6.1);
      leg.rotation.x = -side * 0.36;
      group.add(leg);
    }
  }
  return group;
}

function giftBox(lid, paper, height = 2) {
  const g = new THREE.Group();
  const side = matte(paper, { roughness: 0.5 }), gold = matte(0xd9a04a, { roughness: 0.35, metalness: 0.35 });
  const top = new THREE.MeshStandardMaterial({ map: lid, roughness: 0.45 });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(7.5, height * 0.62, 7.5), [side, side, top, side, side, side]);
  cover.position.y = height * 0.69;
  cover.castShadow = cover.receiveShadow = true;
  g.add(cover, box(7.2, height * 0.5, 7.2, gold, 0, height * 0.25, 0));
  return g;
}

function openBox(art, cakes) {
  const g = new THREE.Group();
  const red = matte(0xa5182b, { roughness: 0.5 }), gold = matte(0xe0aa52, { roughness: 0.35, metalness: 0.3 });
  g.add(box(7.7, 0.2, 7.7, gold, 0, 0.1, 0));
  for (const s of [-1, 1]) g.add(box(7.9, 1.25, 0.2, red, 0, 0.62, s * 3.85), box(0.2, 1.25, 7.5, red, s * 3.85, 0.62, 0));
  g.add(box(0.12, 0.8, 7.5, gold, 0, 0.5, 0), box(7.5, 0.8, 0.12, gold, 0, 0.5, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const c = cakes.whole();
    c.rotation.set(-Math.PI / 2, 0, 0);
    c.position.set(x * 1.88, 0.22 + THICK / 2, z * 1.88);
    g.add(c);
  }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.9, 7.9), [red, red, new THREE.MeshStandardMaterial({ map: art.lids.red, roughness: 0.45 }), red, red, red]);
  lid.castShadow = lid.receiveShadow = true;
  lid.position.set(-0.7, 0.45, 0.4);
  lid.rotation.y = 0.2;
  const tray = new THREE.Group();   // the box rests on its own lid
  tray.add(...g.children);
  tray.position.y = 0.9;
  g.add(tray, lid);
  return g;
}

function hexTin(paper) {
  const g = new THREE.Group();
  const body = matte(paper, { roughness: 0.4 }), gold = matte(0xe0aa52, { roughness: 0.35, metalness: 0.35 });
  const cyl = (r, h, y, m) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6), m);
    c.position.y = y; c.castShadow = c.receiveShadow = true;
    return c;
  };
  g.add(cyl(2.5, 2.6, 1.3, body), cyl(2.62, 0.22, 2.1, gold), cyl(2.62, 0.7, 2.62, body), cyl(1.9, 0.1, 3, gold), cyl(0.35, 0.5, 3.2, gold));
  return g;
}

/* ---- lanterns ---- */

const paperGlow = (hex, power) => new THREE.MeshBasicMaterial({
  color: new THREE.Color(hex).multiplyScalar(power), vertexColors: true, side: THREE.DoubleSide,
});

// Vertex colours fake the candle inside: bright round the middle, deeper towards the ends,
// with a small step in tone from one facet to the next.
function candle(g, low = 0.42) {
  g.computeBoundingBox();
  g.computeVertexNormals();
  const { min, max } = g.boundingBox, p = g.attributes.position, n = g.attributes.normal, c = [];
  for (let i = 0; i < p.count; i++) {
    const v = (p.getY(i) - min.y) / (max.y - min.y);
    const facet = 0.86 + 0.14 * n.getX(i) + 0.08 * n.getY(i);
    const b = facet * (low + (1 - low) * Math.sin(Math.PI * Math.min(1, Math.max(0, v * 0.86 + 0.12))));
    c.push(b, b * b, b * b * 0.9);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  return g;
}

function lanternKit() {
  const v = (list) => list.map((p) => new THREE.Vector2(...p));
  const gold = matte(0xd79a3c, { roughness: 0.4, metalness: 0.3 });
  const glows = {
    red: paperGlow(0xff3a1c, 1.25), amber: paperGlow(0xffa53a, 1.2),
    rose: paperGlow(0xff6a6e, 1.1), jade: paperGlow(0x4fd08a, 0.9),
  };
  const round = candle(new THREE.LatheGeometry(v([[0.5, -1.02], [1.05, -0.78], [1.42, -0.3], [1.48, 0.1], [1.3, 0.55], [0.86, 0.9], [0.5, 1.02]]), 12).toNonIndexed());
  const pleats = [];
  for (let i = 0; i <= 14; i++) pleats.push([i % 2 ? 0.98 : 0.84, -1.35 + i * 0.193]);
  const tube = candle(new THREE.LatheGeometry(v(pleats), 12).toNonIndexed());
  const star = (() => {
    const pts = [], out = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.72 : 1.65;
      pts.push([Math.cos(a) * r, Math.sin(a) * r, 0]);
    }
    for (let i = 0; i < 10; i++) {
      const a = pts[i], b = pts[(i + 1) % 10];
      out.push(0, 0, 0.62, ...a, ...b, 0, 0, -0.62, ...b, ...a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return candle(g, 0.5);
  })();
  const cap = new THREE.CylinderGeometry(0.46, 0.56, 0.2, 10), knot = new THREE.IcosahedronGeometry(0.15, 0);
  const tassel = new THREE.ConeGeometry(0.17, 1.1, 6), cord = new THREE.CylinderGeometry(0.025, 0.025, 1, 4);

  // Hangs from its own origin.
  return (kind, color, size = 1) => {
    const g = new THREE.Group();
    const body = { round, tube, star }[kind], half = { round: 1.02, tube: 1.35, star: 1.6 }[kind];
    const y = -0.8 - half;
    const add = (geo, mat, py, sy = 1) => { const m = new THREE.Mesh(geo, mat); m.position.y = py; m.scale.y = sy; g.add(m); return m; };
    add(body, glows[color], y);
    add(cord, gold, -0.4, 0.8);
    if (kind !== "star") { add(cap, gold, y + half + 0.06); add(cap, gold, y - half - 0.06).rotation.x = Math.PI; }
    add(knot, gold, y - half - 0.3);
    add(tassel, glows[color === "amber" ? "red" : color], y - half - 0.95);
    g.scale.setScalar(size);
    g.userData = { phase: rand(6), rate: rand(0.8, 1.3) };
    return g;
  };
}

function lanterns() {
  const group = new THREE.Group(), swinging = [];
  const make = lanternKit();
  const bamboo = matte(0x6e6a3a), rope = matte(0x2a2430);
  const pole = (x, z, top) => {
    const h = top - GROUND;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, h, 6, 7), bamboo);
    p.position.set(x, GROUND + h / 2, z);
    p.castShadow = true;
    group.add(p);
    for (let y = GROUND + 3; y < top; y += 3.4) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 6), bamboo);
      ring.position.set(x, y, z);
      group.add(ring);
    }
  };
  const string = (a, b, sag, set) => {
    const at = (f) => new THREE.Vector3().lerpVectors(a, b, f).setY(a.y + (b.y - a.y) * f - sag * 4 * f * (1 - f));
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.05, 4), rope));
    set.forEach(([kind, color, size], i) => {
      const l = make(kind, color, size);
      l.position.copy(at((i + 0.5) / set.length));
      l.rotation.y = rand(-0.4, 0.4);
      group.add(l); swinging.push(l);
    });
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const corners = [V(-21, 13.6, -15), V(21, 14.2, -15), V(25, 13, 10), V(-25, 13, 10)];
  corners.forEach((c) => pole(c.x, c.z, c.y + 0.6));
  string(corners[0], corners[1], 2.4, [["round", "red", 1.15], ["star", "amber", 0.95], ["round", "red", 1.25], ["tube", "rose", 1.05], ["round", "amber", 1.15], ["star", "jade", 0.95], ["round", "red", 1.2]]);
  string(corners[0], corners[3], 2.2, [["round", "amber", 1.2], ["round", "red", 1.3], ["tube", "amber", 1.1]]);
  string(corners[1], corners[2], 2.2, [["round", "red", 1.2], ["tube", "amber", 1.1], ["round", "red", 1.3]]);

  // single lanterns on bent canes, out in the field
  const spots = [[-34, -30, "round", "red"], [33, -34, "round", "amber"], [-13, -44, "star", "amber"], [12, -52, "round", "red"], [-50, -58, "tube", "amber"], [52, -62, "round", "red"], [-30, -80, "round", "amber"], [28, -88, "round", "red"], [-70, -96, "round", "red"], [74, -104, "round", "amber"], [2, -108, "tube", "rose"], [-36, 4, "round", "red"], [37, 2, "tube", "rose"]];
  for (const [x, z, kind, color] of spots) {
    const top = GROUND + rand(10.5, 13), lean = x < 0 ? 1 : -1;
    const cane = new THREE.CatmullRomCurve3([V(x, GROUND - 1, z), V(x, top - 3, z), V(x + lean * 0.6, top - 0.5, z), V(x + lean * 1.8, top, z), V(x + lean * 2.7, top - 0.5, z)]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(cane, 14, 0.13, 5), bamboo));
    const l = make(kind, color, 1.25);
    l.position.set(x + lean * 2.7, top - 0.5, z);
    group.add(l); swinging.push(l);
  }

  // two standing on the table
  const wood = matte(0x4b1d18, { roughness: 0.6 }), paper = paperGlow(0xffa445, 1.3);
  for (const [x, z, s] of [[-14.8, 2.4, 1], [16.6, 5.3, 0.92]]) {
    const g = new THREE.Group();
    const shade = new THREE.Mesh(candle(new THREE.CylinderGeometry(1.2, 0.98, 2.5, 6, 4, true).toNonIndexed(), 0.5), paper);
    shade.position.y = 1.65;
    g.add(shade);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3, post = box(0.13, 2.7, 0.13, wood, Math.sin(a) * 1.12, 1.65, Math.cos(a) * 1.12);
      post.rotation.set(Math.cos(a) * 0.088, 0, -Math.sin(a) * 0.088);
      g.add(post);
    }
    const disc = (r1, r2, h, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 6), wood); m.position.y = y; m.castShadow = true; g.add(m); };
    disc(1.15, 1.35, 0.35, 0.18); disc(0.5, 1.6, 0.6, 3.2); disc(0.12, 0.3, 0.4, 3.65);
    g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = rand();
    group.add(g);
  }

  return { group, update: (t) => swinging.forEach((l) => {
    const { phase, rate } = l.userData;
    l.rotation.z = Math.sin(t * rate + phase) * 0.07;
    l.rotation.x = Math.sin(t * rate * 0.8 + phase * 2) * 0.05;
  }) };
}

/* ---- field ---- */

const roll = (x, z) => {
  const far = Math.min(1, Math.max(0, (Math.hypot(x, z) - 32) / 90));
  return GROUND + far * (Math.sin(x * 0.035 + 1) * 3.2 + Math.cos(z * 0.045 + x * 0.012) * 2.8 - 1);
};

function field(count) {
  const group = new THREE.Group();
  const ground = new THREE.PlaneGeometry(700, 520, 70, 52).rotateX(-Math.PI / 2);
  ground.translate(0, 0, -150);
  const p = ground.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + rand(-2.5, 2.5), z = p.getZ(i) + rand(-2.5, 2.5);
    p.setXYZ(i, x, roll(x, z) + rand(-0.3, 0.3), z);
  }
  const soil = new THREE.Mesh(ground, new THREE.MeshLambertMaterial({ color: 0x1f5a45, flatShading: true }));
  soil.receiveShadow = true;
  group.add(soil);

  const hillColors = [0x0d3c4f, 0x0a3044];
  hillColors.forEach((c, k) => {
    const pts = [new THREE.Vector2(-420, -40)];
    for (let i = 0; i <= 26; i++) pts.push(new THREE.Vector2(-420 + i * 32.3 + rand(-9, 9), (k ? 4 : 13) + Math.sin(i * 0.9 + k * 2) * 6 + rand(-3, 5)));
    pts.push(new THREE.Vector2(420, -40));
    const hill = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), new THREE.MeshBasicMaterial({ color: c, fog: false }));
    hill.position.set(0, -12, k ? -250 : -290);
    group.add(hill);
  });

  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.3, 0.55, 0.08, 0.5, 0, 0, 0.26, 0.55, 0.08, -0.3, 0.55, 0.08, -0.3, 0.55, 0.08, 0.26, 0.55, 0.08, 0.1, 1, 0.3], 3));
  blade.setAttribute("normal", new THREE.Float32BufferAttribute(Array(9).fill([0, 0.92, 0.39]).flat(), 3));
  const time = { value: 0 };
  const green = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  green.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float time; varying float up;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        up = position.y;
        vec2 root = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        float gust = sin(root.x * .11 + root.y * .07 - time * 1.5) * .5 + sin(root.x * .37 - time * 2.6 + root.y * .3) * .2;
        transformed.x += gust * up * up * .55;
        transformed.z += gust * up * up * .3;`)
      // always lit from above, whichever side of the blade is seen
      .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal = normalize((viewMatrix * vec4(0., 1., .35, 0.)).xyz);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float up;")
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= .35 + up * .85;");
  };
  const grass = new THREE.InstancedMesh(blade, green, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const far = Math.pow(rand(), 1.5);
    const z = 26 - far * 165, x = rand(-1, 1) * (34 + far * 105);
    const h = rand(2.6, 5) * (1 + far * 0.5);
    q.setFromEuler(e.set(rand(-0.15, 0.25), rand(-1.1, 1.1), rand(-0.2, 0.2)));
    m.compose(new THREE.Vector3(x, roll(x, z) - 0.2, z), q, new THREE.Vector3(0.42 + far * 0.75, h, 1));
    grass.setMatrixAt(i, m);
    grass.setColorAt(i, c.setHSL(rand(0.35, 0.44), rand(0.42, 0.6), rand(0.22, 0.36)));
  }
  grass.frustumCulled = false;
  group.add(grass);
  return { group, update: (t) => { time.value = t; } };
}

/* ---- sky ---- */

function sky() {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { moon: { value: MOON.clone().normalize() } },
    vertexShader: "varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 dir; uniform vec3 moon;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 d = normalize(dir);
        float h = max(d.y, 0.);
        vec3 c = mix(vec3(.018, .19, .31), vec3(.012, .062, .17), smoothstep(0., .2, h));
        c = mix(c, vec3(.006, .014, .055), smoothstep(.16, .75, h));
        float m = max(dot(d, moon), 0.);
        c += vec3(.16, .2, .22) * pow(m, 90.) + vec3(.03, .06, .08) * pow(m, 9.);
        gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 420., 1.);
      }`,
  }));
  group.add(dome);

  const n = 1500, pos = [], look = [];
  for (let i = 0; i < n; i++) {
    const a = rand(Math.PI * 2), y = Math.pow(rand(), 1.4) * 0.96 + 0.015, r = Math.sqrt(1 - y * y);
    pos.push(Math.cos(a) * r * 560, y * 560, Math.sin(a) * r * 560);
    look.push(Math.pow(rand(), 5) * 2.6 + 1.1, rand(6.28), rand(0.35, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("look", new THREE.Float32BufferAttribute(look, 3));
  const time = { value: 0 }, ratio = { value: 1 };
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { time, ratio },
    vertexShader: `attribute vec3 look; uniform float time, ratio; varying float b;
      void main() { b = look.z * (.72 + .28 * sin(time * (.8 + look.z * 1.6) + look.y)); gl_PointSize = look.x * ratio; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: "varying float b; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.82, .92, 1.) * b, smoothstep(.5, .12, d)); }",
  }));
  group.add(stars);

  // The moon, with the rabbit people see in it: two ears, a head, a body and a mortar.
  const ball = new THREE.IcosahedronGeometry(19, 9);
  const seas = [[-0.3, 0.2, 0.2], [-0.12, 0.02, 0.27], [0.05, -0.2, 0.3], [0.2, -0.3, 0.24], [-0.42, 0.44, 0.11], [-0.47, 0.6, 0.09], [-0.2, 0.46, 0.1], [-0.2, 0.62, 0.09], [-0.42, -0.36, 0.13], [-0.45, -0.24, 0.1]];
  const bp = ball.attributes.position, tones = [], v = new THREE.Vector3();
  const light = new THREE.Color(0xfff0c4), dark = new THREE.Color(0xb98f58), tone = new THREE.Color();
  for (let i = 0; i < bp.count; i += 3) {
    v.set(0, 0, 0);
    for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(bp, i + k));
    v.normalize();
    const sea = v.z > 0 && seas.some(([x, y, r]) => Math.hypot(v.x - x, v.y - y) < r);
    tone.copy(light).lerp(dark, sea ? 0.85 : 0).multiplyScalar((0.98 + rand(0.07)) * (0.84 + 0.16 * Math.max(0, v.z)));
    for (let k = 0; k < 3; k++) tones.push(tone.r, tone.g, tone.b);
  }
  ball.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  const moon = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  moon.position.copy(MOON);
  moon.lookAt(0, 6, 30);
  group.add(moon);
  return { group, update: (t, pixelRatio) => { time.value = t; ratio.value = pixelRatio; } };
}

function fireflies(count) {
  const g = new THREE.BufferGeometry(), pos = [], look = [];
  for (let i = 0; i < count; i++) {
    const far = rand();
    pos.push(rand(-1, 1) * (24 + far * 45), GROUND + rand(3, 13), -10 - far * 60);
    look.push(rand(6.28), rand(0.5, 1.2), rand(6.28));
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("look", new THREE.Float32BufferAttribute(look, 3));
  const time = { value: 0 }, ratio = { value: 1 };
  const group = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time, ratio },
    vertexShader: `attribute vec3 look; uniform float time, ratio; varying float b;
      void main() { vec3 p = position + vec3(sin(time * .5 * look.y + look.x) * 2.4, sin(time * .8 * look.y + look.z) * 1.1, cos(time * .4 + look.x) * 2.);
      b = pow(max(0., sin(time * look.y + look.z)), 2.); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = 170. * ratio / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: "varying float b; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 3.); gl_FragColor = vec4(vec3(.95, 1.1, .4) * b * 1.6, a); }",
  }));
  group.frustumCulled = false;
  return { group, update: (t, pixelRatio) => { time.value = t; ratio.value = pixelRatio; } };
}

export function makeKnife() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfdbe6, roughness: 0.28, metalness: 0.55, flatShading: true });
  const s = new THREE.Shape([[0, 0], [3.35, 0], [3.6, 0.28], [3.3, 0.72], [0, 0.78]].map((p) => new THREE.Vector2(...p)));
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025), steel);
  const wood = matte(0x7a2f22, { roughness: 0.55 }), gold = matte(0xd9a04a, { roughness: 0.35, metalness: 0.4 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 2.5, 6).rotateZ(Math.PI / 2).scale(1, 1, 0.65), wood);
  handle.position.set(-1.4, 0.48, 0);
  g.add(blade, handle, box(0.22, 0.66, 0.42, gold, -0.08, 0.46, 0), box(0.18, 0.6, 0.42, gold, -2.65, 0.48, 0));
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

export function makeStage(scene, art, cakes, small) {
  scene.fog = new THREE.Fog(0x0b3a52, 45, 270);
  const parts = [sky(), field(small ? 16000 : 34000), lanterns(), fireflies(46)];
  scene.add(...parts.map((p) => p.group), table(art.wood));

  const put = (o, x, y, z, turn) => { o.position.set(x, y, z); o.rotation.y = turn; scene.add(o); };
  put(giftBox(art.lids.red, 0xa5182b), -10.8, 0, -3.1, 0.12);
  put(giftBox(art.lids.blue, 0x0c5f8f, 1.8), -11.1, 2, -3.2, -0.16);
  put(openBox(art, cakes), 12.8, 0, -2.7, -0.2);
  put(hexTin(0x1d7a72), -4.9, 0, -5.2, 0.3);

  scene.add(new THREE.HemisphereLight(0x4a86c0, 0x2a4a4a, 0.8));

  const moonlight = new THREE.DirectionalLight(0xb5dcff, 1.7);
  moonlight.position.set(12, 21, -21);
  const lamp = new THREE.SpotLight(0xffdcb4, 2000, 70, 0.62, 0.7, 2);
  lamp.position.set(-11, 17, 17);
  lamp.target.position.set(1.5, 0.5, 0);
  for (const [l, size] of [[moonlight, 2048], [lamp, small ? 1024 : 2048]]) {
    l.castShadow = true;
    l.shadow.mapSize.set(size, size);
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.03;
    l.shadow.radius = 5;
    scene.add(l, l.target);
  }
  Object.assign(moonlight.shadow.camera, { left: -22, right: 22, top: 18, bottom: -18, near: 1, far: 70 });

  for (const [x, y, z, hex, power] of [[-14.8, 4.4, 2.4, 0xff8a3a, 60], [16.6, 4.2, 5.3, 0xff8a3a, 60], [0, 10, -8, 0xff9a5a, 110], [-24, 6, -4, 0xff8a4a, 300], [24, 6, -4, 0xff8a4a, 300], [0, -1, -40, 0xff8a4a, 520]]) {
    const p = new THREE.PointLight(hex, power, 0, 2);
    p.position.set(x, y, z);
    scene.add(p);
  }
  return { update: (t, pixelRatio) => parts.forEach((p) => p.update(t, pixelRatio)) };
}
