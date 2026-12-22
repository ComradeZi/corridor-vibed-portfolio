/* =============================================================================
   BARTON TING — project worlds
   -----------------------------------------------------------------------------
   Every project owns a stretch of the corridor around its frame. Inside it the
   grid, walls, floor pattern, fog and particles take on the project's own look,
   and between two stretches the corridor falls back to the theme colour.

   A look comes from `world` in projects.js; anything left out is picked from
   the cover image. The stretches live in one small texture (one column per
   project) that the corridor's materials read, so all of it costs no extra
   draw calls apart from the particles.
   ========================================================================== */

import * as THREE from 'three';

export const FLOORS = ['none', 'flowers', 'hazard', 'lanes', 'disco', 'tiles'];
export const PARTICLES = ['none', 'motes', 'flowers', 'hex', 'warp', 'glints', 'paper', 'bubbles'];

// a stretch starts well before its frame, so the camera's resting spot is inside it
const SHIFT = 0.26;   // in fractions of the spacing between frames
const FULL = 0.34;    // full strength up to here from the stretch's centre
const FADE = 0.49;    // gone here (0.5 is the border to the next stretch)

const PER_WORLD = 110;

const COMMON = /* glsl */`
  uniform highp sampler2D uWorlds;
  uniform float uWorldCount;
  uniform float uWorldStrength;
  uniform float uWorldRadius;
  uniform float uWorldTime;
  uniform float uReveal;
  uniform float uKeep;

  // x: project index, y: position in its stretch (-0.5..0.5), z: strength
  vec3 worldAt(vec3 p) {
    float t = atan(p.z, -p.x) / 6.28318530718 * uWorldCount + ${SHIFT.toFixed(3)};
    float i = floor(t + 0.5);
    float x = t - i;
    float w = 1.0 - smoothstep(${FULL.toFixed(3)}, ${FADE.toFixed(3)}, abs(x));
    return vec3(mod(i, max(uWorldCount, 1.0)), x, w * uWorldStrength);
  }
  vec4 worldTexel(float i, int row) { return texelFetch(uWorlds, ivec2(int(i + 0.5), row), 0); }
  float revealAt(vec3 p) { return 1.0 - smoothstep(uReveal - 9.0, uReveal, distance(p.xz, cameraPosition.xz)); }
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float flower(vec2 p, float r) {
    float d = length(p) - r * (0.6 + 0.4 * pow(abs(cos(atan(p.y, p.x) * 4.0)), 0.55));
    return 1.0 - smoothstep(-0.03, 0.03, d);
  }`;

