// ============================================================================
// Verlet 布料物理：粒子网格 + 距离约束(结构/剪切/弯曲) + 风 + 碰撞 + 鼠标交互
// 支持片状(sheet) 与 圆筒裙摆(skirt，可 A 字外扩 flare) 两种形态。
// 碰撞支持：球体(sphere) 与 胶囊体(capsule，用于四肢/躯干，防穿模)。
// 使用扁平 TypedArray 避免 GC，保证 60fps。
// ============================================================================
import * as THREE from 'three';

export class Cloth {
  // wrap=true 时 cols 列横向环绕成圆筒；flare=底边半径/顶边半径（A 字裙，1=直筒）
  // train=拖尾量（0~1）：后摆比前摆长，长裙曳地
  constructor(rows, cols, width, height, wrap = false, flare = 1, train = 0) {
    this.rows = rows;
    this.cols = cols;
    this.width = width;    // 片状=顶边宽；圆筒=腰围周长
    this.height = height;  // 前摆（最短处）下垂长度
    this.wrap = wrap;
    this.flare = flare;
    this.train = train;
    this.n = rows * cols;

    this.pos = new Float32Array(this.n * 3);
    this.prev = new Float32Array(this.n * 3);
    this.invMass = new Float32Array(this.n).fill(1);
    this.pinned = new Uint8Array(this.n);
    this.anchor = new Float32Array(this.n * 3);

    // 每行半径（圆筒，用于 A 字外扩）
    const topR = this.width / (Math.PI * 2);
    this.radiusAtRow = new Float32Array(rows);
    for (let r = 0; r < rows; r++) {
      this.radiusAtRow[r] = topR * (1 + (flare - 1) * (r / Math.max(1, rows - 1)));
    }
    // 每列裙长（曳地拖尾：前短后长）。a=π/2 为前(+Z)，a=3π/2 为后(-Z)
    this.hemLen = new Float32Array(cols);
    this.hemStep = new Float32Array(cols);
    for (let c = 0; c < cols; c++) {
      const a = (c / cols) * Math.PI * 2;
      const profile = (1 - Math.sin(a)) / 2;
      this.hemLen[c] = height * (1 + train * profile);
      this.hemStep[c] = this.hemLen[c] / Math.max(1, rows - 1);
    }

    this.conI = [];
    this.conJ = [];
    this.conRest = [];

    this.colliders = [];   // 球体 [x,y,z,r]
    this.capsules = [];    // 胶囊 [x1,y1,z1,x2,y2,z2,r]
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
    const add = (i, j, rest) => { this.conI.push(i); this.conJ.push(j); this.conRest.push(rest); };
    const c1 = (c) => (c + 1) % cols;
    const c2 = (c) => (c + 2) % cols;
    const chord = (r, steps) => 2 * this.radiusAtRow[r] * Math.sin((steps * Math.PI) / cols);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = this.idx(r, c);
        const hasH = wrap || c + 1 < cols;
        const dy = this.hemStep[c];
        // 结构
        if (hasH) {
          const dx = wrap ? chord(r, 1) : this.width / (cols - 1);
          add(i, this.idx(r, c1(c)), dx);
        }
        if (r + 1 < rows) add(i, this.idx(r + 1, c), dy);
        // 剪切
        if (hasH && r + 1 < rows) {
          const ch = wrap ? (chord(r, 1) + chord(r + 1, 1)) / 2 : this.width / (cols - 1);
          const dyA = (this.hemStep[c] + this.hemStep[c1(c)]) / 2;
          const d = Math.hypot(ch, dyA);
          add(i, this.idx(r + 1, c1(c)), d);
          add(this.idx(r, c1(c)), this.idx(r + 1, c), d);
        }
        // 弯曲
        if (wrap || c + 2 < cols) {
          const bh = wrap ? chord(r, 2) : (this.width / (cols - 1)) * 2;
          add(i, this.idx(r, c2(c)), bh);
        }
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

  // —— 片状初始化 ——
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

  // —— 圆筒裙摆初始化（A 字外扩） ——
  initSkirt(center, topY) {
    for (let r = 0; r < this.rows; r++) {
      const rad = this.radiusAtRow[r];
      for (let c = 0; c < this.cols; c++) {
        const i = this.idx(r, c);
        const a = (c / this.cols) * Math.PI * 2;
        const x = center.x + rad * Math.cos(a);
        const y = topY - r * this.hemStep[c];
        const z = center.z + rad * Math.sin(a);
        this.pos[i * 3] = x; this.prev[i * 3] = x;
        this.pos[i * 3 + 1] = y; this.prev[i * 3 + 1] = y;
        this.pos[i * 3 + 2] = z; this.prev[i * 3 + 2] = z;
      }
    }
    this._initialized = true;
  }

  // 设置顶边锚点（世界坐标，cols 个点）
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

  // 设置底边锚点（世界坐标，cols 个点），用于裙身（上下边缘皆固定）
  setBottomAnchors(points) {
    const r = this.rows - 1;
    for (let c = 0; c < this.cols; c++) {
      const i = this.idx(r, c);
      this.pinned[i] = 1;
      this.invMass[i] = 0;
      const p = points[c];
      this.anchor[i * 3] = p.x;
      this.anchor[i * 3 + 1] = p.y;
      this.anchor[i * 3 + 2] = p.z;
    }
  }

  addCollider(cx, cy, cz, r) { this.colliders.push([cx, cy, cz, r]); }
  addCapsule(x1, y1, z1, x2, y2, z2, r) { this.capsules.push([x1, y1, z1, x2, y2, z2, r]); }
  clearColliders() { this.colliders.length = 0; this.capsules.length = 0; }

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
      let ax = windX * wf, ay = -gravity, az = windZ * wf;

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

    // —— 距离约束 ——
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

    // —— 碰撞（球体） ——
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

    // —— 碰撞（胶囊体：线段 + 半径） ——
    for (let k = 0; k < this.capsules.length; k++) {
      const cp = this.capsules[k];
      const ax = cp[0], ay = cp[1], az = cp[2];
      const bx = cp[3], by = cp[4], bz = cp[5];
      const cr = cp[6], cr2 = cr * cr;
      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const ab2 = abx * abx + aby * aby + abz * abz || 1e-9;
      for (let i = 0; i < this.n; i++) {
        if (pin[i]) continue;
        const i3 = i * 3;
        const px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
        let t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / ab2;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        const cx = ax + abx * t, cy = ay + aby * t, cz = az + abz * t;
        let dx = px - cx, dy = py - cy, dz = pz - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < cr2) {
          let d = Math.sqrt(d2);
          if (d < 1e-6) { dx = 0; dy = 1; dz = 0; d = 1; } // 退化：沿 +Y 推出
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
