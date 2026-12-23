/* Draws the mirror room by following each ray from mirror to mirror.
   WebGPU where the browser has it, otherwise the same picture in WebGL 2.

   The room is a cube centred on 0,0,0. The wall at +Z and the floor show the video,
   the other four sides are mirrors. A ray inside a cube always leaves through the
   nearest far side, so one small sum finds the hit instead of testing six walls.

   Both shaders read the same ten vec4 values:
   0 camera xyz, lens          1 right xyz, aspect        2 up xyz, half room size
   3 forward xyz, reflections  4 reflectivity, ambient, orb on, wireframe on
   5 background rgb, see-through walls                    6 tint, brightness, width, height
   7 wall flip x, y            8 floor flip x, y          9 size of one pixel at 1 m   */

export const VALUES = 40;

const WGSL = /* wgsl */ `
@group(0) @binding(0) var<uniform> v: array<vec4f, 10>;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var wallT: texture_2d<f32>;
@group(0) @binding(3) var floorT: texture_2d<f32>;
const ORB = vec3f(0., .55, 0.);
const GLOW = vec3f(3.2, 2.72, 1.92);

@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0., 1.);
}
fn edge(ro: vec3f, rd: vec3f, a: vec3f, axis: vec3f, s: f32) -> f32 { // from the ray to one edge of the cube
  let r = ro - a; let k = dot(rd, axis); let den = max(1. - k * k, 1e-6);
  let along = clamp((dot(r, axis) - k * dot(r, rd)) / den, -s, s);
  let t = max(dot(a + axis * along - ro, rd), 0.);
  return length(ro + rd * t - a - axis * along);
}
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let s = v[2].w;
  let q = vec2f(at.x / v[6].z * 2. - 1., 1. - at.y / v[6].w * 2.) * v[0].w;
  let first = normalize(v[3].xyz + q.x * v[1].w * v[1].xyz + q.y * v[2].xyz);
  var ro = v[0].xyz; var rd = first;
  var through = vec3f(1.); var col = vec3f(0.); var far = 0.;
  let tint = vec3f(1. - .14 * v[6].x, 1. - .07 * v[6].x, 1.);
  let count = i32(v[3].w);
  for (var i = 0; i < count; i++) {
    let d = select(rd, vec3f(1e-6), abs(rd) < vec3f(1e-6));
    let a = (-s - ro) / d; let b = (s - ro) / d;
    let lo = min(a, b); let hi = max(a, b);
    let tn = max(max(lo.x, lo.y), lo.z); let tf = min(min(hi.x, hi.y), hi.z);
    let outside = v[5].w < .5 && tn > 0.;
    let t = select(tf, tn, outside);
    let hit = tn < tf && tf > 0.;
    if (v[4].z > .5) {
      let o = ro - ORB; let k = dot(o, rd); let h = k * k - dot(o, o) + .0081;
      let st = -k - sqrt(max(h, 0.));
      if (h > 0. && st > 0. && (!hit || st < t)) { col += through * GLOW; break; }
    }
    if (!hit) {
      var sky = mix(v[5].rgb, vec3f(.05, .07, .12), clamp(rd.y * .5 + .5, 0., 1.));
      if (v[4].z > .5) { let o = ORB - ro; let k = dot(o, rd); let d2 = dot(o, o) - k * k; if (k > 0. && d2 < 1.) { sky += GLOW * exp(-d2 * 9.) * .55; } }
      col += through * sky; break;
    }
    let e = select(hi, lo, outside);
    let ax = select(select(vec3f(0., 0., 1.), vec3f(0., 1., 0.), e.y == t), vec3f(1., 0., 0.), e.x == t);
    let n = -sign(d) * ax;
    let p = ro + rd * t;
    far += t;
    let wall = ax.z > .5 && p.z > 0.; let ground = ax.y > .5 && p.y < 0.;
    let screen = wall || ground;
    var albedo = .18;
    if (screen) {
      albedo = .3;
      var uv = vec2f(.5 - p.x / (2. * s), .5 - select(p.z, p.y, wall) / (2. * s));
      let flip = select(v[8].xy, v[7].xy, wall);
      uv = mix(uv, 1. - uv, flip);
      uv.y = (uv.y + select(1., 0., wall)) * .5;
      let grain = far * v[9].x / (2. * s) / sqrt(max(abs(dot(n, rd)), .04)); // how much picture one pixel covers
      let wl = max(log2(grain * f32(textureDimensions(wallT).x)) - .35, 0.);
      let fl = max(log2(grain * f32(textureDimensions(floorT).x)) - .35, 0.);
      col += through * v[6].y * select(textureSampleLevel(floorT, smp, uv, fl).rgb, textureSampleLevel(wallT, smp, uv, wl).rgb, wall);
    }
    var lit = vec3f(v[4].y * albedo);
    if (v[4].z > .5) {
      let l = ORB - p; let d2 = dot(l, l); let ld = l / sqrt(d2);
      let fade = 1. / (1. + .3 * d2);
      let shine = pow(max(dot(n, normalize(ld - rd)), 0.), 64.) * select(.7, .3, screen);
      lit += GLOW * .55 * fade * (albedo * max(dot(n, ld), 0.) + shine);
    }
    col += through * lit;
    if (screen) { break; }
    through *= v[4].x * tint;
    rd = reflect(rd, n);
    ro = p + n * .0005;
    if (i == count - 1) { col += through * vec3f(.004, .005, .008); }
  }
  if (v[4].w > .5) {
    var w = 1e9;
    for (var i = 0; i < 4; i++) {
      let x = select(-s, s, (i & 1) == 1); let y = select(-s, s, i > 1);
      w = min(w, min(edge(v[0].xyz, first, vec3f(0., x, y), vec3f(1., 0., 0.), s), min(edge(v[0].xyz, first, vec3f(x, 0., y), vec3f(0., 1., 0.), s), edge(v[0].xyz, first, vec3f(x, y, 0.), vec3f(0., 0., 1.), s))));
    }
    col = mix(col, vec3f(.25, .9, 1.), (1. - smoothstep(.007, .014, w)) * .92);
  }
  return vec4f(col, 1.);
}`;

