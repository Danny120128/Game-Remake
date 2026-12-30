// 造型和外壳：软芯是一张能变形的网格；外壳贴着软芯，预先切成几十片不规则的碎片，记下谁挨着谁。
// 这里只做数学，不碰渲染，Node 里也能跑（自动测试用）。
export const rng = seed => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** 三维数值噪声，0～1 */
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), a = x - xi, b = y - yi, c = z - zi, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  const h000 = hash(xi, yi, zi), h100 = hash(xi + 1, yi, zi), h010 = hash(xi, yi + 1, zi), h110 = hash(xi + 1, yi + 1, zi), h001 = hash(xi, yi, zi + 1), h101 = hash(xi + 1, yi, zi + 1), h011 = hash(xi, yi + 1, zi + 1), h111 = hash(xi + 1, yi + 1, zi + 1);
  const x00 = h000 + (h100 - h000) * u, x10 = h010 + (h110 - h010) * u, x01 = h001 + (h101 - h001) * u, x11 = h011 + (h111 - h011) * u, y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fract = x => x - Math.floor(x);

/** 带索引的二十面体细分球 */
export function icosphere(level) {
  const t = (1 + Math.sqrt(5)) / 2, v = [];
  const add = (x, y, z) => { const l = Math.hypot(x, y, z); v.push(x / l, y / l, z / l); return v.length / 3 - 1; };
  [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].forEach(p => add(...p));
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let l = 0; l < level; l++) {
    const cache = new Map(), mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = cache.get(k); if (m === undefined) { m = add((v[a * 3] + v[b * 3]) / 2, (v[a * 3 + 1] + v[b * 3 + 1]) / 2, (v[a * 3 + 2] + v[b * 3 + 2]) / 2); cache.set(k, m); } return m; };
    const nf = []; for (const [a, b, c] of faces) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); } faces = nf;
  }
  return { pos: new Float32Array(v), idx: Uint32Array.from(faces.flat()) };
}
/** 经纬球：纬线圈是整齐的一圈，扁的东西（荷包蛋）边缘才不会出锯齿 */
function uvSphere(nlat, nlon) {
  const pos = [0, 1, 0], idx = [];
  for (let i = 1; i < nlat; i++) { const ph = i / nlat * Math.PI; for (let j = 0; j < nlon; j++) { const th = j / nlon * Math.PI * 2; pos.push(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)); } }
  pos.push(0, -1, 0); const last = pos.length / 3 - 1, at = (i, j) => 1 + (i - 1) * nlon + (j % nlon);
  for (let j = 0; j < nlon; j++) idx.push(0, at(1, j + 1), at(1, j));
  for (let i = 1; i < nlat - 1; i++) for (let j = 0; j < nlon; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); idx.push(a, b, c, a, c, d); }
  for (let j = 0; j < nlon; j++) idx.push(last, at(nlat - 1, j), at(nlat - 1, j + 1));
  return { pos: new Float32Array(pos), idx: Uint32Array.from(idx) };
}
/** 圆环网格：u 绕大圈，v 绕管子 */
function torusGrid(nu, nv) {
  const uv = new Float32Array(nu * nv * 2), idx = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = i * nv + j; uv[k * 2] = i / nu * Math.PI * 2; uv[k * 2 + 1] = j / nv * Math.PI * 2; const a = k, b = ((i + 1) % nu) * nv + j, c = ((i + 1) % nu) * nv + (j + 1) % nv, d = i * nv + (j + 1) % nv; idx.push(a, d, b, b, d, c); }
  return { uv, idx: Uint32Array.from(idx) };
}
const sq = (q, n) => Math.sign(q) * Math.pow(Math.abs(q), 2 / n);

/**
 * 八种造型。f 把单位球（或圆环参数）变成静止时的形状，单位大约是半个身长。
 * tag：每个顶点的区域标记（蛋黄、肉垫），groove：外壳上的压纹，cell：按格子切壳（菠萝格）。
 */
