import * as T from 'three';
import { Kit, paint } from './kit.js';
import { lookOf, outfitOf } from '../looks.js';

const lerp = (a, b, t) => a + (b - a) * t;
const armGeo = new Map(), legGeo = new Map();
const limb = (map, c, end, l, r) => { const key = c + end; if (!map.has(key)) { const k = new Kit(); k.box(r * 2, l, r * 2, c, 0, -l, 0, { r: r * 0.95 }); k.ball(r * 1.05, end, 0, -l, 0); map.set(key, k.geo()); } return map.get(key); };

export class Agent {
  constructor(p, roleColor) {
    this.id = p.id; const L = lookOf(p.look), shirt = outfitOf(p.role, L.tone, p.founder).main, pants = ['#2F3560', '#4B5280', '#3A3F55'][L.tone];
    const root = this.root = new T.Group(), b = new Kit(), h = new Kit();
    // 身体
    b.box(0.36, 0.42, 0.26, shirt, 0, 0, 0, { r: 0.12 }); b.box(0.37, 0.1, 0.27, pants, 0, -0.03, 0, { r: 0.05 });
    if (p.founder) b.box(0.06, 0.34, 0.02, '#1B1B2F', 0, 0.05, 0.13, { r: 0.01 });
    this.body = b.mesh(paint, true, false); this.body.position.y = 0.34;
    // 头：大头比例，远看也认得出发型
    const R = 0.27; h.ball(R, L.skin, 0, R * 0.9, 0, { sy: 0.95 });
    for (const x of [-0.1, 0.1]) { h.ball(0.034, '#1B1B2F', x, R * 0.88, R * 0.93, { sy: 1.35, sz: 0.5 }); h.ball(0.042, '#FF9E8C', x * 1.75, R * 0.62, R * 0.8, { sy: 0.6, sz: 0.4 }); }
    const c = L.hair, cap = (s = 1.07, th = 1.75) => h.ball(R * s, c, 0, R * 0.95, -0.015, { th, rx: -0.42 });
    if (L.style === 0) { cap(); h.box(0.42, 0.1, 0.12, c, 0.02, R * 1.42, 0.17, { r: 0.05, rz: 0.12 }); }
    if (L.style === 1) { cap(1.09, 1.9); h.box(0.56, 0.34, 0.34, c, 0, 0.0, -0.13, { r: 0.13 }); h.box(0.46, 0.1, 0.1, c, 0, R * 1.35, 0.2, { r: 0.05 }); }
    if (L.style === 2) { cap(); h.ball(0.13, c, 0, R * 2.05, -0.06); }
    if (L.style === 3) { cap(1.09, 1.9); h.box(0.5, 0.56, 0.2, c, 0, -0.24, -0.2, { r: 0.09 }); h.box(0.3, 0.09, 0.1, c, -0.08, R * 1.4, 0.2, { r: 0.04, rz: 0.2 }); }
    if (L.style === 4) { cap(1.05); for (let i = 0; i < 6; i++) h.cone(0.09, 0.2, c, Math.cos(i) * 0.12, R * 1.75, Math.sin(i * 1.7) * 0.1, { rz: -Math.cos(i) * 0.5, rx: Math.sin(i * 1.7) * 0.5 }); }
    if (L.style === 5) { h.ball(R * 1.09, roleColor, 0, R * 1.0, -0.01, { th: 1.45, rx: -0.12 }); h.box(0.36, 0.035, 0.2, roleColor, 0, R * 1.28, 0.28, { r: 0.015 }); h.box(0.5, 0.2, 0.16, c, 0, R * 0.55, -0.17, { r: 0.07 }); }
    if (L.glasses) { for (const x of [-0.1, 0.1]) h.ring(0.068, 0.012, '#1B1B2F', x, R * 0.88, R * 0.98); h.box(0.07, 0.014, 0.014, '#1B1B2F', 0, R * 0.88, R * 1.0, { r: 0 }); }
    if (L.phones) { h.ring(R * 1.12, 0.022, '#FFFFFF', 0, R * 0.95, 0, { arc: Math.PI }); for (const x of [-1, 1]) h.ball(0.075, '#FFFFFF', x * R * 1.08, R * 0.85, 0, { sx: 0.55 }); }
    this.head = h.mesh(paint, true, false); this.head.position.y = 0.76;
    const mk = (g, x, y) => { const m = new T.Mesh(g, paint); m.position.set(x, y, 0); return m; };
    this.aL = mk(limb(armGeo, shirt, L.skin, 0.27, 0.055), -0.225, 0.71); this.aR = mk(limb(armGeo, shirt, L.skin, 0.27, 0.055), 0.225, 0.71);
    this.lL = mk(limb(legGeo, pants, '#FFFFFF', 0.27, 0.07), -0.095, 0.36); this.lR = mk(limb(legGeo, pants, '#FFFFFF', 0.27, 0.07), 0.095, 0.36);
    root.add(this.body, this.head, this.aL, this.aR, this.lL, this.lR);
    this.hit = new T.Mesh(new T.BoxGeometry(0.75, 1.5, 0.75)); this.hit.position.y = 0.7; this.hit.visible = false; this.hit.userData.pick = { type: 'person', id: p.id }; root.add(this.hit);
    this.phase = Math.random() * 10; this.path = []; this.face = 0; this.act = 'stand'; this.lift = 0; this.on = true; this.pop = 0;
    this.sel = false;
  }
  walkTo(path, face, act) { this.path = path; this.goalFace = face; this.goalAct = act; }
  update(dt, t, speed) {
    const r = this.root;
    if (this.path.length) {
      const n = this.path[0], dx = n.x - r.position.x, dz = n.z - r.position.z, d = Math.hypot(dx, dz), v = speed * dt;
      this.act = 'walk'; this.face = Math.atan2(dx, dz);
      if (d <= v) { r.position.x = n.x; r.position.z = n.z; this.path.shift(); if (!this.path.length) { this.act = this.goalAct; this.face = this.goalFace; if (this.onArrive) { const f = this.onArrive; this.onArrive = null; f(); } } }
      else { r.position.x += dx / d * v; r.position.z += dz / d * v; }
    }
    let df = this.face - r.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); r.rotation.y += df * Math.min(1, dt * 12);
    const p = t * 1 + this.phase, k = Math.min(1, dt * 12);
    let aL = 0, aR = 0, lL = 0, lR = 0, y = 0, head = 0, tilt = 0, lean = 0, zL = 0, zR = 0;
    switch (this.act) {
      case 'walk': { const s = Math.sin(p * 11); aL = s * 0.7; aR = -s * 0.7; lL = -s * 0.75; lR = s * 0.75; y = Math.abs(Math.cos(p * 11)) * 0.045; break; }
      case 'work': { y = 0.1; lL = lR = -1.45; aL = -1.15 + Math.sin(p * 17) * 0.13; aR = -1.15 + Math.sin(p * 19 + 1) * 0.13; head = 0.08 + Math.sin(p * 1.3) * 0.04; lean = 0.07; tilt = Math.sin(p * 0.7) * 0.05; break; }
      case 'idle': { y = 0.1; lL = lR = -1.45; aL = -0.35; aR = -2.5; zR = -0.35; head = 0.28; tilt = 0.24 + Math.sin(p * 0.9) * 0.05; lean = -0.06; break; } // 托腮发呆
      case 'sell': { y = 0; aL = -0.2; aR = -2.45; zR = 0.25; head = Math.sin(p * 2.2) * 0.07; tilt = 0.08; lL = Math.sin(p * 1.4) * 0.08; break; }      // 打电话
      case 'rest': { y = 0.12; lL = lR = -1.35; aL = aR = -0.45; head = 0.34 + Math.sin(p * 1.2) * 0.05; tilt = 0.2; lean = -0.16; break; }
      case 'cheer': { const s = Math.abs(Math.sin(p * 6)); y = s * 0.26; aL = aR = -2.9; zL = -0.3 - s * 0.3; zR = 0.3 + s * 0.3; head = -0.12; lL = -s * 0.2; lR = s * 0.2; break; }
      default: { y = 0; aL = Math.sin(p * 1.6) * 0.04; aR = -aL; head = Math.sin(p * 0.8) * 0.05; }
    }
    this.lift = lerp(this.lift, y + (this.sel ? 0.06 + Math.sin(t * 5) * 0.03 : 0), k); r.position.y = this.lift;
    const s = (o, a, v) => { o.rotation[a] = lerp(o.rotation[a], v, k); };
    s(this.aL, 'x', aL); s(this.aR, 'x', aR); s(this.aL, 'z', zL); s(this.aR, 'z', zR); s(this.lL, 'x', lL); s(this.lR, 'x', lR);
    s(this.head, 'x', head); s(this.head, 'z', tilt); s(this.body, 'x', lean);
    this.pop = Math.max(0, this.pop - dt * 3); const sc = 1.12 * (1 + Math.sin(this.pop * Math.PI) * 0.18); r.scale.setScalar(sc);
  }
  dispose() { this.body.geometry.dispose(); this.head.geometry.dispose(); this.hit.geometry.dispose(); }
}

