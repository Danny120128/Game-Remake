// 流心、出沙、碎屑：都是数量有上限的小颗粒，旧的循环再用，越玩也不会越卡。
import * as T from 'three';

const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), _c = new T.Color(), UP = new T.Vector3(0, 1, 0);
const R = (a, b) => a + Math.random() * (b - a);

/** 一池颗粒：位置、速度、大小、状态都在数组里，画的时候一次性写进 InstancedMesh */
class Pool {
  constructor(scene, geo, mat, max) {
    this.mesh = new T.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.max = max; this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.items = []; this.next = 0; scene.add(this.mesh);
  }
  spawn(o) { let it; if (this.items.length < this.max) { it = {}; this.items.push(it); } else { it = this.items[this.next]; this.next = (this.next + 1) % this.max; } Object.assign(it, { age: 0, dead: false, spin: R(0, 6.28) }, o); return it; }
  clear() { this.items = []; this.next = 0; this.mesh.count = 0; }
  draw(fn) {
    let n = 0; for (const it of this.items) { if (it.dead) continue; fn(it, _p, _q, _s); _m.compose(_p, _q, _s); this.mesh.setMatrixAt(n, _m); _c.setRGB(it.c[0], it.c[1], it.c[2]); this.mesh.setColorAt(n, _c); n++; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Fluid {
  constructor(scene) {
    this.scene = scene;
    const drop = new T.IcosahedronGeometry(1, 2), wet = new T.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0 });
    const grain = new T.IcosahedronGeometry(1, 0), dry = new T.MeshStandardMaterial({ roughness: 0.8 }), shard = new T.TetrahedronGeometry(1), hard = new T.MeshStandardMaterial({ roughness: 0.35 });
    this.drops = new Pool(scene, drop, wet, 70); this.grains = new Pool(scene, grain, dry, 260); this.crumbs = new Pool(scene, shard, hard, 320);
    this.geos = [drop, grain, shard]; this.mats = [wet, dry, hard];
  }
  clear() { this.drops.clear(); this.grains.clear(); this.crumbs.clear(); }
  count() { return this.drops.items.filter(x => !x.dead).length + this.grains.items.length + this.crumbs.items.length; }
  /** 在软芯表面第 v 个顶点挤出一滴，贴着表面往下流 */
  ooze(v, c, r) { return this.drops.spawn({ st: 'surf', v, rest: null, r: r || R(0.045, 0.075), c, life: R(2.5, 4.5), vx: 0 }); }
  /** 从世界坐标 p 喷出去 */
  fling(p, vel, c, r) { return this.drops.spawn({ st: 'air', p: p.clone(), vel: vel.clone(), r: r || R(0.03, 0.06), c }); }
  sand(p, vel, c) { return this.grains.spawn({ st: 'air', p: p.clone(), vel, r: R(0.012, 0.022), c: c.map(x => x * R(0.85, 1.1)) }); }
  crumb(p, vel, c) { return this.crumbs.spawn({ st: 'air', p: p.clone(), vel, r: R(0.018, 0.038), c: c.map(x => x * R(0.88, 1.08)), axis: new T.Vector3(R(-1, 1), R(-1, 1), R(-1, 1)).normalize() }); }
  /**
   * 一帧。toy：捏捏的 Object3D；core：软芯；grid：找最近顶点；g：重力。
   * 回调：onDrip 液滴落桌，onWet 在软芯上留下拖痕
   */
  step(dt, toy, core, grid, on) {
    let busy = false; const inv = _q.copy(toy.quaternion).invert(), gl = new T.Vector3(0, -1, 0).applyQuaternion(inv), X = core.X, N = core.N, P = core.m.P;
    for (const d of this.drops.items) {
      if (d.dead) continue; d.age += dt; busy = true;
      if (d.st === 'surf') {
        if (!d.rest) d.rest = new T.Vector3(P[d.v * 3], P[d.v * 3 + 1], P[d.v * 3 + 2]);
        const n = new T.Vector3(N[d.v * 3], N[d.v * 3 + 1], N[d.v * 3 + 2]), tg = gl.clone().addScaledVector(n, -gl.dot(n)), sp = 0.28 * (0.5 + d.r * 8) * Math.min(1, d.age * 2);
        d.rest.addScaledVector(tg, sp * dt); const v = grid.near(d.rest.x, d.rest.y, d.rest.z); if (v >= 0) d.v = v;
        if (Math.random() < dt * 14) on.wet(d.v, d.r); d.r -= dt * 0.006;
        const under = n.dot(gl) > 0.55 || (tg.length() < 0.15 && d.age > 1.2 && Math.random() < dt * 0.6);
        if (under || d.r < 0.02 || d.age > d.life) { if (d.r < 0.02) { d.dead = true; continue; } d.st = 'air'; d.p = this.local(toy, X, N, d).clone(); d.vel = new T.Vector3(0, -0.2, 0); }
      } else if (d.st === 'air') {
        d.vel.y -= 14 * dt; d.p.addScaledVector(d.vel, dt);
        if (d.p.y < d.r * 0.2) { d.p.y = 0.004; d.st = 'flat'; d.age = 0; on.drip(d.p); }
      } else if (d.st === 'flat') { if (d.age > 40) d.dead = true; }
    }
    for (const P of [this.grains, this.crumbs]) for (const g of P.items) {
      if (g.st !== 'air') continue; busy = true; g.vel.y -= 14 * dt; g.p.addScaledVector(g.vel, dt); g.spin += dt * 9;
      if (g.p.y < g.r * 0.5) { g.p.y = g.r * 0.5; if (Math.abs(g.vel.y) > 0.6 && P === this.crumbs) { g.vel.y *= -0.3; g.vel.x *= 0.5; g.vel.z *= 0.5; } else g.st = 'rest'; }
    }
    // 画
    this.drops.draw((d, p, q, s) => {
      if (d.st === 'surf') { p.copy(this.local(toy, X, N, d)); q.identity(); s.setScalar(d.r * Math.min(1, d.age * 4)); }
      else if (d.st === 'air') { p.copy(d.p); q.identity(); const k = Math.min(1.6, 1 + d.vel.length() * 0.06); s.set(d.r / Math.sqrt(k), d.r * k, d.r / Math.sqrt(k)); }
      else { p.copy(d.p); q.identity(); const k = Math.min(1, d.age * 5); s.set(d.r * (1.2 + k), d.r * 0.22, d.r * (1.2 + k)); }
    });
    for (const P of [this.grains, this.crumbs]) P.draw((g, p, q, s) => { p.copy(g.p); q.setFromAxisAngle(g.axis || UP, g.spin); s.setScalar(g.r); });
    return busy;
  }
  local(toy, X, N, d) { const v = d.v, o = d.r * 0.55; return _p.set(X[v * 3] + N[v * 3] * o, X[v * 3 + 1] + N[v * 3 + 1] * o, X[v * 3 + 2] + N[v * 3 + 2] * o).applyMatrix4(toy.matrixWorld); }
  dispose() { for (const P of [this.drops, this.grains, this.crumbs]) { this.scene.remove(P.mesh); P.mesh.dispose(); } this.geos.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); }
}