export const SHAPES = {
  egg: { base: 'sphere', f: (x, y, z) => { const k = 1 + 0.12 * x; return [x * 1.08, y * 0.74 * k * (y < 0 ? 0.93 : 1), z * 0.74 * k]; } },
  bar: { base: 'sphere', f: (x, y, z) => [sq(x, 4) * 1.06, sq(y, 4) * 0.34, sq(z, 4) * 0.62], groove: p => { if (p[1] < 0.2) return 0; const d = Math.min(Math.abs(Math.abs(p[0]) - 0.36), Math.abs(p[2])); return (1 - smooth(0.015, 0.06, d)) * smooth(0.2, 0.3, p[1]); } },
  bun: {
    base: 'sphere', f: (x, y, z) => { const k = 1 + 0.06 * (1 - Math.abs(y)); return [x * k, y > 0 ? y * 0.62 : y * 0.2, z * k]; },
    groove: (p, n) => { if (n[1] < 0.3) return 0; const u = (p[0] + p[2]) / Math.SQRT2 / 0.3, v = (p[0] - p[2]) / Math.SQRT2 / 0.3, d = Math.min(0.5 - Math.abs(fract(u) - 0.5), 0.5 - Math.abs(fract(v) - 0.5)) * 0.3; return (1 - smooth(0.006, 0.026, d)) * smooth(0.3, 0.5, n[1]); },
    cell: (p, n) => n[1] < 0.45 ? null : Math.floor((p[0] + p[2]) / Math.SQRT2 / 0.3) * 97 + Math.floor((p[0] - p[2]) / Math.SQRT2 / 0.3),
  },
  fried: {
    base: 'uv', f: (x, y, z) => {
      const th = Math.atan2(z, x), R = 1.02 + 0.07 * Math.sin(3 * th + 0.5) + 0.045 * Math.sin(5 * th + 2.1) + 0.025 * Math.sin(8 * th + 1), rho = Math.hypot(x, z) || 1e-6, t = 1 - Math.abs(y), r = R * t;
      const rim = Math.sqrt(Math.max(0, 1 - Math.pow(t, 4))), H = y >= 0 ? 0.1 + 0.23 * Math.exp(-((r / 0.34) ** 2)) : -0.07; return [x / rho * r, H * rim, z / rho * r];
    },
    tag: p => p[1] > 0.04 ? Math.exp(-((Math.hypot(p[0], p[2]) / 0.36) ** 2)) : 0,
  },
  donut: { base: 'torus', f: (u, v) => { const R = 0.7, r = 0.35, w = R + r * Math.cos(v); return [w * Math.cos(u), r * 0.92 * Math.sin(v), w * Math.sin(u)]; } },
  ball: { base: 'sphere', f: (x, y, z) => { const k = 1 + 0.05 * (1 - y * y); return [x * 0.95 * k, y > 0 ? y * 0.78 : y * 0.5, z * 0.95 * k]; } },
  stick: { base: 'sphere', f: (x, y, z) => [sq(x, 3) * 1.1, sq(y, 3) * 0.33, sq(z, 3) * 0.4] },
  paw: {
    base: 'sphere', f: (x, y, z) => {
      let p = [x * 0.95, y > 0 ? y * 0.5 : y * 0.22, z * 0.9];
      if (y > 0) { const g = PAW.reduce((s, [a, b, r, h]) => s + h * Math.exp(-(((p[0] - a) ** 2 + (p[2] - b) ** 2) / (r * r))), 0); p[1] += g * Math.min(1, y * 3); }
      return p;
    },
    tag: p => p[1] < 0.2 ? 0 : Math.min(1, PAW.reduce((s, [a, b, r]) => Math.max(s, smooth(0.95, 0.55, Math.hypot(p[0] - a, p[2] - b) / r)), 0)),
  },
};
const PAW = [[0, 0.2, 0.36, 0.1], [-0.58, -0.25, 0.2, 0.17], [-0.22, -0.55, 0.2, 0.19], [0.22, -0.55, 0.2, 0.19], [0.58, -0.25, 0.2, 0.17]];

/** 软芯网格：静止位置、三角形、静止法线、邻接、每个顶点代表的面积 */
export function makeCore(kind, detail = 1) {
  const S = SHAPES[kind]; let P, idx;
  if (S.base === 'torus') { const g = torusGrid(Math.round(112 * detail), Math.round(52 * detail)); idx = g.idx; P = new Float32Array(g.uv.length / 2 * 3); for (let i = 0; i < g.uv.length / 2; i++) P.set(S.f(g.uv[i * 2], g.uv[i * 2 + 1]), i * 3); }
  else { const g = S.base === 'uv' ? uvSphere(72, 150) : icosphere(detail >= 1 ? 5 : 4); idx = g.idx; P = new Float32Array(g.pos.length); for (let i = 0; i < g.pos.length / 3; i++) P.set(S.f(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]), i * 3); }
  const n = P.length / 3, N = new Float32Array(n * 3); normals(P, idx, N);
  // 区域标记
  const tag = new Float32Array(n); if (S.tag) for (let i = 0; i < n; i++) tag[i] = S.tag([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
  // 邻接（CSR）和顶点面积
  const deg = new Int32Array(n), area = new Float32Array(n), pairs = new Set();
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2], ar = triArea(P, a, b, c) / 3; area[a] += ar; area[b] += ar; area[c] += ar;
    for (const [i, j] of [[a, b], [b, c], [c, a]]) { const k = i < j ? i * n + j : j * n + i; if (!pairs.has(k)) { pairs.add(k); deg[i]++; deg[j]++; } }
  }
  const start = new Int32Array(n + 1); for (let i = 0; i < n; i++) start[i + 1] = start[i] + deg[i];
  const adj = new Int32Array(start[n]), fill = start.slice(0, n); for (const k of pairs) { const i = Math.floor(k / n), j = k - i * n; adj[fill[i]++] = j; adj[fill[j]++] = i; }
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); }
  let el = 0; for (let i = 0; i < Math.min(n, 400); i++) for (let k = start[i]; k < start[i + 1]; k++) el += dist(P, i, adj[k]); el /= start[Math.min(n, 400)];
  return { kind, P, idx, N, tag, adj, start, area, lo, hi, n, edge: el };
}
const dist = (P, a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
function triArea(P, a, b, c) { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; }
/** 顶点法线（面积加权） */
export function normals(X, idx, out) {
  out.fill(0);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    out[a] += nx; out[a + 1] += ny; out[a + 2] += nz; out[b] += nx; out[b + 1] += ny; out[b + 2] += nz; out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
  }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
}

