// THE TORCH IN THE HAND, AS YOU SEE IT. Seb, 2026-11-15: the corner inset was
// small, off to the side, flat (an orthographic view of the combat torch), and
// neither our hand nor our torch. A torch is carried close, and its perspective,
// scale and light have to agree with the room.
//
// So this is the recorder rig's sibling (render/recorder-rig.js), not the corner
// view's: the whole frame, the world's own lens (tanHalfFov), our recordist hand
// and sleeve, and the actual kit torch from the van at its physical size. The
// pose comes from game/torch-hands.js handheldTorchPose, the same call that
// places the world's beam, so the light leaves the lens drawn here.
//
// Light: the room's, with the world's formulas (render/torch-hand-light.js),
// converted to three.js units. Three's punctual and ambient lights reach a
// diffuse surface as albedo/pi * E; the world shades base * E, so every
// irradiance goes in multiplied by pi. Print: the overlay print acquires the
// way the world's meshes do and takes this frame's capture exposure and
// black/white points (pixel-mesh/transparent.js `world`).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../platform/paths.js';
import { uiDraw } from './ui.js';
import { recorderElbow } from './recorder-arm.js';
import { createBattleHandRig, loadRecordistHandTemplate } from './battle-hand-rig.js';
import { createRecordistHandMaterial, addRecordistForearm, shapeRecordistForearm } from './battle-hands.js';
import { HANDLE_GRIPS } from './battle-hand-grips.js';
import { createTransparentPixelMesh } from './pixel-mesh/transparent.js';
import { HANDHELD_TORCH_MODELS, TORCH_MODEL_SCALE, torchModelToGrip } from '../game/torch-hands.js';
import { FLASHLIGHT_HOUSING_COLORS } from '../game/field-kit.js';
import { OUTDOOR_SKY } from './torch-hand-light.js';

const PI = Math.PI, LAMP_SLOTS = 4;
const GRIP_RADIUS = .023;
const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];
let rig = null, request = null, failed = null;
const models = new Map();
let last = { rendered: false, reason: 'idle' };

function mountRig(template) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true, antialias: false });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(85, 16 / 9, .02, 4);
  const ambient = new THREE.AmbientLight('#ffffff', 0);
  const sky = new THREE.HemisphereLight('#ffffff', '#ffffff', 0);
  const lamps = Array.from({ length: LAMP_SLOTS }, (_, i) => {
    const light = new THREE.DirectionalLight('#ffffff', 0);
    if (i === 0) {
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      Object.assign(light.shadow.camera, { left: -.22, right: .22, top: .22, bottom: -.22, near: .05, far: 1.6 });
      light.shadow.bias = -.0002; light.shadow.normalBias = .0006; light.shadow.radius = 3;
    }
    scene.add(light, light.target);
    return light;
  });
  const bounce = new THREE.DirectionalLight('#ffffff', 0);
  scene.add(ambient, sky, bounce, bounce.target);
  const grip = new THREE.Group(); grip.name = 'torch grip frame';
  scene.add(grip);
  const skin = createRecordistHandMaterial(THREE);
  const armSkin = createRecordistHandMaterial(THREE, { anatomy: false, uniforms: skin.userData.handUniforms });
  const hand = createBattleHandRig(template, { side: 'right', material: skin });
  const arm = addRecordistForearm(THREE, hand, armSkin);
  grip.add(hand.root);
  hand.root.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  const dither = createTransparentPixelMesh(THREE, renderer, { assetUrl, profile: 'explore' });
  return { renderer, scene, camera, ambient, sky, lamps, bounce, grip, hand, arm, skin, armSkin, dither,
    model: null, gripRadius: null, gripKey: null };
}

