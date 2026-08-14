// ============================================================================
// 场景：T 台 / 走秀台 / 地板 / 背景幕
// ============================================================================
import * as THREE from 'three';

export function buildRunway(scene, M) {
  const g = new THREE.Group();

  // 地板
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  // 走秀台主臂（沿 Z）
  const main = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 15), M.runway);
  main.position.set(0, 0.25, 0);
  main.castShadow = true; main.receiveShadow = true;
  g.add(main);
  // 台面（略大、更亮，作为顶面）
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.03, 15.06), M.runway);
  top.position.set(0, 0.515, 0);
  top.castShadow = true; top.receiveShadow = true;
  g.add(top);

  // 舞台横台（T 字顶部，位于后方）
  const cross = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 3), M.runway);
  cross.position.set(0, 0.25, 8.4);
  cross.castShadow = true; cross.receiveShadow = true;
  g.add(cross);
  const crossTop = new THREE.Mesh(new THREE.BoxGeometry(9.06, 0.03, 3.06), M.runway);
  crossTop.position.set(0, 0.515, 8.4);
  crossTop.castShadow = true; crossTop.receiveShadow = true;
  g.add(crossTop);

  // 边缘发光条（LED 跑道边）
  const edgeGeo = new THREE.BoxGeometry(0.06, 0.02, 15);
  for (const sx of [-1.34, 1.34]) {
    const e = new THREE.Mesh(edgeGeo, M.edgeLight);
    e.position.set(sx, 0.53, 0);
    g.add(e);
  }

  // 背景幕（后侧弧形/面板）
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), M.backdrop);
  backdrop.position.set(0, 3.0, 10.5);
  g.add(backdrop);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.5), M.backdropPanel);
  panel.position.set(0, 2.8, 10.4);
  g.add(panel);

  // 舞台侧屏（左右）
  for (const sx of [-5.5, 5.5]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(3, 6), M.backdrop);
    side.position.set(sx, 3.0, 8.6);
    side.rotation.y = sx < 0 ? Math.PI / 2.4 : -Math.PI / 2.4;
    g.add(side);
  }

  scene.add(g);
  return g;
}
