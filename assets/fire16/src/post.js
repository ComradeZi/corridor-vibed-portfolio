// Picture filters ported from paper-truck.html: bokeh depth of field, mip-chain bloom, grade, vignette, grain.
// The grade runs cool here, and open space is left out of the depth of field so stars and clear edges stay crisp.
import * as THREE from 'three';

export const FILTERS = [['bloom', 'Bloom', 1], ['vignette', 'Vignette', 1], ['dof', 'Depth of field', 1], ['grade', 'Colour grade', 1], ['grain', 'Film grain', 1]];

const vertexShader = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DIST = `uniform sampler2D tDepth; uniform vec2 nf;
  float dist(vec2 p){ float z = texture2D(tDepth, p).x; return nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); }
`;
const COC = `uniform vec4 focus;
  float coc(float d){ return d > 600. ? 0. : clamp((d - focus.y) / focus.w, 0., 1.) - clamp((focus.x - d) / focus.z, 0., 1.); }
`;
const V2 = () => new THREE.Vector2();
const depthUniforms = () => ({ tDepth: null, nf: V2() });
const mat = (uniforms, fragment) => new THREE.ShaderMaterial({
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
  vertexShader, fragmentShader: 'varying vec2 v;\n' + fragment, depthTest: false, depthWrite: false, toneMapped: false,
});

