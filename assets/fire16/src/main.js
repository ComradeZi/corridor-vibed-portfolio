import * as THREE from 'three';
import coverUrl from '../asset/SLIM CD COVER FRONT OUT_PRINT_V3.webp';
import faceUrl from '../asset/cdface.webp';
import { clamp, rng, smooth } from './util.js';
import { jewelCase, walkman, headphones, Cable } from './props.js';
import { Sandals } from './sandals.js';
import { Wave } from './wave.js';
import { Post } from './post.js';
import { filterPanel, music } from './ui.js';

const view = document.getElementById('scene');
const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };

function studio(renderer) {
  // Softboxes for the plastic to reflect, tinted from the cover: cyan title, deep blue, white rope.
  const room = new THREE.Scene();
  room.background = new THREE.Color('#0a0d12');
  const box = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  box('#ffffff', 7, 9, 5, -4, 11, 5);
  box('#dff1ff', 9, 1.2, 12, -11, 1, 6);
  box('#58c4f2', 6, 2.2, 10, 12, 2, -2);
  box('#ffe2c4', 5, 5, 1.2, 7, -8, 7);
  box('#2f74b8', 3, 10, 6, 6, 5, -12);
  box('#ffffff', 4, 0.6, 9, 9, 3, 9);
  const gen = new THREE.PMREMGenerator(renderer);
  const env = gen.fromScene(room, 0.015).texture;
  gen.dispose();
  return env;
}