// floor and wall patterns; u runs along the corridor, q across the surface
const SURFACE = /* glsl */`
  uniform vec2 uHall; // width, height

  vec3 surfaceColor(vec3 base, vec3 p) {
    vec3 at = worldAt(p);
    if (at.z <= 0.001) return base;
    vec4 line = worldTexel(at.x, 0);
    if (line.a < 0.5) return base;
    vec4 accent = worldTexel(at.x, 1);
    vec3 surface = worldTexel(at.x, 2).rgb;
    vec3 spark = worldTexel(at.x, 3).rgb;

    float u = at.y * 6.28318530718 / uWorldCount * uWorldRadius;
    float v = length(p.xz) - uWorldRadius;
    bool isFloor = p.y < 0.0;
    bool isCeil = p.y > uHall.y;
    bool flat_ = isFloor || isCeil;
    float q = flat_ ? v : p.y;

    // neon spill along the corners of the hall
    float corner = flat_ ? uHall.x * 0.5 - abs(v) : min(p.y, uHall.y - p.y);
    vec3 col = surface + line.rgb * 0.10 * exp(-max(corner, 0.0) * 0.9);

    int kind = int(accent.a + 0.5);
    float far = exp(-distance(p.xz, cameraPosition.xz) * 0.022);

    if (kind == 1 && isFloor) {                       // flowers
      vec2 g = vec2(u, q) / 3.2;
      vec2 id = floor(g);
      float h = hash21(id + 7.0);
      vec2 c = fract(g) - 0.5 + (vec2(h, fract(h * 17.0)) - 0.5) * 0.24;
      float a = uWorldTime * (h - 0.5) * 0.5;
      c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
      float r = 0.26 + 0.12 * fract(h * 31.0);
      vec3 petal = h < 0.34 ? line.rgb : (h < 0.67 ? accent.rgb : spark);
      float pulse = 0.75 + 0.25 * sin(uWorldTime * 1.3 + h * 40.0);
      float f = flower(c, r);
      float eye = 1.0 - smoothstep(r * 0.30, r * 0.36, length(c));
      col = mix(col, petal * 0.42 * pulse, f * far);
      col = mix(col, vec3(0.75), eye * far * 0.6);
    } else if (kind == 2 && isFloor) {                // hazard tape along both walls
      float band = smoothstep(5.9, 6.0, abs(v)) * (1.0 - smoothstep(7.5, 7.6, abs(v)));
      float s = fract((u + abs(v)) * 0.42 - uWorldTime * 0.12);
      float aa = fwidth(u + abs(v)) * 0.42 + 0.01;
      float stripe = smoothstep(0.5 - aa, 0.5 + aa, s) * (1.0 - smoothstep(1.0 - aa, 1.0, s));
      col = mix(col, mix(vec3(0.004), spark * 0.7, stripe), band * far);
    } else if (kind == 3 && flat_) {                  // light lanes racing past
      float lane = floor(q * 1.6);
      float h = hash21(vec2(lane, isFloor ? 3.0 : 9.0));
      float head = fract(u * (0.018 + 0.02 * h) + uWorldTime * (0.25 + 0.5 * h) + h * 9.0);
      float thin = 1.0 - smoothstep(0.06, 0.2, abs(fract(q * 1.6) - 0.5));
      col += mix(line.rgb, accent.rgb, h) * pow(head, 14.0) * thin * step(0.35, h) * 0.9;
    } else if (kind == 4) {                           // mirror-ball light
      vec2 g = vec2(u + uWorldTime * 0.9, q + sin(uWorldTime * 0.35) * 0.8) / vec2(1.9, 1.5);
      g.x += 0.5 * mod(floor(g.y), 2.0);
      float h = hash21(floor(g) + 3.0);
      vec2 c = (fract(g) - 0.5) * vec2(1.0, 1.25);
      c.x += c.y * 0.35;
      float box = max(abs(c.x), abs(c.y));
      float spot = 1.0 - smoothstep(0.1, 0.27, box);
      float on = step(0.52, h) * (0.45 + 0.55 * sin(uWorldTime * (1.0 + h * 2.0) + h * 50.0));
      col += mix(line.rgb, spark, step(0.9, h)) * spot * max(on, 0.0) * 0.34 * far;
    } else if (kind == 5 && isFloor) {                // glowing floor tiles
      vec2 id = floor(vec2(u, v) * 0.5);
      float h = hash21(id + 11.0);
      float on = pow(max(0.0, sin(uWorldTime * (0.35 + h * 0.5) + h * 60.0)), 5.0);
      vec2 e = abs(fract(vec2(u, v) * 0.5) - 0.5);
      float inset = 1.0 - smoothstep(0.38, 0.46, max(e.x, e.y));
      col += (h > 0.5 ? accent.rgb : line.rgb) * on * inset * 0.24 * far;
    }
    return mix(base, col, at.z);
  }`;