const materials = () => ({
  half: mat({ t: null, ...depthUniforms(), focus: new THREE.Vector4(), px: V2() }, DIST + COC + `uniform sampler2D t; uniform vec2 px;
    void main(){
      vec3 c = vec3(0.);
      for (int i = 0; i < 4; i++) c += min(texture2D(t, v + px * vec2(i < 2 ? -.5 : .5, (i == 0 || i == 2) ? -.5 : .5)).rgb, vec3(3.));
      gl_FragColor = vec4(c * .25, coc(dist(v)));
    }`),
  dof: mat({ t: null, rad: V2(), N: 28 }, `uniform sampler2D t; uniform vec2 rad; uniform float N;
    void main(){
      vec4 c = texture2D(t, v); float cf = max(c.a, 0.), wf = .35, wn = 0.; vec3 F = c.rgb * .35, B = vec3(0.);
      for (int i = 0; i < 28; i++) {
        if (float(i) >= N) break;
        float r = sqrt((float(i) + .5) / N), q = float(i) * 2.39996;
        vec4 s = texture2D(t, v + vec2(cos(q), sin(q)) * r * rad);
        float a = clamp((min(max(s.a, 0.), cf) - r) * 5. + 1., 0., 1.) * step(.02, s.a), b = clamp((-s.a - r) * 5. + 1., 0., 1.) * step(s.a, -.02);
        F += s.rgb * a; wf += a; B += s.rgb * b; wn += b;
      }
      float A = clamp(wn / N * 1.8, 0., 1.);
      gl_FragColor = vec4(mix(F / wf, B / max(wn, .001), A), A);
    }`),
  bright: mat({ t: null, thr: 1 }, `uniform sampler2D t; uniform float thr;
    void main(){
      vec3 c = min(texture2D(t, v).rgb, vec3(4.)); float l = max(c.r, max(c.g, c.b)), k = clamp((l - thr + .15) / .3, 0., 1.);
      gl_FragColor = vec4(c * max(l - thr, k * k * .075) / max(l, .001), 1.);
    }`),
  down: mat({ t: null, px: V2() }, `uniform sampler2D t; uniform vec2 px;
    void main(){ gl_FragColor = (texture2D(t, v) * 4. + texture2D(t, v + px) + texture2D(t, v - px) + texture2D(t, v + vec2(px.x, -px.y)) + texture2D(t, v - vec2(px.x, -px.y))) / 8.; }`),
  up: mat({ t: null, tB: null, px: V2() }, `uniform sampler2D t, tB; uniform vec2 px;
    void main(){
      vec4 s = (texture2D(t, v + px) + texture2D(t, v - px) + texture2D(t, v + vec2(px.x, -px.y)) + texture2D(t, v - vec2(px.x, -px.y))) / 6.
        + (texture2D(t, v + vec2(px.x * 2., 0.)) + texture2D(t, v - vec2(px.x * 2., 0.)) + texture2D(t, v + vec2(0., px.y * 2.)) + texture2D(t, v - vec2(0., px.y * 2.))) / 12.;
      gl_FragColor = texture2D(tB, v) + s * .85;
    }`),
  out: mat({ t: null, tDof: null, tBloom: null, ...depthUniforms(), focus: new THREE.Vector4(), dof: 0, bloom: 0, grade: 0, vig: 0, grain: 0, seed: 0, asp: 1, gpx: 1, exposure: 1 }, DIST + COC + `
    uniform sampler2D t, tDof, tBloom; uniform float dof, bloom, grade, vig, grain, seed, asp, gpx, exposure;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec3 neutral(vec3 c){
      float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25 * x * x : .04;
      float p = max(c.r, max(c.g, c.b)); if (p < .76) return c;
      float n = 1. - .0576 / (p - .52); c *= n / p;
      return mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.));
    }
    void main(){
      vec3 c = texture2D(t, v).rgb;
      if (dof > 0.) { vec4 b = texture2D(tDof, v); c = mix(c, b.rgb, max(smoothstep(.06, .45, abs(coc(dist(v)))), b.a)); }
      if (bloom > 0.) c += texture2D(tBloom, v).rgb * bloom;
      c = clamp(neutral(max(c, 0.) * exposure), 0., 1.);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(.41666)) - .055, step(.0031308, c));
      if (grade > 0.) {
        float l = dot(c, vec3(.299, .587, .114)); vec3 w = mix(vec3(l), c, .94);
        w = vec3(.002, .009, .022) + w * vec3(.945, .985, .978);
        c = mix(c, mix(w, w * vec3(.965, 1., 1.03), smoothstep(.25, .95, l)), grade);
      }
      if (vig > 0.) { vec2 p = (v - .5) * vec2(mix(1., asp, .45), mix(1., 1. / asp, .2)); c *= 1. - vig * smoothstep(.2, .85, dot(p, p) * 1.7); }
      vec2 p = floor(gl_FragCoord.xy / gpx); float n = h(p + seed * 17.13) + h(p + 91.7 + seed * 7.31) - 1., l = dot(c, vec3(.299, .587, .114));
      c += n * (grain > 0. ? grain * (.35 + 2.4 * l * (1. - l)) : .003);
      gl_FragColor = vec4(c, 1.);
    }`),
});

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.on = Object.fromEntries(FILTERS.map(([k, , on]) => [k, !!on]));
    this.lite = matchMedia('(pointer: coarse)').matches;
    this.m = materials();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.tri = new THREE.Mesh(g);
    this.tri.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.tri);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.targets = [];
  }

  resize() {
    const { x: w, y: h } = this.renderer.getDrawingBufferSize(V2());
    for (const r of this.targets) { r.depthTexture?.dispose(); r.dispose(); }
    this.targets = [];
    const T = (k, o = {}) => {
      const r = new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k)), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
      this.targets.push(r);
      return r;
    };
    Object.assign(this, {
      w, h, rt: T(1, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h) }),
      half: T(2), blur: T(2),
      mip: [2, 4, 8, 16, 32].map((k) => T(k)), sum: [2, 4, 8, 16].map((k) => T(k)),
    });
  }

  pass(m, to, u) {
    for (const k in u) { const x = m.uniforms[k]; if (x.value?.isVector2 || x.value?.isVector4) x.value.copy(u[k]); else x.value = u[k]; }
    this.tri.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  // `focus`: nearest sharp distance, farthest sharp distance, near falloff, far falloff.
  render(scene, camera, t, focus) {
    const { m, on, rt, mip, sum, renderer } = this;
    const px = (r, k = 1) => new THREE.Vector2(k / r.width, k / r.height);
    const lens = { tDepth: rt.depthTexture, nf: new THREE.Vector2(camera.near, camera.far) };
    const src = rt.texture;
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    if (on.dof) {
      this.pass(m.half, this.half, { t: src, ...lens, focus, px: px(rt) });
      const r = this.h * 0.0085;
      this.pass(m.dof, this.blur, { t: this.half.texture, rad: new THREE.Vector2(r / this.w, r / this.h), N: this.lite ? 12 : 28 });
    }
    if (on.bloom) {
      this.pass(m.bright, mip[0], { t: src, thr: 0.95 });
      for (let i = 1; i < 5; i++) this.pass(m.down, mip[i], { t: mip[i - 1].texture, px: px(mip[i - 1]) });
      for (let i = 3; i >= 0; i--) {
        const from = i === 3 ? mip[4] : sum[i + 1];
        this.pass(m.up, sum[i], { t: from.texture, tB: mip[i].texture, px: px(from, 0.75) });
      }
    }
    this.pass(m.out, null, {
      t: src, tDof: this.blur.texture, tBloom: sum[0].texture, ...lens, focus,
      dof: +on.dof, bloom: on.bloom ? 0.42 : 0, grade: +on.grade, vig: on.vignette ? 0.27 : 0, grain: on.grain ? 0.022 : 0,
      seed: Math.floor(t * 18) % 97, asp: camera.aspect, gpx: Math.max(1, Math.round(renderer.getPixelRatio())), exposure: renderer.toneMappingExposure,
    });
  }
}