const GLSL = `#version 300 es
precision highp float; precision highp int;
uniform vec4 v[10]; uniform sampler2D wallT, floorT; out vec4 color;
const vec3 ORB = vec3(0., .55, 0.), GLOW = vec3(3.2, 2.72, 1.92);
float edge(vec3 ro, vec3 rd, vec3 a, vec3 axis, float s) {
  vec3 r = ro - a; float k = dot(rd, axis), along = clamp((dot(r, axis) - k * dot(r, rd)) / max(1. - k * k, 1e-6), -s, s);
  float t = max(dot(a + axis * along - ro, rd), 0.);
  return length(ro + rd * t - a - axis * along);
}
void main() {
  float s = v[2].w;
  vec2 q = vec2(gl_FragCoord.x / v[6].z * 2. - 1., gl_FragCoord.y / v[6].w * 2. - 1.) * v[0].w;
  vec3 first = normalize(v[3].xyz + q.x * v[1].w * v[1].xyz + q.y * v[2].xyz), ro = v[0].xyz, rd = first, through = vec3(1.), col = vec3(0.);
  vec3 tint = vec3(1. - .14 * v[6].x, 1. - .07 * v[6].x, 1.);
  float far = 0.; int count = int(v[3].w);
  for (int i = 0; i < count; i++) {
    vec3 d = mix(rd, vec3(1e-6), lessThan(abs(rd), vec3(1e-6))), a = (-s - ro) / d, b = (s - ro) / d, lo = min(a, b), hi = max(a, b);
    float tn = max(max(lo.x, lo.y), lo.z), tf = min(min(hi.x, hi.y), hi.z);
    bool outside = v[5].w < .5 && tn > 0., hit = tn < tf && tf > 0.;
    float t = outside ? tn : tf;
    if (v[4].z > .5) {
      vec3 o = ro - ORB; float k = dot(o, rd), h = k * k - dot(o, o) + .0081, st = -k - sqrt(max(h, 0.));
      if (h > 0. && st > 0. && (!hit || st < t)) { col += through * GLOW; break; }
    }
    if (!hit) {
      vec3 sky = mix(v[5].rgb, vec3(.05, .07, .12), clamp(rd.y * .5 + .5, 0., 1.));
      if (v[4].z > .5) { vec3 o = ORB - ro; float k = dot(o, rd), d2 = dot(o, o) - k * k; if (k > 0. && d2 < 1.) sky += GLOW * exp(-d2 * 9.) * .55; }
      col += through * sky; break;
    }
    vec3 e = outside ? lo : hi, ax = e.x == t ? vec3(1., 0., 0.) : e.y == t ? vec3(0., 1., 0.) : vec3(0., 0., 1.), n = -sign(d) * ax, p = ro + rd * t;
    far += t;
    bool wall = ax.z > .5 && p.z > 0., ground = ax.y > .5 && p.y < 0., lcd = wall || ground;
    float albedo = .18;
    if (lcd) {
      albedo = .3;
      vec2 uv = vec2(.5 - p.x / (2. * s), .5 - (wall ? p.y : p.z) / (2. * s));
      uv = mix(uv, 1. - uv, wall ? v[7].xy : v[8].xy);
      uv.y = (uv.y + (wall ? 0. : 1.)) * .5;
      float grain = far * v[9].x / (2. * s) / sqrt(max(abs(dot(n, rd)), .04));
      col += through * v[6].y * (wall ? textureLod(wallT, uv, max(log2(grain * float(textureSize(wallT, 0).x)) - .35, 0.)).rgb : textureLod(floorT, uv, max(log2(grain * float(textureSize(floorT, 0).x)) - .35, 0.)).rgb);
    }
    vec3 lit = vec3(v[4].y * albedo);
    if (v[4].z > .5) {
      vec3 l = ORB - p; float d2 = dot(l, l); vec3 ld = l / sqrt(d2);
      lit += GLOW * .55 / (1. + .3 * d2) * (albedo * max(dot(n, ld), 0.) + pow(max(dot(n, normalize(ld - rd)), 0.), 64.) * (lcd ? .3 : .7));
    }
    col += through * lit;
    if (lcd) break;
    through *= v[4].x * tint;
    rd = reflect(rd, n);
    ro = p + n * .0005;
    if (i == count - 1) col += through * vec3(.004, .005, .008);
  }
  if (v[4].w > .5) {
    float w = 1e9;
    for (int i = 0; i < 4; i++) {
      float x = (i & 1) == 1 ? s : -s, y = i > 1 ? s : -s;
      w = min(w, min(edge(v[0].xyz, first, vec3(0., x, y), vec3(1., 0., 0.), s), min(edge(v[0].xyz, first, vec3(x, 0., y), vec3(0., 1., 0.), s), edge(v[0].xyz, first, vec3(x, y, 0.), vec3(0., 0., 1.), s))));
    }
    col = mix(col, vec3(.25, .9, 1.), (1. - smoothstep(.007, .014, w)) * .92);
  }
  color = vec4(col, 1.);
}`;

