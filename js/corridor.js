/* =============================================================================
   BARTON TING — 3D endless curved corridor (Three.js)
   -----------------------------------------------------------------------------
   A closed, gently-curving neon grid corridor. The corridor is a full circle so
   it loops forever; because it bends to the right, the "vanishing point" is
   always hidden behind the curve (and fog hides the far side), so there is no
   visible end.

   The numbers below are deliberately grouped under TUNING so you can tweak the
   feel without touching the rest of the code.
   ========================================================================== */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Worlds } from './worlds.js';
import { Player } from './player.js';

const TUNING = {
  radius: 60,         // corridor centre-line radius (larger = gentler curve)
  width: 16,          // lateral width of the corridor
  height: 9,          // floor-to-ceiling height
  eyeHeight: 4.7,     // camera height
  ringSegments: 128,  // number of "ribs" around the loop
  longSegments: 256,  // smoothness of the longitudinal lines
  floorDivs: 8,       // interior floor/ceiling grid divisions

  frameW: 14.4,       // max frame size; each frame fits its own image ratio
  frameH: 8.0,        // nearly floor-to-ceiling (corridor height is 9)
  frameBorder: 0.2,

  fov: 72,
  near: 0.1,
  far: 260,
  fogNear: 34,        // distance where fog starts
  fogFar: 96,         // distance where the corridor is fully fogged out

  bloomStrength: 0.45,
  bloomRadius: 0.45,
  bloomThreshold: 0.32,

  idleDrift: 0.00072, // auto-cruise speed (radians per frame @60fps)
  scrollGain: 0.00024,// wheel deltaY -> velocity
  dragGain: 0.0008,   // pointer drag pixels -> velocity
  maxVel: 0.35,       // clamp for velocity (radians per frame @60fps)
  friction: 0.90,     // per-frame velocity multiplier @60fps
};

const UP = new THREE.Vector3(0, 1, 0);

// extra render layer holding the photo planes + the solid walls; used to draw a
// mask of where photos are on screen so bloom and scanlines can skip them
const MASK_LAYER = 2;