const PARTICLE_VERT = /* glsl */`
  attribute vec4 aSeed;
  attribute vec2 aWorld; // project index, particle kind
  uniform vec2 uHall;
  uniform vec2 uFog;
  varying vec2 vQuad;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  ${COMMON}
  void main() {
    float kind = aWorld.y;
    float time = uWorldTime;
    vec4 s = aSeed;
    float x = (s.x - 0.5) * 0.92;
    float lat = (s.y - 0.5) * (uHall.x - 3.5) - 0.8; // keep off the photo wall
    float ph = s.z;
    float size = 0.1;
    float rot = time * (s.w - 0.5) + s.x * 40.0;
    float squash = 1.0;
    float glow = 1.0;

    if (kind < 1.5) {                                  // motes
      ph = fract(s.z + time * 0.012 * (s.w + 0.3));
      size = 0.025 + 0.04 * s.w;
      glow = 0.6 + 0.4 * sin(time * 1.5 + s.w * 40.0);
    } else if (kind < 2.5) {                           // flowers falling
      ph = 1.0 - fract(s.z + time * 0.035 * (0.5 + s.w));
      lat += sin(time * 0.6 + s.x * 30.0) * 0.8;
      size = 0.16 + 0.26 * s.w * s.w;
      squash = 0.55 + 0.45 * cos(time * (0.5 + s.w) + s.y * 20.0);
    } else if (kind < 3.5) {                           // hexagons flaring up
      ph = fract(s.z + time * 0.02 * (0.4 + s.w));
      size = 0.16 + 0.6 * s.w * s.w;
      rot = 0.0;
      glow = 0.12 + 0.88 * pow(max(0.0, sin(time * (0.4 + s.w * 0.6) + s.x * 50.0)), 4.0);
    } else if (kind < 4.5) {                           // light-speed streaks
      x = 0.46 - 0.92 * fract(s.x + time * (0.12 + 0.3 * s.w));
      size = 0.018 + 0.02 * s.w;
    } else if (kind < 5.5) {                           // glints
      size = 0.12 + 0.3 * s.w;
      rot = 0.0;
      glow = pow(max(0.0, sin(time * (0.7 + s.w) + s.x * 60.0)), 10.0);
    } else if (kind < 6.5) {                           // paper triangles
      ph = 1.0 - fract(s.z + time * 0.03 * (0.5 + s.w));
      lat += sin(time * 0.8 + s.x * 30.0) * 1.0;
      size = 0.14 + 0.2 * s.w;
      squash = cos(time * (1.2 + s.w * 1.4) + s.y * 20.0);
    } else {                                           // bubbles
      ph = fract(s.z + time * 0.04 * (0.5 + s.w));
      lat += sin(time * 0.9 + s.x * 30.0) * 0.3;
      size = 0.07 + 0.2 * s.w * s.w;
      rot = 0.0;
    }

    float theta = (aWorld.x + x - ${SHIFT.toFixed(3)}) / uWorldCount * 6.28318530718;
    float r = uWorldRadius + lat;
    vec3 center = vec3(-r * cos(theta), 0.15 + ph * (uHall.y - 0.3), r * sin(theta));
    vec4 mv = viewMatrix * vec4(center, 1.0);

    if (kind > 3.5 && kind < 4.5) {
      vec3 dir = normalize((viewMatrix * vec4(sin(theta), 0.0, cos(theta), 0.0)).xyz);
      vec3 side = normalize(cross(dir, mv.xyz) + vec3(1e-5));
      mv.xyz += dir * position.x * (2.0 + 5.0 * s.w) + side * position.y * size;
    } else {
      vec2 q = position.xy * vec2(squash, 1.0);
      mv.xy += mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * q * size;
    }

    float depth = -mv.z;
    vec3 at = worldAt(center);
    float edge = 1.0 - smoothstep(0.38, 0.46, abs(x));
    float ends = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.94, 1.0, ph));
    vAlpha = edge * ends * glow * uWorldStrength * worldTexel(aWorld.x, 0).a
      * smoothstep(1.5, 5.0, depth) * (1.0 - smoothstep(uFog.x, uFog.y, depth)) * revealAt(center);
    vColor = worldTexel(aWorld.x, s.w < 0.34 ? 0 : (s.w < 0.67 ? 1 : 3)).rgb;
    vQuad = position.xy;
    vKind = kind;
    vSeed = s.w;
    gl_Position = projectionMatrix * mv;
  }`;

const PARTICLE_FRAG = /* glsl */`
  varying vec2 vQuad;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  float flower(vec2 p, float r) {
    float d = length(p) - r * (0.6 + 0.4 * pow(abs(cos(atan(p.y, p.x) * 4.0)), 0.55));
    return 1.0 - smoothstep(-0.05, 0.05, d);
  }
  void main() {
    if (vAlpha < 0.004) discard;
    vec2 p = vQuad;
    vec3 col = vColor;
    float a = 0.0;
    float add = 1.0; // 1 = pure light, 0 = solid colour
    if (vKind < 1.5) {
      a = 1.0;
    } else if (vKind < 2.5) {
      a = flower(p, 0.95);
      float eye = 1.0 - smoothstep(0.26, 0.32, length(p));
      col = mix(col, vec3(1.0, 0.9, 0.55), eye);
      add = 0.0;
    } else if (vKind < 3.5) {
      vec2 h = abs(p);
      float d = max(h.x * 0.866 + h.y * 0.5, h.y);
      a = smoothstep(0.70, 0.76, d) * (1.0 - smoothstep(0.80, 0.86, d)) + 0.14 * (1.0 - smoothstep(0.74, 0.8, d));
    } else if (vKind < 4.5) {
      a = (1.0 - smoothstep(0.2, 1.0, abs(p.x))) * (1.0 - smoothstep(0.3, 1.0, abs(p.y)));
    } else if (vKind < 5.5) {
      vec2 h = abs(p);
      a = clamp(0.035 / (h.x * h.y * 9.0 + 0.03) - 0.05, 0.0, 1.0) * (1.0 - smoothstep(0.1, 1.0, length(p)));
    } else if (vKind < 6.5) {
      float d = max(abs(p.x) * 0.866 + p.y * 0.5, -p.y) ;
      a = 1.0 - smoothstep(0.46, 0.5, d);
      add = 0.0;
    } else {
      float r = length(p);
      a = smoothstep(0.68, 0.84, r) * (1.0 - smoothstep(0.88, 0.98, r));
      a += 0.8 * (1.0 - smoothstep(0.08, 0.16, distance(p, vec2(-0.35, 0.4))));
    }
    a *= vAlpha;
    gl_FragColor = vec4(col * a, a * (1.0 - add));
  }`;

