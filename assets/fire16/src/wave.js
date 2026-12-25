// The song's waveform, a thin ribbon of light strung between the headphones' ear pads. It is brighter than white, so the bloom picks it up.
import * as THREE from 'three';
import { clamp, smooth } from './util.js';

const N = 220, SAMPLES = 880, TALL = 4.2;

export class Wave {
  constructor(phones) {
    const side = new Float32Array(N * 4), index = [];
    for (let i = 0; i < N; i++) {
      side.set([-1, i / (N - 1), 1, i / (N - 1)], i * 4);
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    const g = new THREE.BufferGeometry(), moving = () => new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.points = moving());
    g.setAttribute('along', this.along = moving());
    g.setAttribute('side', new THREE.BufferAttribute(side, 2));
    g.setIndex(index);
    // The ribbon always turns its flat side to the camera, and never gets thinner than a couple of pixels.
    // It leaves its depth behind, so it blurs along with the headphones when they drift up to the lens.
    this.line = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, uniforms: { power: { value: 1 }, fade: { value: 0 }, px: { value: 0 } },
      vertexShader: `attribute vec3 along; attribute vec2 side; uniform float px; varying vec2 s;
        void main(){ s = side; vec4 p = modelViewMatrix * vec4(position, 1.);
          p.xyz += normalize(cross((modelViewMatrix * vec4(along, 0.)).xyz, p.xyz)) * side.x * max(.075, -p.z * px * 1.3);
          gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 s; uniform float power, fade;
        void main(){ float a = (1. - smoothstep(.35, 1., abs(s.x))) * smoothstep(0., .03, s.y) * (1. - smoothstep(.97, 1., s.y)) * fade;
          if (a < .02) discard;
          gl_FragColor = vec4(vec3(.42, .86, 1.) * power, a); }`,
    }));
    this.line.frustumCulled = false;
    this.line.visible = false;
    [this.right, this.left] = phones.pads;
    phones.group.add(this.line);
    this.shape = new Float32Array(N);
    this.data = new Float32Array(2048);
    this.level = this.loud = 0;
  }

  // `sound.read(data)` fills in the latest samples and says whether the song is playing.
  update(dt, sound, camera, calm) {
    const { shape, data, points, along, line, left, right } = this, on = !!sound?.read(data);
    this.level += ((on ? 1 : 0) - this.level) * (1 - Math.exp(-dt * (on ? 3 : 7)));
    line.visible = this.level > 0.004;
    if (!line.visible) return;

    // Start each frame on the strongest upward crossing, so the wave holds still enough to read.
    let from = 0, best = 0, sum = 0;
    if (on) {
      for (let i = 1; i < data.length - SAMPLES; i++) {
        if (data[i - 1] >= 0 || data[i] < 0) continue;
        let rise = 0;
        for (let k = 0; k < 48; k++) rise += data[i + k];
        if (rise > best) { best = rise; from = i; }
      }
      for (let i = 0; i < SAMPLES; i++) sum += data[from + i] ** 2;
    }
    this.loud += (Math.sqrt(sum / SAMPLES) - this.loud) * (1 - Math.exp(-dt * 9));

    const ease = 1 - Math.exp(-dt * (calm ? 6 : 24)), step = SAMPLES / N;
    for (let i = 0; i < N; i++) {
      let v = 0;
      if (on) {
        const a = from + Math.floor(i * step), b = Math.min(data.length, a + 7);
        for (let k = a; k < b; k++) v += data[k];
        v /= b - a;
      }
      shape[i] += (v - shape[i]) * ease;
    }
    const tall = TALL * (calm ? 0.4 : 1), dx = (right.x - left.x) / (N - 1), dy = (right.y - left.y) / (N - 1), dz = (right.z - left.z) / (N - 1);
    const y = (i) => { const u = i / (N - 1); return clamp(shape[i], -1, 1) * tall * smooth(0, 0.22, u) * (1 - smooth(0.78, 1, u)); };
    for (let i = 0; i < N; i++) {
      const a = Math.max(i - 1, 0), b = Math.min(i + 1, N - 1), rise = (y(b) - y(a)) / (b - a), h = y(i);
      for (const k of [i * 2, i * 2 + 1]) {
        points.setXYZ(k, left.x + dx * i, left.y + dy * i + h, left.z + dz * i);
        along.setXYZ(k, dx, dy + rise, dz);
      }
    }
    points.needsUpdate = along.needsUpdate = true;
    const u = line.material.uniforms;
    u.fade.value = this.level;
    u.power.value = 1.25 + 1.6 * this.loud;
    u.px.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
  }
}