function prepareModel(asset, id) {
  const holder = new THREE.Group(); holder.name = `torch ${id}`;
  holder.add(asset.scene);
  holder.scale.setScalar(TORCH_MODEL_SCALE);
  holder.position.set(...torchModelToGrip([0, 0, 0]));
  const parts = { housing: [], lens: [], emitter: [], reflector: [] };
  holder.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = part.receiveShadow = true;
    const name = part.material?.name || '';
    if (name === 'flashlight-housing') { part.material = part.material.clone(); parts.housing.push(part.material); }
    else if (name === 'flashlight-lens') {
      // Glass you see the lit emitter through. Transmission would need a second
      // opaque pass for one small disc; a thin transparent face reads the same.
      part.material = new THREE.MeshStandardMaterial({ name, color: '#d8e2d6', roughness: .08, metalness: 0,
        transparent: true, opacity: .32, depthWrite: false, emissive: '#000000' });
      part.castShadow = false; parts.lens.push(part.material);
    } else if (name === 'flashlight-emitter') { part.material = part.material.clone(); parts.emitter.push(part.material); }
    else if (name === 'flashlight-reflector') { part.material = part.material.clone(); parts.reflector.push(part.material); }
  });
  return { id, holder, parts, housing: null };
}

function loadModel(id) {
  if (models.has(id)) return models.get(id);
  const spec = HANDHELD_TORCH_MODELS[id];
  if (!spec) return Promise.resolve(null);
  const pending = new GLTFLoader().loadAsync(assetUrl(`assets/items/${spec.model}.glb`))
    .then((asset) => { const model = prepareModel(asset, id); models.set(id, model); return model; })
    .catch((error) => { models.delete(id); throw error; });
  models.set(id, pending);
  return pending;
}

export function warmTorchRig(modelId = 'reference') {
  if (failed || typeof document === 'undefined') return null;
  void loadModel(modelId)?.catch?.((error) => { failed = String(error?.message || error); });
  if (rig || request) return request;
  request = loadRecordistHandTemplate().then(async (template) => {
    const instance = mountRig(template);
    try { await instance.dither.ready; }
    catch (error) { instance.dither.dispose(); instance.hand.dispose(); instance.renderer.dispose(); throw error; }
    rig = instance;
  }).catch((error) => { failed = String(error?.message || error); console.warn('Torch rig unavailable:', failed); })
    .finally(() => { request = null; });
  return request;
}

// THE CARRY GRIP. The baked grip (battle-hand-grips.js) is a hammer grip: the
// handle crosses the palm square to the forearm, which is right for an upright
// torch and wrong for one pointed ahead, where it leaves the forearm nowhere to
// go but sideways or straight down. A torch carried to see by lies diagonally
// across the palm, so the forearm runs back toward the elbow while the beam
// points out. `diagonal` turns the hand about its own palm normal through the
// barrel's axis, which keeps the palm flat on the barrel; each finger pad is
// then put back on the barrel's surface (radially) and the hand's own solver
// closes on it. A wider barrel (FL-2, FL-3) moves the wrist out by the extra
// radius first, so no finger passes through the housing.
function fitHand(r, radius, diagonal) {
  const key = `${radius.toFixed(4)}:${diagonal.toFixed(3)}`;
  if (r.gripKey === key) return;
  r.gripKey = key; r.gripRadius = radius;
  const baked = HANDLE_GRIPS.torch;
  const quaternion = new THREE.Quaternion(...baked.wrist.quaternion);
  const palm = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion).normalize();
  const pivotY = DIGITS.reduce((sum, digit) => sum + baked[digit].position[1], 0) / DIGITS.length;
  const pivot = new THREE.Vector3(0, pivotY, 0);
  const turn = new THREE.Quaternion().setFromAxisAngle(palm, diagonal);
  const wrist = new THREE.Vector3(...baked.wrist.position).sub(pivot).applyQuaternion(turn).add(pivot);
  const extra = Math.max(0, radius - GRIP_RADIUS), out = Math.hypot(wrist.x, wrist.z) || 1;
  wrist.x += wrist.x / out * extra; wrist.z += wrist.z / out * extra;
  r.hand.setRootPose({ position: wrist.toArray(), quaternion: turn.multiply(quaternion) });
  r.hand.setFingerPose(baked.pose);
  if (Math.abs(diagonal) < 1e-4 && extra < .0005) return;
  r.grip.updateMatrixWorld(true);
  const contacts = {};
  for (const digit of DIGITS) {
    const local = r.grip.worldToLocal(r.hand.getPad(digit, 'world').position);
    const radial = new THREE.Vector3(local.x, 0, local.z);
    if (radial.lengthSq() < 1e-10) radial.set(-1, 0, 0);
    radial.normalize();
    contacts[digit] = {
      position: r.grip.localToWorld(new THREE.Vector3(radial.x * radius, local.y, radial.z * radius)),
      normal: radial.clone().transformDirection(r.grip.matrixWorld),
    };
  }
  r.hand.solveGrip(contacts, { space: 'world', iterations: 60, normalWeight: .001 });
}

