// ============================================================================
// 主程序：场景、走秀循环、裙摆布料步进、风、鼠标交互、追光、光照切换
// ============================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FABRICS, WIND_PRESETS, LIGHTING, CLOTH, BODICE, WALK } from './config.js';
import { createMaterials, makeFabric } from './materials.js';
import { Cloth } from './cloth.js';
import { Mannequin } from './mannequin.js';
import { buildRunway } from './runway.js';
import { initUI } from './ui.js';

const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x14171d);
scene.fog = new THREE.Fog(0x14171d, 18, 80);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(4.0, 2.1, 6.2);

const M = createMaterials(renderer);
let envIntensity = 0.9;

// ---------- 光照 ----------
const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x22262c, 0.6);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xffffff, 2.0);
key.position.set(4, 7, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -7; key.shadow.camera.right = 7;
key.shadow.camera.top = 7; key.shadow.camera.bottom = -7;
key.shadow.camera.near = 0.5; key.shadow.camera.far = 40;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key);

const fill = new THREE.DirectionalLight(0x88aaff, 0.5);
fill.position.set(-4, 3, 2);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xffffff, 1.0);
rim.position.set(0, 4, -6);
scene.add(rim);

// 追光：始终打在模特身上，随模特移动，投射真实阴影
const followSpot = new THREE.SpotLight(0xfff1dc, 3000, 30, 0.55, 0.65, 0.8);
followSpot.position.set(0, 8, 3.0);
followSpot.castShadow = true;
followSpot.shadow.mapSize.set(2048, 2048);
followSpot.shadow.camera.near = 1;
followSpot.shadow.camera.far = 30;
followSpot.shadow.bias = -0.0004;
followSpot.shadow.normalBias = 0.02;
scene.add(followSpot, followSpot.target);

const spotLights = [];

function setEnvIntensity(v) {
  envIntensity = v;
  scene.traverse((o) => {
    if (o.isMesh && o.material && o.material.envMap) o.material.envMapIntensity = v;
  });
}

function applyLighting(p) {
  scene.background = new THREE.Color(p.bg);
  scene.fog = new THREE.Fog(p.fog.color, p.fog.near, p.fog.far);
  renderer.toneMappingExposure = p.exposure;
  setEnvIntensity(p.envIntensity);

  hemi.color.set(p.hemi.sky);
  hemi.groundColor.set(p.hemi.ground);
  hemi.intensity = p.hemi.intensity;

  key.visible = !!p.key;
  if (p.key) { key.color.set(p.key.color); key.intensity = p.key.intensity; key.position.set(...p.key.pos); }
  fill.visible = !!p.fill;
  if (p.fill) { fill.color.set(p.fill.color); fill.intensity = p.fill.intensity; fill.position.set(...p.fill.pos); }
  rim.visible = !!p.rim;
  if (p.rim) { rim.color.set(p.rim.color); rim.intensity = p.rim.intensity; rim.position.set(...p.rim.pos); }

  spotLights.forEach((s) => { scene.remove(s); s.dispose && s.dispose(); });
  spotLights.length = 0;
  (p.spots || []).forEach((sp) => {
    const s = new THREE.SpotLight(sp.color, sp.intensity, 30, sp.angle, sp.penumbra, 0.6);
    s.position.set(...sp.pos);
    s.target.position.set(...sp.target);
    scene.add(s, s.target);
    if (spotLights.length === 0 && !p.key) {
      s.castShadow = true;
      s.shadow.mapSize.set(2048, 2048);
      s.shadow.bias = -0.0004;
      s.shadow.normalBias = 0.02;
    }
    spotLights.push(s);
  });
}

// ---------- 场景 / 模特 / 裙摆 ----------
buildRunway(scene, M);

const mannequin = new Mannequin({
  skin: M.skin, hair: M.hair, eyeWhite: M.eyeWhite, eyeDark: M.eyeDark,
  brow: M.brow, lip: M.lip, accent: M.accent,
});
mannequin.group.position.y = 0.5;
scene.add(mannequin.group);