const SHRINK = /* wgsl */ `
@group(0) @binding(0) var smp: sampler;
@group(0) @binding(1) var t: texture_2d<f32>;
struct V { @builtin(position) p: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let c = vec2f(f32(i & 1u) * 2., f32(i >> 1u) * 2.);
  return V(vec4f(c.x * 2. - 1., 1. - c.y * 2., 0., 1.), c);
}
@fragment fn fs(f: V) -> @location(0) vec4f { return textureSample(t, smp, f.uv); }`;

const levels = (w, h) => 1 + Math.floor(Math.log2(Math.max(w, h)));

async function webgpu(canvas, onLost) {
  const adapter = navigator.gpu && (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }));
  if (!adapter) return null;
  const device = await adapter.requestDevice(), format = navigator.gpu.getPreferredCanvasFormat();
  const build = async (code, target) => {
    const module = device.createShaderModule({ code });
    return device.createRenderPipelineAsync({ layout: 'auto', vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format: target }] } });
  };
  const [room, shrink] = await Promise.all([build(WGSL, format), build(SHRINK, 'rgba8unorm')]); // checked before the canvas is claimed
  const context = canvas.getContext('webgpu');
  if (!context) return null;
  context.configure({ device, format, alphaMode: 'opaque' });
  device.lost.then((i) => { if (i.reason !== 'destroyed') onLost(); });
  const smp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
  const values = device.createBuffer({ size: VALUES * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  let binds = [], spare = null;
  const texture = (w, h) => {
    const t = device.createTexture({ size: [w, h], format: 'rgba8unorm', mipLevelCount: levels(w, h), usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    const steps = [];
    for (let i = 1; i < t.mipLevelCount; i++) steps.push([t.createView({ baseMipLevel: i, mipLevelCount: 1 }), device.createBindGroup({ layout: shrink.getBindGroupLayout(0), entries: [{ binding: 0, resource: smp }, { binding: 1, resource: t.createView({ baseMipLevel: i - 1, mipLevelCount: 1 }) }] })]);
    return { t, w, h, steps };
  };
  const slots = [texture(2, 4), texture(2, 4)];
  const pass = (enc, view, pipe, bind) => { const p = enc.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] }); p.setPipeline(pipe); p.setBindGroup(0, bind); p.draw(3); p.end(); };
  const group = (a, b) => device.createBindGroup({ layout: room.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: values } }, { binding: 1, resource: smp }, { binding: 2, resource: slots[a].t.createView() }, { binding: 3, resource: slots[b].t.createView() }] });
  return {
    name: 'WebGPU', limit: device.limits.maxTextureDimension2D,
    picture(i, video, w, h) {
      if (slots[i].w !== w || slots[i].h !== h) { slots[i].t.destroy(); slots[i] = texture(w, h); binds = []; }
      const s = slots[i];
      let source = video;
      if (spare) { spare.width = w; spare.height = h; spare.getContext('2d').drawImage(video, 0, 0); source = spare; }
      try { device.queue.copyExternalImageToTexture({ source }, { texture: s.t }, [w, h]); } catch (e) { // some browsers only take a canvas here
        if (spare || e.name === 'SecurityError') throw e;
        spare = document.createElement('canvas');
        return this.picture(i, video, w, h);
      }
      const enc = device.createCommandEncoder();
      s.steps.forEach(([view, bind]) => pass(enc, view, shrink, bind));
      device.queue.submit([enc.finish()]);
    },
    draw(data, floor) {
      device.queue.writeBuffer(values, 0, data);
      binds[floor] = binds[floor] || group(0, floor);
      const enc = device.createCommandEncoder();
      pass(enc, context.getCurrentTexture().createView(), room, binds[floor]);
      device.queue.submit([enc.finish()]);
    },
    done: () => device.queue.onSubmittedWorkDone(),
  };
}