const MIX_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    bloomTexture: { value: null },
    maskTexture: { value: null },
    pixelRatio: { value: 1 },
    scanStrength: { value: 0 },
    grainStrength: { value: 0 },
    aberration: { value: 0 },
    time: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform sampler2D bloomTexture;
    uniform sampler2D maskTexture;
    uniform float pixelRatio;
    uniform float scanStrength;
    uniform float grainStrength;
    uniform float aberration;
    uniform float time;
    varying vec2 vUv;
    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      float mask = texture2D(maskTexture, vUv).r;
      // lens-style colour split that grows toward the screen edges
      vec2 fromCentre = vUv - 0.5;
      vec2 shift = fromCentre * dot(fromCentre, fromCentre) * aberration;
      vec3 split = vec3(
        texture2D(tDiffuse, vUv + shift).r,
        base.g,
        texture2D(tDiffuse, vUv - shift).b
      );
      vec3 col = mix(split, base.rgb, mask);
      col += texture2D(bloomTexture, vUv).rgb * (1.0 - mask);
      // moving film grain (cell size ~1 CSS px), kept off the photos
      vec2 cell = floor(gl_FragCoord.xy / pixelRatio);
      float n = hash(cell + fract(time * 7.13) * 341.7) - 0.5;
      col += n * grainStrength * (1.0 - mask) * (0.35 + col);
      // 4px (CSS) scanline pattern, skipped on photo pixels
      float y = mod(gl_FragCoord.y / pixelRatio, 4.0);
      float line = max(0.0, 1.0 - abs(y - 3.0));
      col *= mix(1.0 - scanStrength * line, 1.0, mask);
      gl_FragColor = vec4(col, base.a);
    }`,
};

export class Corridor {
  constructor(container, projects) {
    this.container = container;
    this.projects = projects || [];
    this.cfg = { ...TUNING };
    this.angle = 0;       // progress along the loop (radians)
    this.velocity = 0;    // scroll inertia
    this.width = 1;
    this.height = 1;
    this.frames = [];
    this.frameHitMeshes = [];
    this.speedSmooth = 0;
    this.bobPhase = 0;
    this._targetNX = 0;
    this._targetNY = 0;
    this.parallaxX = 0;
    this.parallaxY = 0;
    this._up = new THREE.Vector3(0, 1, 0);
    this.idlePaused = false;
    this.started = false;     // no auto-cruise until the visitor first moves
    this.externalControl = false;
    this.tweenStart = 0;
    this.tweenTarget = null;
    this.tweenT = 0;
    this.tweenEase = 'inOut';  // 'inOut' (snaps) or 'out' (settling out of a free glide)
    this._settlePending = false; // a free wheel glide settles onto a frame once it slows
    this._scrubTarget = null; // minimap drag target angle (null when not dragging)
    this.frameImgs = [];
    this.photoReflections = [];
    this.labels = [];         // hologram label per frame
    this._time = 0;
    this._activeIdx = -1;     // frame currently "arrived at" (shows its label)
    this._fly = null;         // camera fly-in / fly-back state
    this.fx = {
      speedRef: 0.12,
      bobAmp: 0.06,
      swayAmp: 0.05,
      fovWarp: 8,
      fogNearTighten: 0.4,
      fogFarTighten: 0.45,
      streakOpacity: 0.55,
      streakSpeed: 2.2,
      dustSize: 0.07,
      dustOpacity: 0.35,
      reflectionOpacity: 0.35,
      pulseOpacity: 0.15,
      pulseSpeed: 0.35,
      charScale: 3.4,
      charLead: 0.2,
      charLateral: 0,
      charRunVel: 0.02,
      charBlend: 0.25,
      charPointerYaw: 1.0,
      parallaxX: 0.12,
      parallaxY: 0.08,
      parallaxSmoothing: 0.08,
      tweenDuration: 0.7,
      viewOffset: 0.28,      // radians the camera rests before a frame when snapping to it
      settleVel: 0.006,      // a free wheel glide settles onto a frame below this speed
      scanlineStrength: 0.13, // scanline darkening on the corridor (never on the photos)
      grainStrength: 0.02,    // moving film grain (never on the photos)
      aberration: 0.016,      // edge colour split (never on the photos)
      gridBreath: 0.18,       // how much the grid brightness pulses (0 = steady)
      gridBreathSpeed: 0.9,   // breaths per ~7 seconds
      gridFlicker: 1,         // 1 = random failing-tube flicker on single ribs
      worldStrength: 1,       // how far project worlds take over the corridor (0 = theme colour only)
      hoverGlow: 1.2,         // extra brightness on ribs around a hovered frame
      labelTypeSpeed: 40,     // hologram label characters per second
      flyDuration: 0.9,       // seconds for the camera fly-in to a clicked frame
      flyFill: 0.86,          // <1 overfills the screen slightly at the end of the fly-in
      // alternate camera: face the right wall (camera-only)
      wallView: 0,
      wallCamInward: 3.5,
      wallCamCamY: 3.2,
      wallCamLookDist: 1.5,
      wallCamLookY: 3.2,
    };
    this.frameHighlight = -1;
    // start parked in front of the first frame (it shows its label on load)
    this.angle = -this.fx.viewOffset;

    this._initRenderer();
    this._initScene();
    this.worlds = new Worlds(this.scene, this.cfg);
    this.player = new Player(this);
    this.overviewOn = false;  // photos have left the walls (overview.js)
    this.onStep = null;       // footstep callback (running)
    this._buildGrid();
    this._buildSolid();
    this._buildFrames();
    this._buildDust();
    this._accentHex = '#00ff9c';
    this._buildStreaks();
    this._buildPulse();
    this._applyWorlds();
    this._buildCharacter();
    this._initParallax();
  }

  /* ---------------------- floating dust motes ---------------------- */
  _buildDust() {
    const { radius: R, width: W, height: H } = this.cfg;
    const count = 520;
    const positions = new Float32Array(count * 3);
    this.dust = {
      r: new Float32Array(count),
      t: new Float32Array(count),
      y: new Float32Array(count),
      dt: new Float32Array(count),
      dy: new Float32Array(count),
      positions,
    };
    for (let i = 0; i < count; i++) {
      this.dust.r[i] = R - W / 2 + 0.4 + Math.random() * (W - 0.8);
      this.dust.t[i] = Math.random() * Math.PI * 2;
      this.dust.y[i] = 0.3 + Math.random() * (H - 0.6);
      this.dust.dt[i] = (Math.random() - 0.5) * 0.03;
      this.dust.dy[i] = (Math.random() - 0.5) * 0.4;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: '#00ff9c',
      size: this.fx.dustSize,
      sizeAttenuation: true,
      transparent: true,
      opacity: this.fx.dustOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geom, this.dustMat);
    this.scene.add(this.dustPoints);
  }

  _updateDust(dt) {
    if (!this.dust) return;
    const d = this.dust;
    const H = this.cfg.height;
    const TWO_PI = Math.PI * 2;
    for (let i = 0; i < d.r.length; i++) {
      d.t[i] += d.dt[i] * dt;
      d.y[i] += d.dy[i] * dt;
      if (d.t[i] > TWO_PI) d.t[i] -= TWO_PI; else if (d.t[i] < 0) d.t[i] += TWO_PI;
      if (d.y[i] > H) d.y[i] -= H; else if (d.y[i] < 0) d.y[i] += H;
      const c = Math.cos(d.t[i]);
      const s = Math.sin(d.t[i]);
      const o = i * 3;
      d.positions[o] = -d.r[i] * c;
      d.positions[o + 1] = d.y[i];
      d.positions[o + 2] = d.r[i] * s;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  /* ------------------- mirrored floor reflections ------------------- */
  _makeReflectionAlphaMap() {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#000000');   // v=1 (inner) -> transparent
    grad.addColorStop(1, '#00ff00');   // v=0 (wall)  -> opaque (green channel)
    g.fillStyle = grad;
    g.fillRect(0, 0, 1, 256);
    return new THREE.CanvasTexture(c);
  }

  _reflectionGeometry(theta, w, h, y = 0.02) {
    const rWall = this.cfg.radius + this.cfg.width / 2;
    const hw = w / 2 + 0.2;
    h = Math.min(h, this.cfg.width * 0.4); // tall frames: keep the reflection to the wall side of the floor
    const O = new THREE.Vector3(-Math.cos(theta), 0, Math.sin(theta));
    const T = new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta));
    const A = O.clone().multiplyScalar(rWall).add(T.clone().multiplyScalar(hw)); A.y = y;
    const B = O.clone().multiplyScalar(rWall).add(T.clone().multiplyScalar(-hw)); B.y = y;
    const C = O.clone().multiplyScalar(rWall - h).add(T.clone().multiplyScalar(hw)); C.y = y;
    const D = O.clone().multiplyScalar(rWall - h).add(T.clone().multiplyScalar(-hw)); D.y = y;

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute([
      A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z,
      C.x, C.y, C.z, B.x, B.y, B.z, D.x, D.y, D.z,
    ], 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute([
      1, 0, 0, 0, 1, 1,
      1, 1, 0, 0, 0, 1,
    ], 2));
    return geom;
  }

  _fitReflection(img, tex) {
    const ud = img.userData && img.userData.reflect;
    if (!ud) return;
    const w = img.scale.x;
    const h = img.scale.y;
    const b = this.cfg.frameBorder;
    ud.mesh.geometry.dispose();
    ud.mesh.geometry = this._reflectionGeometry(ud.theta, w, h, 0.02);
    ud.mat.map = tex;
    ud.mat.needsUpdate = true;
    if (ud.borderMesh) {
      ud.borderMesh.geometry.dispose();
      ud.borderMesh.geometry = this._reflectionGeometry(ud.theta, w + b * 2, h + b * 2, 0.015);
    }
  }

  /* -------------------- rippling grid pulse -------------------- */
  _buildPulse() {
    const { radius: R, width: W } = this.cfg;
    const rIn = R - W / 2;
    const rOut = R + W / 2;
    const halfThin = 0.55; // half-thickness along the corridor (tangent)
    const segs = 4;        // softness segments across the band
    const y = 0.035;

    const positions = [];
    const colors = [];
    for (let j = 0; j <= segs; j++) {
      const z = -halfThin + (j / segs) * 2 * halfThin;
      const intensity = 1 - Math.abs(z) / halfThin; // 1 at centre -> 0 at edges
      positions.push(-rIn, y, z, -rOut, y, z);
      colors.push(intensity, intensity, intensity, intensity, intensity, intensity);
    }
    const indices = [];
    for (let j = 0; j < segs; j++) {
      const a = j * 2, b = j * 2 + 1, c = (j + 1) * 2, d = (j + 1) * 2 + 1;
      indices.push(a, b, c, c, b, d);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);

    this.pulseMat = new THREE.MeshBasicMaterial({
      color: '#00ff9c',
      vertexColors: true,
      transparent: true,
      opacity: this.fx.pulseOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.pulseCount = 3;
    this.pulsePhase = 0;
    this.pulseMeshes = [];
    for (let i = 0; i < this.pulseCount; i++) {
      const m = new THREE.Mesh(geom, this.pulseMat);
      m.frustumCulled = false;
      m.renderOrder = 2;
      m.rotation.y = (i / this.pulseCount) * Math.PI * 2;
      this.scene.add(m);
      this.pulseMeshes.push(m);
    }
  }

  _updatePulse(dt) {
    if (!this.pulseMeshes || !this.pulseMeshes.length) return;
    this.pulsePhase += dt * this.fx.pulseSpeed;
    const step = (Math.PI * 2) / this.pulseCount;
    for (let i = 0; i < this.pulseMeshes.length; i++) {
      this.pulseMeshes[i].rotation.y = this.pulsePhase + i * step;
    }
  }

  /* ------------------------ avatar character ------------------------ */
  _buildCharacter() {
    this.characterLoader = new GLTFLoader();
    this.char = { group: null, mixer: null, actions: {}, current: 'idle', facing: 0 };
    this._charPointerYaw = 0;

    // soft blob shadow under the character
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this._makeBlobShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });
    this.charShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
    this.charShadow.rotation.x = -Math.PI / 2;
    this.charShadow.renderOrder = 0;
    this.charShadow.visible = false;
    this.scene.add(this.charShadow);

    let random = true;
    try { if (localStorage.getItem('gridloop-character-random') === '0') random = false; } catch (_) { /* default on */ }
    let url = 'assets/characters/duck.glb';
    if (random && window.CHARACTERS && window.CHARACTERS.length) {
      url = window.CHARACTERS[Math.floor(Math.random() * window.CHARACTERS.length)].url;
    } else {
      try { url = localStorage.getItem('gridloop-character') || url; } catch (_) { /* default */ }
    }
    this.setCharacter(url);
  }

  _makeBlobShadowTexture() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.85)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
  }

  setCharacter(url) {
    if (!url) return;
    this._characterUrl = url;
    const c = this.char;
    const def = (window.CHARACTERS || []).find((x) => x.url === url);
    c.scaleMul = def && def.scale ? def.scale : 1;
    if (c.group) {
      this.scene.remove(c.group);
      c.group.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          if (o.material) o.material.dispose();
        }
      });
      c.group = null;
    }
    if (this.charShadow) this.charShadow.visible = false;
    c.actions = {}; c.current = 'idle'; c.mixer = null;

    this.characterLoader.load(url, (gltf) => {
      if (this._characterUrl !== url) return; // a newer swap won
      const model = gltf.scene;
      const sharedMat = new THREE.MeshBasicMaterial({ vertexColors: true, skinning: true, side: THREE.DoubleSide });
      model.traverse((o) => {
        if (o.isMesh) {
          if (o.material) o.material.dispose();
          o.material = sharedMat;
          o.frustumCulled = false;
        }
      });
      this.scene.add(model);
      c.group = model;
      this.player.attach(model);
      c.facing = this.angle + this.fx.charLead;

      // footprint for the blob shadow (before scale is applied)
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      c.shadowSize = Math.max(size.x, size.z);

      const byName = {};
      (gltf.animations || []).forEach((clip) => { byName[clip.name.toLowerCase()] = clip; });
      c.mixer = new THREE.AnimationMixer(model);
      const idle = byName['idle'];
      const walk = byName['walk'];
      const run = byName['run'];
      if (idle) { c.actions.idle = c.mixer.clipAction(idle); c.actions.idle.play(); }
      if (walk) c.actions.walk = c.mixer.clipAction(walk);
      if (run) c.actions.run = c.mixer.clipAction(run);
      c.current = 'idle';
    }, undefined, () => {
      // a stale saved character (e.g. one that was replaced) falls back to the default
      const fallback = 'assets/characters/duck.glb';
      if (url !== fallback) this.setCharacter(fallback);
    });
  }

  _crossfadeTo(name, duration) {
    const c = this.char;
    if (!c.mixer || c.current === name) return;
    const to = c.actions[name];
    if (!to) return;
    const from = c.actions[c.current];
    to.reset();
    to.play();
    to.fadeIn(duration);
    if (from) from.fadeOut(duration);
    c.current = name;
  }

  _updateCharacter(dt) {
    const c = this.char;
    if (!c || !c.group) return;

    // single rail: fixed lateral offset, ahead of the camera
    const charAngle = this.angle + this.fx.charLead;
    const pl = this.player;
    const pos = this._point(charAngle, this.fx.charLateral + pl.lat, 0);
    const mul = c.scaleMul || 1;
    c.group.position.copy(pos);
    c.group.position.y = this._dropHeight(dt) + pl.y;
    c.group.scale.setScalar(this.fx.charScale * mul);

    // blob shadow under the feet
    if (this.overviewOn) c.group.visible = false;
    if (this.charShadow) {
      this.charShadow.position.set(pos.x, 0.012, pos.z);
      const s = (c.shadowSize || 1) * this.fx.charScale * mul * 1.1 / (1 + c.group.position.y * 0.25);
      this.charShadow.scale.set(s, s, 1);
      this.charShadow.visible = c.group.visible;
    }

    // facing: exact rail direction + smoothed pointer yaw (pointer off while running)
    const speed = Math.abs(this.velocity);
    const running = speed > this.fx.charRunVel || pl.moving;
    const forward = pl.heading ? pl.heading > 0 : this.velocity >= 0;
    const railFacing = forward ? charAngle : charAngle + Math.PI;
    const sideYaw = Math.max(-1, Math.min(1, pl.latVel / 7.5)) * (pl.heading ? 0.7 : 1.5) * (forward ? 1 : -1);
    const targetYaw = pl.moving ? sideYaw : running ? 0 : this._targetNX * this.fx.charPointerYaw;
    const f = Math.min(dt * 60, 3);
    this._charPointerYaw += (targetYaw - this._charPointerYaw) * (1 - Math.exp(-f * 0.18));
    c.group.rotation.y = railFacing - this._charPointerYaw;

    // walk on auto-spin, run while scrolling, decelerating in sync with friction
    let name;
    if (this.idlePaused) name = 'idle';
    else if (running) name = 'run';
    else if (!this.started || pl.hold > 0) name = 'idle';
    else name = 'walk';
    this._crossfadeTo(name, this.fx.charBlend);

    // run pace follows the corridor speed so it slows down as the scroll decays
    if (c.actions.run) {
      let rate = Math.min(Math.max(speed / (this.fx.charRunVel * 5), 0.55), 1.6);
      if (pl.moving) rate = Math.max(rate, 1);
      if (!pl.grounded) rate = 0.25; // legs hang in the air
      c.actions.run.timeScale = rate;
    }

    if (c.mixer) c.mixer.update(dt);
    pl.pose(c.group);

    // two footfalls per walk / run cycle
    const act = c.actions[c.current];
    if (act && c.current !== 'idle' && pl.grounded && c.group.visible) {
      const foot = Math.floor((act.time / act.getClip().duration) * 2);
      if (foot !== this._foot && this.onStep) this.onStep(c.current === 'run');
      this._foot = foot;
    }
  }

  /* ------------------------- motion streaks ------------------------- */
  _buildStreaks() {
    const M = 48;
    const { width: W, height: H } = this.cfg;
    this.streak = {
      dlat: new Float32Array(M),
      dy: new Float32Array(M),
      depth: new Float32Array(M),
      len: new Float32Array(M),
      positions: new Float32Array(M * 6),
    };
    for (let i = 0; i < M; i++) {
      this.streak.dlat[i] = (Math.random() - 0.5) * W;
      this.streak.dy[i] = 0.4 + Math.random() * (H - 0.8);
      this.streak.depth[i] = 3 + Math.random() * 28;
      this.streak.len[i] = 0.5 + Math.random() * 2.5;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.streak.positions, 3));
    this.streakMat = new THREE.LineBasicMaterial({
      color: '#00ff9c',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.streakLines = new THREE.LineSegments(geom, this.streakMat);
    this.streakLines.frustumCulled = false;
    this.scene.add(this.streakLines);
  }

  _updateStreaks(f, speedNorm) {
    if (!this.streak) return;
    const { width: W, height: H } = this.cfg;
    const s = this.streak;
    const eye = this._point(this.angle, 0, this.cfg.eyeHeight);
    const T = this._tangent(this.angle);
    const O = this._radial(this.angle);
    const move = speedNorm * f * this.fx.streakSpeed;

    for (let i = 0; i < s.depth.length; i++) {
      s.depth[i] -= move;
      if (s.depth[i] < 1.5) {
        s.depth[i] = 18 + Math.random() * 24;
        s.dlat[i] = (Math.random() - 0.5) * W;
        s.dy[i] = 0.4 + Math.random() * (H - 0.8);
        s.len[i] = 0.5 + Math.random() * 2.5;
      }
      const len = s.len[i] * (0.6 + speedNorm * 1.8);
      const cx = eye.x + O.x * s.dlat[i] + T.x * s.depth[i];
      const cy = eye.y + s.dy[i];
      const cz = eye.z + O.z * s.dlat[i] + T.z * s.depth[i];
      const o = i * 6;
      s.positions[o] = cx; s.positions[o + 1] = cy; s.positions[o + 2] = cz;
      s.positions[o + 3] = cx + T.x * len; s.positions[o + 4] = cy; s.positions[o + 5] = cz + T.z * len;
    }
    this.streakLines.geometry.attributes.position.needsUpdate = true;
    this.streakMat.opacity = speedNorm * this.fx.streakOpacity;
  }

  /* ------------------ parallax (desktop pointer / mobile gyro) ------------------ */
  _initParallax() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse) this._initGyro();
    else this._initPointer();
  }

  _initGyro() {
    if (!window.DeviceOrientationEvent) return;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    let baseBeta = null;
    let requested = false;

    const onOrientation = (e) => {
      if (e.gamma == null || e.beta == null) return;
      if (baseBeta == null) baseBeta = e.beta; // capture resting tilt as neutral
      this._targetNX = clamp(e.gamma / 25, -1, 1);              // left-right tilt
      this._targetNY = clamp((e.beta - baseBeta) / 30, -1, 1);  // front-back tilt (relative)
    };
    const start = () => window.addEventListener('deviceorientation', onOrientation, true);

    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      // iOS 13+ requires a user gesture before orientation data flows
      const request = () => {
        if (requested) return;
        requested = true;
        DeviceOrientationEvent.requestPermission()
          .then((state) => { if (state === 'granted') start(); })
          .catch(() => {});
      };
      window.addEventListener('touchstart', request);
      window.addEventListener('click', request);
    } else {
      start();
    }
  }

  _initPointer() {
    if (!(window.matchMedia && window.matchMedia('(pointer: fine)').matches)) return;
    const update = (e) => {
      this._targetNX = (e.clientX / (this.width || 1)) * 2 - 1;
      this._targetNY = (e.clientY / (this.height || 1)) * 2 - 1;
    };
    window.addEventListener('pointermove', update);
    window.addEventListener('pointerleave', () => { this._targetNX = 0; this._targetNY = 0; });
    document.documentElement.addEventListener('mouseleave', () => { this._targetNX = 0; this._targetNY = 0; });
  }

  /* ------------------------------ setup ------------------------------ */
  _initRenderer() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.width = w;
    this.height = h;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(this.cfg.fov, w / h, this.cfg.near, this.cfg.far);
    this.raycaster = new THREE.Raycaster();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    const bg = new THREE.Color('#02050a');
    this._baseBg = bg.clone(); // theme background; the worlds tint the live one
    this.scene.background = bg;
    this.scene.fog = new THREE.Fog(bg, this.cfg.fogNear, this.cfg.fogFar);

    // post-processing: neon bloom is rendered off-screen with the photos blacked
    // out, then mixed over the normal render. A mask of the photo pixels keeps
    // both the bloom halo and the scanlines off the photos.
    this.bloomComposer = new EffectComposer(this.renderer);
    this.bloomComposer.renderToScreen = false;
    this.bloomComposer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      this.cfg.bloomStrength,
      this.cfg.bloomRadius,
      this.cfg.bloomThreshold
    );
    this.bloomComposer.addPass(this.bloomPass);

    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.frameMaskRT = new THREE.WebGLRenderTarget(size.x, size.y);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.mixPass = new ShaderPass(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(MIX_SHADER.uniforms),
      vertexShader: MIX_SHADER.vertexShader,
      fragmentShader: MIX_SHADER.fragmentShader,
    }), 'tDiffuse');
    const u = this.mixPass.uniforms;
    u.bloomTexture.value = this.bloomComposer.renderTarget2.texture;
    u.maskTexture.value = this.frameMaskRT.texture;
    u.pixelRatio.value = this.renderer.getPixelRatio();
    u.scanStrength.value = this.fx.scanlineStrength;
    u.grainStrength.value = this.fx.grainStrength;
    u.aberration.value = this.fx.aberration;
    this.composer.addPass(this.mixPass);
    this.composer.addPass(new OutputPass());

    this.bloomBlackMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
    this.maskBlackMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, fog: false });
    this.maskWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false });
  }

  // bloom pass: photos drawn black (they still hide the border behind them) and
  // their floor reflections hidden, so only the neon geometry glows
  _renderBloom() {
    const imgs = this.frameImgs;
    const saved = imgs.map((m) => m.material);
    imgs.forEach((m) => { m.material = this.bloomBlackMat; });
    this.photoReflections.forEach((m) => { m.visible = false; });
    this.bloomComposer.render();
    imgs.forEach((m, i) => { m.material = saved[i]; });
    this.photoReflections.forEach((m) => { m.visible = true; });
  }

  // white-on-black mask of the visible photo pixels (walls occlude far frames)
  _renderFrameMask() {
    const r = this.renderer;
    const imgs = this.frameImgs;
    const walls = this.solid ? this.solid.children : [];
    const savedImgs = imgs.map((m) => m.material);
    const savedWalls = walls.map((m) => m.material);
    imgs.forEach((m) => { m.material = this.maskWhiteMat; });
    walls.forEach((m) => { m.material = this.maskBlackMat; });
    const bg = this.scene.background;
    const prevTarget = r.getRenderTarget();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();

    this.scene.background = null;
    this.camera.layers.set(MASK_LAYER);
    r.setRenderTarget(this.frameMaskRT);
    r.setClearColor(0x000000, 1);
    r.clear();
    r.render(this.scene, this.camera);

    this.camera.layers.set(0);
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClear, prevAlpha);
    this.scene.background = bg;
    imgs.forEach((m, i) => { m.material = savedImgs[i]; });
    walls.forEach((m, i) => { m.material = savedWalls[i]; });
  }

  /* --------------------------- grid geometry -------------------------- */
  // centre line, radial (outward), and tangent at angle t
  _point(t, d = 0, y = 0) {
    const cx = -this.cfg.radius * Math.cos(t);
    const cz = this.cfg.radius * Math.sin(t);
    const ox = -Math.cos(t); // radial outward x
    const oz = Math.sin(t);  // radial outward z
    return new THREE.Vector3(cx + ox * d, y, cz + oz * d);
  }
  _tangent(t) {
    return new THREE.Vector3(Math.sin(t), 0, Math.cos(t));
  }
  _radial(t) {
    return new THREE.Vector3(-Math.cos(t), 0, Math.sin(t));
  }

  _buildGrid() {
    const { radius, width: W, height: H, ringSegments: N, longSegments: M, floorDivs } = this.cfg;
    const major = [];  // bright structure (ribs + corner lines)
    const minor = [];  // dimmer fill (interior grid + wall midlines)

    const seg = (arr, a, b) => { arr.push(a.x, a.y, a.z, b.x, b.y, b.z); };

    // transverse ribs (the repeating "frames" that sell the depth)
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const fl = this._point(t, -W / 2, 0);
      const fr = this._point(t, W / 2, 0);
      const cr = this._point(t, W / 2, H);
      const cl = this._point(t, -W / 2, H);
      seg(major, fl, fr); // floor edge
      seg(major, fr, cr); // right wall
      seg(major, cr, cl); // ceiling edge
      seg(major, cl, fl); // left wall
    }

    // longitudinal lines (run along the loop)
    for (let k = 0; k <= floorDivs; k++) {
      const d = -W / 2 + (k / floorDivs) * W;
      const isCorner = k === 0 || k === floorDivs;
      const target = isCorner ? major : minor;
      for (let j = 0; j < M; j++) {
        const t0 = (j / M) * Math.PI * 2;
        const t1 = ((j + 1) / M) * Math.PI * 2;
        seg(target, this._point(t0, d, 0), this._point(t1, d, 0)); // floor
        seg(target, this._point(t0, d, H), this._point(t1, d, H)); // ceiling
      }
    }
    // horizontal mid-lines on each wall
    for (const d of [-W / 2, W / 2]) {
      for (let j = 0; j < M; j++) {
        const t0 = (j / M) * Math.PI * 2;
        const t1 = ((j + 1) / M) * Math.PI * 2;
        seg(minor, this._point(t0, d, H / 2), this._point(t1, d, H / 2));
      }
    }

    this.majorMat = new THREE.LineBasicMaterial({ color: '#00ff9c', vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false });
    this.minorMat = new THREE.LineBasicMaterial({ color: '#00ff9c', transparent: true, opacity: 0.3, depthWrite: false });
    this._majorBaseOpacity = 0.85;
    this._minorBaseOpacity = 0.3;

    const majorGeom = new THREE.BufferGeometry();
    majorGeom.setAttribute('position', new THREE.Float32BufferAttribute(major, 3));
    // per-vertex brightness: the ribs come first (N ribs x 4 edges x 2 verts), so
    // single ribs can flicker or brighten around a hovered frame
    const majorColors = new Float32Array(major.length).fill(1);
    this.majorColorAttr = new THREE.BufferAttribute(majorColors, 3);
    majorGeom.setAttribute('color', this.majorColorAttr);
    this.ribCount = N;
    this.ribLevel = new Float32Array(N).fill(1);
    this._flicker = { rib: -1, until: 0, next: 2 + Math.random() * 4 };
    this.scene.add(new THREE.LineSegments(majorGeom, this.majorMat));

    const minorGeom = new THREE.BufferGeometry();
    minorGeom.setAttribute('position', new THREE.Float32BufferAttribute(minor, 3));
    this.scene.add(new THREE.LineSegments(minorGeom, this.minorMat));
  }

  // breathing brightness, a random failing-tube flicker on single ribs, and a
  // warm-up of the ribs around a hovered frame
  _updateGrid(dt) {
    const fx = this.fx;
    const breath = 1 + fx.gridBreath * Math.sin(this._time * fx.gridBreathSpeed);
    this.majorMat.opacity = Math.min(1, this._majorBaseOpacity * breath);
    this.minorMat.opacity = this._minorBaseOpacity * breath;

    const N = this.ribCount;
    const TWO_PI = Math.PI * 2;
    const ribAt = (a) => ((Math.round((a / TWO_PI) * N) % N) + N) % N;

    const fl = this._flicker;
    if (fx.gridFlicker && this._time > fl.next) {
      fl.rib = ribAt(this.angle) + 2 + Math.floor(Math.random() * 22);
      fl.rib %= N;
      fl.until = this._time + 0.35 + Math.random() * 0.9;
      fl.next = fl.until + 2.5 + Math.random() * 6;
    }
    const flickering = fl.rib >= 0 && this._time < fl.until;

    let hoverRib = -1;
    if (this.frameHighlight >= 0 && this.projects.length) {
      hoverRib = ribAt((this.frameHighlight / this.projects.length) * TWO_PI);
    }

    const k = 1 - Math.exp(-dt * 10);
    const colors = this.majorColorAttr.array;
    for (let i = 0; i < N; i++) {
      let target = 1;
      if (hoverRib >= 0) {
        let d = Math.abs(i - hoverRib);
        d = Math.min(d, N - d);
        if (d <= 4) target += fx.hoverGlow * (1 - d / 5);
      }
      let level = this.ribLevel[i] + (target - this.ribLevel[i]) * k;
      this.ribLevel[i] = level;
      if (flickering && i === fl.rib) {
        // ~14 Hz stutter between dead and over-bright
        const r = Math.sin(Math.floor(this._time * 14) * 91.7) * 43758.5;
        level = r - Math.floor(r) < 0.45 ? 0.08 : 1.6;
      }
      const o = i * 24; // 8 verts x 3 channels per rib
      for (let j = 0; j < 24; j++) colors[o + j] = level;
    }
    this.majorColorAttr.needsUpdate = true;
  }

  /* ------------------------- solid surfaces --------------------------- */
  // Opaque floor / ceiling / walls so the corridor reads as a solid tunnel
  // (you can no longer see through to the far side of the loop). Each face is
  // nudged a hair *outside* the grid lines (0.04 units) to avoid z-fighting,
  // while the neon grid stays visible in front of them.
  _buildSolid() {
    const { radius, width: W, height: H } = this.cfg;
    const inset = 0.04;
    const rInner = radius - W / 2 - inset;
    const rOuter = radius + W / 2 + inset;
    const yFloor = -inset;
    const yCeil = H + inset;
    const wallHeight = yCeil - yFloor;
    const wallY = (yCeil + yFloor) / 2;
    const segs = 256;

    this.solidMat = new THREE.MeshBasicMaterial({ color: '#07160e', side: THREE.DoubleSide });
    this.solid = new THREE.Group();

    const floorGeom = new THREE.RingGeometry(rInner, rOuter, segs);
    floorGeom.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeom, this.solidMat);
    floor.position.y = yFloor;
    this.solid.add(floor);

    const ceilGeom = new THREE.RingGeometry(rInner, rOuter, segs);
    ceilGeom.rotateX(-Math.PI / 2);
    const ceil = new THREE.Mesh(ceilGeom, this.solidMat);
    ceil.position.y = yCeil;
    this.solid.add(ceil);

    const innerGeom = new THREE.CylinderGeometry(rInner, rInner, wallHeight, segs, 1, true);
    const inner = new THREE.Mesh(innerGeom, this.solidMat);
    inner.position.y = wallY;
    this.solid.add(inner);

    const outerGeom = new THREE.CylinderGeometry(rOuter, rOuter, wallHeight, segs, 1, true);
    const outer = new THREE.Mesh(outerGeom, this.solidMat);
    outer.position.y = wallY;
    this.solid.add(outer);

    this.solid.children.forEach((m) => m.layers.enable(MASK_LAYER));
    this.scene.add(this.solid);
  }

  /* ------------------------- photo frames ----------------------------- */
  _buildFrames() {
    const { width: W, height: H } = this.cfg;
    const n = this.projects.length;
    this.worlds.setProjects(this.projects);
    if (!n) return;

    this.frameBorderMat = new THREE.MeshBasicMaterial({ color: '#00ff9c', side: THREE.DoubleSide });
    this.frameBorderMats = [];
    this.loader = new THREE.TextureLoader();
    this.videoTextures = [];
    this.reflectionMats = [];
    this.reflectBorderMats = [];
    this.reflections = [];
    this.reflectionAlphaMap = this._makeReflectionAlphaMap();
    this.frameImgs = [];
    this.photoReflections = [];
    this.labels = [];
    this._activeIdx = -1;

    const unitGeom = new THREE.PlaneGeometry(1, 1);

    this.projects.forEach((project, i) => {
      const t = (i / n) * Math.PI * 2;
      const side = 1; // all frames on the right wall
      // pulled in from the wall so the ends of a wide flat frame clear the curve
      const d = side * (W / 2 - 0.5);
      const y = H / 2;

      const group = new THREE.Group();
      group.position.copy(this._point(t, d, y));
      // face the corridor centre line (keeps frames upright + inward-facing)
      group.lookAt(this._point(t, 0, y));
      group.userData.project = project;

      const borderMat = new THREE.MeshBasicMaterial({ color: '#00ff9c', side: THREE.DoubleSide });
      const border = new THREE.Mesh(unitGeom, borderMat);
      border.userData.project = project;
      group.userData.borderMat = borderMat;
      this.worlds.patch(borderMat, 'photo');
      this.frameBorderMats.push(borderMat);
      group.add(border);

      const imgMat = new THREE.MeshBasicMaterial({ map: this._fallbackTexture(project), side: THREE.DoubleSide });
      this.worlds.patch(imgMat, 'photo');
      const img = new THREE.Mesh(unitGeom, imgMat);
      img.position.z = 0.02;
      img.userData.project = project;
      img.userData.index = i;
      img.layers.enable(MASK_LAYER);
      group.add(img);
      this.frameImgs.push(img);

      this.labels.push(this._createLabel(project, i, n, t));

      this._fitFrame(img, border, 16 / 9);

      // mirrored floor reflection (built once the frame's real size is known)
      const reflectMat = new THREE.MeshBasicMaterial({
        map: null,
        alphaMap: this.reflectionAlphaMap,
        transparent: true,
        opacity: this.fx.reflectionOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const reflectMesh = new THREE.Mesh(new THREE.BufferGeometry(), reflectMat);
      reflectMesh.frustumCulled = false;
      reflectMesh.renderOrder = 1;
      this.worlds.patch(reflectMat, 'reveal');
      this.scene.add(reflectMesh);
      this.reflectionMats.push(reflectMat);
      this.reflections.push(reflectMesh);
      this.photoReflections.push(reflectMesh);

      // neon border reflection (a slightly larger, tinted quad behind the image)
      const reflectBorderMat = new THREE.MeshBasicMaterial({
        color: '#00ff9c',
        alphaMap: this.reflectionAlphaMap,
        transparent: true,
        opacity: this.fx.reflectionOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const reflectBorderMesh = new THREE.Mesh(new THREE.BufferGeometry(), reflectBorderMat);
      reflectBorderMesh.frustumCulled = false;
      reflectBorderMesh.renderOrder = 0;
      this.worlds.patch(reflectBorderMat, 'reveal');
      this.scene.add(reflectBorderMesh);
      this.reflectBorderMats.push(reflectBorderMat);
      this.reflections.push(reflectBorderMesh);

      img.userData.reflect = { mesh: reflectMesh, mat: reflectMat, borderMesh: reflectBorderMesh, borderMat: reflectBorderMat, theta: t };

      // the wall shows the FIRST item of the gallery (in order). A video item
      // auto-plays on the wall; an image shows statically. No gallery -> thumb/media.
      const cover = this._wallCover(project);
      if (cover && cover.type === 'video') {
        this._bindVideoTexture(img, border, cover.src);
      } else if (cover && cover.src) {
        this._loadCover(img, border, imgMat, cover.src);
      }

      this.scene.add(group);
      this.frames.push(group);
      this.frameHitMeshes.push(border, img);
    });
    this.player.buildItems();
  }

  _isVideoUrl(url) {
    return typeof url === 'string' && /\.(mp4|webm|mov|m4v|ogv|ogg)([?#]|$)/i.test(url);
  }

  // load a frame's cover image. Remote URLs go through the same-origin proxy
  // first (serve.py handles /proxy?url=… with CORS), then fall back to the direct
  // URL (works when the host sends CORS headers, e.g. a configured R2 bucket).
  _loadCover(img, border, imgMat, src) {
    const apply = (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      imgMat.map = tex;
      imgMat.needsUpdate = true;
      const iw = tex.image && tex.image.width;
      const ih = tex.image && tex.image.height;
      if (iw && ih) this._fitFrame(img, border, iw / ih);
      this._fitReflection(img, tex);
      if (this.frameImgs[img.userData.index] === img) this._coverReady(img.userData.index, tex.image);
    };
    const direct = () => {
      this.loader.load(src, apply, undefined, () => { /* keep fallback on error */ });
    };
    if (!/^https?:\/\//i.test(src)) {
      direct();
      return;
    }
    this.loader.load('/proxy?url=' + encodeURIComponent(src), apply, undefined, direct);
  }

  _bindVideoTexture(img, border, url) {
    // remote videos go through the same-origin proxy first (serve.py) so they
    // can be uploaded as a WebGL VideoTexture without CORS; if no proxy exists
    // (static host / GitHub Pages) fall back to the direct URL, which works when
    // the host sends CORS headers (e.g. a configured R2 bucket).
    const isRemote = /^https?:\/\//i.test(url);
    const attempt = (src, allowDirect) => {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.src = src;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('muted', '');

      const tex = new THREE.VideoTexture(video);
      tex.colorSpace = THREE.SRGBColorSpace;
      img.material.map = tex;
      img.material.needsUpdate = true;
      this.videoTextures.push(tex);

      video.addEventListener('loadedmetadata', () => {
        if (video.videoWidth && video.videoHeight) {
          this._fitFrame(img, border, video.videoWidth / video.videoHeight);
        }
        this._fitReflection(img, tex);
      });
      video.addEventListener('loadeddata', () => {
        if (this.frameImgs[img.userData.index] === img) this._coverReady(img.userData.index, video);
      }, { once: true });
      video.addEventListener('error', () => {
        if (allowDirect && isRemote) attempt(url, false);
      });

      const p = video.play();
      if (p && p.catch) p.catch(() => { /* ignore autoplay rejection */ });
    };

    attempt(isRemote ? '/proxy?url=' + encodeURIComponent(url) : url, isRemote);
  }

  // scale a frame (and its border) to fit an image's aspect inside the max box,
  // so portrait / square / wide images are never stretched
  _fitFrame(img, border, aspect) {
    const maxW = this.cfg.frameW;
    const maxH = this.cfg.frameH;
    const b = this.cfg.frameBorder;
    let w = maxW;
    let h = maxW / aspect;
    if (h > maxH) { h = maxH; w = maxH * aspect; }
    img.scale.set(w, h, 1);
    border.scale.set(w + b * 2, h + b * 2, 1);
    if (img.userData.index != null) this._placeLabel(img.userData.index);
  }

  /* -------------------- hologram project labels -------------------- */
  _createLabel(project, i, n, theta) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), mat);
    mesh.renderOrder = 4; // in front of the world particles
    mesh.visible = false;
    this.scene.add(mesh);

    const num = String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
    const meta = [project.category, project.year].filter(Boolean).join('  //  ').toUpperCase();
    const label = {
      mesh, mat, tex, canvas, theta,
      lines: [num, ...this._wrapTitle((project.title || '').toUpperCase(), 18), meta],
      typed: 0, drawn: -1, opacity: 0,
    };
    this._drawLabel(label);
    return label;
  }

  _wrapTitle(text, max) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    }
    if (cur) lines.push(cur);
    if (lines.length > 2) lines[1] = lines.slice(1).join(' ').slice(0, max - 1) + '…';
    return lines.slice(0, 2);
  }

  // floats off the opposite (left) wall, across from its frame, so the resting
  // view reads frame on the right / hologram on the left
  _placeLabel(i) {
    const label = this.labels[i];
    if (!label) return;
    const { width: W, height: H } = this.cfg;
    // turned toward the camera the 5.2-wide panel spans ~2.6 either side across
    // the corridor, so it floats well clear of the wall
    const d = -(W / 2 - 3.0);
    const a = label.theta + 0.07;
    const y = Math.min(this.cfg.eyeHeight + 0.5, H - 1.7);
    label.mesh.position.copy(this._point(a, d, y));
    // turned toward where the camera rests in front of this frame, so it reads head-on
    label.mesh.lookAt(this._point(label.theta - this.fx.viewOffset, 0, y));
  }

  _drawLabel(label) {
    const n = Math.floor(label.typed);
    if (n === label.drawn) return;
    label.drawn = n;
    const g = label.canvas.getContext('2d');
    const Wc = label.canvas.width;
    const Hc = label.canvas.height;
    const accent = this._accentHex || '#00ff9c';
    g.clearRect(0, 0, Wc, Hc);

    // dark backing (readable over any world), corner brackets and hologram scan rows
    g.fillStyle = '#02050a';
    g.globalAlpha = 0.8;
    g.fillRect(0, 0, Wc, Hc);
    g.fillStyle = accent;
    g.globalAlpha = 0.07;
    g.fillRect(0, 0, Wc, Hc);
    g.globalAlpha = 0.12;
    for (let y = 0; y < Hc; y += 6) g.fillRect(0, y, Wc, 2);
    g.globalAlpha = 0.9;
    g.strokeStyle = accent;
    g.lineWidth = 6;
    const c = 46;
    g.beginPath();
    g.moveTo(3, c); g.lineTo(3, 3); g.lineTo(c, 3);
    g.moveTo(Wc - c, 3); g.lineTo(Wc - 3, 3); g.lineTo(Wc - 3, c);
    g.moveTo(3, Hc - c); g.lineTo(3, Hc - 3); g.lineTo(c, Hc - 3);
    g.moveTo(Wc - c, Hc - 3); g.lineTo(Wc - 3, Hc - 3); g.lineTo(Wc - 3, Hc - c);
    g.stroke();

    // typed text: number, title lines, meta
    const styles = [
      { font: '700 72px ui-monospace, Consolas, monospace', color: '#ffffff', gap: 112 },
      { font: '700 80px ui-monospace, Consolas, monospace', color: accent, gap: 92 },
      { font: '700 80px ui-monospace, Consolas, monospace', color: accent, gap: 92 },
      { font: '600 38px ui-monospace, Consolas, monospace', color: accent, gap: 0 },
    ];
    let remaining = n;
    let y = 110;
    let cursor = null;
    g.globalAlpha = 1;
    g.textBaseline = 'alphabetic';
    label.lines.forEach((line, li) => {
      const isMeta = li === label.lines.length - 1;
      const st = isMeta ? styles[3] : li === 0 ? styles[0] : styles[1];
      if (isMeta) y = Hc - 52;
      const shown = line.slice(0, Math.max(0, remaining));
      remaining -= line.length;
      g.font = st.font;
      g.fillStyle = st.color;
      g.globalAlpha = isMeta ? 0.75 : 1;
      g.fillText(shown, 48, y);
      if (shown.length < line.length && !cursor) cursor = { x: 48 + g.measureText(shown).width, y, font: st.font };
      y += st.gap;
    });
    if (cursor) {
      g.globalAlpha = 1;
      g.fillStyle = accent;
      g.fillRect(cursor.x + 6, cursor.y - 60, 36, 66);
    }
    label.tex.needsUpdate = true;
  }

  _labelLength(label) {
    return label.lines.reduce((s, l) => s + l.length, 0);
  }

  /* -------- arrival: which frame is "active" + label animation -------- */
  _updateFrames(dt) {
    const n = this.projects.length;
    if (!n) return;
    // "arrived" = the camera is (almost) at a frame's resting spot; leaving it
    // takes a bigger move (hysteresis), so a snap or a slow cruise triggers each frame once
    const s = (Math.PI * 2) / n;
    const k = (this.angle + this.fx.viewOffset) / s;
    const near = Math.round(k);
    const off = Math.abs(k - near) * s;
    let idx = this._activeIdx;
    const nearIdx = ((near % n) + n) % n;
    if (off < 0.06) idx = nearIdx;
    else if (off > 0.16 || (idx >= 0 && idx !== nearIdx)) idx = -1;
    this._activeIdx = idx;

    this.labels.forEach((label, i) => {
      const active = i === this._activeIdx && !this._fly && !this._opening && !this.overviewOn;
      const k = 1 - Math.exp(-dt * (active ? 6 : 4));
      label.opacity += ((active ? 1 : 0) - label.opacity) * k;
      if (active) {
        label.typed = Math.min(this._labelLength(label), label.typed + dt * this.fx.labelTypeSpeed);
      } else if (label.opacity < 0.02) {
        label.typed = 0;
      }
      const visible = label.opacity > 0.01;
      label.mesh.visible = visible;
      if (visible) {
        // hologram shimmer + a rare dropout
        const shimmer = 0.9 + 0.1 * Math.sin(this._time * 37 + i * 3.1);
        const drop = Math.sin(this._time * 2.3 + i) > 0.985 ? 0.35 : 1;
        label.mat.opacity = label.opacity * shimmer * drop;
        this._drawLabel(label);
      }
    });
  }

  _redrawLabels() {
    this.labels.forEach((l) => { l.drawn = -1; this._drawLabel(l); });
  }

  /* --------------------- camera fly-in to a frame --------------------- */
  isFlying() {
    return !!this._fly;
  }

  // how far away frame `index` fills the screen
  frameDistance(index) {
    const img = this.frameImgs[index];
    const b = this.cfg.frameBorder;
    const w = img.scale.x + b * 2;
    const h = img.scale.y + b * 2;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.cfg.fov) / 2);
    const aspect = this.width / Math.max(1, this.height);
    return Math.min(13, Math.max((h / 2) / tanHalf, (w / 2) / (tanHalf * aspect)) * this.fx.flyFill);
  }

  // camera pose in front of frame `index` where the photo fills the screen
  _framePose(index) {
    const group = this.frames[index];
    if (!group || !this.frameImgs[index]) return null;
    const dist = this.frameDistance(index);

    const P = group.position.clone();
    const theta = (index / this.projects.length) * Math.PI * 2;
    const N = this._point(theta, 0, P.y).sub(P).normalize();
    const pos = P.clone().addScaledVector(N, dist);
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, P, UP));
    return { pos, quat };
  }

  // fly the camera in front of frame `index` until it fills the screen, then call onArrive
  flyToProject(index, onArrive) {
    const pose = this._framePose(index);
    if (!pose || this.externalControl) { if (onArrive) onArrive(); return; }

    this.tweenTarget = null;
    this._scrubTarget = null;
    this.velocity = 0;
    this.speedSmooth = 0;
    this._fly = {
      phase: 'in', t: 0, dur: this.fx.flyDuration,
      fromPos: this.camera.position.clone(), fromQuat: this.camera.quaternion.clone(),
      toPos: pose.pos, toQuat: pose.quat, onArrive,
    };
  }

  // put the camera straight in front of a frame, as if it had just flown in
  parkAt(index) {
    this._fly = { phase: 'hold', t: 1, dur: this.fx.flyDuration };
    this.moveToProject(index);
  }

  // jump to another project behind an open page. If the camera is parked at a
  // frame it re-parks at the new one, so flyBack() pulls out of the right photo.
  moveToProject(index) {
    this.teleportToProject(index);
    if (!this._fly) return;
    const pose = this._framePose(index);
    if (!pose) return;
    this.camera.position.copy(pose.pos);
    this.camera.quaternion.copy(pose.quat);
    this._fly.phase = 'hold';
  }

  // fly back to the corridor view (no-op when not flown in)
  flyBack() {
    if (!this._fly || this._fly.phase === 'out') return;
    let eye;
    let look;
    if (this.fx.wallView) {
      eye = this._point(this.angle, -this.fx.wallCamInward, this.fx.wallCamCamY);
      look = this._point(this.angle, this.fx.wallCamLookDist, this.fx.wallCamLookY);
    } else {
      eye = this._point(this.angle, 0, this.cfg.eyeHeight);
      look = eye.clone().add(this._tangent(this.angle));
    }
    const toQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, look, UP));
    this.parallaxX = 0;
    this.parallaxY = 0;
    this._fly = {
      phase: 'out', t: 0, dur: this.fx.flyDuration * 0.85,
      fromPos: this.camera.position.clone(), fromQuat: this.camera.quaternion.clone(),
      toPos: eye, toQuat, onArrive: null,
    };
  }

  _updateFly(dt) {
    const fl = this._fly;
    if (fl.phase === 'hold') return;
    fl.t = Math.min(1, fl.t + dt / Math.max(0.05, fl.dur));
    const t = fl.t;
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // easeInOutCubic
    this.camera.position.lerpVectors(fl.fromPos, fl.toPos, e);
    this.camera.quaternion.slerpQuaternions(fl.fromQuat, fl.toQuat, e);
    if (t < 1) return;
    if (fl.phase === 'in') {
      fl.phase = 'hold';
      const cb = fl.onArrive;
      fl.onArrive = null;
      if (cb) cb();
    } else {
      this._fly = null;
    }
  }

  _wallCover(project) {
    // first gallery item (in order of appearance) is the wall cover
    if (Array.isArray(project.gallery) && project.gallery.length) {
      const first = project.gallery[0];
      if (typeof first === 'string') {
        return { type: this._isVideoUrl(first) ? 'video' : 'image', src: first };
      }
      if (first && typeof first === 'object') {
        return {
          type: first.type === 'video' ? 'video' : 'image',
          src: first.src || first.thumb || '',
        };
      }
    }
    // no gallery -> fall back to the old thumb / media cover
    if (this._isVideoUrl(project.thumb)) return { type: 'video', src: project.thumb };
    if (project.type === 'video' && this._isVideoUrl(project.media)) return { type: 'video', src: project.media };
    const imgSrc = project.thumb || (project.type === 'image' ? project.media : null);
    return imgSrc ? { type: 'image', src: imgSrc } : null;
  }

  _fallbackTexture(project) {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    const g = c.getContext('2d');
    g.fillStyle = '#04070b';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = this.frameBorderMat ? '#' + this.frameBorderMat.color.getHexString() : '#00ff9c';
    g.lineWidth = 8;
    g.strokeRect(12, 12, c.width - 24, c.height - 24);
    g.fillStyle = g.strokeStyle;
    g.font = '700 30px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText((project.title || '').toUpperCase(), c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ------------------------- project worlds --------------------------- */
  _applyWorlds() {
    const w = this.worlds;
    w.patch(this.majorMat, 'line');
    w.patch(this.minorMat, 'accent');
    w.patch(this.pulseMat, 'accent');
    w.patch(this.streakMat, 'line');
    w.patch(this.dustMat, 'line');
    w.patch(this.solidMat, 'surface');
  }

  // frame borders and their reflections wear their own world's colour
  _tintFrames() {
    const accent = this._accentHex || '#00ff9c';
    (this.frameBorderMats || []).forEach((m, i) => {
      if (i !== this.frameHighlight) m.color.copy(this.worlds.lineColor(i, accent));
    });
    (this.reflectBorderMats || []).forEach((m, i) => m.color.copy(this.worlds.lineColor(i, accent)));
  }

  _coverReady(index, image) {
    this.worlds.setCover(index, this.projects[index], image);
    this._tintFrames();
  }

  /* ----------------------------- theme -------------------------------- */
  setTheme(theme) {
    this.theme = theme || this.theme || {};
    const bg = new THREE.Color(theme.bg || '#02050a');
    const accent = new THREE.Color(theme.accent || '#00ff9c');
    this._accentHex = '#' + accent.getHexString();
    this._baseBg.copy(bg);
    this.scene.background = bg;
    this.scene.fog.color.copy(bg);
    this.majorMat.color.copy(accent);
    this.minorMat.color.copy(accent);
    this.frameBorderMat.color.copy(accent);
    this._tintFrames();
    if (this.pulseMat) this.pulseMat.color.copy(accent);
    if (this.solidMat) this.solidMat.color.set(theme.solid || theme.bg || '#07160e');
    if (this.dustMat) this.dustMat.color.copy(accent);
    if (this.streakMat) this.streakMat.color.copy(accent);
    if (this.bloomPass) {
      this.bloomPass.strength = this.cfg.bloomStrength;
    }
    if (this.frameHighlight >= 0) this._setBorderColor(this.frameHighlight, true);
    if (this.labels) this._redrawLabels();
  }

  /* ---------------------------- opening ------------------------------- */
  // hold the corridor in darkness until playOpening() (or endOpening())
  prepareOpening() {
    this._opening = { t: -1, dur: 1, push: 0, drop: false, dropT: 0 };
    this.worlds.uniforms.uReveal.value = 0;
  }

  // a wave of light runs down the corridor while the camera eases forward
  playOpening({ duration = 2.4, push = 6, drop = true } = {}) {
    if (!this._opening) this.prepareOpening();
    Object.assign(this._opening, { t: 0, dur: duration, push, push0: push, drop, dropT: 0 });
  }

  endOpening() {
    this._opening = null;
    this.worlds.uniforms.uReveal.value = 1e4;
    if (this.char && this.char.group) this.char.group.visible = true;
  }

  _updateOpening(dt) {
    const o = this._opening;
    if (!o || o.t < 0) return;
    o.t += dt;
    const p = Math.min(1, o.t / o.dur);
    this.worlds.uniforms.uReveal.value = Math.pow(p, 1.7) * (this.cfg.fogFar + 12);
    o.push = o.push0 * Math.pow(1 - p, 3);
    if (p >= 1 && (!o.drop || o.dropT > 1.2)) this.endOpening();
  }

  // the avatar falls in from the ceiling and settles with two small bounces.
  // Waits for the model, so a slow download still gets its entrance.
  _dropHeight(dt) {
    const o = this._opening;
    const g = this.char.group;
    if (!o) { g.visible = true; return 0; }
    g.visible = o.t >= 0 && (!o.drop || o.t > o.dur * 0.3);
    if (!o.drop || !g.visible) return 0;
    o.dropT += dt;
    const H = this.cfg.height;
    const fall = 0.5;
    let t = o.dropT;
    if (t < fall) return H * (1 - (t / fall) * (t / fall));
    t -= fall;
    if (t < 0.36) return 1.1 * 4 * (t / 0.36) * (1 - t / 0.36);
    t -= 0.36;
    if (t < 0.2) return 0.3 * 4 * (t / 0.2) * (1 - t / 0.2);
    return 0;
  }

  /* ----------------------------- input -------------------------------- */
  addScroll(delta) {
    this.started = true;
    this.velocity += delta;
    this.velocity = Math.max(-this.cfg.maxVel, Math.min(this.cfg.maxVel, this.velocity));
  }

  /* ----------------------------- picking ------------------------------ */
  pick(clientX, clientY) {
    if (!this.frameHitMeshes.length) return null;
    const ndc = new THREE.Vector2(
      (clientX / this.width) * 2 - 1,
      -(clientY / this.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.frameHitMeshes, false);
    if (!hits.length) return null;
    return hits[0].object.userData.project || null;
  }

  pickIndex(clientX, clientY) {
    const p = this.pick(clientX, clientY);
    if (!p) return -1;
    return this.projects.indexOf(p);
  }

  setFrameHighlight(index) {
    if (this.frameHighlight === index) return;
    if (this.frameHighlight >= 0) this._setBorderColor(this.frameHighlight, false);
    this.frameHighlight = index;
    if (index >= 0) this._setBorderColor(index, true);
  }

  _setBorderColor(index, on) {
    const group = this.frames[index];
    const mat = group && group.userData.borderMat;
    if (!mat) return;
    if (on) mat.color.set(0xffffff);
    else mat.color.copy(this.worlds.lineColor(index, this._accentHex || '#00ff9c'));
  }

  /* ---------------------- nearest project ---------------------- */
  getClosestProject() {
    const n = this.projects.length;
    if (!n) return null;
    const TWO_PI = Math.PI * 2;
    let best = null;
    let bestDist = Infinity;
    // measured from the spot the camera looks at (it rests viewOffset before a frame)
    const at = this.angle + this.fx.viewOffset;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TWO_PI;
      let d = (t - at) % TWO_PI;
      if (d < 0) d += TWO_PI;
      if (d > Math.PI) d = TWO_PI - d;
      if (d < bestDist) {
        bestDist = d;
        best = this.projects[i];
      }
    }
    return best;
  }

  /* -------------------- teleport to a project -------------------- */
  teleportToProject(index) {
    const n = this.projects.length;
    if (!n) return;
    const i = Math.max(0, Math.min(n - 1, index));
    this.angle = (i / n) * Math.PI * 2 - this.fx.viewOffset; // land just before the frame so it's in view
    this.velocity = 0;
    this.speedSmooth = 0;
    this.bobPhase = 0;
    this.tweenTarget = null;
  }

  getProjectSpacing() {
    return this.projects.length ? (Math.PI * 2) / this.projects.length : 0;
  }

  gotoDelta(radians) {
    if (!radians) return;
    this._tweenTo(this.angle + radians, 'inOut', this.fx.tweenDuration);
  }

  isTweening() {
    return this.tweenTarget != null;
  }

  // minimap scrub: fraction 0..1 of the loop (the rail position). The camera
  // eases toward it each tick; picking the equivalent angle nearest the last
  // target keeps a continuous drag from spinning a whole lap.
  scrubTo(fraction) {
    if (this.externalControl || this._fly) return;
    this.started = true;
    const TWO_PI = Math.PI * 2;
    const ref = this._scrubTarget != null ? this._scrubTarget : this.angle;
    let target = fraction * TWO_PI - this.fx.viewOffset;
    target += Math.round((ref - target) / TWO_PI) * TWO_PI;
    this._scrubTarget = target;
    this.tweenTarget = null;
    this._settlePending = false;
    this.velocity = 0;
  }

  // release: glide to the nearest frame
  endScrub() {
    if (this._scrubTarget == null) return;
    const s = this.getProjectSpacing();
    const at = this._scrubTarget;
    this._scrubTarget = null;
    if (!s) return;
    const idx = Math.round((at + this.fx.viewOffset) / s);
    this._tweenTo(idx * s - this.fx.viewOffset, 'inOut', this.fx.tweenDuration);
  }

  _tweenTo(target, ease, duration) {
    this.tweenStart = this.angle;
    this.tweenTarget = target;
    this.tweenT = 0;
    this.tweenEase = ease;
    this.tweenDur = duration;
    this.velocity = 0;
    this._settlePending = false;
  }

  // glide to the viewing spot of the next (dir > 0) or previous (dir < 0) frame.
  // Called again mid-glide, it steps on from the current target.
  snapStep(dir) {
    const s = this.getProjectSpacing();
    if (!s || !dir || this.externalControl || this._fly) return;
    this.started = true;
    const from = this.tweenTarget != null ? this.tweenTarget : this.angle;
    const k = (from + this.fx.viewOffset) / s;
    const idx = dir > 0 ? Math.floor(k + 1e-3) + 1 : Math.ceil(k - 1e-3) - 1;
    this._tweenTo(idx * s - this.fx.viewOffset, 'inOut', this.fx.tweenDuration);
  }

  // continuous wheel spinning: free momentum (any snap in progress hands its
  // motion over), then settle onto a frame once it slows below settleVel
  wheelGlide(delta) {
    if (this.externalControl || this._fly) return;
    if (this.tweenTarget != null) {
      // carry on at roughly the snap's current speed instead of stopping dead
      const remaining = this.tweenTarget - this.angle;
      this.tweenTarget = null;
      this.velocity = Math.max(-this.cfg.maxVel, Math.min(this.cfg.maxVel, remaining * 0.08));
    }
    this._scrubTarget = null;
    this._settlePending = true;
    this.addScroll(delta);
  }

  _settleOntoFrame() {
    const s = this.getProjectSpacing();
    this._settlePending = false;
    if (!s) return;
    // aim for where the momentum would carry us (geometric sum of the friction decay)
    const fr = this.cfg.friction;
    const coast = this.velocity * fr / Math.max(0.01, 1 - fr);
    const idx = Math.round((this.angle + coast + this.fx.viewOffset) / s);
    this._tweenTo(idx * s - this.fx.viewOffset, 'out', this.fx.tweenDuration * 0.9);
  }

  applyTunings() {
    if (this.bloomPass) {
      this.bloomPass.strength = this.cfg.bloomStrength;
      this.bloomPass.radius = this.cfg.bloomRadius;
      this.bloomPass.threshold = this.cfg.bloomThreshold;
    }
    if (this.dustMat) {
      this.dustMat.size = this.fx.dustSize;
      this.dustMat.opacity = this.fx.dustOpacity;
    }
    if (this.reflectionMats) {
      this.reflectionMats.forEach((m) => { m.opacity = this.fx.reflectionOpacity; });
    }
    if (this.reflectBorderMats) {
      this.reflectBorderMats.forEach((m) => { m.opacity = this.fx.reflectionOpacity; });
    }
    if (this.pulseMat) {
      this.pulseMat.opacity = this.fx.pulseOpacity;
    }
    this.worlds.uniforms.uWorldStrength.value = Math.max(0, Math.min(1, this.fx.worldStrength));
    this._tintFrames();
    if (this.mixPass) {
      this.mixPass.uniforms.scanStrength.value = this.fx.scanlineStrength;
      this.mixPass.uniforms.grainStrength.value = this.fx.grainStrength;
      this.mixPass.uniforms.aberration.value = this.fx.aberration;
    }
  }

  /* -------------------- live project reload -------------------- */
  setProjects(newProjects) {
    // stop + release old video textures
    if (this.videoTextures) {
      for (const tex of this.videoTextures) {
        const v = tex.image;
        if (v) { v.pause(); v.src = ''; }
        tex.dispose();
      }
      this.videoTextures = [];
    }
    // remove old frames
    for (const group of this.frames) {
      group.traverse((o) => {
        if (o.isMesh && o.material) {
          if (o.material.map) o.material.map.dispose();
          if (o.material !== this.frameBorderMat) o.material.dispose();
        }
      });
      this.scene.remove(group);
    }
    this.frames = [];
    this.frameHitMeshes = [];
    this.frameImgs = [];
    this.photoReflections = [];
    for (const l of this.labels) {
      this.scene.remove(l.mesh);
      l.mesh.geometry.dispose();
      l.mat.dispose();
      l.tex.dispose();
    }
    this.labels = [];
    this._activeIdx = -1;
    this._fly = null;

    this.tweenTarget = null;
    this.frameHighlight = -1;
    if (this.reflections) {
      for (const r of this.reflections) {
        this.scene.remove(r);
        r.geometry.dispose();
        r.material.dispose();
      }
      this.reflections = [];
    }
    this.projects = Array.isArray(newProjects) ? newProjects : [];
    this._buildFrames();
    this._tintFrames();
  }

  /* ------------------------------ frame ------------------------------- */
  setGsplatFocus(on) {
    this.externalControl = on;
    this.idlePaused = on;
    if (on) {
      this.velocity = 0;
      this.speedSmooth = 0;
      this.tweenTarget = null;
    }
  }

  tick(dt) {
    const f = Math.min(dt * 60, 3); // normalize to 60fps, clamp big jumps
    this._time += dt;
    this.mixPass.uniforms.time.value = this._time;
    this.player.update(dt);

    if (this._fly) {
      this._updateFly(dt);
    } else if (!this.externalControl) {
      if (this._scrubTarget != null) {
        this.angle += (this._scrubTarget - this.angle) * (1 - Math.exp(-f * 0.22));
        this.velocity = 0;
      } else if (this.tweenTarget != null) {
        this.tweenT += dt / Math.max(0.05, this.tweenDur || this.fx.tweenDuration);
        const tt = Math.min(this.tweenT, 1);
        const e = this.tweenEase === 'out'
          ? 1 - Math.pow(1 - tt, 3)   // easeOutCubic: carries the glide's speed in
          : tt * tt * (3 - 2 * tt);    // smoothstep
        this.angle = this.tweenStart + (this.tweenTarget - this.tweenStart) * e;
        this.velocity = 0;
        if (this.tweenT >= 1) {
          this.angle = this.tweenTarget;
          this.tweenTarget = null;
        }
      } else {
        this.velocity *= Math.pow(this.cfg.friction, f);
        if (Math.abs(this.velocity) < 0.00002) this.velocity = 0;
        const drift = this.idlePaused || !this.started || this.player.hold > 0 ? 0 : this.cfg.idleDrift * f;
        this.angle += this.velocity * f + drift;
        if (this._settlePending && Math.abs(this.velocity) < this.fx.settleVel) this._settleOntoFrame();
      }

      // smoothed speed 0..1 (drives every speed-based effect below)
      const targetSpeed = Math.min(Math.abs(this.velocity) / this.fx.speedRef, 1);
      this.speedSmooth += (targetSpeed - this.speedSmooth) * (1 - Math.exp(-f * 0.12));

      const O = this._radial(this.angle);
      const T = this._tangent(this.angle);

      if (this.fx.wallView) {
        // camera-only change: face the right wall (avatar untouched)
        const eye = this._point(this.angle, -this.fx.wallCamInward, this.fx.wallCamCamY);
        this.camera.position.copy(eye);
        this.camera.lookAt(this._point(this.angle, this.fx.wallCamLookDist, this.fx.wallCamLookY));
      } else {
        // camera position + subtle speed bob / sway
        const eye = this._point(this.angle, 0, this.cfg.eyeHeight);
        this.bobPhase += Math.abs(this.velocity) * f * 1.4;
        const bob = Math.sin(this.bobPhase) * this.fx.bobAmp * this.speedSmooth;
        const sway = Math.cos(this.bobPhase * 0.8) * this.fx.swayAmp * this.speedSmooth;
        eye.y += bob;
        eye.addScaledVector(O, sway);
        if (this._opening) eye.addScaledVector(T, -this._opening.push);
        this.camera.position.copy(eye);

        // pointer parallax: smooth lean/pan toward the cursor
        const pk = 1 - Math.exp(-f * this.fx.parallaxSmoothing);
        this.parallaxX += (this._targetNX - this.parallaxX) * pk;
        this.parallaxY += (this._targetNY - this.parallaxY) * pk;
        this.camera.lookAt(
          eye.clone()
            .add(T)
            .addScaledVector(O, this.parallaxX * this.fx.parallaxX)
            .addScaledVector(this._up, -this.parallaxY * this.fx.parallaxY)
        );
      }
    }

    // grid "stretch" = subtle FOV warp with velocity
    const fov = this.cfg.fov + this.speedSmooth * this.fx.fovWarp;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    // fog thickens as you speed up
    this.scene.fog.near = this.cfg.fogNear * (1 - this.fx.fogNearTighten * this.speedSmooth);
    this.scene.fog.far = this.cfg.fogFar * (1 - this.fx.fogFarTighten * this.speedSmooth);

    this._updateOpening(dt);
    this.worlds.update(dt, this.angle, this.scene.fog, this._baseBg);
    this.scene.background.copy(this.scene.fog.color);

    this._updateStreaks(f, this.speedSmooth);
    this._updateDust(dt);
    this._updatePulse(dt);
    this._updateCharacter(dt);
    this.player.updateItems(dt);
    this._updateVideoTextures();
    this._updateGrid(dt);
    this._updateFrames(dt);
    this._renderBloom();
    this._renderFrameMask();
    this.composer.render();
  }

  _updateVideoTextures() {
    if (!this.videoTextures) return;
    for (const tex of this.videoTextures) {
      const v = tex.image;
      if (v && v.readyState >= 2) tex.needsUpdate = true;
    }
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.bloomComposer.setSize(w, h);
    this.composer.setSize(w, h);
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.frameMaskRT.setSize(size.x, size.y);
    this.mixPass.uniforms.pixelRatio.value = this.renderer.getPixelRatio();
  }
}
