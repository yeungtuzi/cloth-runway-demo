// ============================================================================
// Verlet 布料物理：粒子网格 + 距离约束(结构/剪切/弯曲) + 风 + 碰撞 + 鼠标交互
// 支持两种形态：片状(sheet, 披风) 与 圆筒(skirt, 裙摆，横向环绕缝合)。
// 使用扁平 TypedArray 避免 GC，保证 60fps。
// ============================================================================
import * as THREE from 'three';

export class Cloth {
  // wrap=true 时 cols 列横向环绕成圆筒（裙摆）
  constructor(rows, cols, width, height, wrap = false) {
    this.rows = rows;
    this.cols = cols;
    this.width = width;    // 片状=顶边宽；圆筒=腰围周长
    this.height = height;  // 下垂长度
    this.wrap = wrap;
    this.n = rows * cols;

    this.pos = new Float32Array(this.n * 3);
    this.prev = new Float32Array(this.n * 3);
    this.invMass = new Float32Array(this.n).fill(1);
    this.pinned = new Uint8Array(this.n);
    this.anchor = new Float32Array(this.n * 3);

    this.conI = [];
    this.conJ = [];
    this.conRest = [];

    this.colliders = [];
    this.grabbed = [];
    this.grabTarget = null;
    this.blow = null;
    this.floorY = -Infinity;

    this._buildConstraints();
    this._buildMesh();
  }

  idx(r, c) { return r * this.cols + c; }

