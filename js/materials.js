// ============================================================================
// PBR 材质：HDR 环境、模特/台面/地板材质、布料材质工厂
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
    mannequin: std({ color: 0xc9c0b2, roughness: 0.5, metalness: 0.05 }),
    accent: std({ color: 0x7f786c, roughness: 0.6, metalness: 0.05 }),
    floor: std({ color: 0x14171c, roughness: 0.92, metalness: 0.0 }),
    runway: std({ color: 0x9aa0a8, roughness: 0.34, metalness: 0.25 }),
    runwaySide: std({ color: 0x3a3f47, roughness: 0.7, metalness: 0.1 }),
    edgeLight: new THREE.MeshStandardMaterial({
      color: 0x06101c, emissive: 0x66ccff, emissiveIntensity: 2.2, roughness: 0.4, envMap, envMapIntensity: 0.3,
    }),
    backdrop: std({ color: 0x251a2c, roughness: 0.88, metalness: 0.0 }),
    backdropPanel: std({ color: 0x1a1420, roughness: 0.8, metalness: 0.1 }),
  };

  return M;
}

// 布料材质工厂
export function makeFabric(fabric, M) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: fabric.color,
    roughness: fabric.roughness,
    metalness: fabric.metalness,
    envMap: M.envMap,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
    sheen: fabric.sheen,
    sheenColor: new THREE.Color(fabric.color).clone().multiplyScalar(1.4),
    sheenRoughness: 0.5,
    bumpMap: M.bump,
    bumpScale: 0.012,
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