function space(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 d; uniform float time;
      float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float f(vec3 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.14 + n(p*8.7)*.07; }
      void main(){
        vec3 p = normalize(d); p += .28 * (vec3(n(p * 3.1), n(p * 3.1 + 11.), n(p * 3.1 + 23.)) - .5);
        float a = f(p * 2.6 + time * .004), b = f(p * 3.4 - time * .003 + 7.);
        vec3 c = vec3(.0004, .0010, .0022);
        c += vec3(.0, .010, .034) * smoothstep(-.35, .75, -p.x * .9 - p.y * .7) * smoothstep(.25, .8, a) * 1.7;
        c += vec3(.0, .006, .028) * smoothstep(-.1, .8, p.x * .9 + p.y * .9) * smoothstep(.2, .8, b) * 1.6;
        c += (h(vec3(gl_FragCoord.xy, 1.)) - .5) * .0016;
        gl_FragColor = vec4(max(c, 0.), 1.);
      }`,
  }));
  scene.add(sky);

  // Pinpricks at the far edge of the scene, sized in pixels: mostly faint, a few bright.
  const r = rng(1616), N = 5200, pos = new Float32Array(N * 3), light = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, y = r() * 2 - 1, k = Math.sqrt(1 - y * y), d = 660;
    pos.set([Math.cos(a) * k * d, y * d, Math.sin(a) * k * d], i * 3);
    light[i] = 0.1 + 0.9 * r() ** 5;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('light', new THREE.BufferAttribute(light, 1));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, dot: { value: 1 } },
    vertexShader: `attribute float light; varying float glow; uniform float time, dot;
      void main(){ glow = light * (.82 + .18 * sin(time * .7 + position.y)); gl_PointSize = dot * (1.5 + .8 * light);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying float glow;
      void main(){ gl_FragColor = vec4(.72, .87, 1., glow * (1. - smoothstep(.45, 1.1, length(gl_PointCoord * 2. - 1.)))); }`,
  }));
  stars.renderOrder = -1;
  scene.add(stars);
  return { sky, stars };
}

async function start() {
  const [cover, face] = await Promise.all([load(coverUrl), load(faceUrl)]);
  const renderer = new THREE.WebGLRenderer({ canvas: view, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 1, 1500);
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight('#fff6ea', 1.75);
  key.position.set(-26, 34, 52);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 10, far: 130 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.05; key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight('#6fd0ff', 1.3);
  rim.position.set(30, 12, -30);
  scene.add(key, rim);

  const { sky, stars } = space(scene);
  const box = jewelCase(cover), player = walkman(face), phones = headphones();
  scene.add(box.group, player.group, phones.group);
  // Clear plastic leaves no depth of its own, so stamp it in last: the shell then blurs along with what's inside it.
  const stamp = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }), clear = [];
  player.group.traverse((o) => { if (o.isMesh && o.material.transparent) clear.push(o); });
  for (const o of clear) { const m = new THREE.Mesh(o.geometry, stamp); m.renderOrder = 999; o.add(m); }
  // Keep softbox glare off the disc art and the display.
  for (const m of player.dim) { m.envMap = scene.environment; m.envMapIntensity = 0.22; }
  const cable = new Cable(scene), sandals = new Sandals(scene), wave = new Wave(phones);
  let sound = null;

  const post = new Post(renderer);

  const LAYOUT = {
    wide: { need: [58, 34], box: [-14.5, 0.8, 0], player: [11, -5.6, 2], phones: [12.4, 10.1, -7.5], slack: 1, lift: 3 },
    tall: { need: [25, 60], box: [-0.5, 9.8, -3], player: [-1, -18.8, 1], phones: [1.5, -2.6, 11], slack: 0.5, lift: -0.6 },
  };
  let layout = LAYOUT.wide, distance = 60, ratio = Math.min(devicePixelRatio, 2);
  const resize = () => {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    layout = camera.aspect > 1 ? LAYOUT.wide : LAYOUT.tall;
    distance = Math.max(layout.need[1], layout.need[0] / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    post.resize();
    stars.material.uniforms.dot.value = ratio * clamp(h / 1000, 0.8, 1.5);
  };
  addEventListener('resize', resize);
  resize();

  // Moving the pointer leans the camera, dragging swings it; it settles back when let go.
  const look = { x: 0, y: 0, dx: 0, dy: 0, yaw: 0, pitch: 0, held: false };
  addEventListener('pointermove', (e) => {
    look.x = e.clientX / innerWidth * 2 - 1; look.y = e.clientY / innerHeight * 2 - 1;
    if (look.held) { look.dx = clamp(look.dx - e.movementX * 0.005, -1.3, 1.3); look.dy = clamp(look.dy + e.movementY * 0.004, -0.8, 0.8); }
  });
  view.addEventListener('pointerdown', (e) => { look.held = true; view.setPointerCapture(e.pointerId); });
  for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, () => { look.held = false; });

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const arrive = (t, from, time) => (1 - clamp((t - from) / time)) ** 3;

  const focus = new THREE.Vector4(), shift = new THREE.Vector3();
  const frame = (t, dt) => {
    const place = (o, home, off, k, ph, amp) => o.position.set(
      home[0] + off[0] * k + amp * Math.sin(t * 0.17 + ph),
      home[1] + off[1] * k + amp * 0.75 * Math.sin(t * 0.23 + ph * 1.7),
      home[2] + off[2] * k + amp * 1.3 * Math.sin(t * 0.13 + ph * 0.6),
    );

    // The case turns end over end but lingers on its front and back prints. It swings open on the way round to the front, showing the empty tray.
    const a = arrive(t, 0, 11), turn = (t - 9.5) * (Math.PI / 21), spin = turn - 0.46 * Math.sin(turn * 2);
    place(box.group, layout.box, [-46, -14, -50], a, 0.4, 1.3);
    box.group.rotation.set(0.12 + 0.14 * Math.sin(t * 0.21), spin + 0.16 * Math.sin(t * 0.19) - a * 1.6, 0.1 + 0.09 * Math.sin(t * 0.16 + 1) + a * 0.7);
    const phase = ((spin % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const lead = Math.PI * 2 - phase;
    const open = smooth(0.12, 0.7, lead) * (1 - smooth(1.5, 2.3, lead));
    box.lid.rotation.y = -2.1 * open;
    box.group.position.x += 5.5 * open;

    // The player and headphones take turns drifting up to the lens, out of focus, and back again.
    const swing = Math.sin((t - 14) * (Math.PI / 15)) * smooth(14, 18, t), near = smooth(0, 1, swing), nearPhones = smooth(0, 1, -swing);

    const b = arrive(t, 1.5, 12);
    place(player.group, layout.player, [48, -26, -34], b, 2.1, 1.2);
    player.group.position.add(shift.set(-3 * layout.slack * near, layout.lift * near, 15 * near - 3 * nearPhones));
    player.group.rotation.set(-0.3 + 0.2 * Math.sin(t * 0.19 + 1) + 0.22 * near, -0.28 + 0.36 * Math.sin(t * 0.15 + 0.5) + b * 1.4 - 0.4 * near, -0.24 + 0.1 * Math.sin(t * 0.14) - b * 0.8 + 0.2 * near);
    player.disc.rotation.z = -t * 0.55;

    // Headphones lag behind the player like something on a loose tether.
    const c = arrive(t, 2.2, 13);
    place(phones.group, layout.phones, [52, 4, -40], c, 3.3, 1.5);
    phones.group.position.add(shift.set(-3 * layout.slack * nearPhones, Math.max(layout.lift, 0) * (4.8 * nearPhones * (1 - nearPhones) - 1.4 * nearPhones ** 4), (17 - layout.phones[2] * 0.7) * nearPhones - 2 * near));
    phones.group.rotation.set(0.35 + 0.22 * Math.sin(t * 0.16 + 2) - 0.2 * nearPhones, 0.55 + 0.4 * Math.sin(t * 0.13) + 0.5 * nearPhones, 0.42 + 0.16 * Math.sin(t * 0.18 + 1) + c * 1.2 - 0.25 * nearPhones);

    for (const o of [box, player, phones]) o.group.updateMatrixWorld(true);
    cable.update(t, player, phones, layout.slack);

    if (!look.held) { look.dx *= Math.exp(-dt * 0.9); look.dy *= Math.exp(-dt * 0.9); }
    const ease = 1 - Math.exp(-dt * 2.4);
    look.yaw += (look.dx + look.x * 0.1 - look.yaw) * ease;
    look.pitch += (look.dy + look.y * 0.06 - look.pitch) * ease;
    const yaw = look.yaw + 0.05 * Math.sin(t * 0.07), pitch = look.pitch + 0.03 * Math.sin(t * 0.09);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * distance, Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(0, 0, 0);

    sandals.update(t, camera, calm.matches);
    wave.update(dt, sound, camera, calm.matches);
    stars.rotation.set(0, t * 0.0012, t * 0.0004);
    stars.material.uniforms.time.value = sky.material.uniforms.time.value = t;
    post.render(scene, camera, t, focus.set(distance - 9.5, distance + 34, 11, 110));
  };

  // `seek(seconds)` renders one exact moment and holds there; `play()` resumes.
  let t = 0, last = 0, hold = false, slow = 0, frames = 0;
  window.fire16 = { seek(s) { hold = true; t = s; frame(t, 0.016); }, play() { hold = false; } };
  renderer.setAnimationLoop((now) => {
    const raw = (now - last) / 1000, dt = Math.min(raw, 0.05);
    last = now;
    if (hold) return;
    t += dt * (calm.matches ? 0.4 : 1);
    frame(t, dt);
    // Drop resolution on machines that can't keep up.
    if (raw < 0.25) { slow += raw; frames++; }
    if (frames === 90) {
      if (slow / frames > 0.026 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); resize(); }
      slow = frames = 0;
    }
  });
  view.classList.add('ready');
  document.getElementById('ui').hidden = false;
  filterPanel(post);
  sound = music();
}

start().catch((err) => {
  console.error(err);
  view.hidden = true;
  document.getElementById('fallback').hidden = false;
});