// 裙摆布料（圆筒环绕，顶边锚定腰线）
const topCirc = CLOTH.topRadius * Math.PI * 2;
const flare = CLOTH.bottomRadius / CLOTH.topRadius;
const cloth = new Cloth(CLOTH.rows, CLOTH.cols, topCirc, CLOTH.length, true, flare, CLOTH.train);
cloth.floorY = 0.545;
scene.add(cloth.mesh);

// 裙身（bodice）布料：胸→腰贴合圆筒，上下边缘固定
const bodiceCirc = BODICE.topRadius * Math.PI * 2;
const bodiceFlare = BODICE.bottomRadius / BODICE.topRadius;
const bodiceCloth = new Cloth(BODICE.rows, BODICE.cols, bodiceCirc, BODICE.length, true, bodiceFlare, 0);
scene.add(bodiceCloth.mesh);

// 版型细节：金色领口滚边 + 吊带 + 腰部束带（覆盖在布料裙身上）
const trimMat = new THREE.MeshStandardMaterial({
  color: 0xd8b06a, roughness: 0.28, metalness: 0.85, envMap: M.envMap, envMapIntensity: envIntensity,
});
const neckline = new THREE.Mesh(new THREE.TorusGeometry(0.147, 0.012, 12, 40), trimMat);
neckline.rotation.x = Math.PI / 2;
neckline.position.y = 1.395;
neckline.castShadow = neckline.receiveShadow = true;
mannequin.body.add(neckline);

const waistband = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.055, 32), trimMat);
waistband.position.y = 1.005;
waistband.castShadow = waistband.receiveShadow = true;
mannequin.body.add(waistband);

for (const sx of [-0.12, 0.12]) {
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.055, 0.016), trimMat);
  strap.position.set(sx, 1.415, 0.05);
  strap.rotation.x = -0.35;
  strap.castShadow = strap.receiveShadow = true;
  mannequin.body.add(strap);
}

let currentFabric = FABRICS[0];
function applyFabricMaterial() {
  const mat = makeFabric(currentFabric, M);
  mat.envMapIntensity = envIntensity;
  cloth.mesh.material.dispose();
  cloth.mesh.material = mat;
  bodiceCloth.mesh.material.dispose();
  bodiceCloth.mesh.material = mat.clone();
}
applyFabricMaterial();

const wc = mannequin.getWaistCenter();
cloth.initSkirt(wc, wc.y);
cloth.setAnchors(mannequin.getWaistAnchors(CLOTH.cols));
cloth.updateMesh();

const cc = mannequin.getChestCenter();
bodiceCloth.initSkirt(cc, cc.y);
bodiceCloth.setAnchors(mannequin.getChestAnchors(BODICE.cols));
bodiceCloth.setBottomAnchors(mannequin.getBodiceWaistAnchors(BODICE.cols));
bodiceCloth.updateMesh();

// ---------- 控制器 ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.1, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.2;
controls.maxDistance = 22;
controls.maxPolarAngle = Math.PI * 0.62;
controls.update();

// ---------- 射线 ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const camDir = new THREE.Vector3();
const grabPlane = new THREE.Plane();

function setPointer(e) {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
}
function raycastCloth() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([cloth.mesh, bodiceCloth.mesh], false);
  return hits.length ? hits[0] : null; // { object, point }
}
function raycastPlane() {
  raycaster.setFromCamera(pointer, camera);
  const p = new THREE.Vector3();
  return raycaster.ray.intersectPlane(grabPlane, p) ? p : null;
}

// ---------- 状态 ----------
const ui = initUI();
let playing = true;
let mode = 'drag';
let windStrength = 0, windGust = 0, windAzimuth = 40;
let currentLighting = LIGHTING[0];
let dragging = false;
let walkT = 0, walkPhase = 0, walkingBlend = 0;

