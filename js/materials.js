// ============================================================================
// PBR 材质：HDR 环境、皮肤/头发/五官、台面/地板、布料材质工厂（含暗花纹理）
// ============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function noiseBump(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.random() * 20;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 10);
  return t;
}

// 暗花纹理：红色底 + 深红织锦花纹（花卉 + 叶片 + 菱形暗纹）
function damaskTexture(base, accent, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const cell = size / 2;
  ctx.fillStyle = accent;
  ctx.strokeStyle = accent;

  for (let gy = 0; gy < 2; gy++) {
    for (let gx = 0; gx < 2; gx++) {
      const cx = gx * cell + cell / 2;
      const cy = gy * cell + cell / 2;
      // 四瓣花
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(k * Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(0, -cell * 0.16, cell * 0.10, cell * 0.20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.055, 0, Math.PI * 2);
      ctx.fill();
      // 斜向叶片
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -cell * 0.30, cell * 0.06, cell * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  // 菱形暗纹连线
  ctx.lineWidth = 2;
  ctx.strokeStyle = accent;
  for (let i = -1; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo((i + 1) * cell, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(size, (i + 1) * cell); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMaterials(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment(renderer);
  const envMap = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  if (envScene.dispose) envScene.dispose();

  const bump = noiseBump();
  const std = (o) => new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 0.8, ...o });

  const M = {
    envMap,
    bump,
    // 人体
    skin: std({ color: 0xd9b795, roughness: 0.55, metalness: 0.0 }),
    hair: std({ color: 0x2a1f1a, roughness: 0.72, metalness: 0.02 }),
    eyeWhite: std({ color: 0xf2ede6, roughness: 0.4, metalness: 0.0 }),
    eyeDark: std({ color: 0x161210, roughness: 0.3, metalness: 0.0 }),
    brow: std({ color: 0x3a2a20, roughness: 0.8, metalness: 0.0 }),
    lip: std({ color: 0xb5585a, roughness: 0.5, metalness: 0.0 }),
    accent: std({ color: 0x241a14, roughness: 0.6, metalness: 0.05 }),
    // 场景
    floor: std({ color: 0x14171c, roughness: 0.92, metalness: 0.0 }),
    runway: std({ color: 0x9aa0a8, roughness: 0.34, metalness: 0.25 }),
    edgeLight: new THREE.MeshStandardMaterial({
      color: 0x06101c, emissive: 0x66ccff, emissiveIntensity: 2.2, roughness: 0.4, envMap, envMapIntensity: 0.3,
    }),
    backdrop: std({ color: 0x251a2c, roughness: 0.88, metalness: 0.0 }),
    backdropPanel: std({ color: 0x1a1420, roughness: 0.8, metalness: 0.1 }),
    // 暗花纹理（红色底 + 深红花纹）
    floralMap: damaskTexture('#b02a42', '#6e1224'),
  };

  return M;
}

// 布料材质工厂（支持暗花 map）
export function makeFabric(fabric, M) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: fabric.pattern ? 0xffffff : fabric.color,
    map: fabric.pattern ? M.floralMap : null,
    roughness: fabric.roughness,
    metalness: fabric.metalness,
    envMap: M.envMap,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
    sheen: fabric.sheen,
    sheenColor: new THREE.Color(fabric.color).clone().multiplyScalar(1.4),
    sheenRoughness: 0.5,
    bumpMap: M.bump,
    bumpScale: 0.008,
  });
  if (fabric.opacity < 1) {
    mat.transparent = true;
    mat.opacity = fabric.opacity;
    mat.depthWrite = false;
  }
  mat.castShadow = true;
  mat.receiveShadow = true;
  return mat;
}