  _buildConstraints() {
    const { rows, cols, wrap } = this;
    const R = wrap ? this.width / (Math.PI * 2) : 0;
    // 环绕方向用弦长（圆柱），平铺方向用直线距离
    const dx = wrap ? 2 * R * Math.sin(Math.PI / cols) : this.width / (cols - 1);
    const bendH = wrap ? 2 * R * Math.sin(2 * Math.PI / cols) : dx * 2;
    const dy = this.height / (rows - 1);
    const add = (i, j, rest) => { this.conI.push(i); this.conJ.push(j); this.conRest.push(rest); };
    const c1 = (c) => (c + 1) % cols;
    const c2 = (c) => (c + 2) % cols;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = this.idx(r, c);
        const hasH = wrap || c + 1 < cols;
        // 结构（横向环绕 + 纵向）
        if (hasH) add(i, this.idx(r, c1(c)), dx);
        if (r + 1 < rows) add(i, this.idx(r + 1, c), dy);
        // 剪切
        if (hasH && r + 1 < rows) {
          add(i, this.idx(r + 1, c1(c)), Math.hypot(dx, dy));
          add(this.idx(r, c1(c)), this.idx(r + 1, c), Math.hypot(dx, dy));
        }
        // 弯曲
        if (wrap || c + 2 < cols) add(i, this.idx(r, c2(c)), bendH);
        if (r + 2 < rows) add(i, this.idx(r + 2, c), dy * 2);
      }
    }
  }

  _buildMesh() {
    const { rows, cols, wrap } = this;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(this.n * 3);
    const uv = new Float32Array(this.n * 2);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = this.idx(r, c);
        uv[i * 2] = c / cols;
        uv[i * 2 + 1] = 1 - r / (rows - 1);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = [];
    const c1 = (c) => (c + 1) % cols;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        if (!wrap && c === cols - 1) continue;
        const a = this.idx(r, c), b = this.idx(r, c1(c));
        const d = this.idx(r + 1, c), e = this.idx(r + 1, c1(c));
        idx.push(a, b, d, b, e, d);
      }
    }
    geo.setIndex(idx);
    this.geometry = geo;
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this._initialized = false;
  }

  // —— 片状初始化（披风）：顶边锚点 + 垂直下垂 ——
  initSheet(points) {
    const dy = this.height / (this.rows - 1);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = this.idx(r, c);
        const p = points[c];
        const x = p.x, y = p.y - r * dy, z = p.z;
        this.pos[i * 3] = x; this.prev[i * 3] = x;
        this.pos[i * 3 + 1] = y; this.prev[i * 3 + 1] = y;
        this.pos[i * 3 + 2] = z; this.prev[i * 3 + 2] = z;
      }
    }
    this._initialized = true;
  }

  // —— 圆筒初始化（裙摆）：围绕腰部一圈，向下垂 ——
  initSkirt(center, topY) {
    const radius = this.width / (Math.PI * 2);
    const dy = this.height / (this.rows - 1);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = this.idx(r, c);
        const a = (c / this.cols) * Math.PI * 2;
        const x = center.x + radius * Math.cos(a);
        const y = topY - r * dy;
        const z = center.z + radius * Math.sin(a);
        this.pos[i * 3] = x; this.prev[i * 3] = x;
        this.pos[i * 3 + 1] = y; this.prev[i * 3 + 1] = y;
        this.pos[i * 3 + 2] = z; this.prev[i * 3 + 2] = z;
      }
    }
    this._initialized = true;
  }

  // 设置顶边锚点（世界坐标，cols 个点），并将其标记为固定
  setAnchors(points) {
    for (let c = 0; c < this.cols; c++) {
      const i = this.idx(0, c);
      this.pinned[i] = 1;
      this.invMass[i] = 0;
      const p = points[c];
      this.anchor[i * 3] = p.x;
      this.anchor[i * 3 + 1] = p.y;
      this.anchor[i * 3 + 2] = p.z;
    }
  }

  addCollider(cx, cy, cz, r) { this.colliders.push([cx, cy, cz, r]); }
  clearColliders() { this.colliders.length = 0; }

  // 鼠标抓取
  grab(worldPoint, radius) {
    this.grabbed.length = 0;
    this.grabTarget = worldPoint.clone();
    const r2 = radius * radius;
    for (let i = 0; i < this.n; i++) {
      const dx = this.pos[i * 3] - worldPoint.x;
      const dy = this.pos[i * 3 + 1] - worldPoint.y;
      const dz = this.pos[i * 3 + 2] - worldPoint.z;
      if (dx * dx + dy * dy + dz * dz < r2) this.grabbed.push({ i, ox: dx, oy: dy, oz: dz });
    }
    return this.grabbed.length;
  }
  updateGrab(worldPoint) { if (this.grabTarget) this.grabTarget.copy(worldPoint); }
  release() { this.grabbed.length = 0; this.grabTarget = null; }
  setBlow(blow) { this.blow = blow; }

  step(dt, o) {
    const { time, windX, windZ, windScale, gravity, damping, iterations } = o;
    const dt2 = dt * dt;
    const pos = this.pos, prev = this.prev, inv = this.invMass, pin = this.pinned;
    const gt = this.grabTarget;
    const gx = gt ? gt.x : 0, gy = gt ? gt.y : 0, gz = gt ? gt.z : 0;
    const floorY = this.floorY;

    for (let i = 0; i < this.n; i++) {
      const i3 = i * 3;
      if (pin[i]) {
        pos[i3] = this.anchor[i3]; prev[i3] = pos[i3];
        pos[i3 + 1] = this.anchor[i3 + 1]; prev[i3 + 1] = pos[i3 + 1];
        pos[i3 + 2] = this.anchor[i3 + 2]; prev[i3 + 2] = pos[i3 + 2];
        continue;
      }
      const px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
      let vx = (px - prev[i3]) * damping;
      let vy = (py - prev[i3 + 1]) * damping;
      let vz = (pz - prev[i3 + 2]) * damping;

      const turb = Math.sin(px * 2.3 + time * 3.1) * 0.4
                 + Math.cos(pz * 1.9 - time * 2.3) * 0.4
                 + Math.sin(py * 1.7 + time * 1.4) * 0.2;
      const wf = windScale * (1 + turb);
      let ax = windX * wf;
      let ay = -gravity;
      let az = windZ * wf;

      if (this.blow) {
        const b = this.blow;
        const dx = px - b.x, dy = py - b.y, dz = pz - b.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < b.radius * b.radius && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const f = (1 - d / b.radius) * b.strength;
          ax += (dx / d) * f; ay += (dy / d) * f; az += (dz / d) * f;
        }
      }

      prev[i3] = px; prev[i3 + 1] = py; prev[i3 + 2] = pz;
      pos[i3] = px + vx + ax * dt2;
      pos[i3 + 1] = py + vy + ay * dt2;
      pos[i3 + 2] = pz + vz + az * dt2;
    }

    for (let k = 0; k < this.grabbed.length; k++) {
      const g = this.grabbed[k];
      const i3 = g.i * 3;
      pos[i3] = gx + g.ox; pos[i3 + 1] = gy + g.oy; pos[i3 + 2] = gz + g.oz;
      prev[i3] = pos[i3]; prev[i3 + 1] = pos[i3 + 1]; prev[i3 + 2] = pos[i3 + 2];
    }

    const ci = this.conI, cj = this.conJ, cr = this.conRest;
    for (let it = 0; it < iterations; it++) {
      for (let k = 0; k < ci.length; k++) {
        const a = ci[k], b = cj[k], rest = cr[k];
        const a3 = a * 3, b3 = b * 3;
        let dx = pos[b3] - pos[a3], dy = pos[b3 + 1] - pos[a3 + 1], dz = pos[b3 + 2] - pos[a3 + 2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 1e-8) continue;
        const wa = inv[a], wb = inv[b], ws = wa + wb;
        if (ws < 1e-8) continue;
        const corr = (dist - rest) / dist;
        const fa = wa / ws, fb = wb / ws;
        dx *= corr; dy *= corr; dz *= corr;
        pos[a3] += dx * fa; pos[a3 + 1] += dy * fa; pos[a3 + 2] += dz * fa;
        pos[b3] -= dx * fb; pos[b3 + 1] -= dy * fb; pos[b3 + 2] -= dz * fb;
      }
    }

    // 碰撞（球体）
    for (let k = 0; k < this.colliders.length; k++) {
      const col = this.colliders[k];
      const cx = col[0], cy = col[1], cz = col[2], cr = col[3], cr2 = cr * cr;
      for (let i = 0; i < this.n; i++) {
        if (pin[i]) continue;
        const i3 = i * 3;
        let dx = pos[i3] - cx, dy = pos[i3 + 1] - cy, dz = pos[i3 + 2] - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < cr2) {
          const d = Math.sqrt(d2) || 1e-6;
          const push = cr - d;
          pos[i3] += (dx / d) * push;
          pos[i3 + 1] += (dy / d) * push;
          pos[i3 + 2] += (dz / d) * push;
        }
      }
    }

    // 地板
    if (isFinite(floorY)) {
      for (let i = 0; i < this.n; i++) {
        if (pin[i]) continue;
        const i3 = i * 3;
        if (pos[i3 + 1] < floorY) pos[i3 + 1] = floorY;
      }
    }
  }

  updateMesh() {
    const attr = this.geometry.attributes.position;
    attr.array.set(this.pos);
    attr.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}