function setFabric(id) {
  currentFabric = FABRICS.find((f) => f.id === id) || currentFabric;
  applyFabricMaterial();
  ui.els.fabricBtns.forEach((b) => b.classList.toggle('active', b.dataset.fabric === currentFabric.id));
}
function applyWindPreset(id) {
  const w = WIND_PRESETS.find((x) => x.id === id);
  if (!w) return;
  windStrength = w.strength; windGust = w.gust; windAzimuth = w.azimuth;
  ui.els.windStrength.value = windStrength; ui.els.windGust.value = windGust; ui.els.windAzimuth.value = windAzimuth;
  syncWindLabels();
  ui.els.windPresets.forEach((b) => b.classList.toggle('active', b.dataset.wind === id));
}
function syncWindLabels() {
  ui.els.windStrengthV.textContent = windStrength.toFixed(2);
  ui.els.windGustV.textContent = windGust.toFixed(2);
  ui.els.windAzimuthV.textContent = windAzimuth + '°';
}
function setLighting(id) {
  const l = LIGHTING.find((x) => x.id === id) || currentLighting;
  currentLighting = l;
  applyLighting(l);
  ui.els.lightingBtns.forEach((b) => b.classList.toggle('active', b.dataset.light === l.id));
  ui.els.exposure.value = l.exposure;
  ui.els.exposureV.textContent = l.exposure.toFixed(2);
}
function setMode(m) {
  mode = m;
  if (m === 'blow') { dragging = false; cloth.release(); bodiceCloth.release(); }
  ui.els.interactBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
}

// ---------- UI 事件 ----------
ui.els.fabricBtns.forEach((b) => (b.onclick = () => setFabric(b.dataset.fabric)));
ui.els.windPresets.forEach((b) => (b.onclick = () => applyWindPreset(b.dataset.wind)));
ui.els.lightingBtns.forEach((b) => (b.onclick = () => setLighting(b.dataset.light)));
ui.els.interactBtns.forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));

ui.els.windStrength.oninput = (e) => { windStrength = +e.target.value; syncWindLabels(); ui.els.windPresets.forEach((b) => b.classList.remove('active')); };
ui.els.windGust.oninput = (e) => { windGust = +e.target.value; syncWindLabels(); ui.els.windPresets.forEach((b) => b.classList.remove('active')); };
ui.els.windAzimuth.oninput = (e) => { windAzimuth = +e.target.value; syncWindLabels(); ui.els.windPresets.forEach((b) => b.classList.remove('active')); };
ui.els.exposure.oninput = (e) => { renderer.toneMappingExposure = +e.target.value; ui.els.exposureV.textContent = (+e.target.value).toFixed(2); };
ui.els.shadowToggle.onchange = (e) => { renderer.shadowMap.enabled = e.target.checked; };