function useModel(r, model, housing) {
  if (r.model !== model) {
    if (r.model) r.grip.remove(r.model.holder);
    r.grip.add(model.holder); r.model = model;
  }
  if (model.housing !== housing) {
    const color = FLASHLIGHT_HOUSING_COLORS[housing] || FLASHLIGHT_HOUSING_COLORS.graphite;
    model.parts.housing.forEach((material) => material.color.set(color));
    model.housing = housing;
  }
}

// The forearm runs from the wrist back to an elbow solved from a shoulder at
// the recordist's right (recorder-arm.js), exactly as the recorder's arms do.
function poseForearm(r) {
  r.grip.updateMatrixWorld(true);
  const wrist = r.hand.root.getWorldPosition(new THREE.Vector3());
  const turn = r.hand.root.getWorldQuaternion(new THREE.Quaternion());
  const { elbow } = recorderElbow(1, wrist, turn);
  const local = wrist.clone().sub(elbow).normalize().applyQuaternion(turn.clone().invert());
  r.arm.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), local);
  shapeRecordistForearm(THREE, r.arm);
}

const toColor = (target, rgb, scale = 1) => target.setRGB(rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, THREE.LinearSRGBColorSpace);

function light(r, frame) {
  const { light: l = {}, pose } = frame;
  const at = new THREE.Vector3(...pose.grip);
  toColor(r.ambient.color, l.ambientColor || [1, 1, 1]);
  r.ambient.intensity = PI * Math.max(0, Number(l.ambientIntensity) || 0);
  r.sky.intensity = l.outdoors ? PI : 0;
  toColor(r.sky.color, OUTDOOR_SKY.sky); toColor(r.sky.groundColor, OUTDOOR_SKY.sky, OUTDOOR_SKY.groundShare);
  const lamps = Array.isArray(l.lamps) ? l.lamps : [];
  r.lamps.forEach((lamp, i) => {
    const source = lamps[i];
    lamp.intensity = source ? PI * source.irradiance : 0;
    if (!source) return;
    toColor(lamp.color, source.color);
    lamp.target.position.copy(at);
    lamp.position.copy(at).addScaledVector(new THREE.Vector3(...source.direction).normalize(), .8);
  });
  // Bounce arrives from where the beam lands (torch-hand-light.js torchBounceField).
  const from = new THREE.Vector3(...(Array.isArray(l.bounceDirection) ? l.bounceDirection : pose.lamp.forward)).normalize();
  r.bounce.intensity = PI * Math.max(0, Number(l.bounce) || 0);
  toColor(r.bounce.color, l.torchColor || [1, .94, .82]);
  r.bounce.target.position.copy(at);
  r.bounce.position.copy(at).addScaledVector(from, .8);
  // The lit emitter and the reflector around it, seen past the lens.
  const power = Math.max(0, Math.min(1, Number(l.torchPower) || 0)), tint = l.torchColor || [1, .94, .82];
  for (const material of r.model.parts.emitter) { toColor(material.emissive, tint); material.emissiveIntensity = 6 * power; }
  for (const material of r.model.parts.reflector) { toColor(material.emissive, tint); material.emissiveIntensity = .9 * power; }
  for (const material of r.model.parts.lens) { toColor(material.emissive, tint); material.emissiveIntensity = .5 * power; }
}

