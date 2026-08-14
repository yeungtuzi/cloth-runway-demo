// ============================================================================
// 程序化人体模特：曲线身材(Lathe) + 五官面部 + 头发 + 行走循环
// 局部坐标：脚底 y=0，面朝 +Z。
// ============================================================================
import * as THREE from 'three';
import { WALK } from './config.js';

export class Mannequin {
  constructor(mats) {
    this.mats = mats;   // { skin, hair, eyeWhite, eyeDark, brow, lip, accent }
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

  _limb(rTop, rBot, len, mat) {
    const m = this._mesh(new THREE.CylinderGeometry(rTop, rBot, len, 16), mat);
    m.position.y = -len / 2;
    return m;
  }

  _build() {
    const M = this.mats;

    // ---------- 躯干（曲线身材：胸-腰-髋） ----------
    const profile = [
      new THREE.Vector2(0.155, 0.88), // 髋
      new THREE.Vector2(0.145, 0.96),
      new THREE.Vector2(0.116, 1.03), // 细腰
      new THREE.Vector2(0.135, 1.15),
      new THREE.Vector2(0.140, 1.22), // 下胸
      new THREE.Vector2(0.158, 1.29), // 胸
      new THREE.Vector2(0.150, 1.34),
      new THREE.Vector2(0.132, 1.40), // 胸口上
      new THREE.Vector2(0.150, 1.44), // 肩
      new THREE.Vector2(0.055, 1.47), // 颈基
    ];
    const torso = this._mesh(new THREE.LatheGeometry(profile, 28), M.skin);
    this.body.add(torso);

    // ---------- 颈 + 头 + 五官 + 头发 ----------
    const neck = this._mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.09, 12), M.skin);
    neck.position.y = 1.475;
    this.body.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 1.565, 0);
    this.body.add(head);

    const skull = this._mesh(new THREE.SphereGeometry(0.105, 28, 22), M.skin);
    skull.scale.set(0.94, 1.05, 1.0);
    head.add(skull);

    // 眼睛（眼白 + 瞳孔）
    for (const sx of [-0.038, 0.038]) {
      const eye = this._mesh(new THREE.SphereGeometry(0.019, 16, 14), M.eyeWhite);
      eye.position.set(sx, 0.015, 0.093);
      head.add(eye);
      const pupil = this._mesh(new THREE.SphereGeometry(0.009, 12, 10), M.eyeDark);
      pupil.position.set(sx, 0.015, 0.111);
      head.add(pupil);
      const brow = this._mesh(new THREE.BoxGeometry(0.046, 0.007, 0.008), M.brow);
      brow.position.set(sx, 0.040, 0.092);
      brow.rotation.z = sx < 0 ? 0.08 : -0.08;
      head.add(brow);
    }
    // 鼻子
    const nose = this._mesh(new THREE.SphereGeometry(0.012, 12, 10), M.skin);
    nose.position.set(0, -0.008, 0.112);
    head.add(nose);
    // 嘴唇
    const lip = this._mesh(new THREE.SphereGeometry(0.022, 16, 12), M.lip);
    lip.position.set(0, -0.048, 0.098);
    lip.scale.set(1.0, 0.5, 0.55);
    head.add(lip);

    // 头发（后包式波波头）
    const hair = this._mesh(new THREE.SphereGeometry(0.114, 28, 20), M.hair);
    hair.position.set(0, 0.012, -0.030);
    hair.scale.set(1.02, 1.08, 1.06);
    head.add(hair);

    // ---------- 腿（大腿/小腿/脚，带锥度） ----------
    this._leg(-0.075, 'left');
    this._leg(0.075, 'right');
    // ---------- 手臂 ----------
    this._arm(-0.20, 'left');
    this._arm(0.20, 'right');
  }

  _leg(x, side) {
    const M = this.mats;
    const hip = new THREE.Group();
    hip.position.set(x, 0.95, 0);
    this.body.add(hip);
    const thigh = this._limb(0.058, 0.042, 0.40, M.skin);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.40;
    hip.add(knee);
    const shin = this._limb(0.040, 0.030, 0.38, M.skin);
    knee.add(shin);
    const foot = this._mesh(new THREE.BoxGeometry(0.068, 0.05, 0.16), M.accent);
    foot.position.set(0, -0.395, 0.05);
    knee.add(foot);

    this.joints[side + 'Hip'] = hip;
    this.joints[side + 'Knee'] = knee;
  }

  _arm(x, side) {
    const M = this.mats;
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 1.40, 0);
    this.body.add(shoulder);
    const upper = this._limb(0.036, 0.028, 0.26, M.skin);
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    shoulder.add(elbow);
    const forearm = this._limb(0.028, 0.021, 0.24, M.skin);
    elbow.add(forearm);
    const hand = this._mesh(new THREE.SphereGeometry(0.042, 14, 12), M.skin);
    hand.position.y = -0.25;
    elbow.add(hand);

    this.joints[side + 'Shoulder'] = shoulder;
    this.joints[side + 'Elbow'] = elbow;
  }

  setPose(walkPhase, walking) {
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const k = walking;

    this.joints.leftHip.rotation.x = s * WALK.legSwing * k;
    this.joints.rightHip.rotation.x = -s * WALK.legSwing * k;
    this.joints.leftKnee.rotation.x = Math.max(0, -s) * 1.0 * k;
    this.joints.rightKnee.rotation.x = Math.max(0, s) * 1.0 * k;

    this.joints.leftShoulder.rotation.x = -s * WALK.armSwing * k;
    this.joints.rightShoulder.rotation.x = s * WALK.armSwing * k;
    this.joints.leftElbow.rotation.x = -0.35 * k;
    this.joints.rightElbow.rotation.x = -0.35 * k;

    this.body.position.y = Math.abs(c) * 0.03 * k;
    this.body.rotation.x = 0.04 * k;
  }

  _worldSphere(x, y, z, r) {
    this.group.updateMatrixWorld(true);
    const p = new THREE.Vector3(x, y, z).applyMatrix4(this.body.matrixWorld);
    return [p.x, p.y, p.z, r];
  }

  // 通用：绕身体一圈的 world 点（高度 Y、半径 R）
  _circleAnchors(cols, R, Y) {
    this.group.updateMatrixWorld(true);
    const m = this.body.matrixWorld;
    const out = [];
    for (let c = 0; c < cols; c++) {
      const a = (c / cols) * Math.PI * 2;
      out.push(new THREE.Vector3(R * Math.cos(a), Y, R * Math.sin(a)).applyMatrix4(m));
    }
    return out;
  }

  // 裙摆顶边（腰）
  getWaistAnchors(cols) { return this._circleAnchors(cols, 0.140, 1.02); }
  // 裙身底边（腰，略紧）
  getBodiceWaistAnchors(cols) { return this._circleAnchors(cols, 0.125, 1.00); }
  // 裙身顶边（胸）
  getChestAnchors(cols) { return this._circleAnchors(cols, 0.165, 1.38); }

  // 圆心（用于布料初始化）
  getWaistCenter() {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(0, 1.02, 0).applyMatrix4(this.body.matrixWorld);
  }
  getChestCenter() {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(0, 1.38, 0).applyMatrix4(this.body.matrixWorld);
  }

  // 胶囊体（线段端点均在世界坐标）
  _capsule(x1, y1, z1, x2, y2, z2, r) {
    this.group.updateMatrixWorld(true);
    const a = new THREE.Vector3(x1, y1, z1).applyMatrix4(this.body.matrixWorld);
    const b = new THREE.Vector3(x2, y2, z2).applyMatrix4(this.body.matrixWorld);
    return [a.x, a.y, a.z, b.x, b.y, b.z, r];
  }

  // 裙摆碰撞体（胶囊：髋/下腹 + 大腿 + 小腿，跟随腿部摆动，防穿模）
  getSkirtColliders() {
    this.group.updateMatrixWorld(true);
    const list = [];
    list.push(this._capsule(0, 1.00, 0, 0, 0.80, 0, 0.150)); // 髋/下腹
    for (const side of ['left', 'right']) {
      const hip = this.joints[side + 'Hip'];
      const knee = this.joints[side + 'Knee'];
      const hipP = new THREE.Vector3(0, 0, 0).applyMatrix4(hip.matrixWorld);
      const kneeP = new THREE.Vector3(0, 0, 0).applyMatrix4(knee.matrixWorld);
      const ankle = new THREE.Vector3(0, -0.38, 0).applyMatrix4(knee.matrixWorld);
      list.push([hipP.x, hipP.y, hipP.z, kneeP.x, kneeP.y, kneeP.z, 0.072]);   // 大腿
      list.push([kneeP.x, kneeP.y, kneeP.z, ankle.x, ankle.y, ankle.z, 0.050]); // 小腿
    }
    return list;
  }

  // 上身碰撞体（胸/腰，用于裙身布料贴合）
  getTorsoColliders() {
    this.group.updateMatrixWorld(true);
    return [
      this._capsule(0, 1.38, 0, 0, 1.20, 0, 0.160),  // 上胸（覆盖胸部）
      this._capsule(0, 1.20, 0, 0, 1.00, 0, 0.128),  // 腰腹
    ];
  }

  // 手臂碰撞体（上臂 + 前臂，跟随摆动，用于裙身/裙摆与手臂碰撞）
  getArmColliders() {
    this.group.updateMatrixWorld(true);
    const list = [];
    for (const side of ['left', 'right']) {
      const sh = this.joints[side + 'Shoulder'];
      const el = this.joints[side + 'Elbow'];
      const shP = new THREE.Vector3(0, 0, 0).applyMatrix4(sh.matrixWorld);
      const elP = new THREE.Vector3(0, 0, 0).applyMatrix4(el.matrixWorld);
      const wrist = new THREE.Vector3(0, -0.24, 0).applyMatrix4(el.matrixWorld);
      list.push([shP.x, shP.y, shP.z, elP.x, elP.y, elP.z, 0.040]);     // 上臂
      list.push([elP.x, elP.y, elP.z, wrist.x, wrist.y, wrist.z, 0.032]); // 前臂
    }
    return list;
  }
}