let grabbedCloth = null;
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'drag') return;
  setPointer(e);
  const hit = raycastCloth();
  if (hit) {
    camera.getWorldDirection(camDir);
    grabPlane.setFromNormalAndCoplanarPoint(camDir, hit.point);
    grabbedCloth = hit.object;
    dragging = grabbedCloth.grab(hit.point, CLOTH.grabRadius) > 0;
  }
});
canvas.addEventListener('pointermove', (e) => {
  setPointer(e);
  if (mode === 'drag' && dragging) {
    const p = raycastPlane();
    if (p && grabbedCloth) grabbedCloth.updateGrab(p);
  } else if (mode === 'blow') {
    const hit = raycastCloth();
    const b = hit ? { x: hit.point.x, y: hit.point.y, z: hit.point.z, radius: CLOTH.blowRadius, strength: 60 } : null;
    cloth.setBlow(b);
    bodiceCloth.setBlow(b);
  }
});
window.addEventListener('pointerup', () => {
  if (dragging) { dragging = false; if (grabbedCloth) grabbedCloth.release(); grabbedCloth = null; }
});
canvas.addEventListener('pointerleave', () => {
  if (mode === 'blow') { cloth.setBlow(null); bodiceCloth.setBlow(null); }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { playing = !playing; e.preventDefault(); }
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- 走秀循环 ----------
function walkState(t) {
  const tw = WALK.walkTime, tt = WALK.turnTime;
  const cycle = 2 * tw + 2 * tt;
  let u = t % cycle;
  const L = WALK.runwayHalf;
  if (u < tw) return { z: L + (-2 * L) * (u / tw), yaw: Math.PI, walking: 1 };
  u -= tw;
  if (u < tt) { const s = u / tt; return { z: -L, yaw: Math.PI * (1 - s), walking: 0 }; }
  u -= tt;
  if (u < tw) return { z: -L + (2 * L) * (u / tw), yaw: 0, walking: 1 };
  u -= tw;
  const s = u / tt;
  return { z: L, yaw: Math.PI * s, walking: 0 };
}

// ---------- 渲染循环 ----------
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, fps = 0, time = 0;
let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.033);

  if (playing) walkT += dt;
  const st = walkState(walkT);
  mannequin.group.position.z = st.z;
  mannequin.group.rotation.y = st.yaw;
  walkingBlend += (st.walking - walkingBlend) * Math.min(1, dt * 8);
  walkPhase += st.walking * dt * 10;
  mannequin.setPose(walkPhase, walkingBlend);

  // 追光对准模特
  followSpot.target.position.set(0, 1.25, mannequin.group.position.z);

  // 裙摆锚点 + 碰撞体（髋/腿/手臂）
  cloth.setAnchors(mannequin.getWaistAnchors(CLOTH.cols));
  cloth.clearColliders();
  mannequin.getSkirtColliders().forEach((c) => cloth.addCapsule(...c));
  mannequin.getArmColliders().forEach((c) => cloth.addCapsule(...c));

  // 裙身锚点 + 碰撞体（胸/腰/手臂）
  bodiceCloth.setAnchors(mannequin.getChestAnchors(BODICE.cols));
  bodiceCloth.setBottomAnchors(mannequin.getBodiceWaistAnchors(BODICE.cols));
  bodiceCloth.clearColliders();
  mannequin.getTorsoColliders().forEach((c) => bodiceCloth.addCapsule(...c));
  mannequin.getArmColliders().forEach((c) => bodiceCloth.addCapsule(...c));

  // 风
  time += dt;
  const az = windAzimuth * Math.PI / 180;
  const gust = 1 + windGust * (0.5 * Math.sin(time * 1.3) + 0.5 * Math.sin(time * 2.7 + 1.3));
  const windX = Math.sin(az) * windStrength * gust;
  const windZ = Math.cos(az) * windStrength * gust;

  // 布料步进
  const sub = CLOTH.substeps;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    const o = {
      time, windX, windZ,
      windScale: currentFabric.windScale,
      gravity: CLOTH.gravity,
      damping: currentFabric.damping,
      iterations: currentFabric.iterations,
    };
    cloth.step(h, o);
    bodiceCloth.step(h, { ...o, windScale: currentFabric.windScale * 0.4 });
  }
  cloth.updateMesh();
  bodiceCloth.updateMesh();

  controls.update();
  renderer.render(scene, camera);

  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  ui.setStatus({
    fps,
    fabricZh: currentFabric.zh, fabricEn: currentFabric.en,
    wind: windStrength * gust,
    lightZh: currentLighting.zh, lightEn: currentLighting.en,
    particles: cloth.n + bodiceCloth.n,
  });

  if (firstFrame) {
    firstFrame = false;
    ui.els.loading.classList.add('done');
    setTimeout(() => ui.els.loading.remove(), 600);
  }
}

// ---------- 公共 API ----------
window.clothDemo = {
  setFabric, setLighting, setMode, setPlaying: (b) => (playing = !!b),
  setWind: (strength, gust, azimuth) => { windStrength = strength; windGust = gust; windAzimuth = azimuth; syncWindLabels(); },
  applyWindPreset,
  toggleShadow: (b) => { renderer.shadowMap.enabled = b; ui.els.shadowToggle.checked = b; },
  getState: () => ({ playing, mode, windStrength, windGust, windAzimuth, fabric: currentFabric.id, lighting: currentLighting.id, fps }),
  _scene: scene, _cloth: cloth, _bodice: bodiceCloth, _mannequin: mannequin,
};

setLighting('studio');
syncWindLabels();
animate();