export function torchRigCameraFov(tanHalfFov) {
  return Math.atan(Number(tanHalfFov) > 0 ? Number(tanHalfFov) : .95) * 360 / PI;
}

export function drawTorchRig(frame) {
  if (!frame?.pose) { last = { rendered: false, reason: 'inactive' }; return false; }
  void warmTorchRig(frame.model);
  const r = rig, model = models.get(frame.model);
  if (failed) { last = { rendered: false, reason: 'unavailable', error: failed }; return false; }
  if (!r || !model || typeof model.then === 'function') { last = { rendered: false, reason: 'loading' }; return false; }
  if (r.renderer.getContext().isContextLost()) { last = { rendered: false, reason: 'context-lost' }; return false; }
  let rendered = false;
  uiDraw(({ ctx, dpr }) => {
    const { width, height } = ctx.canvas;
    if (!(width > 0 && height > 0)) return;
    if (r.renderer.domElement.width !== width || r.renderer.domElement.height !== height) r.renderer.setSize(width, height, false);
    r.camera.aspect = width / height;
    r.camera.fov = torchRigCameraFov(frame.tanHalfFov);
    r.camera.updateProjectionMatrix();
    useModel(r, model, frame.housing);
    model.holder.position.set(...torchModelToGrip([0, 0, 0], frame.pose.slide || 0));
    r.grip.position.set(...frame.pose.grip);
    r.grip.quaternion.set(...frame.pose.quaternion);
    fitHand(r, frame.pose.barrelRadius, Number(frame.pose.diagonal) || 0);
    poseForearm(r);
    r.skin.userData.handUniforms.handInjury.value = Math.max(0, Math.min(1, (frame.injury || 0) / 3));
    r.skin.userData.handUniforms.handWet.value = Math.max(0, Math.min(1, Number(frame.wet) || 0));
    light(r, frame);
    const display = frame.display || {};
    if (review.raw) {
      // Dev review only: the lit geometry without the print, to judge pose and form.
      r.renderer.setRenderTarget(null); r.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      r.renderer.toneMappingExposure = review.exposure || 1; r.renderer.setClearColor(0x30343a, 1);
      r.renderer.render(r.scene, r.camera);
      r.renderer.toneMapping = THREE.NoToneMapping; r.renderer.setClearColor(0x000000, 0);
      ctx.drawImage(r.renderer.domElement, 0, 0); rendered = true; return;
    }
    if (!r.dither.render(r.scene, r.camera, {
      width, height,
      sceneScale: Math.min(1, 1440 / width, 900 / height),
      profile: display.profile, screen: display.screen,
      cellSize: display.settings?.cellSize, cellScale: dpr,
      screenScale: display.screenScale ?? dpr,
      world: frame.print || null,
      snapshot: { clock: performance.now() / 1000, reducedMotion: frame.reducedMotion || display.settings?.reduceMotion,
        reduceFlash: display.settings?.reduceFlash },
    })) return;
    ctx.drawImage(r.renderer.domElement, 0, 0);
    rendered = true;
  });
  last = rendered
    ? { rendered: true, reason: 'held', model: frame.model, fov: r.camera.fov, aspect: r.camera.aspect,
      grip: [...frame.pose.grip], lens: [...frame.pose.lamp.origin], gripRadius: r.gripRadius,
      grip_contacts: r.hand.getContactDiagnostics(),
      lights: { ambient: r.ambient.intensity, sky: r.sky.intensity, lamps: r.lamps.map((lamp) => lamp.intensity), bounce: r.bounce.intensity },
      print: frame.print || null }
    : { rendered: false, reason: 'renderer' };
  return rendered;
}

export function torchRigDiagnostics() { return structuredClone(last); }
// Dev review: { raw: true, exposure } draws the rig unprinted on a grey ground.
let review = {};
export function setTorchRigReview(next = {}) { review = next && typeof next === 'object' ? { ...next } : {}; return review; }
