// 粒子：产出的小点、到账的硬币、庆祝的彩纸。都是实例化网格，各占一次绘制。
import * as T from 'three';
import { ROLE, BRAND, MATTER as M } from '../design.js';
const lerp = (a, b, t) => a + (b - a) * t, PAPER = [ROLE.dev.main, ROLE.design.main, ROLE.algo.main, ROLE.biz.main, BRAND.main, '#FFFFFF', BRAND.main];
export class Fx {
  constructor(scene) {
    const mk = (g, m, n) => { const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; x.count = 0; x.setColorAt(0, new T.Color()); scene.add(x); return x; };
    this.dots = mk(new T.SphereGeometry(0.055, 8, 6), new T.MeshBasicMaterial({ toneMapped: false }), 140); this.dotL = [];
    this.coins = mk(new T.CylinderGeometry(0.11, 0.11, 0.03, 16), new T.MeshStandardMaterial({ roughness: 0.3, metalness: 0.7 }), 90); this.coinL = [];
    this.conf = mk(new T.PlaneGeometry(0.13, 0.075), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), 420); this.confL = []; this.o = new T.Object3D(); this.cc = new T.Color(); this.calm = false;
  }
  clear() { this.dotL = []; this.coinL = []; }
  dot(a, b, c) { if (this.dotL.length < 140) this.dotL.push({ a, b, k: 0, d: 0.9 + Math.random() * 0.4, h: 1.3, c, x: a[0], y: a[1], z: a[2] }); }
  coinsAt(x, z, n = 16, y = 1.5) { if (this.calm) n = Math.min(n, 4); for (let i = 0; i < n && this.coinL.length < 90; i++) { const a = Math.random() * 7, s = 0.8 + Math.random() * 1.6; this.coinL.push({ x, y, z, vx: Math.cos(a) * s, vy: 3.6 + Math.random() * 2.2, vz: Math.sin(a) * s + 0.6, r: Math.random() * 7, l: 1.7 + Math.random() * 0.5, c: M.brass }); } }
  confetti(x, z, n = 90, y = 2.3, spread = 3) { if (this.calm) n = Math.min(n, 12); for (let i = 0; i < n && this.confL.length < 420; i++) { const a = Math.random() * 7, s = Math.random() * spread; this.confL.push({ x, y, z, vx: Math.cos(a) * s, vy: 3 + Math.random() * 4, vz: Math.sin(a) * s, r: Math.random() * 7, w: 3 + Math.random() * 6, l: 2.8 + Math.random() * 1.8, c: PAPER[i % 7] }); } }
  update(dt) {
    const o = this.o, draw = (mesh, list, step) => { for (let i = list.length - 1; i >= 0; i--) if (!step(list[i])) list.splice(i, 1); mesh.count = list.length; if (!list.length) return; list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); o.scale.setScalar(p.s ?? 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, this.cc.set(p.c)); }); mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; };
    draw(this.dots, this.dotL, p => { p.k += dt / p.d; if (p.k >= 1) return false; const k = p.k; p.x = lerp(p.a[0], p.b[0], k); p.z = lerp(p.a[2], p.b[2], k); p.y = lerp(p.a[1], p.b[1], k) + Math.sin(k * Math.PI) * p.h; p.s = 0.6 + Math.sin(k * Math.PI) * 0.7; return true; });
    draw(this.coins, this.coinL, p => { p.l -= dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } p.r += dt * 9; p.rx = Math.PI / 2; p.rz = p.r; p.s = Math.max(0.01, Math.min(1, p.l * 3)); return p.l > 0; });
    draw(this.conf, this.confL, p => { p.l -= dt; p.vy = Math.max(p.vy - 5.5 * dt, -1.5); p.vx *= 0.985; p.vz *= 0.985; p.x += (p.vx + Math.sin(p.r * 0.6) * 0.3) * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt; if (p.y > 0.04) { p.r += dt * p.w; p.rx = p.r; p.ry = p.r * 0.7; } else { p.rx = -Math.PI / 2; } p.s = Math.max(0.01, Math.min(1, p.l * 2)); return p.l > 0; });
  }
}