/** 网格寻路：桌子、沙发、机柜都是障碍，人不会穿桌子 */
export class Grid {
  constructor(L, block) {
    this.c = 0.4; this.x0 = -L.hw - 3; this.z0 = -L.hd; this.w = Math.ceil((L.W + 3.2) / this.c); this.h = Math.ceil(L.D / this.c); this.b = new Uint8Array(this.w * this.h); this.L = L;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const [x, z] = this.at(i, j); let bad = z < -L.hd + 0.3 || z > L.hd - 0.2 || x > L.hw - 0.2;
      if (x < -L.hw + 0.25 && Math.abs(z - L.door.z) > 0.45) bad = true;
      if (!bad) for (const r of block) if (x > r[0] - 0.12 && x < r[2] + 0.12 && z > r[1] - 0.12 && z < r[3] + 0.12) { bad = true; break; }
      if (bad) this.b[j * this.w + i] = 1;
    }
  }
  at(i, j) { return [this.x0 + (i + 0.5) * this.c, this.z0 + (j + 0.5) * this.c]; }
  near(x, z) {
    let i = Math.floor((x - this.x0) / this.c), j = Math.floor((z - this.z0) / this.c); i = Math.max(0, Math.min(this.w - 1, i)); j = Math.max(0, Math.min(this.h - 1, j));
    for (let r = 0; r < 8; r++) { let best = -1, bd = 1e9; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= this.w || v >= this.h || this.b[v * this.w + u]) continue; const [px, pz] = this.at(u, v), d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = v * this.w + u; } } if (best >= 0) return best; }
    return j * this.w + i;
  }
  path(ax, az, bx, bz) {
    const s = this.near(ax, az), e = this.near(bx, bz), W = this.w, N = W * this.h, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [[0, s]];
    const ex = e % W, ez = Math.floor(e / W); g[s] = 0;
    const push = n => { heap.push(n); let i = heap.length - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    while (heap.length) {
      const [, c] = pop(); if (done[c]) continue; done[c] = 1; if (c === e) break; const x = c % W, z = Math.floor(c / W);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b) continue; const u = x + a, v = z + b; if (u < 0 || v < 0 || u >= W || v >= this.h) continue; const n = v * W + u; if (this.b[n] || (a && b && (this.b[z * W + u] || this.b[v * W + x]))) continue; const d = g[c] + (a && b ? 1.414 : 1); if (d < g[n]) { g[n] = d; from[n] = c; push([d + Math.hypot(u - ex, v - ez), n]); } }
    }
    const out = []; if (from[e] >= 0 || e === s) for (let c = e; c !== -1; c = from[c]) { const [x, z] = this.at(c % W, Math.floor(c / W)); out.unshift({ x, z }); }
    // 去掉共线的中间点
    const slim = out.filter((p, i) => !i || i === out.length - 1 || Math.abs((p.x - out[i - 1].x) * (out[i + 1].z - p.z) - (p.z - out[i - 1].z) * (out[i + 1].x - p.x)) > 1e-4);
    slim.push({ x: bx, z: bz }); return slim;
  }
}