function webgl(canvas, onLost) {
  const g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!g) return null;
  const prog = g.createProgram();
  for (const [type, code] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(float((gl_VertexID&1)*4-1),float((gl_VertexID>>1)*4-1),0.,1.);}'], [g.FRAGMENT_SHADER, GLSL]]) { const s = g.createShader(type); g.shaderSource(s, code); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) || 'shader'); g.attachShader(prog, s); }
  g.linkProgram(prog);
  g.useProgram(prog);
  const at = g.getUniformLocation(prog, 'v'), floorAt = g.getUniformLocation(prog, 'floorT');
  g.uniform1i(g.getUniformLocation(prog, 'wallT'), 0);
  const slots = [0, 1].map((i) => {
    const t = g.createTexture();
    g.activeTexture(g.TEXTURE0 + i);
    g.bindTexture(g.TEXTURE_2D, t);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    return t;
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost(); });
  return {
    name: 'WebGL', limit: g.getParameter(g.MAX_TEXTURE_SIZE),
    picture(i, video) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, slots[i]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, video); g.generateMipmap(g.TEXTURE_2D); },
    draw(data, floor) { g.viewport(0, 0, canvas.width, canvas.height); g.uniform4fv(at, data); g.uniform1i(floorAt, floor); g.drawArrays(g.TRIANGLES, 0, 3); },
    done: async () => g.finish(),
  };
}

export async function createRenderer(stage, onLost, plain) {
  const canvas = () => { const c = document.createElement('canvas'); stage.replaceChildren(c); return c; };
  let r = null, c = canvas();
  if (!plain) try { r = await webgpu(c, onLost); } catch (e) { console.warn('WebGPU did not start, using WebGL', e); }
  if (!r) { c = canvas(); r = webgl(c, onLost); }
  if (r) r.canvas = c;
  return r;
}