/* ---------- 外壳切片 ---------- */
const TOP = {
  sprinkle: { n: 22, top: 0.1 }, sesame: { n: 30, top: 0.1 }, pearl: { n: 16, top: 0.1 }, star: { n: 9, top: 0.2 }, gold: { n: 7, top: 0.2 },
};
/**
 * 把外壳切成碎片。opt：count 片数、thick 厚度、layers 每层断面颜色、color(p,n,tag) 表面颜色、inner 内侧颜色、topping 小配料。
 * 每片碎片的几何体：顶点位置 = rest + 软芯在 src 顶点的位移，所以软芯怎么变形，没掉的壳就跟着走。
 */
export function makeShell(core, opt, seed = 1) {
  const R = rng(seed), { P, N, idx, n } = core, nt = idx.length / 3, S = SHAPES[core.kind], ext = Math.max(core.hi[0] - core.lo[0], core.hi[2] - core.lo[2]) / 2;
  // 1. 种子：最远点采样，种子越分散碎片越均匀
  const count = opt.count, seeds = [], md = new Float32Array(n).fill(1e9); let cur = Math.floor(R() * n);
  const jit = new Float32Array(n); for (let i = 0; i < n; i++) jit[i] = 0.75 + 0.25 * hash(i, 7, seed);
  for (let s = 0; s < count; s++) { seeds.push(cur); let best = -1, bi = 0; const cx = P[cur * 3], cy = P[cur * 3 + 1], cz = P[cur * 3 + 2]; for (let i = 0; i < n; i++) { const d = (P[i * 3] - cx) ** 2 + (P[i * 3 + 1] - cy) ** 2 + (P[i * 3 + 2] - cz) ** 2; if (d < md[i]) md[i] = d; const sc = md[i] * jit[i]; if (sc > best) { best = sc; bi = i; } } cur = bi; }
  // 2. 三角形之间的邻接（按边）
  const edgeTri = new Map(), ek = (i, j) => i < j ? i * n + j : j * n + i;
  for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const k = ek(idx[t * 3 + e], idx[t * 3 + (e + 1) % 3]); const l = edgeTri.get(k); if (l) l.push(t); else edgeTri.set(k, [t]); }
  const tnb = new Int32Array(nt * 3).fill(-1); for (const l of edgeTri.values()) if (l.length === 2) { const [a, b] = l; for (const [x, y] of [[a, b], [b, a]]) for (let e = 0; e < 3; e++) if (tnb[x * 3 + e] < 0) { tnb[x * 3 + e] = y; break; } }
  const triNb = t => { const out = []; for (let e = 0; e < 3; e++) if (tnb[t * 3 + e] >= 0) out.push(tnb[t * 3 + e]); return out; };
  // 3. 从种子沿着表面往外长（带噪声），长出来的每一片都是连着的，边界也不规整
  const tp = new Int32Array(nt).fill(-1), cells = new Map(), tn = new Float32Array(nt * 3), tc = new Float32Array(nt * 3), f = 5.5 / ext;
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    for (let k = 0; k < 3; k++) { tc[t * 3 + k] = (P[a * 3 + k] + P[b * 3 + k] + P[c * 3 + k]) / 3; tn[t * 3 + k] = N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]; }
    const l = Math.hypot(tn[t * 3], tn[t * 3 + 1], tn[t * 3 + 2]); tn[t * 3] /= l; tn[t * 3 + 1] /= l; tn[t * 3 + 2] /= l;
    const cell = S.cell && S.cell([tc[t * 3], tc[t * 3 + 1], tc[t * 3 + 2]], [tn[t * 3], tn[t * 3 + 1], tn[t * 3 + 2]]);
    if (cell != null) { if (!cells.has(cell)) cells.set(cell, count + cells.size); tp[t] = cells.get(cell); }
  }
  const vt = new Int32Array(n).fill(-1); for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) if (vt[idx[t * 3 + e]] < 0) vt[idx[t * 3 + e]] = t;
  const gd = new Float32Array(nt).fill(1e9), heap = new Heap(gd), rough = new Float32Array(nt);
  for (let t = 0; t < nt; t++) rough[t] = 0.45 + 1.1 * noise3(tc[t * 3] * f, tc[t * 3 + 1] * f, tc[t * 3 + 2] * f);
  seeds.forEach((v, s) => { const t = vt[v]; if (t >= 0 && tp[t] < 0) { tp[t] = s; gd[t] = 0; heap.push(t); } });
  const fixed = new Uint8Array(nt); for (let t = 0; t < nt; t++) if (tp[t] >= count) fixed[t] = 1;
  while (heap.size) {
    const t = heap.pop();
    for (let e = 0; e < 3; e++) {
      const u = tnb[t * 3 + e]; if (u < 0 || fixed[u]) continue;
      const w = Math.sqrt((tc[t * 3] - tc[u * 3]) ** 2 + (tc[t * 3 + 1] - tc[u * 3 + 1]) ** 2 + (tc[t * 3 + 2] - tc[u * 3 + 2]) ** 2) * rough[u] + (1 - (tn[t * 3] * tn[u * 3] + tn[t * 3 + 1] * tn[u * 3 + 1] + tn[t * 3 + 2] * tn[u * 3 + 2])) * ext * 0.6;
      if (gd[t] + w < gd[u]) { gd[u] = gd[t] + w; tp[u] = tp[t]; heap.push(u); }
    }
  }
  for (let t = 0; t < nt; t++) if (tp[t] < 0) tp[t] = 0;
  // 4. 不连通的小块并到最多相邻的那片；太小的碎片也并掉
  const minTri = Math.max(6, Math.floor(nt / count * 0.18));
  for (let pass = 0; pass < 3; pass++) {
    const seen = new Int32Array(nt).fill(-1), comps = [];
    for (let t = 0; t < nt; t++) { if (seen[t] >= 0) continue; const id = comps.length, list = [t]; seen[t] = id; for (let q = 0; q < list.length; q++) for (const u of triNb(list[q])) if (seen[u] < 0 && tp[u] === tp[t]) { seen[u] = id; list.push(u); } comps.push({ p: tp[t], list }); }
    const big = new Map(); comps.forEach((c, i) => { const b = big.get(c.p); if (b == null || comps[b].list.length < c.list.length) big.set(c.p, i); });
    let moved = 0;
    comps.forEach((c, i) => {
      if (big.get(c.p) === i && c.list.length >= minTri) return; const votes = new Map();
      for (const t of c.list) for (const u of triNb(t)) if (tp[u] !== c.p) votes.set(tp[u], (votes.get(tp[u]) || 0) + 1);
      let bp = -1, bv = 0; for (const [p, v] of votes) if (v > bv) { bv = v; bp = p; } if (bp >= 0) { for (const t of c.list) tp[t] = bp; moved++; }
    });
    if (!moved) break;
  }
  // 重新编号
  const remap = new Map(); for (let t = 0; t < nt; t++) { if (!remap.has(tp[t])) remap.set(tp[t], remap.size); tp[t] = remap.get(tp[t]); }
  const np = remap.size, tris = Array.from({ length: np }, () => []); for (let t = 0; t < nt; t++) tris[tp[t]].push(t);
  // 5. 每片：邻居、边界、几何体
  const thick = opt.thick, gap = 0.004 * ext, layers = opt.layers, L = layers.length, pieces = [], groove = S.groove || (() => 0);
  const vg = new Float32Array(n); for (let i = 0; i < n; i++) vg[i] = groove([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]);
  const vertPieces = Array.from({ length: n }, () => []);
  // 外表面的法线按真实的压纹算，凹槽才会有明暗
  const OP = new Float32Array(n * 3), ON = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const o = gap + thick * (1 - vg[i] * 0.45); for (let k = 0; k < 3; k++) OP[i * 3 + k] = P[i * 3 + k] + N[i * 3 + k] * o; } normals(OP, idx, ON);
  for (let p = 0; p < np; p++) {
    const T = tris[p], local = new Map(), vs = [];
    for (const t of T) for (let e = 0; e < 3; e++) { const v = idx[t * 3 + e]; if (!local.has(v)) { local.set(v, vs.length); vs.push(v); vertPieces[v].push(p); } }
    // 边界边（按三角形绕向）和对面的碎片
    const bound = [], nb = new Map();
    for (const t of T) for (let e = 0; e < 3; e++) {
      const a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3], other = edgeTri.get(ek(a, b)).find(u => u !== t);
      if (other == null || tp[other] !== p) { const q = other == null ? -1 : tp[other]; bound.push([a, b, q]); if (q >= 0) nb.set(q, (nb.get(q) || 0) + dist(P, a, b)); }
    }
    // 到边界的距离（Dijkstra），以及最近的是哪片邻居
    const m = vs.length, ed = new Float32Array(m).fill(1e9), en = new Int32Array(m).fill(-1), done = new Uint8Array(m), heap = new Heap(ed);
    for (const [a, b, q] of bound) for (const v of [a, b]) { const l = local.get(v); if (en[l] < 0) { ed[l] = 0; en[l] = q; heap.push(l); } }
    const ladj = Array.from({ length: m }, () => []); for (const t of T) for (let e = 0; e < 3; e++) { const a = local.get(idx[t * 3 + e]), b = local.get(idx[t * 3 + (e + 1) % 3]); ladj[a].push(b); ladj[b].push(a); }
    while (heap.size) {
      const u = heap.pop(); if (done[u]) continue; done[u] = 1;
      for (const w of ladj[u]) { const d = ed[u] + dist(P, vs[u], vs[w]); if (d < ed[w]) { ed[w] = d; en[w] = en[u]; heap.push(w); } }
    }
    // 几何体
    const pos = [], src = [], col = [], nor = [], edge = [], ix = [], crackV = [];
    const put = (v, off, nx, ny, nz, c, e, sx = 0, sy = 0, sz = 0) => { pos.push(P[v * 3] + N[v * 3] * off + sx, P[v * 3 + 1] + N[v * 3 + 1] * off + sy, P[v * 3 + 2] + N[v * 3 + 2] * off + sz); src.push(v); nor.push(nx, ny, nz); col.push(c[0], c[1], c[2]); edge.push(e); return pos.length / 3 - 1; };
    // 外表面
    const outer = new Int32Array(m);
    for (let l = 0; l < m; l++) { const v = vs[l], pp = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], nn = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], g = vg[v]; outer[l] = put(v, gap + thick * (1 - g * 0.45), ON[v * 3], ON[v * 3 + 1], ON[v * 3 + 2], opt.color(pp, nn, core.tag[v], g), ed[l]); if (ed[l] < core.edge * 2.6 && en[l] >= 0) crackV.push(outer[l], en[l]); }
    for (const t of T) ix.push(outer[local.get(idx[t * 3])], outer[local.get(idx[t * 3 + 1])], outer[local.get(idx[t * 3 + 2])]);
    // 内表面（反过来）
    const inner = new Int32Array(m); for (let l = 0; l < m; l++) { const v = vs[l]; inner[l] = put(v, gap, -N[v * 3], -N[v * 3 + 1], -N[v * 3 + 2], opt.inner, 9); }
    for (const t of T) ix.push(inner[local.get(idx[t * 3])], inner[local.get(idx[t * 3 + 2])], inner[local.get(idx[t * 3 + 1])]);
    // 断面：每层一条颜色
    for (const [a, b] of bound) {
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], dx = P[b * 3] - ax, dy = P[b * 3 + 1] - ay, dz = P[b * 3 + 2] - az, mx = N[a * 3] + N[b * 3], my = N[a * 3 + 1] + N[b * 3 + 1], mz = N[a * 3 + 2] + N[b * 3 + 2];
      let wx = dy * mz - dz * my, wy = dz * mx - dx * mz, wz = dx * my - dy * mx; const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
      // 断面往里缩一点点、顶边低一点点：完整的壳上就看不到接缝
      const eps = core.edge * 0.3, oa = gap + thick * (1 - vg[a] * 0.45) - eps, ob = gap + thick * (1 - vg[b] * 0.45) - eps, sx = -wx * eps, sy = -wy * eps, sz = -wz * eps;
      for (let k = 0; k < L; k++) {
        // 最上面一圈用表面的颜色：像真的壳一样有一层表皮，接缝处万一漏出一点也看不出来
        const f0 = k / L, f1 = (k + 1) / L, c = layers[k], ca = k ? c : col.slice(outer[local.get(a)] * 3, outer[local.get(a)] * 3 + 3), cb = k ? c : col.slice(outer[local.get(b)] * 3, outer[local.get(b)] * 3 + 3);
        if (!k) { const S0 = put(a, oa, wx, wy, wz, ca, 9, sx, sy, sz), S1 = put(b, ob, wx, wy, wz, cb, 9, sx, sy, sz), fs = Math.min(0.35, 0.5 / L), M0 = put(a, oa + (gap - oa) * fs, wx, wy, wz, c, 9, sx, sy, sz), M1 = put(b, ob + (gap - ob) * fs, wx, wy, wz, c, 9, sx, sy, sz); ix.push(S0, M0, S1, S1, M0, M1); }
        const A0 = put(a, oa + (gap - oa) * (k ? f0 : Math.min(0.35, 0.5 / L)), wx, wy, wz, c, 9, sx, sy, sz), B0 = put(b, ob + (gap - ob) * (k ? f0 : Math.min(0.35, 0.5 / L)), wx, wy, wz, c, 9, sx, sy, sz), A1 = put(a, oa + (gap - oa) * f1, wx, wy, wz, c, 9, sx, sy, sz), B1 = put(b, ob + (gap - ob) * f1, wx, wy, wz, c, 9, sx, sy, sz);
        ix.push(A0, A1, B0, B0, A1, B1);
      }
    }
    // 小配料
    if (opt.topping && TOP[opt.topping]) {
      const tk = TOP[opt.topping];
      for (const t of T) {
        const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2]; if (tn[t * 3 + 1] < tk.top) continue;
        if (R() > triArea(P, a, b, c) * tk.n / (ext * ext)) continue;
        let u = R(), w = R(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
        const at = [0, 1, 2].map(k => P[a * 3 + k] * (1 - u - w) + P[b * 3 + k] * u + P[c * 3 + k] * w), nn = [tn[t * 3], tn[t * 3 + 1], tn[t * 3 + 2]], off = gap + thick;
        topping(opt.topping, R, ext, at.map((x, k) => x + nn[k] * off), nn, (q, qn, cc) => { pos.push(...q); src.push(a); nor.push(...qn); col.push(...cc); edge.push(9); return pos.length / 3 - 1; }, ix);
      }
    }
    // 碰撞取样点：14 个方向上最远的顶点
    const center = [0, 0, 0]; let ar = 0, nrm = [0, 0, 0];
    for (const t of T) { const a = triArea(P, idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]); ar += a; for (let k = 0; k < 3; k++) { center[k] += tc[t * 3 + k] * a; nrm[k] += tn[t * 3 + k] * a; } }
    for (let k = 0; k < 3; k++) center[k] /= ar; const nl = Math.hypot(...nrm) || 1; nrm = nrm.map(x => x / nl);
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]], samples = new Set();
    for (const d of dirs) { let best = -1e9, bi = 0; for (let i = 0; i < pos.length / 3; i++) { const s = pos[i * 3] * d[0] + pos[i * 3 + 1] * d[1] + pos[i * 3 + 2] * d[2]; if (s > best) { best = s; bi = i; } } samples.add(bi); }
    let rad = 0; for (let i = 0; i < pos.length / 3; i++) rad = Math.max(rad, Math.hypot(pos[i * 3] - center[0], pos[i * 3 + 1] - center[1], pos[i * 3 + 2] - center[2]));
    pieces.push({
      id: p, tris: Int32Array.from(T), verts: Int32Array.from(vs), center, normal: nrm, area: ar, radius: rad, nb: [...nb.keys()], nbLen: [...nb.values()], bound,
      geo: { rest: new Float32Array(pos), src: Int32Array.from(src), color: new Float32Array(col), normal: new Float32Array(nor), edge: new Float32Array(edge), index: (pos.length / 3 > 65535 ? Uint32Array : Uint16Array).from(ix), crack: Int32Array.from(crackV) }, samples: [...samples],
    });
  }
  return { pieces, triPiece: tp, vertPieces: vertPieces.map(a => Int32Array.from(a)), thick, ext };
}

