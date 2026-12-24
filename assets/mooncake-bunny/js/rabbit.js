import * as THREE from "three";
import { BONES, POINTS, WEIGHTS, FACES } from "./rabbit-shape.js";

const numbers = (text) => text.trim().split(/[\s,]+/).map(Number);

export function makeRabbit() {
  const points = numbers(POINTS);
  const weights = WEIGHTS.split("|").map((w) => w.trim().split(" ").map((p) => p.split(":").map(Number)));

  const geometry = new THREE.BufferGeometry();
  const position = [], skinIndex = [], skinWeight = [];
  let start = 0;
  Object.values(FACES).forEach((text, material) => {
    const faces = numbers(text);
    for (const i of faces) {
      position.push(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);
      for (let k = 0; k < 4; k++) {
        skinIndex.push(weights[i][k]?.[0] ?? 0);
        skinWeight.push(weights[i][k]?.[1] ?? 0);
      }
    }
    geometry.addGroup(start, faces.length, material);
    start += faces.length;
  });
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.computeVertexNormals();

  const fur = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
  const eyes = new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.6, flatShading: true });
  const mouth = new THREE.MeshStandardMaterial({ color: 0x4d4652, roughness: 0.9, flatShading: true });
  const mesh = new THREE.SkinnedMesh(geometry, [fur, eyes, mouth]);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // Every bone rests unrotated, so x is always a nod, y a turn and z a tilt.
  const bones = {}, pivots = {}, list = [];
  for (const [name, parent, pivot] of BONES) {
    const bone = new THREE.Bone();
    const from = parent ? pivots[parent] : [0, 0, 0];
    bone.position.set(pivot[0] - from[0], pivot[1] - from[1], pivot[2] - from[2]);
    bone.userData.rest = bone.position.clone();
    (parent ? bones[parent] : mesh).add(bone);
    bones[name] = bone;
    pivots[name] = pivot;
    list.push(bone);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list));

  const root = new THREE.Group();
  root.add(mesh);
  const furColor = fur.color.clone(), eyeColor = eyes.color.clone();

  function pose(p) {
    root.position.set(p.x, p.y, p.z);
    root.rotation.set(0, p.turn, 0);
    mesh.position.y = p.pitch ? 0.9 * (1 - Math.cos(p.pitch)) : 0;
    mesh.rotation.x = p.pitch;
    const wide = 1 / Math.sqrt(p.squash);
    mesh.scale.set(wide, p.squash, wide);

    const { body, head, nose, earL, earR, earTipL, earTipR, tail, legL, legR, footL, footR, pawL, pawR } = bones;
    body.position.y = body.userData.rest.y - p.crouch;
    body.rotation.set(p.lean, 0, p.sway);
    head.rotation.set(p.nod - p.lean * 0.6, p.look, p.tilt, "YXZ");
    nose.position.y = nose.userData.rest.y + p.sniff * 0.035;
    nose.position.z = nose.userData.rest.z + p.sniff * 0.02;
    earL.rotation.set(p.earL, 0, -p.earOut);
    earR.rotation.set(p.earR, 0, p.earOut);
    earTipL.rotation.x = p.earL * 0.9;
    earTipR.rotation.x = p.earR * 0.9 + p.earFlop;
    tail.rotation.y = p.tail;
    legL.rotation.x = legR.rotation.x = p.kick;
    footL.rotation.x = footR.rotation.x = p.kick * 0.5;
    for (const paw of [pawL, pawR]) {
      const side = paw === pawL ? -1 : 1;
      paw.position.copy(paw.userData.rest);
      paw.position.x += side * p.hold * -0.18;
      paw.position.y += p.hold * (0.12 + p.pawUp);
      paw.position.z += p.hold * 0.42;
      paw.rotation.x = -p.hold * 0.25;
    }
    eyes.color.lerpColors(eyeColor, furColor, p.blink);
  }

  return { root, mesh, bones, pose };
}