export class Worlds {
  constructor(scene, cfg) {
    this.scene = scene;
    this.cfg = cfg;
    this.list = [];
    this.tex = null;
    this.mesh = null;
    this.uniforms = {
      uWorlds: { value: null },
      uWorldCount: { value: 1 },
      uWorldStrength: { value: 1 },
      uWorldRadius: { value: cfg.radius },
      uWorldTime: { value: 0 },
      uReveal: { value: 1e4 },   // distance lit so far during the opening
      uKeep: { value: 0 },       // 1 = photos stay lit in the dark (overview)
      uHall: { value: new THREE.Vector2(cfg.width, cfg.height) },
      uFog: { value: new THREE.Vector2(cfg.fogNear, cfg.fogFar) },
    };
    this._a = new THREE.Color();
    this.particleMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
  }

  // make a built-in material follow the worlds. role: 'line' | 'accent' (which
  // colour it takes), 'surface' (walls + patterns), 'reveal' (opening only)
  // or 'photo' (opening, but lit in the overview)
  patch(mat, role) {
    const tint = role === 'line' || role === 'accent';
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      let frag = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;\n' + COMMON + (role === 'surface' ? SURFACE : ''));
      if (tint) {
        frag = frag.replace('#include <color_fragment>', `
          { vec3 at = worldAt(vWorldP);
            vec4 tone = worldTexel(at.x, ${role === 'line' ? 0 : 1});
            diffuseColor.rgb = mix(diffuseColor.rgb, tone.rgb, at.z * worldTexel(at.x, 0).a); }
          #include <color_fragment>`);
      } else if (role === 'surface') {
        frag = frag.replace('#include <color_fragment>', 'diffuseColor.rgb = surfaceColor(diffuseColor.rgb, vWorldP);\n#include <color_fragment>');
      }
      // the opening's wave of light: dark beyond it, a hot edge on the lines
      frag = frag.replace('#include <premultiplied_alpha_fragment>', `
        { float lit = ${role === 'photo' ? 'max(revealAt(vWorldP), uKeep)' : 'revealAt(vWorldP)'};
          ${tint ? 'gl_FragColor.rgb *= 1.0 + 2.5 * lit * (1.0 - lit) * 4.0;' : ''}
          ${mat.transparent ? 'gl_FragColor.a *= lit;' : 'gl_FragColor.rgb *= lit;'} }
        #include <premultiplied_alpha_fragment>`);
      shader.fragmentShader = frag;
    };
    mat.customProgramCacheKey = () => 'world-' + role + (mat.transparent ? '-t' : '');
    return mat;
  }

  setProjects(projects) {
    this.list = projects.map((p) => this._resolve(p.world || {}, null));
    const n = Math.max(1, this.list.length);
    if (this.tex) this.tex.dispose();
    this.tex = new THREE.DataTexture(new Float32Array(n * 4 * 4), n, 4, THREE.RGBAFormat, THREE.FloatType);
    this.uniforms.uWorlds.value = this.tex;
    this.uniforms.uWorldCount.value = n;
    this.list.forEach((_, i) => this._write(i));
    this._buildParticles();
  }

  // fill the gaps in a recipe from the cover image once it has loaded
  setCover(i, project, image) {
    const auto = this._palette(image);
    if (!auto || !this.list[i]) return;
    this.list[i] = this._resolve(project.world || {}, auto);
    this._write(i);
  }

  _resolve(recipe, auto) {
    const line = recipe.line || (auto && auto.line);
    const w = { ready: !!line, floor: recipe.floor || 'tiles', particles: recipe.particles || 'motes' };
    if (!line) return w;
    w.line = new THREE.Color(line);
    w.accent = new THREE.Color(recipe.accent || (auto && auto.accent) || line);
    w.spark = new THREE.Color(recipe.spark || (auto && auto.spark) || '#ffffff');
    w.surface = recipe.surface ? new THREE.Color(recipe.surface) : w.line.clone().multiplyScalar(0.022);
    w.fog = recipe.fog ? new THREE.Color(recipe.fog) : w.surface.clone().multiplyScalar(0.55);
    return w;
  }

  _write(i) {
    const w = this.list[i];
    const n = this.list.length;
    const d = this.tex.image.data;
    const put = (row, c, a) => {
      const o = (row * n + i) * 4;
      if (c) { d[o] = c.r; d[o + 1] = c.g; d[o + 2] = c.b; }
      d[o + 3] = a;
    };
    put(0, w.line, w.ready ? 1 : 0);
    put(1, w.accent, Math.max(0, FLOORS.indexOf(w.floor)));
    put(2, w.surface, 1);
    put(3, w.spark, 1);
    this.tex.needsUpdate = true;
  }

  // two or three strong hues from an image, or null when it has none (or can't be read)
  _palette(image) {
    const S = 40;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true });
    let px;
    try {
      g.drawImage(image, 0, 0, S, S);
      px = g.getImageData(0, 0, S, S).data;
    } catch (_) { return null; }
    const bins = new Float32Array(24);
    const col = new THREE.Color();
    const hsl = {};
    for (let i = 0; i < px.length; i += 4) {
      col.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255).getHSL(hsl);
      const chroma = hsl.s * (1 - Math.abs(2 * hsl.l - 1));
      if (chroma > 0.12) bins[Math.floor(hsl.h * 24) % 24] += chroma * chroma;
    }
    const picks = [];
    for (let k = 0; k < 3; k++) {
      let best = -1;
      for (let b = 0; b < 24; b++) {
        const clear = picks.every((p) => Math.min(Math.abs(p - b), 24 - Math.abs(p - b)) >= 3);
        if (clear && bins[b] > 0 && (best < 0 || bins[b] > bins[best])) best = b;
      }
      if (best < 0 || (k && bins[best] < bins[picks[0]] * 0.04)) break;
      picks.push(best);
    }
    if (!picks.length || bins[picks[0]] < 1.5) {
      return { line: '#d7e2ee', accent: '#8fa3b8', spark: '#ffffff' }; // monochrome artwork
    }
    // neon version of a hue: blues and purples need more lightness to glow
    const neon = (b) => {
      const h = (b + 0.5) / 24;
      const l = h > 0.58 && h < 0.86 ? 0.68 : 0.56;
      return '#' + new THREE.Color().setHSL(h, 1, l).getHexString();
    };
    const [a, b = a, d = b] = picks;
    return { line: neon(a), accent: neon(b), spark: neon(d) };
  }

  _buildParticles() {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const per = coarse ? Math.round(PER_WORLD * 0.55) : PER_WORLD;
    const seeds = [];
    const worlds = [];
    this.list.forEach((w, i) => {
      const kind = PARTICLES.indexOf(w.particles);
      if (kind <= 0) return;
      for (let k = 0; k < per; k++) {
        seeds.push(Math.random(), Math.random(), Math.random(), Math.random());
        worlds.push(i, kind);
      }
    });
    if (!worlds.length) return;
    const geom = new THREE.InstancedBufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geom.setIndex([0, 1, 2, 0, 2, 3]);
    geom.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
    geom.setAttribute('aWorld', new THREE.InstancedBufferAttribute(new Float32Array(worlds), 2));
    geom.instanceCount = worlds.length / 2;
    this.mesh = new THREE.Mesh(geom, this.particleMat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.scene.add(this.mesh);
  }

  // the line colour of project i, or the fallback while its world isn't known
  lineColor(i, fallback) {
    const w = this.list[i];
    const k = w && w.ready ? this.uniforms.uWorldStrength.value : 0;
    const base = new THREE.Color(fallback);
    return k ? base.lerp(w.line, k) : base;
  }

  // per frame: clock, fog range, and the fog colour of the stretch the camera is in
  update(dt, angle, fog, base) {
    const u = this.uniforms;
    u.uWorldTime.value = (u.uWorldTime.value + dt) % 3600;
    u.uFog.value.set(fog.near, fog.far);
    fog.color.copy(base);
    const n = this.list.length;
    if (!n) return;
    const t = (angle / (Math.PI * 2)) * n + SHIFT;
    const i = Math.round(t);
    const w = this.list[((i % n) + n) % n];
    if (!w.ready) return;
    const s = 1 - THREE.MathUtils.smoothstep(Math.abs(t - i), FULL, FADE);
    fog.color.lerp(w.fog, s * u.uWorldStrength.value);
  }
}