/** 小配料：几颗低多边形的小东西，贴在外壳表面 */
function topping(kind, R, ext, at, n, put, ix) {
  // 表面的局部坐标
  const t1 = Math.abs(n[1]) < 0.9 ? norm(cross(n, [0, 1, 0])) : norm(cross(n, [1, 0, 0])), t2 = cross(n, t1), ang = R() * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
  const a = t1.map((x, k) => x * c + t2[k] * s), b = t1.map((x, k) => -x * s + t2[k] * c), sc = ext;
  const tx = ([x, y, z]) => [0, 1, 2].map(k => at[k] + (a[k] * x + n[k] * y + b[k] * z) * sc), tn = ([x, y, z]) => norm([0, 1, 2].map(k => a[k] * x + n[k] * y + b[k] * z));
  const box = (hx, hy, hz, col, lift) => { for (const [ax, sgn] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const f = [0, 0, 0]; f[ax] = sgn; const u = [0, 0, 0], v = [0, 0, 0]; u[(ax + 1) % 3] = 1; v[(ax + 2) % 3] = 1; const h = [hx, hy, hz], q = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 1, 2].map(k => f[k] * h[k] + u[k] * i * h[k] + v[k] * j * h[k]); p[1] += lift; q.push(put(tx(p), tn(f), col)); } if (sgn > 0) ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); else ix.push(q[0], q[2], q[1], q[0], q[3], q[2]); } };
  if (kind === 'sprinkle') { const pal = [[0.96, 0.42, 0.52], [0.98, 0.83, 0.32], [0.45, 0.75, 0.95], [0.6, 0.86, 0.55], [0.98, 0.97, 0.95], [0.75, 0.55, 0.92]]; box(0.034, 0.008, 0.008, pal[Math.floor(R() * pal.length)], 0.004); }
  else if (kind === 'sesame') box(0.014, 0.004, 0.008, R() < 0.25 ? [0.15, 0.13, 0.12] : [0.97, 0.92, 0.8], 0.002);
  else if (kind === 'gold') box(0.03 + R() * 0.02, 0.0015, 0.022 + R() * 0.015, [0.96, 0.78, 0.36], 0.002);
  else if (kind === 'pearl') { const r = 0.016 + R() * 0.006, col = R() < 0.5 ? [0.97, 0.95, 0.98] : [0.98, 0.8, 0.86], g = icosphere(1), m = []; for (let i = 0; i < g.pos.length / 3; i++) { const p = [g.pos[i * 3] * r, g.pos[i * 3 + 1] * r + r * 0.6, g.pos[i * 3 + 2] * r]; m.push(put(tx(p), tn([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]), col)); } for (let i = 0; i < g.idx.length; i++) ix.push(m[g.idx[i]]); }
  else if (kind === 'star') {
    const col = [[0.99, 0.86, 0.4], [0.98, 0.7, 0.78], [0.7, 0.86, 0.98]][Math.floor(R() * 3)], h = 0.012, top = [], bot = [];
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.016 : 0.036, an = i / 10 * Math.PI * 2; top.push([Math.cos(an) * r, h, Math.sin(an) * r]); bot.push([Math.cos(an) * r, 0, Math.sin(an) * r]); }
    const ct = put(tx([0, h, 0]), tn([0, 1, 0]), col), tt = top.map(p => put(tx(p), tn([0, 1, 0]), col)); for (let i = 0; i < 10; i++) ix.push(ct, tt[(i + 1) % 10], tt[i]);
    for (let i = 0; i < 10; i++) { const j = (i + 1) % 10, f = norm([(top[i][0] + top[j][0]) / 2, 0, (top[i][2] + top[j][2]) / 2]), q = [top[i], top[j], bot[j], bot[i]].map(p => put(tx(p), tn(f), col.map(x => x * 0.9))); ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  }
}
class Heap { constructor(key) { this.k = key; this.a = []; } get size() { return this.a.length; }
  push(x) { const a = this.a, k = this.k; a.push(x); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (k[a[p]] <= k[x]) break; a[i] = a[p]; i = p; } a[i] = x; }
  pop() { const a = this.a, k = this.k, top = a[0], x = a.pop(); if (a.length) { let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i, mk = k[x]; if (l < a.length && k[a[l]] < mk) { m = l; mk = k[a[l]]; } if (r < a.length && k[a[r]] < mk) m = r; if (m === i) break; a[i] = a[m]; i = m; } a[i] = x; } return top; } }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

