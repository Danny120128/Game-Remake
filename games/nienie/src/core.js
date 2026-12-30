// 软芯：形变分两部分。U 是永久的凹痕（松手也留着），E 是会慢慢停下来的弹性晃动。
// 手指按成一个小球压进去，压出去的体积推到旁边鼓起来，大致保持体积。
import { normals, Bvh } from './geom.js';

export class Core {
  /** m：makeCore 的结果；mat：plastic 永久占比、freq 晃动频率、damp 阻尼、flow 每秒最多变形多少、give 最多能变形多少、stretch 拉长倍数 */
  constructor(m, mat) {
    this.m = m; this.mat = mat; const n = this.n = m.n;
    this.U = new Float32Array(n * 3); this.E = new Float32Array(n * 3); this.V = new Float32Array(n * 3); this.X = Float32Array.from(m.P); this.N = Float32Array.from(m.N);
    this.lim = new Float32Array(n).fill(mat.give); this.reveal = new Float32Array(n); this.crumb = new Float32Array(n); this.wet = new Float32Array(n);
    this.act = new Uint8Array(n); this.held = new Uint8Array(n); this.list = []; this.hitList = []; this.hit = new Uint8Array(n); this.dirty = true; this.fxDirty = true; this.bvh = (m.bvh || (m.bvh = new Bvh(m.P, m.idx))).clone(); this.Xs = Float32Array.from(m.P); this.energy = 0; this.dented = 0;
  }
  /** 每个顶点最多能被压多深（被完整的壳盖住时很小） */
  setLim(i, v) { this.lim[i] = v; }
  /** 把一次位移 d（三维）按永久/弹性分开加到顶点 i 上 */
  add(i, dx, dy, dz, p = this.mat.plastic) {
    const k = i * 3, U = this.U, E = this.E; U[k] += dx * p; U[k + 1] += dy * p; U[k + 2] += dz * p; E[k] += dx * (1 - p); E[k + 1] += dy * (1 - p); E[k + 2] += dz * (1 - p);
    const tx = U[k] + E[k], ty = U[k + 1] + E[k + 1], tz = U[k + 2] + E[k + 2], l = Math.hypot(tx, ty, tz), L = this.lim[i];
    if (l > L) { const s = L / l; U[k] *= s; U[k + 1] *= s; U[k + 2] *= s; E[k] *= s; E[k + 1] *= s; E[k + 2] *= s; }
    if (!this.act[i]) { this.act[i] = 1; this.list.push(i); } this.dirty = true;
  }
  /**
   * 手指按下去：指尖是半径 rf 的球，从接触点 c 沿方向 d 压进 depth。
   * 返回这一帧被推开的体积（声音和流心用）。
   */
  press(c, d, depth, rf, dt, hold = true) {
    const X = this.X, n = this.n, A = this.m.area, sx = c[0] + d[0] * (depth - rf), sy = c[1] + d[1] * (depth - rf), sz = c[2] + d[2] * (depth - rf), r2 = rf * rf, outer = rf * 2.6, o2 = outer * outer, maxStep = this.mat.flow * dt;
    let vol = 0; const ring = [], hit = this.hit; hit.fill(0); this.hitList = []; if (hold) this.held.fill(0);
    for (let i = 0; i < n; i++) {
      const dx = X[i * 3] - sx, dy = X[i * 3 + 1] - sy, dz = X[i * 3 + 2] - sz, q = dx * dx + dy * dy + dz * dz; if (q > o2) continue;
      if (q < r2 * 1.2) this.hitList.push(i); // 贴着指尖的点（出馅、声音用）
      if (q < r2) {
        const l = Math.sqrt(q) || 1e-6; let mx = dx / l * rf - dx, my = dy / l * rf - dy, mz = dz / l * rf - dz; const ml = Math.hypot(mx, my, mz); if (ml < 1e-6) continue;
        if (ml > maxStep) { const s = maxStep / ml; mx *= s; my *= s; mz *= s; }
        const k = i * 3, b0 = this.U[k] + this.E[k], b1 = this.U[k + 1] + this.E[k + 1], b2 = this.U[k + 2] + this.E[k + 2];
        this.add(i, mx, my, mz); if (hold) { this.V[i * 3] = this.V[i * 3 + 1] = this.V[i * 3 + 2] = 0; this.held[i] = 1; }
        vol += Math.max(0, -((this.U[k] + this.E[k] - b0) * this.N[k] + (this.U[k + 1] + this.E[k + 1] - b1) * this.N[k + 1] + (this.U[k + 2] + this.E[k + 2] - b2) * this.N[k + 2])) * A[i]; // 只算往里压的那部分 hit[i] = 1;
      } else ring.push(i, Math.sqrt(q));
    }
    if (vol > 0 && ring.length) {
      // 体积推到指尖外一圈
      let W = 0; const w = new Float32Array(ring.length / 2);
      for (let j = 0; j < ring.length; j += 2) { const t = (ring[j + 1] - rf) / (outer - rf); w[j / 2] = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 2; W += w[j / 2] * A[ring[j]]; }
      if (W > 1e-9) { const k = vol * 0.85 / W, N = this.N; for (let j = 0; j < ring.length; j += 2) { const i = ring[j], a = k * w[j / 2]; if (a > 1e-7) { this.add(i, N[i * 3] * a, N[i * 3 + 1] * a, N[i * 3 + 2] * a); hit[i] = 2; } } }
      this.relax(0.18); this.dented += vol;
    }
    this.energy += vol; return vol;
  }
  /** 揉：手指拖过表面，附近的软泥跟着走一点 */
  smear(c, delta, rf, k) {
    const X = this.X, R = rf * 1.5, R2 = R * R; let moved = 0; this.hit.fill(0);
    for (let i = 0; i < this.n; i++) { const dx = X[i * 3] - c[0], dy = X[i * 3 + 1] - c[1], dz = X[i * 3 + 2] - c[2], q = dx * dx + dy * dy + dz * dz; if (q > R2) continue; const w = (1 - q / R2) ** 2 * k; this.add(i, delta[0] * w, delta[1] * w, delta[2] * w); this.hit[i] = 1; moved += w; }
    this.relax(0.12); this.mix(0.25); this.energy += Math.hypot(...delta) * moved * 0.02; return moved;
  }
  /** 抓住一块往外拉：weights 是抓住时算好的 [顶点, 权重, …] */
  grabAt(c, rg) { const X = this.X, out = [], R2 = rg * rg; for (let i = 0; i < this.n; i++) { const q = (X[i * 3] - c[0]) ** 2 + (X[i * 3 + 1] - c[1]) ** 2 + (X[i * 3 + 2] - c[2]) ** 2; if (q < R2) out.push(i, (1 - q / R2) ** 2); } return out; }
  pull(grab, delta) { this.hit.fill(0); const s = this.mat.stretch; for (let j = 0; j < grab.length; j += 2) { const i = grab[j], w = grab[j + 1] * s; this.add(i, delta[0] * w, delta[1] * w, delta[2] * w); this.hit[i] = 1; } this.relax(0.1); this.energy += Math.hypot(...delta) * 0.5; }
  /** 两指从两边挤：沿 a 方向压扁 s，垂直方向鼓出来 */
  squeeze(mid, a, s, dt) {
    const X = this.X, cap = this.mat.flow * dt; this.hit.fill(0); let vol = 0;
    for (let i = 0; i < this.n; i++) {
      const qx = X[i * 3] - mid[0], qy = X[i * 3 + 1] - mid[1], qz = X[i * 3 + 2] - mid[2], al = qx * a[0] + qy * a[1] + qz * a[2];
      let dx = -a[0] * al * s + (qx - a[0] * al) * s * 0.5, dy = -a[1] * al * s + (qy - a[1] * al) * s * 0.5, dz = -a[2] * al * s + (qz - a[2] * al) * s * 0.5; const l = Math.hypot(dx, dy, dz);
      if (l < 1e-6) continue; if (l > cap) { dx *= cap / l; dy *= cap / l; dz *= cap / l; } this.add(i, dx, dy, dz); this.hit[i] = 1; vol += Math.abs(al * s) * this.m.area[i];
    }
    this.energy += vol; return vol;
  }
  /** 把刚动过的地方抹平一点，免得出现尖角 */
  relax(k) {
    const { adj, start } = this.m, U = this.U, hit = this.hit;
    for (let i = 0; i < this.n; i++) {
      if (!hit[i]) continue; let ax = 0, ay = 0, az = 0; const c = start[i + 1] - start[i];
      for (let j = start[i]; j < start[i + 1]; j++) { const v = adj[j] * 3; ax += U[v]; ay += U[v + 1]; az += U[v + 2]; }
      U[i * 3] += (ax / c - U[i * 3]) * k; U[i * 3 + 1] += (ay / c - U[i * 3 + 1]) * k; U[i * 3 + 2] += (az / c - U[i * 3 + 2]) * k;
    }
  }
  /** 揉的时候，露出来的馅和混进去的碎壳跟着匀开 */
  mix(k) {
    const { adj, start } = this.m, hit = this.hit;
    for (const F of [this.reveal, this.crumb, this.wet]) for (let i = 0; i < this.n; i++) { if (!hit[i]) continue; let s = 0; for (let j = start[i]; j < start[i + 1]; j++) s += F[adj[j]]; F[i] += (s / (start[i + 1] - start[i]) - F[i]) * k; }
    this.fxDirty = true;
  }
  /** 压得够深的地方露出里面的馅。depth 是要压多深才见到，only 限定区域（荷包蛋只在蛋黄那块） */
  uncover(depth, only) {
    const U = this.U, N0 = this.m.N, tag = this.m.tag; let got = 0;
    for (let i = 0; i < this.n; i++) {
      if (!this.hit[i]) continue; if (only && tag[i] < 0.3) continue;
      const din = -(U[i * 3] * N0[i * 3] + U[i * 3 + 1] * N0[i * 3 + 1] + U[i * 3 + 2] * N0[i * 3 + 2]), r = Math.min(1, Math.max(0, (din - depth * 0.7) / (depth * 0.6)));
      if (r > this.reveal[i]) { got += r - this.reveal[i]; this.reveal[i] = r; this.fxDirty = true; }
    }
    return got;
  }
  /** 在 c 附近撒上碎壳 */
  crumbAt(c, R, amt, cap) { const X = this.X, R2 = R * R; for (let i = 0; i < this.n; i++) { const q = (X[i * 3] - c[0]) ** 2 + (X[i * 3 + 1] - c[1]) ** 2 + (X[i * 3 + 2] - c[2]) ** 2; if (q < R2 && this.crumb[i] < cap) { this.crumb[i] = Math.min(cap, this.crumb[i] + amt * (1 - q / R2)); this.fxDirty = true; } } }
  wetAt(i, amt, R) { const X = this.X, R2 = R * R, cx = X[i * 3], cy = X[i * 3 + 1], cz = X[i * 3 + 2], { adj, start } = this.m, seen = [i]; this.wet[i] = Math.min(1, this.wet[i] + amt); for (let j = start[i]; j < start[i + 1]; j++) { const v = adj[j]; if ((X[v * 3] - cx) ** 2 + (X[v * 3 + 1] - cy) ** 2 + (X[v * 3 + 2] - cz) ** 2 < R2) this.wet[v] = Math.min(1, this.wet[v] + amt * 0.6); } this.fxDirty = true; }
  /** 一帧：弹性部分晃一晃再停下来 */
  step(dt, calm) {
    const w = Math.PI * 2 * this.mat.freq, z = calm ? 0.9 : this.mat.damp, E = this.E, V = this.V, keep = [];
    for (const i of this.list) {
      const k = i * 3; let alive = false; if (this.held[i]) { keep.push(i); continue; } // 手指还按着的地方不回弹
      for (let c = 0; c < 3; c++) { V[k + c] += (-w * w * E[k + c] - 2 * z * w * V[k + c]) * dt; E[k + c] += V[k + c] * dt; if (Math.abs(E[k + c]) > 2e-5 || Math.abs(V[k + c]) > 2e-4) alive = true; }
      if (alive) keep.push(i); else { E[k] = E[k + 1] = E[k + 2] = V[k] = V[k + 1] = V[k + 2] = 0; this.act[i] = 0; }
    }
    if (this.list.length) this.dirty = true; this.list = keep;
  }
  /** 把位移写进显示用的位置并重算法线；有变化返回 true */
  sync() { if (!this.dirty) return false; const P = this.m.P, X = this.X, U = this.U, E = this.E; for (let k = 0; k < X.length; k++) X[k] = P[k] + U[k] + E[k]; normals(X, this.m.idx, this.N); this.dirty = false; return true; }
  /** 离 p 不到 r 的顶点 */
  near(p, r) { const X = this.X, R2 = r * r, out = []; for (let i = 0; i < this.n; i++) if ((X[i * 3] - p[0]) ** 2 + (X[i * 3 + 1] - p[1]) ** 2 + (X[i * 3 + 2] - p[2]) ** 2 < R2) out.push(i); return out; }
  /** 手指离开：按住的地方可以回弹了 */
  release() { this.held.fill(0); }
  /** 按下那一刻的表面拍个快照：手指拖动时按这个表面找位置，不会越压越深 */
  snap() { this.Xs.set(this.X); this.bvh.refit(this.Xs); }
  ray(o, d) {
    const h = this.bvh.ray(o, d); if (!h) return null; const I = this.m.idx, X = this.Xs, N = this.N, a = I[h.tri * 3], b = I[h.tri * 3 + 1], c = I[h.tri * 3 + 2], w = 1 - h.u - h.v;
    const p = [0, 1, 2].map(k => X[a * 3 + k] * w + X[b * 3 + k] * h.u + X[c * 3 + k] * h.v), nn = [0, 1, 2].map(k => N[a * 3 + k] * w + N[b * 3 + k] * h.u + N[c * 3 + k] * h.v), l = Math.hypot(...nn) || 1;
    return { tri: h.tri, t: h.t, p, n: nn.map(x => x / l), v: w >= h.u && w >= h.v ? a : h.u >= h.v ? b : c };
  }
  /** 整体还剩多少弹性在晃（测试和省电用） */
  moving() { return this.list.length; }
}
