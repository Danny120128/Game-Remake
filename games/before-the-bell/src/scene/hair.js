// 头发：整顶头发是一张贴着头的面，只由「发际线走到哪里」和「哪里蓬起来」决定，不再用半球扣在头上、前面贴一条方块。
// 发型编号和界面头像（bits.jsx 的 BACK / FRONT）一一对应，改一边要对照另一边。
// 角度：0 是正脸，正数是画面右边，±90 是耳朵，180 是后脑勺；高度以头的半径为单位，0 是眼睛，1 是头顶。
import * as T from 'three';
import { mix } from '../looks.js';

const R = 0.2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), hump = (a, c, w) => Math.exp(-(((a - c + 540) % 360 - 180) ** 2) / (2 * w * w));
/** 一圈控制点之间平滑过渡 */
const curve = pts => a => { const n = pts.length; for (let i = 0; i < n; i++) { const [x0, v0] = pts[i], [x1, v1] = i + 1 < n ? pts[i + 1] : [pts[0][0] + 360, pts[0][1]], b = a < pts[0][0] ? a + 360 : a; if (b >= x0 && b <= x1) return v0 + (v1 - v0) * ease((b - x0) / (x1 - x0 || 1)); } return pts[0][1]; };
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

/** line(角度)：发梢高度；fat：头发厚度；puff(角度, 高度)：额外蓬起多少；long：低于下巴的部分垂下来，不收进脖子 */
function shell({ line, fat = 1.1, puff = () => 0, long = 0, seg = 44, tuck = 0.93 }) {
  const P = [], I = [], up = 9, down = 5, rows = up + down + 3, id = (i, j) => j * seg + i % seg;
  const at = (a, y, f) => { const q = clamp(y, -0.999, 1), ball = Math.sqrt(1 - q * q), drop = Math.sqrt(Math.max(0, 1 - 0.06 * q * q)) * (1 - 0.05 * Math.max(0, -y - 0.6)), r = (y >= 0 ? ball : ball + (drop - ball) * long) * f, t = a * Math.PI / 180; return [Math.sin(t) * r * 0.985, y * (y > 0 ? f : 1), Math.cos(t) * r * 0.97]; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = i / seg * 360 - 180, end = line(a), top = Math.max(end, 0), th = Math.acos(clamp(top, -1, 1));
    let y, f = fat + puff(a, 0);
    if (j <= up) { y = Math.cos(th * j / up); f = fat + puff(a, y) * Math.sin(Math.min(1, j / up * 1.6) * Math.PI / 2); } else if (j <= up + down) { y = end < 0 ? end * (j - up) / down : end; f = fat + puff(a, y); } else { const k = j - up - down; y = end + (long && end < -0.3 ? 0.1 * k : 0.015 * k); f = tuck + 0.05 - 0.05 * k; } // 最后两圈往里收，发梢有厚度
    if (j === up + down) f -= 0.03; P.push(...at(a, y, f).map(v => v * R));
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); if (j) I.push(a, c, b); I.push(b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** 一束头发：沿着几个点走，粗细可变 */
function lock(pts, rad, seg = 8, n = 12) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), fr = c.computeFrenetFrames(n), P = [], I = [], r = t => { const x = t * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(x)); return rad[i] + (rad[i + 1] - rad[i]) * ease(x - i); };
  for (let j = 0; j <= n; j++) { const o = c.getPointAt(j / n), w = r(j / n); for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, v = o.clone().addScaledVector(fr.normals[j], Math.cos(a) * w).addScaledVector(fr.binormals[j], Math.sin(a) * w); P.push(v.x, v.y, v.z); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; I.push(a, b, a + seg, b, b + seg, a + seg); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

// 耳朵前后的轮廓大家都一样：鬓角到耳朵前，绕过耳朵，再收到后颈
const SIDE = [[76, -0.12], [90, 0.2], [108, -0.22]], NAPE = [[145, -0.55], [180, -0.6]], mirror = l => l.map(([a, y]) => [-a, y]).reverse();
const short = (front, side = SIDE, nape = NAPE) => curve([...mirror([...side, ...nape.slice(0, 1)]), ...front, ...side, ...nape]);
const strands = (n, k) => a => Math.sin(a * Math.PI / 180 * n) * k;

const STYLE = {
  // 侧分：分线在画面右边，一大片往左扫，盖住半边额头
  0: { line: short([[-58, 0.2], [-34, 0.38], [0, 0.5], [22, 0.68], [40, 0.56], [60, 0.24]]), fat: 1.09, puff: (a, y) => (0.1 * hump(a, -25, 42) - 0.055 * hump(a, 24, 7)) * clamp(y * 1.6, 0, 1) + strands(15, 0.008)(a) },
  // 齐肩：刘海往两边分，两侧垂到肩上
  1: { line: curve([[-180, -1.2], [-120, -1.18], [-86, -1.08], [-62, -0.9], [-52, 0.02], [-34, 0.38], [0, 0.56], [14, 0.62], [34, 0.42], [52, 0.04], [62, -0.9], [86, -1.08], [120, -1.18]]), fat: 1.12, long: 1, puff: (a, y) => 0.05 * clamp(-y, 0, 1) - 0.04 * hump(a, 12, 7) * clamp(y, 0, 1) + strands(13, 0.008)(a) },
  // 丸子头：全部往上梳
  2: { line: short([[-58, 0.28], [-30, 0.56], [0, 0.66], [30, 0.56], [58, 0.28]]), fat: 1.07, puff: strands(18, 0.012) },
  // 长发：侧分，前面到下巴，后面过肩
  3: { line: curve([[-180, -2.15], [-132, -2.05], [-108, -1.25], [-84, -1.1], [-64, -0.95], [-53, 0], [-30, 0.36], [0, 0.5], [20, 0.68], [36, 0.5], [53, 0.04], [64, -0.95], [84, -1.1], [108, -1.25], [132, -2.05]]), fat: 1.11, long: 1, puff: (a, y) => 0.06 * hump(a, -20, 40) * clamp(y, 0, 1) - 0.05 * hump(a, 21, 7) * clamp(y, 0, 1) + strands(13, 0.009)(a) },
  // 蓬松短发：一团一团鼓起来
  4: { line: short([[-60, 0.24], [-42, 0.42], [-26, 0.36], [-8, 0.52], [8, 0.42], [26, 0.54], [44, 0.38], [60, 0.24]]), fat: 1.13, puff: (a, y) => (0.09 + 0.075 * Math.sin(a * Math.PI / 180 * 6 + 0.6) * Math.sin(y * 5 + 0.8)) * clamp(y * 1.5 + 0.25, 0, 1) },
  // 棒球帽下面露出的鬓角和后发
  5: { line: short([[-58, 0.3], [0, 0.6], [58, 0.3]]), fat: 1.04 },
  // 寸头：很薄的一层
  6: { line: short([[-60, 0.26], [-48, 0.5], [0, 0.6], [48, 0.5], [60, 0.26]]), fat: 1.035 },
  // 卷发的底
  7: { line: short([[-60, 0.26], [-40, 0.42], [0, 0.54], [40, 0.42], [60, 0.26]]), fat: 1.05 },
  // 马尾：斜分，全部收到一边
  8: { line: short([[-60, 0.16], [-40, 0.3], [-12, 0.5], [16, 0.7], [40, 0.6], [60, 0.28]]), fat: 1.08, puff: (a, y) => 0.05 * hump(a, -20, 35) * clamp(y, 0, 1) + strands(16, 0.011)(a) },
  // 齐耳短发：一排薄刘海贴着额头，两侧盖住耳朵，到下巴收住
  9: { line: a => curve([[-180, -0.78], [-120, -0.8], [-84, -0.84], [-60, -0.7], [-50, 0.1], [-40, 0.3], [0, 0.36], [40, 0.3], [50, 0.1], [60, -0.7], [84, -0.84], [120, -0.8]])(a) + (Math.abs(a) < 42 ? 0.022 * Math.sin(a * 0.42) : 0), fat: 1.1, long: 0.85, puff: (a, y) => 0.055 * clamp(-y * 1.5, 0, 1) * (1 - hump(a, 0, 40)) + strands(14, 0.007)(a) },
  // 贝雷帽下面的短发
  10: { line: curve([[-180, -0.8], [-120, -0.82], [-84, -0.84], [-62, -0.7], [-52, 0.06], [-36, 0.32], [0, 0.46], [36, 0.32], [52, 0.06], [62, -0.7], [84, -0.84], [120, -0.82]]), fat: 1.08, long: 0.85, puff: (a, y) => 0.05 * clamp(-y * 1.5, 0, 1) + strands(14, 0.007)(a) },
  // 背头：额头全露，往后梳出一道道纹路
  11: { line: short([[-60, 0.3], [-36, 0.66], [0, 0.6], [36, 0.7], [60, 0.3]]), fat: 1.08, puff: (a, y) => 0.09 * hump(a, 0, 48) * clamp(y * 1.3, 0, 1) + strands(20, 0.013)(a) * clamp(y + 0.4, 0, 1) },
};

/** 往小人头上加头发和帽子；y 是头的中心高度，trim 是发圈和帽子的颜色 */
export function hairOn(k, st, h, trim, y) {
  const s = STYLE[st] || STYLE[0], hi = mix(h, '#FFFFFF', 0.12), put = (key, make, c, o) => k.add(memo(key, make), c, 0, y, -0.006, o);
  put('s' + st, () => shell(s), st === 6 ? mix(h, '#B98F74', 0.18) : h, st === 6 ? {} : { top: hi });
  if (st === 2) { k.ball(0.092, hi, 0, y + 0.262, -0.03, { seg: 14 }); k.ring(0.066, 0.018, trim, 0, y + 0.203, -0.028, { rx: Math.PI / 2 - 0.12, seg: 14 }); }
  if (st === 5) { const dk = mix(trim, '#000000', 0.12); k.ball(R * 1.13, trim, 0, y + 0.035, -0.014, { th: 1.36, rx: -0.13, sy: 1.02, seg: 20 }); k.ring(R * 1.11, 0.011, dk, 0, y + 0.081, -0.02, { rx: Math.PI / 2 - 0.13, seg: 24 }); put('brim', brim, dk); k.ball(0.02, mix(trim, '#FFFFFF', 0.3), 0, y + 0.263, -0.04, { seg: 8 }); }
  if (st === 7) for (let i = 0; i < 22; i++) { const a = i * 2.4 + 0.5, q = i / 22, rr = 0.205 * Math.sqrt(1 - (q * 0.97) ** 2); k.ball(0.066, i % 3 ? h : hi, Math.cos(a) * rr, y + 0.06 + q * 0.16 + (Math.sin(a) > 0.3 && q < 0.4 ? 0.045 : 0), Math.sin(a) * rr * 0.96 - 0.012 + (Math.sin(a) > 0.3 ? -0.034 : 0), { seg: 9 }); }
  if (st === 8) { put('tail', () => lock([[0.13, 0.13, -0.13], [0.215, 0.14, -0.15], [0.272, 0.03, -0.15], [0.262, -0.14, -0.13], [0.225, -0.27, -0.105]], [0.034, 0.05, 0.062, 0.05, 0.008]), hi); k.ball(0.046, trim, 0.168, y + 0.135, -0.145, { seg: 10 }); }
  if (st === 10) { k.ball(0.232, trim, 0.02, y + 0.135, -0.025, { sy: 0.44, rz: -0.16, rx: -0.08, seg: 20 }); k.cyl(0.009, 0.013, 0.05, trim, 0.04, y + 0.222, -0.03, { seg: 6 }); }
}
/** 帽檐：贴着额头往前伸，微微往下弯 */
function brim() {
  const P = [], I = [], n = 14; for (const [dy, s] of [[0, 1], [-0.012, 0.985]]) for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 2.15, c = Math.cos(a), r0 = R * 1.08; for (const t of [0, 0.5, 1]) { const r = r0 + 0.125 * t * s * Math.max(0, Math.cos(a * 1.45)); P.push(Math.sin(a) * (r0 + (r - r0) * 0.5), 0.112 + dy + 0.012 * t - 0.03 * t * t - 0.05 * (1 - c), c * r - 0.01); } }
  const w = (n + 1) * 3; for (let i = 0; i < n; i++) for (let t = 0; t < 2; t++) { const a = i * 3 + t, b = a + 3; I.push(a, a + 1, b, b, a + 1, b + 1); I.push(a + w, b + w, a + 1 + w, b + w, b + 1 + w, a + 1 + w); } for (let i = 0; i < n; i++) { const a = i * 3 + 2, b = a + 3; I.push(a, a + w, b, b, a + w, b + w); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
