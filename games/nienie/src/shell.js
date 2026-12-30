// 外壳怎么裂：每片有自己的强度，受力累积成损伤；超过 1 就裂开，再把一部分力传给相邻的壳片。
// 只管规则，不碰画面。

/** 按住 t 秒时手指用的力（0～1）：头 0.2 秒不算力，所以轻点永远不会碎 */
export const force = t => Math.pow(Math.min(1, Math.max(0, (t - 0.2) / 0.42)), 0.85);

export class Fracture {
  /** shell：makeShell 的结果；mat：rate 损伤速度、spread 传给邻居的比例、jitter 强度随机 */
  constructor(shell, mat, R, P) {
    this.P = P; const np = this.np = shell.pieces.length; this.shell = shell; this.mat = mat; this.R = R;
    this.D = new Float32Array(np); this.str = new Float32Array(np); this.state = new Uint8Array(np); this.origin = new Float32Array(np * 3); this.from = new Int16Array(np).fill(-1);
    for (let i = 0; i < np; i++) this.str[i] = (1 - mat.jitter + R() * mat.jitter * 2) * Math.sqrt(shell.pieces[i].area / (shell.pieces.reduce((s, p) => s + p.area, 0) / np));
    this.q = []; this.t = 0; this.events = []; this.broken = 0;
  }
  /** 手指在 c 处用力 F（0～1）按了 dt 秒；radius 是受力范围 */
  load(c, F, radius, dt, boost = 1) {
    const P = this.shell.pieces, r2 = radius * radius;
    for (let i = 0; i < this.np; i++) {
      if (this.state[i]) continue; const p = P[i].center, q = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2, w = Math.exp(-q / r2), f = F * w; if (f < 0.12) continue;
      if (this.D[i] === 0) this.origin.set(c, i * 3);
      this.D[i] += this.mat.rate * (f - 0.08) * dt * boost / this.str[i]; this.dirtyCrack(i);
      if (this.D[i] >= 1) this.crack(i, 0, -1, c);
    }
  }
  /** 第 i 片裂开 */
  crack(i, hop, from, at) {
    if (this.state[i]) return; this.state[i] = 1; this.D[i] = Math.max(1, this.D[i]); this.broken++; this.events.push({ type: 'break', i, hop, from, at }); this.dirtyCrack(i);
    const p = this.shell.pieces[i];
    for (let k = 0; k < p.nb.length; k++) {
      const j = p.nb[k]; if (this.state[j]) continue; this.str[j] *= 0.85; // 边露出来就更容易掉
      if (hop >= 3) continue; const o = this.mid(i, j), amt = this.mat.spread * (0.55 + this.R() * 0.8) * (1 - hop * 0.28);
      this.q.push({ at: this.t + 0.03 + this.R() * 0.06 + hop * 0.02, j, amt, hop: hop + 1, from: i, o });
    }
  }
  /** 时间往前走：传出去的裂纹按顺序到达 */
  update(dt) {
    this.t += dt; if (!this.q.length) return;
    const due = this.q.filter(e => e.at <= this.t); this.q = this.q.filter(e => e.at > this.t);
    for (const e of due) {
      if (this.state[e.j]) continue; if (this.D[e.j] === 0) this.origin.set(e.o, e.j * 3);
      this.D[e.j] += e.amt; this.from[e.j] = e.from; this.events.push({ type: 'spread', i: e.j, from: e.from }); this.dirtyCrack(e.j);
      if (this.D[e.j] >= 1) this.crack(e.j, e.hop, e.from, e.o);
    }
  }
  /** 手指蹭过：已经有裂纹的壳片会被蹭掉 */
  sweep(c, radius, minD) { const P = this.shell.pieces, out = []; for (let i = 0; i < this.np; i++) { if (this.state[i] || this.D[i] < minD) continue; const p = P[i].center; if ((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2 < radius * radius) { this.crack(i, 3, -1, c); out.push(i); } } return out; }
  /** 裂纹画多长：损伤到 0.18 才开始有细纹 */
  crackLen(i) { const d = this.D[i]; return d < 0.18 ? 0 : Math.min(1, (d - 0.18) / 0.82) * this.shell.pieces[i].radius * 2.4 + (this.state[i] ? 9 : 0); }
  dirtyCrack(i) { (this.dirty || (this.dirty = new Set())).add(i); for (const j of this.shell.pieces[i].nb) this.dirty.add(j); }
  /** 两片交界的中点：传过去的裂纹从这里开始 */
  mid(i, j) { const P = this.P, o = [0, 0, 0]; let n = 0; for (const [a, b, q] of this.shell.pieces[i].bound) if (q === j) { for (let k = 0; k < 3; k++) o[k] += P[a * 3 + k] + P[b * 3 + k]; n += 2; } return n ? o.map(x => x / n) : this.shell.pieces[i].center; }
  ratio() { return this.broken / this.np; }
  take() { const e = this.events; this.events = []; return e; }
}
