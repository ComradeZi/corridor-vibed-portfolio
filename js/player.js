/* =============================================================================
   BARTON TING — playable avatar
   -----------------------------------------------------------------------------
   WASD to run and side-step, SPACE to jump (again in the air to flip), F to
   wave. On touch: swipe sideways to side-step, tap the avatar to jump.
   One diamond is hidden in every project's stretch of the corridor; collecting
   them unlocks avatars, and all of them unlock the golden finish.
   ========================================================================== */

import * as THREE from 'three';

const STORE = 'gridloop-diamonds';
const GRAVITY = 26;
const JUMP = 12;
const RUN_SPEED = 0.0062;  // radians per frame @60fps
const SIDE_SPEED = 7.5;    // units per second
const DAMP = (rate, dt) => 1 - Math.exp(-rate * dt);

// repeatable pseudo-random, so a project's diamond always hides in the same spot
function hash(text, salt) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Player {
  constructor(corridor) {
    this.c = corridor;
    this.lat = 0;
    this.latVel = 0;
    this.latTarget = null; // set by touch swipes
    this.y = 0;
    this.vy = 0;
    this.jumps = 0;
    this.flip = 0;
    this.squash = 0;
    this.fwd = 0;
    this.keys = new Set();
    this.hold = 0;         // seconds the auto-walk stays off after playing
    this.waveT = -1;
    this.gold = false;
    this.items = [];
    this.bursts = [];
    this.found = new Set();
    this.on = {};          // jump, land, wave, collect callbacks
    this._last = null;
    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    try { JSON.parse(localStorage.getItem(STORE) || '[]').forEach((id) => this.found.add(id)); } catch (_) { /* start fresh */ }

    this.group = new THREE.Group();
    corridor.scene.add(this.group);
    this.gem = new THREE.OctahedronGeometry(0.34);
    this.shell = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.62));
  }

  /* ------------------------------ input ------------------------------ */
  key(code, down) {
    if (!['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) return false;
    if (down) this.keys.add(code); else this.keys.delete(code);
    return true;
  }

  release() { this.keys.clear(); }

  _blocked() {
    const c = this.c;
    return !!(c._fly || c.externalControl || c._opening || c.idlePaused);
  }

  jump() {
    if (this._blocked() || this.jumps >= 2) return;
    this.jumps++;
    this.vy = JUMP * (this.jumps === 2 ? 0.85 : 1);
    if (this.jumps === 2) this.flip = 1;
    this.hold = Math.max(this.hold, 2);
    if (this.on.jump) this.on.jump(this.jumps);
  }

  wave() {
    if (this._blocked()) return;
    this.waveT = 0;
    this.hold = Math.max(this.hold, 3);
    if (this.on.wave) this.on.wave();
  }

  nudge(units) {
    if (this._blocked()) return;
    this.latTarget = (this.latTarget == null ? this.lat : this.latTarget) + units;
    this.latTarget = Math.max(-this.maxLat, Math.min(this.maxLat, this.latTarget));
  }

  get maxLat() { return this.c.cfg.width / 2 - 2.4; }
  get grounded() { return this.y <= 0.001 && this.vy <= 0; }
  get moving() { return Math.abs(this.fwd) > 0.12 || Math.abs(this.latVel) > 1.5; }
  get heading() { return Math.abs(this.fwd) > 0.12 ? Math.sign(this.fwd) : 0; }

  // is a screen point on the avatar?
  hit(x, y) {
    const g = this.c.char && this.c.char.group;
    if (!g || !g.visible) return false;
    const { width: W, height: H, camera } = this.c;
    const project = (up) => {
      const v = this._v.copy(g.position);
      v.y += up;
      v.project(camera);
      return { x: (v.x + 1) * W / 2, y: (1 - v.y) * H / 2 };
    };
    const feet = project(0);
    const head = project(Math.max(1.4, this.height || 4));
    const half = Math.max(26, (feet.y - head.y) * 0.28);
    return Math.abs(x - feet.x) < half && y > head.y - 14 && y < feet.y + 14;
  }

  /* ------------------------------ motion ----------------------------- */
  // runs before the corridor moves, so it can drive the corridor's velocity
  update(dt) {
    const c = this.c;
    if (this._blocked()) this.keys.clear();
    const f = Math.min(dt * 60, 3);
    const k = this.keys;
    const ahead = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const side = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    if (k.size) this.hold = 6;
    this.hold = Math.max(0, this.hold - dt);

    this.fwd += (ahead - this.fwd) * DAMP(9, dt);
    if (!ahead && Math.abs(this.fwd) < 0.02) this.fwd = 0;
    if (ahead || this.fwd) {
      c.started = true;
      if (ahead) { c.tweenTarget = null; c._scrubTarget = null; c._settlePending = false; }
      // the corridor applies friction right after this, so cancel it out
      if (c.tweenTarget == null) c.velocity = this.fwd * RUN_SPEED / Math.pow(c.cfg.friction, f);
    }

    let want = side * SIDE_SPEED;
    if (side) this.latTarget = null;
    else if (this.latTarget != null) {
      const gap = this.latTarget - this.lat;
      want = Math.max(-SIDE_SPEED * 1.4, Math.min(SIDE_SPEED * 1.4, gap * 7));
      if (Math.abs(gap) < 0.03) this.latTarget = null;
    }
    this.latVel += (want - this.latVel) * DAMP(12, dt);
    this.lat += this.latVel * dt;
    if (Math.abs(this.lat) > this.maxLat) { this.lat = Math.sign(this.lat) * this.maxLat; this.latVel = 0; }

    if (this.y > 0 || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0; this.jumps = 0; this.flip = 0; this.squash = 1;
        if (this.on.land) this.on.land();
      }
    }
    if (this.flip > 0) this.flip = Math.max(0, this.flip - dt / 0.55);
    this.squash += (0 - this.squash) * DAMP(10, dt);
    if (this.waveT >= 0) { this.waveT += dt; if (this.waveT > 1.9) this.waveT = -1; }
  }

  /* ------------------------------ avatar ----------------------------- */
  attach(model) {
    this.arm = null;
    this.fore = null;
    this.hips = null;
    model.updateWorldMatrix(true, true);
    model.traverse((o) => {
      const n = o.name.replace(/^mixamorig:?/i, '');
      if (/^Right(Upper)?Arm$|^RightWing$/i.test(n)) this.arm = o;
      else if (/^Right(Fore|Lower)Arm$|^RightWingTip$/i.test(n)) this.fore = o;
      else if (/^Hips$/i.test(n)) this.hips = o;
    });
    this.rawHeight = new THREE.Box3().setFromObject(model).max.y;
    this.setGold(this.gold);
  }

  setGold(on) {
    this.gold = on;
    const g = this.c.char && this.c.char.group;
    if (!g) return;
    g.traverse((o) => { if (o.isMesh && o.material) o.material.color.setRGB(on ? 2.1 : 1, on ? 1.35 : 1, on ? 0.32 : 1); });
  }

  // after the animation has posed the skeleton: squash, flip and wave
  pose(group) {
    this.height = (this.rawHeight || 1.2) * group.scale.y;
    const stretch = this.grounded ? -0.22 * this.squash : Math.min(0.12, Math.abs(this.vy) * 0.01);
    group.scale.y *= 1 + stretch;
    group.scale.x *= 1 - stretch * 0.5;
    group.scale.z *= 1 - stretch * 0.5;
    if (this.flip > 0) {
      const p = 1 - this.flip;
      const lift = this.height * 0.5;
      const a = p * p * (3 - 2 * p) * Math.PI * 2;
      group.rotation.set(0, group.rotation.y, 0);
      group.rotateX(a);
      // turn around the middle of the body, not the feet
      const up = this._v.set(0, 1, 0).applyQuaternion(group.quaternion).multiplyScalar(-lift);
      group.position.add(up);
      group.position.y += lift;
    } else {
      group.rotation.x = 0;
      group.rotation.z = 0;
    }
    if (this.waveT < 0) return;

    const t = this.waveT;
    const amount = THREE.MathUtils.smoothstep(t, 0, 0.25) * (1 - THREE.MathUtils.smoothstep(t, 1.6, 1.9));
    if (!this.arm) { // no arms: a happy wiggle
      group.rotateZ(Math.sin(t * 13) * 0.24 * amount);
      return;
    }
    group.updateWorldMatrix(true, true);
    const out = new THREE.Vector3().setFromMatrixPosition(this.arm.matrixWorld);
    if (this.hips) out.sub(this._v.setFromMatrixPosition(this.hips.matrixWorld));
    out.y = 0;
    out.normalize();
    const swing = Math.sin(t * 13) * 0.45;
    this._aim(this.arm, this.fore, out, 0.7, 0.7, amount);
    if (this.fore) this._aim(this.fore, this.fore.children.find((o) => o.isBone || o.isObject3D), out, swing, 1, amount);
  }

  // turn a bone so the line to its child points along (out * side, up)
  _aim(bone, child, out, side, up, amount) {
    if (!child) return;
    const from = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
    const dir = new THREE.Vector3().setFromMatrixPosition(child.matrixWorld).sub(from).normalize();
    const goal = out.clone().multiplyScalar(side);
    goal.y = up;
    goal.normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(dir, goal);
    const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn);
    const parent = bone.parent.getWorldQuaternion(this._q).invert();
    bone.quaternion.slerp(parent.multiply(world), amount);
    bone.updateWorldMatrix(false, true);
  }

  /* ----------------------------- diamonds ---------------------------- */
  buildItems() {
    this.items.forEach((it) => this._remove(it));
    this.bursts.forEach((it) => this._remove(it));
    this.bursts = [];
    const n = this.c.projects.length;
    const step = (Math.PI * 2) / Math.max(1, n);
    this.items = this.c.projects.map((p, i) => {
      const id = String(p.id || p.title || i);
      const high = hash(id, 3) > 0.5;
      return {
        id,
        theta: i * step + step * (0.16 + hash(id, 1) * 0.24),
        lat: -4.6 + hash(id, 2) * 8.4,
        y: high ? 5.9 : 1.7,
        phase: i * 1.7,
      };
    }).filter((it) => !this.found.has(it.id));
    this.items.forEach((it) => {
      const color = new THREE.Color('#ffffff').lerp(this.c.worlds.lineColor(this.c.projects.findIndex((p) => p.id === it.id), '#ffffff'), 0.35);
      const worlds = this.c.worlds;
      it.core = new THREE.Mesh(this.gem, worlds.patch(new THREE.MeshBasicMaterial({ color, transparent: true }), 'reveal'));
      it.edge = new THREE.LineSegments(this.shell, worlds.patch(new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }), 'reveal'));
      it.node = new THREE.Group();
      it.node.add(it.core, it.edge);
      this.group.add(it.node);
    });
  }

  _remove(it) {
    this.group.remove(it.node);
    it.core.material.dispose();
    it.edge.material.dispose();
  }

  get total() { return this.c.projects.length; }
  get count() { return this.c.projects.filter((p, i) => this.found.has(String(p.id || p.title || i))).length; }

  resetItems() {
    this.found.clear();
    this._save();
    this.buildItems();
  }

  _save() { try { localStorage.setItem(STORE, JSON.stringify([...this.found])); } catch (_) { /* session only */ } }

  // spin the diamonds and pick up any the avatar touched or ran through
  updateItems(dt) {
    const c = this.c;
    const time = c._time;
    const at = c.angle + c.fx.charLead;
    const prev = this._last == null ? at : this._last;
    this._last = at;
    const jumped = Math.abs(at - prev) > 0.5; // teleports don't collect
    const active = !this._blocked() && !jumped;
    const TWO_PI = Math.PI * 2;
    const reach = 1.7 / c.cfg.radius;
    const lo = Math.min(at, prev) - reach;
    const hi = Math.max(at, prev) + reach;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      const y = it.y + Math.sin(time * 2 + it.phase) * 0.18;
      it.node.position.copy(c._point(it.theta, it.lat, y));
      it.node.rotation.y = time * 1.6 + it.phase;
      if (!active) continue;
      const turns = Math.round((at - it.theta) / TWO_PI) * TWO_PI;
      const theta = it.theta + turns;
      if (theta < lo || theta > hi || Math.abs(this.lat + c.fx.charLateral - it.lat) > 1.7) continue;
      const mid = this.y + Math.min(4, this.height || 3) * 0.5;
      if (Math.abs(mid - it.y) > 2.3) continue;
      this.items.splice(i, 1);
      this.bursts.push(Object.assign(it, { t: 0 }));
      this.found.add(it.id);
      this._save();
      if (this.on.collect) this.on.collect(this.count, this.total);
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.t += dt / 0.7;
      if (b.t >= 1) { this._remove(b); this.bursts.splice(i, 1); continue; }
      const e = 1 - Math.pow(1 - b.t, 3);
      b.edge.scale.setScalar(1 + e * 5);
      b.core.scale.setScalar(Math.max(0.001, 1 - e));
      b.edge.material.opacity = 1 - b.t;
      b.node.rotation.y += dt * 9;
      b.node.position.y += dt * 2;
    }
  }
}
