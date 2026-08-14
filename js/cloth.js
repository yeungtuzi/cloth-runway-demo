// ============================================================================
// Verlet 布料物理：粒子网格 + 距离约束(结构/剪切/弯曲) + 风 + 碰撞 + 鼠标交互
// 使用扁平 TypedArray 避免 GC，保证 60fps。
// ============================================================================
import * as THREE from 'three';

export class Cloth {
  constructor(rows, cols, width, height) {
    this.rows = rows;
    this.cols = cols;
    this.width = width;
    this.height = height;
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
    this.grabbed = [];      // {i, ox, oy, oz}
    this.grabTarget = null; // Vector3
    this.blow = null;       // {x,y,z,radius,strength}

    this._buildConstraints();
    this._buildMesh();
  }

  idx(r, c) { return r * this.cols + c; }

  _buildConstraints() {
    const { rows, cols, pos } = this;
    const dx = this.width / (cols - 1);
    const dy = this.height / (rows - 1);
    const add = (i, j, rest) => {
      this.conI.push(i); this.conJ.push(j); this.conRest.push(rest);
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = this.idx(r, c);
        // 结构约束
        if (c + 1 < cols) add(i, this.idx(r, c + 1), dx);
        if (r + 1 < rows) add(i, this.idx(r + 1, c), dy);
        // 剪切约束
        if (c + 1 < cols && r + 1 < rows) {
          add(i, this.idx(r + 1, c + 1), Math.hypot(dx, dy));
          add(this.idx(r, c + 1), this.idx(r + 1, c), Math.hypot(dx, dy));
        }
        // 弯曲约束
        if (c + 2 < cols) add(i, this.idx(r, c + 2), dx * 2);
        if (r + 2 < rows) add(i, this.idx(r + 2, c), dy * 2);
      }
    }
  }

  _buildMesh() {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(this.n * 3);
    const uv = new Float32Array(this.n * 2);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = this.idx(r, c);
        uv[i * 2] = c / (this.cols - 1);
        uv[i * 2 + 1] = 1 - r / (this.rows - 1);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = [];
    for (let r = 0; r < this.rows - 1; r++) {
      for (let c = 0; c < this.cols - 1; c++) {
        const a = this.idx(r, c), b = this.idx(r, c + 1);
        const d = this.idx(r + 1, c), e = this.idx(r + 1, c + 1);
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

  // 设置顶边锚点（肩线）。points 为 cols 个世界坐标点。
  setAnchors(points) {
    for (let c = 0; c < this.cols; c++) {
      const i = this.idx(0, c);
      this.pinned[i] = 1;
      this.invMass[i] = 0;
      const p = points[c];
      this.anchor[i * 3] = p.x;
      this.anchor[i * 3 + 1] = p.y;
      this.anchor[i * 3 + 2] = p.z;
      if (!this._initialized) {
        this.pos[i * 3] = p.x;
        this.pos[i * 3 + 1] = p.y;
        this.pos[i * 3 + 2] = p.z;
        this.prev[i * 3] = p.x;
        this.prev[i * 3 + 1] = p.y;
        this.prev[i * 3 + 2] = p.z;
      }
    }
    // 初始化其余行：垂直下垂
    if (!this._initialized) {
      const dy = this.height / (this.rows - 1);
      for (let r = 1; r < this.rows; r++) {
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
      if (dx * dx + dy * dy + dz * dz < r2) {
        this.grabbed.push({ i, ox: dx, oy: dy, oz: dz });
      }
    }
    return this.grabbed.length;
  }
  updateGrab(worldPoint) { if (this.grabTarget) this.grabTarget.copy(worldPoint); }
  release() { this.grabbed.length = 0; this.grabTarget = null; }

  // 鼠标吹动
  setBlow(blow) { this.blow = blow; }

  step(dt, o) {
    // o: { time, windX, windZ, windScale, gravity, damping, iterations }
    const { time, windX, windZ, windScale, gravity, damping, iterations } = o;
    const dt2 = dt * dt;
    const pos = this.pos, prev = this.prev, inv = this.invMass, pin = this.pinned;

    // 抓取目标
    const gt = this.grabTarget;
    const gx = gt ? gt.x : 0, gy = gt ? gt.y : 0, gz = gt ? gt.z : 0;

    // —— 积分 ——
    for (let i = 0; i < this.n; i++) {
      const i3 = i * 3;
      if (pin[i]) {
        // 锚点跟随
        pos[i3] = this.anchor[i3];
        pos[i3 + 1] = this.anchor[i3 + 1];
        pos[i3 + 2] = this.anchor[i3 + 2];
        prev[i3] = pos[i3]; prev[i3 + 1] = pos[i3 + 1]; prev[i3 + 2] = pos[i3 + 2];
        continue;
      }
      const px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
      let vx = (px - prev[i3]) * damping;
      let vy = (py - prev[i3 + 1]) * damping;
      let vz = (pz - prev[i3 + 2]) * damping;

      // 加速度：重力 + 风(含湍流)
      const turb = Math.sin(px * 2.3 + time * 3.1) * 0.4
                 + Math.cos(pz * 1.9 - time * 2.3) * 0.4
                 + Math.sin(py * 1.7 + time * 1.4) * 0.2;
      const wf = windScale * (1 + turb);
      let ax = windX * wf;
      let ay = -gravity;
      let az = windZ * wf;

      // 鼠标吹动（排斥力）
      if (this.blow) {
        const b = this.blow;
        const dx = px - b.x, dy = py - b.y, dz = pz - b.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < b.radius * b.radius && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const f = (1 - d / b.radius) * b.strength;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
          az += (dz / d) * f;
        }
      }

      prev[i3] = px; prev[i3 + 1] = py; prev[i3 + 2] = pz;
      pos[i3] = px + vx + ax * dt2;
      pos[i3 + 1] = py + vy + ay * dt2;
      pos[i3 + 2] = pz + vz + az * dt2;
    }

    // 抓取：把被抓粒子钉到目标点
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
        let dx = pos[b3] - pos[a3];
        let dy = pos[b3 + 1] - pos[a3 + 1];
        let dz = pos[b3 + 2] - pos[a3 + 2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 1e-8) continue;
        const wa = inv[a], wb = inv[b];
        const ws = wa + wb;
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
      const cx = col[0], cy = col[1], cz = col[2], cr = col[3];
      const cr2 = cr * cr;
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
  }

  updateMesh() {
    const attr = this.geometry.attributes.position;
    attr.array.set(this.pos);
    attr.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}