/* ---------- 点到了哪里：三角形包围盒树 ---------- */
export class Bvh {
  constructor(X, idx) {
    this.idx = idx; const nt = idx.length / 3, order = new Int32Array(nt), cen = new Float32Array(nt * 3); for (let t = 0; t < nt; t++) { order[t] = t; for (let k = 0; k < 3; k++) cen[t * 3 + k] = (X[idx[t * 3] * 3 + k] + X[idx[t * 3 + 1] * 3 + k] + X[idx[t * 3 + 2] * 3 + k]) / 3; }
    const nodes = []; // [start, count, left, right]
    const build = (s, e) => {
      const id = nodes.length; nodes.push([s, e - s, -1, -1]); if (e - s <= 6) return id;
      let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = s; i < e; i++) for (let k = 0; k < 3; k++) { const c = cen[order[i] * 3 + k]; lo[k] = Math.min(lo[k], c); hi[k] = Math.max(hi[k], c); }
      const ax = [0, 1, 2].reduce((a, k) => hi[k] - lo[k] > hi[a] - lo[a] ? k : a, 0), sub = Array.from(order.subarray(s, e)).sort((a, b) => cen[a * 3 + ax] - cen[b * 3 + ax]); order.set(sub, s);
      const m = (s + e) >> 1; nodes[id][2] = build(s, m); nodes[id][3] = build(m, e); return id;
    };
    build(0, nt); this.order = order; this.nodes = Int32Array.from(nodes.flat()); this.box = new Float32Array(nodes.length * 6); this.refit(X);
  }
  /** 同一张网格的另一份：共用树的结构，包围盒各算各的 */
  clone() { const b = Object.create(Bvh.prototype); b.idx = this.idx; b.order = this.order; b.nodes = this.nodes; b.box = new Float32Array(this.box.length); b.X = this.X; b.box.set(this.box); return b; }
  /** 网格变形后重算包围盒 */
  refit(X) {
    this.X = X; const N = this.nodes, B = this.box, I = this.idx, O = this.order;
    for (let id = N.length / 4 - 1; id >= 0; id--) {
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const l = N[id * 4 + 2], r = N[id * 4 + 3];
      if (l < 0) { for (let i = N[id * 4]; i < N[id * 4] + N[id * 4 + 1]; i++) for (let e = 0; e < 3; e++) { const v = I[O[i] * 3 + e] * 3; x0 = Math.min(x0, X[v]); y0 = Math.min(y0, X[v + 1]); z0 = Math.min(z0, X[v + 2]); x1 = Math.max(x1, X[v]); y1 = Math.max(y1, X[v + 1]); z1 = Math.max(z1, X[v + 2]); } }
      else for (const c of [l, r]) { x0 = Math.min(x0, B[c * 6]); y0 = Math.min(y0, B[c * 6 + 1]); z0 = Math.min(z0, B[c * 6 + 2]); x1 = Math.max(x1, B[c * 6 + 3]); y1 = Math.max(y1, B[c * 6 + 4]); z1 = Math.max(z1, B[c * 6 + 5]); }
      B.set([x0, y0, z0, x1, y1, z1], id * 6);
    }
  }
  /** 射线（局部坐标，d 已归一）→ 最近的三角形 {tri, t, u, v} 或 null */
  ray(o, d) {
    const N = this.nodes, B = this.box, X = this.X, I = this.idx, O = this.order, inv = d.map(x => 1 / (x || 1e-12)), stack = [0]; let best = null, bt = 1e9;
    while (stack.length) {
      const id = stack.pop(); let t0 = 0, t1 = bt;
      for (let k = 0; k < 3; k++) { let a = (B[id * 6 + k] - o[k]) * inv[k], b = (B[id * 6 + 3 + k] - o[k]) * inv[k]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
      if (t0 > t1) continue; const l = N[id * 4 + 2];
      if (l >= 0) { stack.push(l, N[id * 4 + 3]); continue; }
      for (let i = N[id * 4]; i < N[id * 4] + N[id * 4 + 1]; i++) {
        const t = O[i], a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, e1 = [X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]], e2 = [X[c] - X[a], X[c + 1] - X[a + 1], X[c + 2] - X[a + 2]];
        const p = cross(d, e2), det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) continue; const id2 = 1 / det, s = [o[0] - X[a], o[1] - X[a + 1], o[2] - X[a + 2]];
        const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * id2; if (u < 0 || u > 1) continue; const q = cross(s, e1), v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * id2; if (v < 0 || u + v > 1) continue;
        const tt = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * id2; if (tt > 1e-6 && tt < bt) { bt = tt; best = { tri: t, t: tt, u, v }; }
      }
    }
    return best;
  }
}

/** 按静止位置找最近的顶点（流心液滴贴着表面走用） */
export class Grid {
  constructor(P, cell) {
    this.P = P; this.c = cell; this.m = new Map(); for (let i = 0; i < P.length / 3; i++) { const k = this.key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); const l = this.m.get(k); if (l) l.push(i); else this.m.set(k, [i]); }
  }
  key(x, y, z) { const c = this.c; return (Math.floor(x / c) + 512) * 1048576 + (Math.floor(y / c) + 512) * 1024 + (Math.floor(z / c) + 512); }
  near(x, y, z) {
    const c = this.c, P = this.P; let best = -1, bd = 1e9;
    for (let r = 1; r <= 3 && best < 0; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const l = this.m.get(this.key(x + i * c, y + j * c, z + k * c)); if (l) for (const v of l) { const d = (P[v * 3] - x) ** 2 + (P[v * 3 + 1] - y) ** 2 + (P[v * 3 + 2] - z) ** 2; if (d < bd) { bd = d; best = v; } } }
    return best;
  }
}
