// ============================================================================
// 程序化模特（人台）：简化人体 + 行走循环 + 披风锚点 + 布料碰撞体
// 局部坐标：脚底 y=0，面朝 +Z。
// ============================================================================
import * as THREE from 'three';
import { WALK } from './config.js';

export class Mannequin {
  constructor(material, accent) {
    this.material = material;
    this.accent = accent;
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);

    this.joints = {};
    this._build();
  }

  _mesh(geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  _limb(r, len, mat) {
    // 沿 -Y 的圆柱/胶囊肢体
    return this._mesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat);
  }

  _build() {
    const M = this.material, A = this.accent;

    // 骨盆
    const pelvis = this._mesh(new THREE.BoxGeometry(0.28, 0.12, 0.18), M);
    pelvis.position.y = 0.95;
    this.body.add(pelvis);

    // 躯干
    const torso = this._mesh(new THREE.BoxGeometry(0.34, 0.42, 0.22), M);
    torso.position.y = 1.20;
    this.body.add(torso);
    // 肩
    const chest = this._mesh(new THREE.BoxGeometry(0.40, 0.10, 0.24), M);
    chest.position.y = 1.39;
    this.body.add(chest);
    // 颈 + 头
    const neck = this._mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 12), M);
    neck.position.y = 1.46;
    this.body.add(neck);
    const head = this._mesh(new THREE.SphereGeometry(0.11, 24, 18), M);
    head.position.y = 1.565;
    this.body.add(head);

    // 腿
    this._leg(-0.075, 'left');
    this._leg(0.075, 'right');
    // 手臂
    this._arm(-0.22, 'left');
    this._arm(0.22, 'right');
  }

  _leg(x, side) {
    const M = this.material, A = this.accent;
    const hip = new THREE.Group();
    hip.position.set(x, 0.95, 0);
    this.body.add(hip);
    const thigh = this._limb(0.055, 0.34, M);
    thigh.position.y = -0.19;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.40;
    hip.add(knee);
    const shin = this._limb(0.04, 0.34, M);
    shin.position.y = -0.19;
    knee.add(shin);
    const foot = this._mesh(new THREE.BoxGeometry(0.07, 0.05, 0.16), A);
    foot.position.set(0, -0.385, 0.05);
    knee.add(foot);

    this.joints[side + 'Hip'] = hip;
    this.joints[side + 'Knee'] = knee;
  }

  _arm(x, side) {
    const M = this.material;
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 1.36, 0);
    this.body.add(shoulder);
    const upper = this._limb(0.04, 0.26, M);
    upper.position.y = -0.14;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);
    const forearm = this._limb(0.032, 0.24, M);
    forearm.position.y = -0.13;
    elbow.add(forearm);
    const hand = this._mesh(new THREE.SphereGeometry(0.045, 12, 10), M);
    hand.position.y = -0.26;
    elbow.add(hand);

    this.joints[side + 'Shoulder'] = shoulder;
    this.joints[side + 'Elbow'] = elbow;
  }

  // 行走姿态。walkPhase 为步态相位，walking ∈ [0,1] 混合开关。
  setPose(walkPhase, walking) {
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const k = walking;

    this.joints.leftHip.rotation.x = s * WALK.legSwing * k;
    this.joints.rightHip.rotation.x = -s * WALK.legSwing * k;
    this.joints.leftKnee.rotation.x = Math.max(0, -s) * 1.1 * k;
    this.joints.rightKnee.rotation.x = Math.max(0, s) * 1.1 * k;

    this.joints.leftShoulder.rotation.x = -s * WALK.armSwing * k;
    this.joints.rightShoulder.rotation.x = s * WALK.armSwing * k;
    this.joints.leftElbow.rotation.x = -0.35 * k;
    this.joints.rightElbow.rotation.x = -0.35 * k;

    // 身体起伏与轻微前倾
    this.body.position.y = Math.abs(c) * 0.03 * k;
    this.body.rotation.x = 0.04 * k;
  }

  // 披风锚点：肩线（背后），返回 cols 个世界坐标点
  getCapeAnchors(cols) {
    this.group.updateMatrixWorld(true);
    const m = this.group.matrixWorld;
    const L = new THREE.Vector3(-0.20, 1.36, -0.12);
    const R = new THREE.Vector3(0.20, 1.36, -0.12);
    const out = [];
    for (let c = 0; c < cols; c++) {
      const t = cols === 1 ? 0.5 : c / (cols - 1);
      const p = new THREE.Vector3().lerpVectors(L, R, t).applyMatrix4(m);
      out.push(p);
    }
    return out;
  }

  // 布料碰撞体（世界坐标球体）
  getColliders() {
    this.group.updateMatrixWorld(true);
    const m = this.group.matrixWorld;
    const locals = [
      [0, 1.565, 0, 0.12],   // 头
      [0, 1.30, 0, 0.15],    // 胸
      [0, 1.06, 0, 0.14],    // 腹
      [0, 0.95, 0, 0.13],    // 髋
    ];
    return locals.map(([x, y, z, r]) => {
      const p = new THREE.Vector3(x, y, z).applyMatrix4(m);
      return [p.x, p.y, p.z, r];
    });
  }
}
