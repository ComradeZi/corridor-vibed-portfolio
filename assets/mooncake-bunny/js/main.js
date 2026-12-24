import * as THREE from "three";
import { loadArt } from "./art.js";
import { makeCakes } from "./mooncake.js";
import { makeRabbit } from "./rabbit.js";
import { makeChoices, makePost, filterPanel } from "./filters.js";
import { makeStage, makeKnife } from "./stage.js";
import { story, crumb, CRUMBS, LENGTH } from "./story.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage"), playButton = $("play"), restartButton = $("restart");

async function start() {
  const small = Math.min(innerWidth, innerHeight) < 560;
  const renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 1200);
  const art = await loadArt();
  const cakes = makeCakes(art);
  const set = makeStage(scene, art, cakes, small);
  const rabbit = makeRabbit();
  const knife = makeKnife();
  cakes.main.matrixAutoUpdate = false;
  scene.add(rabbit.root, cakes.main, cakes.piece, knife);

  const crumbs = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0xc9782a, roughness: 0.8, flatShading: true }), CRUMBS);
  crumbs.castShadow = true;
  crumbs.frustumCulled = false;
  scene.add(crumbs);

  const choices = makeChoices();
  const post = makePost(renderer, scene, camera, choices);
  filterPanel(choices, $("filters"), $("filter-button"));

  function resize() {
    const ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();

  const asked = parseFloat(new URLSearchParams(location.search).get("t"));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = Number.isFinite(asked) ? asked % LENGTH : calm ? 27.9 : 0;
  let playing = !calm;

  /* drag to look around; the view drifts back when let go */
  const turn = { x: 0, y: 0 };
  let grab = null;
  stage.addEventListener("pointerdown", (e) => {
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: turn.x, ty: turn.y };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (grab?.id !== e.pointerId) return;
    turn.x = THREE.MathUtils.clamp(grab.tx - (e.clientX - grab.x) * 0.004, -1.1, 1.1);
    turn.y = THREE.MathUtils.clamp(grab.ty + (e.clientY - grab.y) * 0.003, -0.35, 0.6);
  });
  for (const type of ["pointerup", "pointercancel"]) stage.addEventListener(type, () => { grab = null; });

  const from = new THREE.Vector3(), to = new THREE.Vector3(), arm = new THREE.Spherical();
  const spot = new THREE.Vector3(), matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), euler = new THREE.Euler(), size = new THREE.Vector3();

  // Keeps the rabbit and the cake sharp; everything sharpens when the rabbit looks up at the moon.
  const focus = new THREE.Vector4();
  function focusAt(t) {
    camera.updateMatrixWorld();
    const depth = (x, y, z) => -spot.set(x, y, z).applyMatrix4(camera.matrixWorldInverse).z;
    const p = rabbit.root.position, a = depth(p.x, p.y + 2.5, p.z), b = depth(1.2, 1, 0);
    const moon = THREE.MathUtils.smoothstep(t, 34.4, 36.9);
    return focus.set(Math.min(a, b) - 3.4, Math.max(a, b) + 3.4, 8, 20 * Math.pow(5000, moon));
  }

  function draw() {
    const now = choices.worldTime(time), s = story(now), view = now === time ? s : story(time);
    rabbit.pose(s.rabbit);
    cakes.main.matrix.copy(s.cake);
    cakes.piece.position.copy(s.piece.position);
    cakes.piece.quaternion.copy(s.piece.quaternion);
    cakes.piece.scale.copy(s.piece.scale);
    cakes.piece.visible = s.piece.visible;
    cakes.showBites(s.piece.bites);
    knife.position.copy(s.knife.position);
    knife.quaternion.copy(s.knife.quaternion);
    for (let i = 0; i < CRUMBS; i++) {
      const k = crumb(i, now, spot);
      crumbs.setMatrixAt(i, matrix.compose(spot, spin.setFromEuler(euler.set(i * 1.7, i * 2.3, i)), size.setScalar(k)));
    }
    crumbs.instanceMatrix.needsUpdate = true;
    set.update(now, renderer.getPixelRatio());

    from.set(...view.camera.from);
    to.set(...view.camera.to);
    arm.setFromVector3(from.sub(to));
    arm.radius *= Math.max(1, Math.min(1.9, 1.3 / camera.aspect));   // step back on tall screens
    arm.theta += turn.x;
    arm.phi = THREE.MathUtils.clamp(arm.phi - turn.y, 0.35, 1.6);
    camera.position.setFromSpherical(arm).add(to);
    camera.lookAt(to);
    renderer.toneMappingExposure = 1.15 * view.light;
    post.draw(time, focusAt(time), view.light);
  }

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const step = Math.min(clock.getDelta(), 0.1);
    post.watchSpeed(step);
    if (playing) time = (time + step) % LENGTH;
    if (!grab) {
      const ease = Math.exp(-step * 1.6);
      turn.x *= ease; turn.y *= ease;
    }
    draw();
  });

  function setPlaying(on) {
    playing = on;
    playButton.setAttribute("aria-label", on ? "Pause" : "Play");
    playButton.classList.toggle("paused", !on);
  }
  const restart = () => { time = 0; setPlaying(true); };
  setPlaying(playing);
  playButton.onclick = () => setPlaying(!playing);
  restartButton.onclick = restart;
  addEventListener("keydown", (e) => {
    if (e.target.closest?.("button, input") || e.ctrlKey || e.metaKey) return;
    if (e.code === "Space") { e.preventDefault(); setPlaying(!playing); }
    if (e.key === "r") restart();
  });
  $("controls").hidden = false;
}

start().catch((error) => {
  console.error(error);
  $("problem").textContent = "The animation could not start. It needs a browser with WebGL 2 and hardware acceleration turned on.";
  $("problem").hidden = false;
});
