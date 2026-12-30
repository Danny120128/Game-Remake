// 办公室布景：四级办公室 × 四类设备，每次升级都能在画面里看到。
// 四级之间换的是材质和细节（水泥和砖 → 橡木 → 地毯和玻璃 → 水磨石和黄铜），不换主色。
import * as T from 'three';
import { Kit, paint, glass, canvasTex, seeded } from './kit.js';
import { mix } from '../looks.js';
import { BASE, BRAND, MOOD, MATTER as M } from '../design.js';

export const WALL = [2.45, 2.6, 2.85, 3.05];
/** 每一级的材质表 */
const LOOK = [
  { wall: M.white, base: M.steel, slab: '#CFCFCC', edge: '#9FA3A9', top: M.oak, leg: M.oakDark, chair: M.fabricDark, sofa: M.fabric, frame: M.graphite },
  { wall: '#F0EDE6', base: M.oak, slab: '#DAD7D0', edge: M.oakDark, top: M.oak, leg: M.white, chair: M.linen, sofa: M.linen, frame: M.white },
  { wall: '#ECECEA', base: M.graphite, slab: '#D7D8DA', edge: M.graphite, top: M.white, leg: M.graphite, chair: M.graphite, sofa: M.fabric, frame: M.graphite },
  { wall: '#F1EEE8', base: M.walnut, slab: '#E6E2DA', edge: M.walnut, top: M.walnut, leg: M.brass, chair: M.linen, sofa: M.cream, frame: '#EFEAE0' },
];

export function layout(level) {
  const [W, D] = [[9.2, 7.4], [12, 9.4], [15.4, 12], [18.4, 14.2]][level], hw = W / 2, hd = D / 2;
  const cols = [2, 4, 4, 4][level], rows = [1, 1, 2, 3][level], cx = [-0.75, -0.7, -1.2, -1.7][level], cz = [0.65, 0.75, 0.95, 1.15][level], gap = [0, 0, 3.35, 3.2][level];
  const seats = [];
  for (let r = 0; r < rows; r++) { const z0 = cz + (r - (rows - 1) / 2) * gap; for (let s = 0; s < 2; s++) for (let c = 0; c < cols; c++) seats.push({ x: cx + (c - (cols - 1) / 2) * 1.52, z: z0 + (s ? 0.98 : -0.98), dir: s ? Math.PI : 0, bz: z0 }); }
  const boards = Array.from({ length: 5 }, (_, i) => ({ x: -hw + 1.7 + i * 2.42, z: -hd + 0.62 }));
  const products = [0, 1, 2].map(i => ({ x: -hw + 0.95, z: -hd + [2.7, 2.9, 3.1, 3.4][level] + i * [1.5, 1.65, 2.1, 2.5][level] }));
  const lx = hw - [1.6, 1.95, 2.35, 2.9][level], lz = hd - [1.45, 1.8, 2.3, 2.75][level], rest = [], n = [2, 4, 6, 9][level], zb = lz - [0.5, 0.75, 1.05, 1.35][level];
  for (let i = 0; i < n; i++) rest.push(i < 3 && level ? { x: lx + (i - 1) * 0.68, z: zb, face: 0 } : i < 3 ? { x: lx - 0.45 + i * 0.95, z: lz - 0.35, face: 0 } : { x: lx + (((i - 3) % 3) - 1) * 0.95 - 0.2, z: lz + 0.95 + Math.floor((i - 3) / 3) * 0.72, face: Math.PI });
  return { level, W, D, hw, hd, seats, boards, products, lounge: { x: lx, z: lz, zb }, rest, server: { x: hw - [0.72, 0.85, 1.0, 1.2][level], z: -hd + 0.72 }, meet: { x: hw - [0, 2.0, 2.75, 3.3][level], z: -hd + [0, 3.25, 4.1, 4.7][level] }, door: { x: -hw + 0.15, z: hd - 1.15 }, out: { x: -hw - 2.6, z: hd - 1.15 } };
}

/* ---------- 家具 ---------- */
export function plant(k, x, z, kind = 0, s = 1, pot = M.white) {
  if (kind === 3) { // 桌面小盆栽
    k.cyl(0.05 * s, 0.038 * s, 0.075 * s, pot, x, s === 1 ? 0 : 0, z, { seg: 10, r: 0.008 }); for (let i = 0; i < 6; i++) k.leaf(0.05 * s, 0.11 * s, i % 2 ? M.leaf : M.leafLight, x, 0.07 * s, z, { rx: -0.9, ry: i * 1.05 }); return;
  }
  k.turn([[0, 0], [0.13 * s, 0], [0.17 * s, 0.05 * s], [0.19 * s, 0.3 * s], [0.17 * s, 0.3 * s], [0.16 * s, 0.25 * s], [0, 0.25 * s]], pot, x, 0, z, { seg: 16, s: 'satin' }); k.cyl(0.16 * s, 0.16 * s, 0.02, M.soil, x, 0.245 * s, z, { seg: 12, r: 0 });
  if (kind === 0) { // 龟背竹：弯出去的叶柄，末端一片大叶
    for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 0.35 + (i % 4) * 0.16, h = (0.95 - (i % 4) * 0.16) * s, r = q * 0.62 * s, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; k.rod([x, 0.26 * s, z], [px, h, pz], 0.009, M.leafDark, { seg: 4 }); k.leaf(0.34 * s, 0.4 * s, [M.leaf, M.leafDark, M.leafLight][i % 3], px, h, pz, { ry: Math.PI / 2 - a, rx: 0.12 + (i % 4) * 0.12, s: 'satin' }); }
  } else if (kind === 1) { // 小树：细干和几团树冠
    k.rod([x, 0.2 * s, z], [x + 0.03, 1.02 * s, z], 0.025 * s, M.walnut); k.rod([x + 0.01, 0.7 * s, z], [x + 0.2 * s, 1.1 * s, z + 0.06], 0.014 * s, M.walnut, { seg: 5 });
    [[0, 1.3, 0, 0.3], [0.22, 1.18, 0.08, 0.2], [-0.2, 1.14, 0.06, 0.21], [0.02, 1.14, 0.22, 0.2], [0.05, 1.12, -0.2, 0.22], [-0.06, 1.52, 0.02, 0.19]].forEach(([a, b, c, r], i) => k.ball(r * s, [M.leaf, M.leafLight, M.leafDark][i % 3], x + a * s, b * s, z + c * s, { sy: 0.88, seg: 9, top: mix([M.leaf, M.leafLight, M.leafDark][i % 3], '#FFFFFF', 0.12) }));
  } else for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.035; k.cone(0.045 * s, (0.62 + (i % 4) * 0.12) * s, i % 3 ? M.leafDark : M.leaf, x + Math.cos(a) * r * s, 0.24 * s, z + Math.sin(a) * r * s, { sz: 0.35, ry: a, rx: Math.sin(a) * 0.22, rz: -Math.cos(a) * 0.22, top: M.leafLight }); } // 虎尾兰
}
function chair(k, x, z, f, lv, th) {
  const c = th.chair;
  if (lv === 0) { k.box(0.4, 0.035, 0.38, M.oak, x, 0.285, z, { r: 0.014 }); k.box(0.38, 0.2, 0.028, M.oak, x, 0.5, z + f * 0.2, { r: 0.012, rx: f * 0.12 }); for (const a of [-1, 1]) { k.rod([x + a * 0.16, 0, z + f * 0.2], [x + a * 0.16, 0.7, z + f * 0.215], 0.014, M.graphite); k.rod([x + a * 0.16, 0, z - f * 0.17], [x + a * 0.16, 0.29, z - f * 0.14], 0.014, M.graphite); } return; }
  k.box(0.44, 0.07, 0.42, c, x, 0.25, z, { r: 0.032, s: 'cloth' }); k.box(0.42, 0.42, 0.055, c, x, 0.38, z + f * 0.225, { r: 0.026, rx: f * 0.13, s: 'cloth' }); k.box(0.1, 0.24, 0.03, M.graphite, x, 0.24, z + f * 0.255, { r: 0.012, rx: f * 0.1 });
  for (const a of [-1, 1]) { k.rod([x + a * 0.225, 0.27, z + f * 0.05], [x + a * 0.245, 0.44, z + f * 0.02], 0.012, M.graphite); k.box(0.045, 0.024, 0.22, lv === 3 ? M.leather : M.graphite, x + a * 0.245, 0.435, z - f * 0.005, { r: 0.01 }); }
  k.cyl(0.026, 0.026, 0.17, M.metal, x, 0.08, z, { seg: 8, s: 'metal' }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; k.box(0.03, 0.028, 0.21, lv === 3 ? M.brass : M.steel, x + Math.sin(a) * 0.11, 0.05, z + Math.cos(a) * 0.11, { ry: a, r: 0.01, s: 'metal' }); k.ball(0.024, M.black, x + Math.sin(a) * 0.205, 0.026, z + Math.cos(a) * 0.205, { seg: 6 }); }
}
function desk(k, s, i, lv, pc, th, r, screens) {
  const f = s.dir ? 1 : -1, dz = s.bz + f * 0.36, x = s.x, H = 0.575, w = 1.46;
  k.box(w, 0.045, 0.68, th.top, x, H - 0.045, dz, { r: 0.014, s: lv === 2 ? 'satin' : 'matte' });
  if (lv === 0) for (const a of [-0.58, 0.58]) { for (const q of [-1, 1]) k.rod([x + a, 0, dz + q * 0.28], [x + a, H - 0.04, dz + q * 0.08], 0.022, th.leg, { seg: 5 }); k.rod([x + a, 0.2, dz - 0.21], [x + a, 0.2, dz + 0.21], 0.014, th.leg, { seg: 5 }); }
  else { for (const a of [-0.66, 0.66]) { k.box(0.04, H - 0.045, 0.04, th.leg, x + a, 0, dz + f * 0.27, { r: 0.012, s: lv === 3 ? 'metal' : 'satin' }); k.box(0.035, 0.035, 0.6, th.leg, x + a, H - 0.085, dz, { r: 0.01 }); } if (lv > 1) { k.box(0.32, 0.4, 0.46, lv === 3 ? M.cream : M.white, x + 0.42, 0.03, dz - f * 0.02, { r: 0.018 }); for (let j = 0; j < 3; j++) { k.box(0.29, 0.004, 0.012, M.steel, x + 0.42, 0.155 + j * 0.125, dz + f * 0.212, { r: 0 }); k.box(0.09, 0.012, 0.016, lv === 3 ? M.brass : M.steel, x + 0.42, 0.115 + j * 0.125, dz + f * 0.215, { r: 0.004, s: 'metal' }); } } }
  // 屏幕
  if (pc === 0) { k.box(0.42, 0.018, 0.28, M.metal, x, H, dz + f * 0.1, { r: 0.008, s: 'metal' }); k.box(0.36, 0.004, 0.13, M.graphite, x, H + 0.018, dz + f * 0.06, { r: 0 }); k.box(0.42, 0.27, 0.014, M.metal, x, H + 0.012, dz - f * 0.075, { rx: f * -0.24, r: 0.006, s: 'metal' }); screens.push({ x, y: H + 0.148, z: dz - f * 0.066, w: 0.385, h: 0.24, f, ry: 0, tilt: f * -0.24 }); }
  else {
    const n = pc === 3 ? 3 : 2, mw = pc === 3 ? 0.44 : 0.46;
    for (let j = 0; j < n; j++) { const o = j - (n - 1) / 2, ry = -o * 0.42 * f, mx = x + o * (mw + 0.02), mz = dz - f * (0.17 - Math.abs(o) * 0.06); k.box(mw, 0.29, 0.028, M.black, mx, H + 0.13, mz, { ry, r: 0.01, s: 'satin' }); screens.push({ x: mx + Math.sin(ry) * 0.016, y: H + 0.277, z: mz, w: mw - 0.025, h: 0.262, f, ry, tilt: 0 }); k.box(0.035, 0.16, 0.03, M.metal, mx, H, mz - f * 0.02, { r: 0.008, s: 'metal' }); k.box(0.17, 0.012, 0.13, M.metal, mx, H, mz - f * 0.01, { r: 0.005, s: 'metal' }); }
    k.box(0.4, 0.016, 0.125, lv === 3 ? M.cream : M.white, x, H, dz + f * 0.17, { r: 0.007 }); k.box(0.36, 0.005, 0.09, M.metal, x, H + 0.016, dz + f * 0.17, { r: 0 }); k.box(0.055, 0.022, 0.085, M.white, x + 0.29 * f, H, dz + f * 0.18, { r: 0.01 });
    if (pc >= 2) { const px = x - 0.44, tw = pc === 3 ? 0.2 : 0.17; k.box(tw, 0.36, 0.36, M.black, px, 0.03, dz, { r: 0.016, s: 'satin' }); k.quad(tw * 0.5, 0.2, pc === 3 ? M.lightOn : M.steel, px, 0.21, dz + f * 0.182, { ry: f > 0 ? 0 : Math.PI, glow: pc === 3 ? 0.9 : 0 }); }
  }
  // 桌上的个人物品：每张桌子不一样
  const it = Math.floor(r() * 5), ex = x - 0.56 * f, ez = dz + f * 0.05;
  if (it === 0) { k.cyl(0.036, 0.032, 0.08, [M.white, M.clay, M.graphite][i % 3], ex, H, ez + f * 0.12, { seg: 10, r: 0.006, s: 'satin' }); k.cyl(0.03, 0.03, 0.004, '#5A3A26', ex, H + 0.074, ez + f * 0.12, { seg: 8, r: 0 }); }
  if (it === 1) { const q = new Kit(); plant(q, 0, 0, 3, 1.15, [M.white, M.clay][i % 2]); const g = q.geo(); g.translate(ex, H, ez - f * 0.08); k.parts.push(g); }
  if (it === 2) { k.box(0.17, 0.026, 0.22, M.clay, ex, H, ez, { r: 0.006, ry: 0.1 }); k.box(0.16, 0.022, 0.21, M.cream, ex, H + 0.026, ez, { r: 0.006, ry: -0.08 }); k.box(0.15, 0.02, 0.2, M.fabricDark, ex, H + 0.048, ez, { r: 0.006, ry: 0.2 }); }
  if (it === 3 || lv === 0) { const lx = x + 0.6 * f; k.cyl(0.05, 0.055, 0.016, M.graphite, lx, H, dz - f * 0.18, { seg: 12, r: 0.004 }); k.rod([lx, H + 0.01, dz - f * 0.18], [lx, H + 0.26, dz - f * 0.22], 0.007, M.graphite, { seg: 5 }); k.rod([lx, H + 0.26, dz - f * 0.22], [lx - 0.08 * f, H + 0.32, dz - f * 0.06], 0.007, M.graphite, { seg: 5 }); k.cyl(0.028, 0.055, 0.055, lv === 3 ? M.brass : M.graphite, lx - 0.085 * f, H + 0.27, dz - f * 0.05, { seg: 12, r: 0.004 }); k.cyl(0.044, 0.044, 0.006, M.lightOn, lx - 0.085 * f, H + 0.266, dz - f * 0.05, { seg: 10, r: 0, glow: 1 }); }
  if (it === 4) { k.box(0.12, 0.15, 0.014, M.oakDark, ex, H, ez - f * 0.1, { rx: f * -0.2, r: 0.005 }); k.quad(0.095, 0.12, M.cream, ex, H + 0.076, ez - f * 0.09, { rx: f * -0.2, ry: f > 0 ? 0 : Math.PI }); }
}
function sofa(k, x, z, w, c, legs) {
  const n = Math.max(2, Math.round((w - 0.3) / 0.68)), cw = (w - 0.32) / n, dark = mix(c, BASE.ink, 0.13), pil = [M.clay, M.leafDark];
  k.box(w, 0.13, 0.78, dark, x, 0.09, z, { r: 0.03, s: 'cloth' }); k.box(w, 0.42, 0.2, c, x, 0.17, z - 0.31, { r: 0.07, s: 'cloth' });
  for (let i = 0; i < n; i++) { const q = x - (w - 0.32) / 2 + cw * (i + 0.5); k.box(cw - 0.012, 0.13, 0.58, mix(c, '#FFFFFF', 0.08), q, 0.19, z + 0.08, { r: 0.045, s: 'cloth' }); k.box(cw - 0.03, 0.3, 0.14, mix(c, '#FFFFFF', 0.04), q, 0.29, z - 0.17, { r: 0.055, rx: -0.14, s: 'cloth' }); }
  for (const a of [-1, 1]) { k.box(0.16, 0.32, 0.78, c, x + a * (w / 2 - 0.08), 0.1, z, { r: 0.055, s: 'cloth' }); for (const b of [-1, 1]) k.cyl(0.02, 0.014, 0.09, legs, x + a * (w / 2 - 0.1), 0, z + b * 0.3, { seg: 8, r: 0.003 }); }
  k.box(0.27, 0.25, 0.09, pil[0], x - w / 2 + 0.3, 0.33, z - 0.05, { r: 0.043, rx: -0.3, rz: 0.12, s: 'cloth' }); if (n > 2) k.box(0.25, 0.23, 0.09, pil[1], x + w / 2 - 0.32, 0.33, z - 0.05, { r: 0.043, rx: -0.3, rz: -0.18, s: 'cloth' });
}
function beanbag(k, x, z, c) { k.turn([[0, 0], [0.26, 0.01], [0.32, 0.1], [0.27, 0.22], [0.14, 0.3], [0, 0.31]], c, x, 0, z, { s: 'cloth', seg: 14 }); }
function rack(k, x, z, h, n, leds, lit) {
  k.box(0.6, h, 0.66, M.graphite, x, 0, z, { r: 0.016, s: 'satin' }); k.box(0.53, h - 0.1, 0.01, M.black, x, 0.05, z + 0.33, { r: 0 });
  for (let j = 0; j < n; j++) { const y = 0.075 + j * ((h - 0.13) / n), t = j % 4 === 3; k.box(0.49, (h - 0.13) / n - 0.018, 0.02, t ? M.steel : '#474E5F', x, y, z + 0.335, { r: 0.005, s: 'satin' }); if (!t) { leds.push([x - 0.2, y + 0.05, z + 0.352], [x - 0.15, y + 0.05, z + 0.352]); for (let q = 0; q < 3; q++) k.quad(0.07, 0.022, M.black, x + 0.0 + q * 0.085, y + 0.05, z + 0.3465); } }
  if (lit) k.box(0.6, 0.02, 0.02, M.lightOn, x, h - 0.03, z + 0.335, { r: 0, glow: 0.8 });
}
function coffeeBar(k, x, z, len, top, rich) {
  k.box(0.52, 0.7, len, M.white, x, 0, z, { r: 0.018 }); k.box(0.58, 0.045, len + 0.06, top, x, 0.7, z, { r: 0.014 }); const n = Math.round(len / 0.42); for (let i = 0; i < n; i++) { const pz = z - len / 2 + (i + 0.5) * len / n; k.box(0.012, 0.56, len / n - 0.03, M.cream, x - 0.263, 0.07, pz, { r: 0.004 }); k.box(0.02, 0.015, 0.09, M.metal, x - 0.275, 0.56, pz, { r: 0.004, s: 'metal' }); }
  const mz = z - len / 2 + 0.26, y = 0.745; k.box(0.32, 0.09, 0.34, M.graphite, x, y, mz, { r: 0.016, s: 'satin' }); k.box(0.16, 0.24, 0.34, M.metal, x + 0.08, y + 0.08, mz, { r: 0.018, s: 'metal' }); k.box(0.32, 0.1, 0.34, M.metal, x, y + 0.28, mz, { r: 0.022, s: 'metal' }); k.cyl(0.028, 0.032, 0.05, M.graphite, x - 0.08, y + 0.235, mz, { seg: 9 }); k.cyl(0.026, 0.022, 0.05, M.white, x - 0.08, y + 0.09, mz, { seg: 9 });
  for (let i = 0; i < 4; i++) k.cyl(0.032, 0.027, 0.06, [M.white, M.clay][i % 2], x - 0.03 + (i % 2) * 0.09, y, z + 0.06 + Math.floor(i / 2) * 0.1, { seg: 9, r: 0.004 });
  if (rich) { k.turn([[0, 0], [0.1, 0], [0.14, 0.05], [0.15, 0.07]], M.oakDark, x, y, z + len / 2 - 0.2); [[0.03, 0.02], [-0.05, 0], [0, -0.05]].forEach(([a, b], i) => k.ball(0.045, [M.clay, '#D9A33C', M.leaf][i], x + a, y + 0.075, z + len / 2 - 0.2 + b, { seg: 8 })); }
}
function shelf(k, x, z, w, h, ry, r, frame) { // 书架：格子里是书、盒子和小摆件
  const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + c * u + s * v, z - s * u + c * v], put = (bw, bh, bd, col, u, y, v = 0, o = {}) => { const [a, b] = at(u, v); k.box(bw, bh, bd, col, a, y, b, { ry, r: 0.008, ...o }); }, rows = Math.round(h / 0.4);
  for (const u of [-w / 2, w / 2]) put(0.03, h, 0.3, frame, u, 0); for (let j = 0; j <= rows; j++) put(w, 0.026, 0.3, M.oak, 0, Math.min(h - 0.03, j * (h / rows)));
  const cols = [M.clay, M.cream, M.fabricDark, M.leafDark, M.white, M.graphite, M.oakDark];
  for (let j = 0; j < rows; j++) { const y = j * (h / rows) + 0.026; let u = -w / 2 + 0.07; while (u < w / 2 - 0.12) { if (r() < 0.24) { const q = 0.16 + r() * 0.1; if (u + q > w / 2 - 0.04) break; r() < 0.5 ? put(q, 0.17, 0.22, M.linen, u + q / 2, y) : (() => { const [a, b] = at(u + q / 2, 0); k.cyl(0.05, 0.065, 0.14, M.white, a, y, b, { seg: 10 }); k.ball(0.075, M.leaf, a, y + 0.19, b, { seg: 7 }); })(); u += q + 0.03; } else { const q = 0.028 + r() * 0.022; put(q, 0.19 + r() * 0.08, 0.19, cols[Math.floor(r() * 7)], u + q / 2, y, 0.02, { r: 0.004 }); u += q + 0.003; } } }
}
const pendant = (k, x0, x1, z, y, c) => { // 线形吊灯：细钢索，往上收在视野里
  k.box(x1 - x0, 0.045, 0.085, c, (x0 + x1) / 2, y, z, { r: 0.016, s: 'satin' }); k.box(x1 - x0 - 0.04, 0.012, 0.06, M.lightOn, (x0 + x1) / 2, y - 0.01, z, { r: 0, glow: 1 }); for (const x of [x0 + 0.4, x1 - 0.4]) k.rod([x, y + 0.04, z], [x, y + 0.5, z], 0.004, M.steel, { seg: 4 });
};

/** 车库的白漆砖墙：两面墙共用一张贴图 */
function brickWall(g, W, D, H) {
  const px = 72, make = len => { const t = canvasTex(Math.round(len * px), Math.round(H * px), (c, w, h) => { const r = seeded(9), bh = px * 0.105, bw = px * 0.3; c.fillStyle = '#D3D0C9'; c.fillRect(0, 0, w, h); for (let j = 0; j * bh < h; j++) for (let i = -1; i * bw < w; i++) { const q = r(); c.fillStyle = q < 0.05 ? '#DCCBC0' : mix('#EFEDE7', '#E3E0D9', r()); c.fillRect(i * bw + (j % 2) * bw / 2 + 1, j * bh + 1, bw - 1.8, bh - 1.8); } const a = c.createLinearGradient(0, h, 0, h - px * 0.8); a.addColorStop(0, 'rgba(50,48,60,.22)'); a.addColorStop(1, 'rgba(50,48,60,0)'); c.fillStyle = a; c.fillRect(0, 0, w, h); }); return new T.Mesh(new T.PlaneGeometry(len, H), new T.MeshStandardMaterial({ map: t.tex, roughness: 0.9 })); };
  const a = make(W), b = make(D); a.position.set(0, H / 2, -D / 2 + 0.083); b.position.set(-W / 2 + 0.083, H / 2, 0); b.rotation.y = Math.PI / 2; for (const m of [a, b]) { m.receiveShadow = true; g.add(m); }
}
/* ---------- 地板：材质纹理和家具脚下的阴影画在同一张贴图上 ---------- */
function floorTex(level, L, block, zones) {
  const px = level > 1 ? 104 : 128, w = Math.round(L.W * px), h = Math.round(L.D * px), r = seeded(77 + level), X = v => (v + L.hw) * px, Z = v => (v + L.hd) * px;
  return canvasTex(w, h, c => {
    const wood = (x0, y0, x1, y1, a, b, pw, along = true) => { c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); const len = along ? x1 - x0 : y1 - y0, wide = along ? y1 - y0 : x1 - x0; for (let q = 0; q < wide; q += pw) for (let u = -r() * px * 1.6; u < len;) { const l = px * (1.1 + r() * 1.3), rect = (g, m) => along ? c.fillRect(x0 + u + g, y0 + q + g, l - m, pw - m) : c.fillRect(x0 + q + g, y0 + u + g, pw - m, l - m); c.fillStyle = mix(a, '#4A2F17', 0.32); rect(0, 0); c.fillStyle = mix(a, b, r()); rect(0.8, 1.6); c.globalAlpha = 0.08; c.fillStyle = '#5A3A1C'; for (let g = 0; g < 3; g++) { const o = r() * pw; along ? c.fillRect(x0 + u, y0 + q + o, l, 1) : c.fillRect(x0 + q + o, y0 + u, 1, l); } c.globalAlpha = 1; u += l; } c.restore(); };
    if (level === 0) { // 水泥：斑驳、伸缩缝、一道细裂纹
      c.fillStyle = M.concrete; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const R = px * (0.2 + r() * 0.9), x = r() * w, y = r() * h, g = c.createRadialGradient(x, y, 0, x, y, R); const l = r() < 0.5 ? '255,255,255' : '70,74,82'; g.addColorStop(0, `rgba(${l},.05)`); g.addColorStop(1, `rgba(${l},0)`); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); }
      for (let i = 0; i < 5200; i++) { c.fillStyle = r() < 0.5 ? 'rgba(60,62,70,.12)' : 'rgba(255,255,255,.14)'; c.fillRect(r() * w, r() * h, 1.4, 1.4); }
      c.strokeStyle = 'rgba(60,62,70,.35)'; c.lineWidth = 2.4; c.beginPath(); for (let i = 1; i < 4; i++) { c.moveTo(w * i / 4, 0); c.lineTo(w * i / 4, h); } for (let i = 1; i < 3; i++) { c.moveTo(0, h * i / 3); c.lineTo(w, h * i / 3); } c.stroke();
      c.lineWidth = 1.2; c.beginPath(); let x = w * 0.62, y = h * 0.7; c.moveTo(x, y); for (let i = 0; i < 9; i++) c.lineTo(x += px * (0.1 + r() * 0.12), y += px * (r() - 0.35) * 0.2); c.stroke();
    } else if (level === 1) wood(0, 0, w, h, '#D6BC98', '#C7A67E', px * 0.2);
    else if (level === 2) { // 方块地毯，入口和休息区是木地板
      const t = px * 0.6; for (let i = 0; i * t < w; i++) for (let j = 0; j * t < h; j++) { c.fillStyle = mix('#A9ADB4', (i + j) % 2 ? '#A3A8B0' : '#AFB3B9', r()); c.fillRect(i * t, j * t, t + 1, t + 1); c.fillStyle = 'rgba(40,46,60,.045)'; for (let q = 0; q < t; q += 3) (i + j) % 2 ? c.fillRect(i * t + q, j * t, 1, t) : c.fillRect(i * t, j * t + q, t, 1); }
      for (const z of zones) { wood(X(z[0]), Z(z[1]), X(z[2]), Z(z[3]), '#CDB08C', '#BC9A74', px * 0.19); c.strokeStyle = 'rgba(40,44,56,.45)'; c.lineWidth = 2; c.strokeRect(X(z[0]), Z(z[1]), X(z[2]) - X(z[0]), Z(z[3]) - Z(z[1])); }
    } else { // 水磨石，嵌黄铜条
      c.fillStyle = '#DAD9D6'; c.fillRect(0, 0, w, h); const cs = ['#C6C3BC', '#B4AFA6', '#EDECE8', '#A9B0B4', '#CDB99A', '#8E949D']; for (let i = 0; i < 7600; i++) { const x = r() * w, y = r() * h, R = 1.2 + r() * r() * 6; c.fillStyle = cs[Math.floor(r() * 6)]; c.beginPath(); for (let q = 0; q < 5; q++) { const a = q * 1.257 + r() * 0.7, d = R * (0.6 + r() * 0.5); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); }
      c.fillStyle = '#C2A66C'; for (let i = 1; i < 6; i++) c.fillRect(w * i / 6 - 1.5, 0, 3, h); for (let i = 1; i < 5; i++) c.fillRect(0, h * i / 5 - 1.5, w, 3); for (const z of zones) wood(X(z[0]), Z(z[1]), X(z[2]), Z(z[3]), '#8A6E5C', '#7A5F4F', px * 0.17, false);
    }
    // 接触阴影：借阴影功能只画出模糊的边
    c.fillStyle = '#000'; const far = 9000; for (const [a, b, d, e, s = 0.34] of block) { c.shadowColor = `rgba(28,26,40,${s})`; c.shadowBlur = px * 0.34; c.shadowOffsetX = far; c.fillRect(X(a) - far, Z(b), (d - a) * px, (e - b) * px); }
    c.shadowColor = 'transparent'; c.shadowOffsetX = 0; for (const [x, y, x1, y1] of [[0, 0, 0, px * 1.15], [0, 0, px * 1.15, 0]]) { const g = c.createLinearGradient(x, y, x1, y1); g.addColorStop(0, 'rgba(28,26,40,.36)'); g.addColorStop(0.3, 'rgba(28,26,40,.13)'); g.addColorStop(1, 'rgba(28,26,40,0)'); c.fillStyle = g; c.fillRect(0, 0, x1 ? px * 1.15 : w, y1 ? px * 1.15 : h); }
  }).tex;
}
let poolTex = null; const pool = () => (poolTex ||= canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,214,150,1)'); g.addColorStop(0.45, 'rgba(255,196,120,.42)'); g.addColorStop(1, 'rgba(255,180,100,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }).tex);

/** 公司名做成的牌子：字按牌子大小撑满，短名字更大 */
function nameplate(name, w, h, glow = 0.2) {
  const H = 256, W = Math.round(H * w / h), t = canvasTex(W, H, c => { c.fillStyle = BRAND.main; c.textAlign = 'center'; c.textBaseline = 'middle'; let f = 214; do c.font = `${f}px "Smiley Sans","PingFang SC","Microsoft YaHei",sans-serif`; while (c.measureText(name).width > W - 24 && (f -= 6) > 40); c.fillText(name, W / 2, H / 2 + f * 0.03); });
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t.tex, transparent: true, alphaTest: 0.25, roughness: 0.35, metalness: 0.35, emissive: BRAND.main, emissiveIntensity: glow, emissiveMap: t.tex }));
}
export function buildOffice(level, gear, L, name = '') {
  let sign = null;
  const g = new T.Group(), k = new Kit({ ao: 0.16 }), sh = new Kit(), th = LOOK[level], { W, D, hw, hd } = L, wallH = WALL[level], r = seeded(31 + level * 7);
  const block = [], shade = [], hits = [], pools = [];
  const solid = (x, z, w, d, s) => { block.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); if (s !== 0) shade.push([x - w / 2 + 0.05, z - d / 2 + 0.05, x + w / 2 - 0.05, z + d / 2 - 0.05, s]); };
  const hit = (pick, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d)); m.position.set(x, y + h / 2, z); m.visible = false; m.userData.pick = pick; hits.push(m); g.add(m); };
  const pane = (w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), glass); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 2; g.add(m); };

  // 底座：一块干净的石板，侧面收一道边
  sh.box(W + 0.62, 0.3, D + 0.62, th.slab, 0, -0.32, 0, { r: 0.05 }); sh.box(W + 0.44, 0.24, D + 0.44, mix(th.slab, BASE.ink, 0.3), 0, -0.55, 0, { r: 0.02 }); sh.box(W + 0.34, 0.03, D + 0.34, th.edge, 0, -0.035, 0, { r: 0.006, s: level === 3 ? 'metal' : 'matte' });

  /* 两面背墙 */
  const T0 = 0.16, wall = (len, x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v = 0) => [x + c * u + s * v, z - s * u + c * v], b = (w, h, d, col, u, y, v = 0, o = {}) => { const [a, q] = at(u, v); sh.box(w, h, d, col, a, y, q, { ry, ...o }); };
    if (level < 2) {
      const wins = level ? (ry ? [[-2.2, 1.9], [0.3, 1.9]] : [[-3.55, 2.1], [-1.05, 2.1], [1.45, 2.1], [3.95, 2.1]]) : [], y0 = 1.32, y1 = 2.22; let u = -len / 2;
      if (!wins.length) b(len, wallH, T0, th.wall, 0, 0, 0, { r: 0.02, top: '#FAF9F6' }); else { b(len, y0, T0, th.wall, 0, 0, 0, { r: 0 }); b(len, wallH - y1, T0, th.wall, 0, y1, 0, { r: 0 }); for (const [m, w] of [...wins, [len / 2, 0]]) { const e = m - w / 2; if (e - u > 0.01) b(e - u, y1 - y0, T0, th.wall, (u + e) / 2, y0, 0, { r: 0 }); u = m + w / 2; } }
      for (const [m, w] of wins) { const [a, q] = at(m); pane(w, y1 - y0, a, (y0 + y1) / 2, q, ry); b(w + 0.08, 0.05, 0.22, M.white, m, y0 - 0.02, 0.02, { r: 0.012 }); b(w + 0.08, 0.04, 0.18, M.white, m, y1 - 0.02, 0, { r: 0.01 }); for (const e of [-w / 2, 0, w / 2]) b(0.045, y1 - y0, 0.11, M.white, m + e, y0, 0, { r: 0.01 }); }
      b(len, 0.05, T0 + 0.05, level ? M.oakDark : M.steel, 0, wallH, 0, { r: 0.012 });
    } else {
      const n = Math.round(len / (level === 3 ? 1.32 : 1.55)); b(len, 0.4, T0, level === 3 ? M.walnut : th.wall, 0, 0, 0, { r: 0.012 }); const fs = level === 3 ? 'satin' : 'metal'; b(len, 0.035, T0 + 0.05, th.frame, 0, 0.4, 0, { r: 0.008, s: fs }); b(len, 0.1, T0 + 0.02, th.frame, 0, wallH - 0.1, 0, { r: 0.014, s: fs }); b(len, 0.035, 0.07, th.frame, 0, 1.95, 0, { r: 0.008, s: fs }); if (level === 3) { b(len, 0.03, T0 + 0.07, M.brass, 0, wallH, 0, { r: 0.008, s: 'metal' }); b(len, 0.024, T0 + 0.08, M.brass, 0, 0.437, 0, { r: 0.006, s: 'metal' }); }
      for (let i = 0; i <= n; i++) b(level === 3 ? 0.04 : 0.055, wallH - 0.1, level === 3 ? 0.2 : 0.12, th.frame, -len / 2 + i * len / n, 0, level === 3 ? -0.05 : 0, { r: 0.01, s: fs });
      const [a, q] = at(0); pane(len, wallH - 0.5, a, 0.42 + (wallH - 0.5) / 2, q, ry);
      if (level === 2) for (let i = 0; i < n; i++) if (i % 3 !== 1) b(len / n - 0.08, 0.5 + (i % 2) * 0.35, 0.015, '#E9E7E1', -len / 2 + (i + 0.5) * len / n, wallH - 0.62 - (i % 2) * 0.35, 0.09, { r: 0.004 }); // 半放的卷帘
    }
    b(len, 0.075, T0 + 0.05, th.base, 0, 0, 0, { r: 0.012, s: level === 3 ? 'metal' : 'matte' });
  };
  wall(W + T0, 0, -hd, 0); wall(D, -hw, 0, Math.PI / 2);

  /* 门 */
  const dz = L.door.z; k.box(0.24, 1.86, 1.12, level === 3 ? M.walnut : level === 2 ? M.graphite : M.oakDark, -hw, 0, dz, { r: 0.02, s: level > 1 ? 'metal' : 'matte' }); k.box(0.28, 1.76, 0.94, level > 1 ? '#A9BBC4' : level ? M.white : M.fabricDark, -hw, 0, dz, { r: 0.012, s: 'satin' }); if (level < 2) k.box(0.3, 0.62, 0.42, '#B9CBD3', -hw, 0.98, dz, { r: 0.02, s: 'satin' }); k.box(0.05, level > 1 ? 0.6 : 0.03, 0.03, M.metal, -hw + 0.18, level > 1 ? 0.6 : 0.82, dz - 0.36, { r: 0.01, s: 'metal' }); k.box(0.7, 0.018, 0.95, M.fabricDark, -hw + 0.6, 0, dz, { r: 0.006, s: 'cloth' }); k.box(0.055, 0.021, 0.95, BRAND.main, -hw + 0.87, 0, dz, { r: 0.004, s: 'cloth' });
  hit({ type: 'hire' }, -hw + 0.1, 0, dz, 0.8, 2, 1.3);

  /* 各级办公室自己的东西 */
  if (level === 0) {
    // 砖柱、木梁、卷帘门、工具墙、货架、自行车
    brickWall(g, W, D, wallH);
    const rx = 1.35; k.box(2.5, 0.2, 0.26, M.steel, rx, 2.06, -hd + 0.15, { r: 0.04, s: 'metal' }); for (let i = 0; i < 13; i++) k.box(2.3, 0.145, 0.05, i % 2 ? '#A2A8B1' : '#B1B6BE', rx, 0.05 + i * 0.153, -hd + 0.12, { r: 0.016, s: 'metal' }); for (const a of [-1.2, 1.2]) k.box(0.09, 2.08, 0.12, M.graphite, rx + a, 0, -hd + 0.13, { r: 0.012 }); k.box(0.3, 0.04, 0.05, M.graphite, rx, 0.42, -hd + 0.17, { r: 0.01 });
    k.box(0.04, 0.85, 1.7, M.oak, -hw + 0.11, 1.12, 0.3, { r: 0.01 }); const tl = (h, w, z, y, c) => k.box(0.03, h, w, c, -hw + 0.15, y, z, { r: 0.008, s: 'satin' }); tl(0.34, 0.03, -0.3, 1.42, M.oakDark); tl(0.07, 0.17, -0.3, 1.74, M.steel); tl(0.4, 0.05, -0.02, 1.38, M.steel); tl(0.11, 0.11, -0.02, 1.72, M.steel); tl(0.12, 0.42, 0.42, 1.6, M.metal); tl(0.1, 0.12, 0.18, 1.58, M.clay); for (let i = 0; i < 4; i++) tl(0.2 - i * 0.02, 0.024, 0.75 + i * 0.09, 1.62, [M.clay, M.graphite, M.oakDark, M.steel][i]);
    k.box(0.5, 0.05, 1.6, M.oak, -hw + 0.38, 0.72, 0.3, { r: 0.012 }); for (const a of [-0.72, 0.72]) for (const b of [0.18, 0.56]) k.box(0.05, 0.72, 0.05, M.oakDark, -hw + b, 0, 0.3 + a, { r: 0.01 }); k.box(0.34, 0.16, 0.24, M.clay, -hw + 0.36, 0.77, -0.1, { r: 0.02, s: 'satin' }); k.box(0.1, 0.03, 0.18, M.graphite, -hw + 0.36, 0.93, -0.1, { r: 0.01 }); k.cyl(0.07, 0.07, 0.13, M.white, -hw + 0.34, 0.77, 0.35, { seg: 12, r: 0.01, s: 'metal' }); k.cyl(0.07, 0.07, 0.13, M.fabricDark, -hw + 0.32, 0.77, 0.55, { seg: 12, r: 0.01, s: 'metal' }); solid(-hw + 0.38, 0.3, 0.56, 1.7);
    for (const [x, z, s, y, a] of [[-hw + 0.5, -1.35, 0.52, 0, 0.1], [-hw + 0.46, -1.93, 0.42, 0, -0.12], [-hw + 0.5, -1.42, 0.36, 0.42, 0.3]]) { k.box(s, s * 0.8, s, M.cardboard, x, y, z, { ry: a, r: 0.012 }); k.box(s * 0.16, s * 0.805, s * 1.01, '#D9BC93', x, y, z, { ry: a, r: 0.004 }); } solid(-hw + 0.5, -1.6, 0.6, 1.15);
    const bx = -0.7, bz = hd - 0.55, wr = 0.27; for (const a of [-0.45, 0.45]) { k.ring(wr, 0.018, M.black, bx + a, wr, bz, { seg: 20 }); k.ring(wr - 0.03, 0.006, M.metal, bx + a, wr, bz, { seg: 16, s: 'metal' }); for (let i = 0; i < 4; i++) k.rod([bx + a - Math.cos(i * 0.785) * 0.24, wr - Math.sin(i * 0.785) * 0.24, bz], [bx + a + Math.cos(i * 0.785) * 0.24, wr + Math.sin(i * 0.785) * 0.24, bz], 0.003, M.metal, { seg: 3 }); }
    const P = { r: [bx - 0.45, wr, bz], f: [bx + 0.45, wr, bz], c: [bx - 0.06, 0.24, bz], s: [bx - 0.18, 0.6, bz], h: [bx + 0.32, 0.6, bz], t: [bx + 0.3, 0.7, bz] }, fr = M.clay; for (const [a, b] of [['r', 'c'], ['r', 's'], ['c', 's'], ['s', 'h'], ['c', 'h'], ['h', 'f'], ['h', 't']]) k.rod(P[a], P[b], 0.016, fr, { seg: 6, s: 'satin' }); k.box(0.2, 0.04, 0.09, M.black, bx - 0.2, 0.63, bz, { r: 0.018 }); k.rod([bx + 0.3, 0.71, bz - 0.2], [bx + 0.3, 0.71, bz + 0.2], 0.012, M.black); solid(bx, bz, 1.4, 0.3, 0.22);
    for (const s of [L.seats[0], L.seats[1]]) { const z = L.seats[0].bz; k.rod([s.x, 1.98, z], [s.x, 2.5, z], 0.006, M.graphite, { seg: 4 }); k.turn([[0.03, 0.17], [0.05, 0.15], [0.09, 0.1], [0.2, 0.02], [0.2, 0]].reverse(), M.graphite, s.x, 1.82, z, { seg: 18, s: 'satin' }); k.ball(0.055, M.lightOn, s.x, 1.84, z, { seg: 10, glow: 1.1 }); }
    plant(k, hw - 0.5, 0.05, 2, 0.95, M.clay); solid(hw - 0.5, 0.05, 0.4, 0.4);
  }
  if (level === 1) {
    plant(k, hw - 0.5, -hd + 1.75, 0, 1.15, M.white); solid(hw - 0.5, -hd + 1.75, 0.5, 0.5); plant(k, -hw + 0.6, hd - 2.35, 1, 1.05, M.clay); solid(-hw + 0.6, hd - 2.35, 0.5, 0.5); plant(k, L.lounge.x - 2.0, hd - 0.55, 2, 1, M.white); solid(L.lounge.x - 2.0, hd - 0.55, 0.45, 0.45);
    shelf(k, -hw + 0.28, 1.55, 1.5, 1.2, Math.PI / 2, r, M.white); solid(-hw + 0.28, 1.55, 0.4, 1.6); for (let i = 0; i < 3; i++) { const q = new Kit(); plant(q, 0, 0, 3, 1.5, [M.white, M.clay, M.graphite][i]); const o = q.geo(); o.translate(-hw + 0.28, 1.2, 1.05 + i * 0.5); k.parts.push(o); }
    k.box(0.36, 0.28, 0.36, M.white, hw - 0.42, 0, 0.55, { r: 0.03 }); k.box(0.34, 0.5, 0.34, M.metal, hw - 0.42, 0.28, 0.55, { r: 0.03, s: 'metal' }); k.cyl(0.13, 0.14, 0.3, '#B5D3E2', hw - 0.42, 0.78, 0.55, { seg: 14, r: 0.04, s: 'satin' }); solid(hw - 0.42, 0.55, 0.42, 0.42);
  }
  if (level === 2) {
    plant(k, hw - 0.55, -hd + 2.0, 0, 1.3, M.graphite); solid(hw - 0.55, -hd + 2.0, 0.55, 0.55); plant(k, -hw + 0.65, hd - 2.4, 1, 1.25, M.white); solid(-hw + 0.65, hd - 2.4, 0.5, 0.5);
    const px = L.lounge.x - 2.5, pz = hd - 1.75; k.box(0.36, 0.42, 2.7, M.white, px, 0, pz, { r: 0.02 }); k.box(0.3, 0.02, 2.62, M.soil, px, 0.41, pz, { r: 0 }); for (let i = 0; i < 9; i++) { const z = pz - 1.2 + i * 0.3; if (i % 2) for (let j = 0; j < 5; j++) k.cone(0.035, 0.42 + (j % 3) * 0.1, j % 2 ? M.leafDark : M.leaf, px + (j - 2) * 0.03, 0.42, z + ((j * 7) % 5 - 2) * 0.03, { sz: 0.4, rx: (j - 2) * 0.09, rz: (j % 2 ? 1 : -1) * 0.1, top: M.leafLight }); else [[0, 0.13, 0.15], [0.05, 0.25, 0.11]].forEach(([a, b, q]) => k.ball(q, i % 4 ? M.leaf : M.leafLight, px + a, 0.42 + b, z, { seg: 8, sy: 0.9 })); } solid(px, pz, 0.45, 2.75); // 花槽隔断
    shelf(k, hw - 0.28, 0.35, 2.1, 1.6, Math.PI / 2, r, M.graphite); solid(hw - 0.28, 0.35, 0.4, 2.2);
    k.box(0.62, 0.72, 1.7, M.white, -hw + 1.75, 0, hd - 3.15, { r: 0.03 }); k.box(0.68, 0.045, 1.78, M.oak, -hw + 1.75, 0.72, hd - 3.15, { r: 0.014 }); k.box(0.28, 0.02, 0.2, M.metal, -hw + 1.75, 0.765, hd - 3.4, { r: 0.006 }); k.box(0.02, 0.2, 0.3, M.metal, -hw + 1.68, 0.77, hd - 3.4, { r: 0.006, rz: 0.15 }); k.cyl(0.05, 0.04, 0.1, M.clay, -hw + 1.75, 0.765, hd - 2.6, { seg: 10 }); solid(-hw + 1.75, hd - 3.15, 0.7, 1.8);
  }
  if (level === 3) {
    plant(k, hw - 0.7, -hd + 2.4, 1, 1.6, M.white); solid(hw - 0.7, -hd + 2.4, 0.7, 0.7); plant(k, -hw + 0.75, hd - 2.5, 0, 1.45, M.cream); solid(-hw + 0.75, hd - 2.5, 0.6, 0.6); plant(k, L.lounge.x - 3.0, hd - 0.75, 1, 1.5, M.white); solid(L.lounge.x - 3.0, hd - 0.75, 0.65, 0.65); plant(k, hw - 0.6, 0.9, 2, 1.35, M.graphite); solid(hw - 0.6, 0.9, 0.5, 0.5);
    k.box(0.78, 0.78, 2.4, M.walnut, -hw + 1.95, 0, hd - 3.5, { r: 0.05 }); k.box(0.86, 0.05, 2.5, M.white, -hw + 1.95, 0.78, hd - 3.5, { r: 0.016, s: 'satin' }); k.box(0.012, 0.03, 2.3, M.brass, -hw + 2.345, 0.36, hd - 3.5, { r: 0.004, s: 'metal' }); k.box(0.3, 0.02, 0.22, M.metal, -hw + 1.9, 0.83, hd - 3.9, { r: 0.006 }); k.box(0.02, 0.22, 0.34, M.metal, -hw + 1.82, 0.84, hd - 3.9, { r: 0.006, rz: 0.15 }); k.turn([[0, 0], [0.05, 0], [0.075, 0.09], [0.04, 0.17], [0.05, 0.2]], M.clay, -hw + 1.95, 0.83, hd - 2.75); for (let i = 0; i < 5; i++) k.leaf(0.09, 0.22, M.leafLight, -hw + 1.95, 1.02, hd - 2.75, { rx: -1.1, ry: i * 1.26 }); solid(-hw + 1.95, hd - 3.5, 0.9, 2.5);
    for (let i = 0; i < 11; i++) k.box(0.05, 2.1, 0.11, i % 2 ? M.walnut : M.oakDark, -hw + 0.18, 0.42, hd - 5.05 + i * 0.27, { r: 0.012 }); // 木格栅墙，挂公司名
    k.box(0.07, 1.1, 3.7, M.graphite, -hw + 0.27, 1.42, hd - 3.85, { r: 0.02, s: 'metal' }); for (const y of [1.4, 2.5]) k.box(0.1, 0.035, 3.74, M.brass, -hw + 0.27, y, hd - 3.85, { r: 0.01, s: 'metal' });
    const inn = nameplate(name, 3.5, 0.96, 0.5); inn.position.set(-hw + 0.312, 1.97, hd - 3.85); inn.rotation.y = Math.PI / 2; g.add(inn); g.userData.logo = inn;
    // 楼顶招牌：立在后墙顶上，两排钢架撑着，字是发光的
    const sw = Math.min(6.4, W - 2), sh2 = 1.16, sx = 0.2, sy = wallH + 0.34, sz = -hd; sign = { x: sx, z: sz, w: sw, top: sy + sh2 + 0.05 };
    k.box(sw, sh2, 0.1, M.graphite, sx, sy, sz, { r: 0.03, s: 'metal' }); for (const y of [sy - 0.03, sy + sh2 - 0.02]) k.box(sw + 0.08, 0.05, 0.16, M.brass, sx, y, sz, { r: 0.012, s: 'metal' }); for (const x of [-1, 1]) k.box(0.05, sh2, 0.16, M.brass, sx + x * (sw / 2 + 0.015), sy, sz, { r: 0.012, s: 'metal' });
    for (let i = 0; i < 5; i++) { const x = sx - sw / 2 + 0.4 + i * (sw - 0.8) / 4; k.box(0.07, 0.36, 0.07, M.graphite, x, wallH, sz, { r: 0.01, s: 'metal' }); k.rod([x, wallH + 0.02, sz - 0.42], [x, sy + 0.7, sz - 0.05], 0.022, M.graphite, { s: 'metal' }); }
    const out = nameplate(name, sw - 0.5, sh2 - 0.18, 0.5); out.position.set(sx, sy + sh2 / 2, sz + 0.058); g.add(out);
    shelf(k, hw - 0.3, -1.3, 2.6, 2.0, Math.PI / 2, r, M.brass); solid(hw - 0.3, -1.3, 0.42, 2.7);
  }
  const bzs = [...new Set(L.seats.map(s => s.bz))], xs = L.seats.map(s => s.x), ax = Math.min(...xs), bx = Math.max(...xs);
  if (level) for (const z of bzs) { pendant(k, ax - 0.55, bx + 0.55, z, 2.12 + level * 0.08, level === 3 ? M.brass : M.white); for (let x = ax; x <= bx + 0.1; x += 1.52) pools.push([x, z, 3.6, 0.5]); } else pools.push([L.seats[0].x, L.seats[0].bz, 3.4, 0.6], [L.seats[1].x, L.seats[0].bz, 3.4, 0.6]);

  /* 工位：两两相对，中间一道布面隔断 */
  const screens = []; L.seats.forEach((s, i) => { desk(k, s, i, level, gear.pc, th, r, screens); chair(k, s.x, s.z, s.dir ? 1 : -1, level, th); const f = s.dir ? 1 : -1; solid(s.x, s.bz + f * 0.36, 1.46, 0.7, 0.3); shade.push([s.x - 0.2, s.z - 0.2, s.x + 0.2, s.z + 0.2, 0.3]); });
  for (const z of bzs) { if (level) { k.box(bx - ax + 1.44, 0.3, 0.032, [0, M.linen, M.fabric, M.cream][level], (ax + bx) / 2, 0.6, z, { r: 0.012, s: 'cloth' }); k.box(bx - ax + 1.46, 0.02, 0.045, th.leg, (ax + bx) / 2, 0.895, z, { r: 0.006, s: 'metal' }); } hit({ type: 'gear', id: 'pc' }, (ax + bx) / 2, 0.45, z, bx - ax + 1.5, 0.6, 1.2); }

  /* 服务器 */
  const sv = L.server, leds = [], racks = [1, 1, 3, 4][gear.server], rh = [0.42, 1.25, 1.85, 1.95][gear.server];
  if (gear.server === 0) { k.box(0.62, 0.4, 0.62, level ? M.white : M.cardboard, sv.x, 0, sv.z, { r: 0.014 }); k.box(0.46, 0.17, 0.4, M.graphite, sv.x, 0.4, sv.z, { r: 0.018, s: 'satin' }); k.box(0.4, 0.07, 0.36, M.steel, sv.x, 0.57, sv.z, { r: 0.012, s: 'satin' }); for (const a of [-0.12, 0.12]) k.rod([sv.x + a, 0.63, sv.z - 0.1], [sv.x + a * 1.3, 0.86, sv.z - 0.13], 0.008, M.black, { seg: 5 }); leds.push([sv.x - 0.14, 0.49, sv.z + 0.205], [sv.x - 0.08, 0.49, sv.z + 0.205], [sv.x - 0.02, 0.49, sv.z + 0.205]); solid(sv.x, sv.z, 0.7, 0.7); }
  else for (let i = 0; i < racks; i++) { const x = sv.x - i * 0.63; rack(k, x, sv.z, rh, gear.server === 1 ? 6 : 10, leds, gear.server === 3); solid(x, sv.z, 0.66, 0.74, 0.42); }
  if (gear.server >= 2) { const c = sv.x - (racks - 1) * 0.315, w = racks * 0.63; k.box(w, 0.05, 0.16, M.steel, c, rh + 0.16, sv.z - 0.05, { r: 0.01, s: 'metal' }); for (let i = 0; i < 6; i++) k.rod([c - w / 2, rh + 0.215, sv.z - 0.1 + i * 0.02], [c + w / 2, rh + 0.215, sv.z - 0.1 + i * 0.02], 0.009, i % 2 ? M.graphite : M.clay, { seg: 4 }); }
  if (gear.server === 3) { const c = sv.x - 0.945, w = 2.72; k.box(w, 0.1, 1.24, M.white, c, 2.3, sv.z + 0.2, { r: 0.02 }); k.box(w - 0.3, 0.012, 0.05, M.lightOn, c, 2.295, sv.z + 0.6, { r: 0, glow: 1 }); for (const a of [-w / 2 + 0.03, w / 2 - 0.03]) k.box(0.05, 2.3, 0.05, M.metal, c + a, 0, sv.z + 0.78, { r: 0.01, s: 'metal' }); pane(w - 0.1, 2.2, c, 1.15, sv.z + 0.78, 0); solid(c, sv.z + 0.78, w, 0.12, 0); }
  hit({ type: 'gear', id: 'server' }, sv.x - (racks - 1) * 0.315, 0, sv.z, racks * 0.63 + 0.3, 2, 1);

  /* 休息区 */
  const { x: lx, z: lz, zb } = L.lounge, lv = gear.lounge, rw = [2.7, 3.1, 3.9, 4.9][level], rd = [2.3, 2.9, 3.7, 4.5][level];
  k.box(rw, 0.016, rd, level === 3 ? '#BDB5A5' : level === 2 ? '#8F96A3' : '#CDBFA6', lx, 0.001, lz, { r: 0.006, s: 'cloth' }); k.box(rw - 0.22, 0.006, rd - 0.22, level === 3 ? '#D8D1C3' : level === 2 ? '#A4AAB5' : '#DDD2BD', lx, 0.0165, lz, { r: 0, s: 'cloth' });
  if (lv === 0) { for (const s of L.rest.slice(0, 3)) { k.box(0.42, 0.03, 0.4, M.fabricDark, s.x, 0.285, s.z, { r: 0.012, s: 'cloth' }); k.box(0.42, 0.22, 0.03, M.fabricDark, s.x, 0.46, s.z - 0.21, { r: 0.012, rx: -0.12, s: 'cloth' }); for (const a of [-0.19, 0.19]) { k.rod([s.x + a, 0, s.z + 0.2], [s.x + a, 0.7, s.z - 0.24], 0.01, M.metal, { seg: 5, s: 'metal' }); k.rod([s.x + a, 0, s.z - 0.2], [s.x + a, 0.3, s.z + 0.16], 0.01, M.metal, { seg: 5, s: 'metal' }); } } k.box(0.46, 0.34, 0.46, M.cardboard, lx, 0, lz + 0.35, { r: 0.012, ry: 0.2 }); k.cyl(0.034, 0.03, 0.08, M.white, lx, 0.34, lz + 0.35, { seg: 10 }); solid(lx, lz + 0.35, 0.5, 0.5); }
  else {
    const sw = level === 1 ? 2.25 : 2.42; if (level === 0) sofa(k, lx, zb, 1.9, th.sofa, M.walnut); else sofa(k, lx, zb, sw, th.sofa, level === 3 ? M.brass : M.walnut); solid(lx, zb - 0.1, sw, 0.62); block.pop(); block.push([lx - sw / 2, zb - 0.42, lx + sw / 2, zb - 0.2]);
    const tz = zb + 0.85; k.cyl(0.36, 0.36, 0.035, level === 3 ? M.white : M.oak, lx, 0.28, tz, { seg: 22, r: 0.012, s: 'satin' }); k.cyl(0.03, 0.03, 0.27, level === 3 ? M.brass : M.graphite, lx, 0.012, tz, { seg: 8, s: 'metal' }); k.cyl(0.2, 0.21, 0.014, level === 3 ? M.brass : M.graphite, lx, 0, tz, { seg: 16, r: 0.004, s: 'metal' }); k.box(0.19, 0.02, 0.14, M.clay, lx - 0.1, 0.315, tz + 0.05, { ry: 0.4, r: 0.004 }); k.cyl(0.032, 0.028, 0.06, M.white, lx + 0.14, 0.315, tz - 0.06, { seg: 9, r: 0.004 }); solid(lx, tz, 0.62, 0.62, 0.2);
    for (const s of L.rest.slice(3)) beanbag(k, s.x, s.z + 0.05, [M.fabricDark, M.clay, M.leafDark][Math.round(s.x * 10) % 3 ? 0 : 1]);
    const bxx = lx + rw / 2 - 0.32; if (lv >= 2 || level === 1) coffeeBar(k, bxx, lz + 0.3, lv >= 2 ? 1.5 : 1.05, level === 3 ? M.walnut : M.oak, lv >= 2); else { k.box(0.44, 0.62, 0.7, M.white, bxx, 0, lz + 0.4, { r: 0.018 }); k.box(0.26, 0.3, 0.3, M.graphite, bxx, 0.62, lz + 0.4, { r: 0.03, s: 'satin' }); k.cyl(0.026, 0.022, 0.05, M.white, bxx - 0.14, 0.62, lz + 0.62, { seg: 9 }); } solid(bxx, lz + 0.3, 0.6, lv >= 2 ? 1.6 : 1.1);
    const fx = lx - rw / 2 + 0.24, fz = zb - 0.12; k.cyl(0.13, 0.14, 0.02, M.graphite, fx, 0.01, fz, { seg: 14, r: 0.006 }); k.rod([fx, 0.02, fz], [fx, 1.32, fz], 0.012, level === 3 ? M.brass : M.graphite, { s: 'metal' }); k.cyl(0.1, 0.17, 0.2, M.linen, fx, 1.26, fz, { seg: 16, r: 0.006, glow: 0.55 }); solid(fx, fz, 0.2, 0.2, 0.2); pools.push([fx, fz + 0.3, 3, 0.75]);
    if (lv >= 3) { const px = lx - rw / 2 - 0.62, pz = lz - 0.2, w = 1.02, d = 2.05; k.box(w + 0.06, 0.1, d + 0.06, M.graphite, px, 0, pz, { r: 0.02 }); for (let i = 0; i < 2; i++) { const y = 0.1 + i * 0.78; k.box(w, 0.75, d, M.white, px, y, pz, { r: 0.13, s: 'satin' }); k.box(0.03, 0.5, 1.5, M.graphite, px + w / 2 - 0.008, y + 0.12, pz, { r: 0.014 }); k.box(0.02, 0.1, 1.4, M.linen, px + w / 2 + 0.006, y + 0.15, pz, { r: 0.009, s: 'cloth' }); k.box(0.024, 0.11, 0.3, M.white, px + w / 2 + 0.008, y + 0.22, pz - 0.5, { r: 0.01, s: 'cloth' }); k.box(0.03, 0.022, 1.4, M.lightOn, px + w / 2 + 0.006, y + 0.57, pz, { r: 0.006, glow: 0.9 }); if (i) k.box(0.02, 0.44, 0.62, M.fabric, px + w / 2 + 0.014, y + 0.15, pz + 0.42, { r: 0.008, s: 'cloth' }); } for (const q of [-0.13, 0.13]) k.rod([px + w / 2 + 0.1, 0, pz + 0.86 + q], [px + w / 2 + 0.03, 1.5, pz + 0.86 + q], 0.014, M.brass, { s: 'metal' }); for (let i = 0; i < 4; i++) k.rod([px + w / 2 + 0.09 - i * 0.016, 0.22 + i * 0.26, pz + 0.73], [px + w / 2 + 0.09 - i * 0.016, 0.22 + i * 0.26, pz + 0.99], 0.012, M.brass, { s: 'metal' }); solid(px, pz, w + 0.2, d + 0.1); }
  }
  hit({ type: 'gear', id: 'lounge' }, lx, 0, lz, rw, 0.7, rd);

  /* 协作区 */
  if (level > 0) {
    const m = L.meet, mv = gear.meet, wd = level === 3 ? M.walnut : M.oak;
    if (mv === 0) { k.cyl(0.42, 0.42, 0.035, wd, m.x, 0.72, m.z, { seg: 20, r: 0.012 }); k.cyl(0.03, 0.03, 0.72, M.graphite, m.x, 0, m.z, { seg: 8 }); k.cyl(0.24, 0.25, 0.016, M.graphite, m.x, 0, m.z, { seg: 16, r: 0.004 }); solid(m.x, m.z, 0.6, 0.6); }
    if (mv >= 1) { const x = m.x, z = m.z - (mv >= 2 ? 1.25 : 0.3); k.box(1.62, 0.94, 0.05, M.black, x, 0.62, z, { r: 0.016, s: 'satin' }); k.quad(1.54, 0.86, '#6F8FBF', x, 1.09, z + 0.027, { glow: 0.55 }); for (let i = 0; i < 5; i++) k.quad(0.13, 0.14 + i * 0.1, '#E8EEF7', x - 0.5 + i * 0.2, 0.84 + i * 0.05, z + 0.029, { glow: 0.5 }); k.quad(0.3, 0.3, '#A8BFDF', x + 0.54, 1.2, z + 0.029, { glow: 0.5 }); for (const a of [-0.5, 0.5]) { k.box(0.05, 0.68, 0.05, M.steel, x + a, 0, z, { r: 0.01, s: 'metal' }); k.box(0.05, 0.03, 0.5, M.steel, x + a, 0.02, z, { r: 0.01, s: 'metal' }); } solid(x, z, 1.6, 0.4); if (mv === 1) { beanbag(k, x - 0.45, m.z + 0.75, M.fabricDark); beanbag(k, x + 0.4, m.z + 0.85, M.clay); } }
    if (mv >= 2) {
      k.box(1.9, 0.05, 0.95, wd, m.x, 0.53, m.z + 0.12, { r: 0.02, s: 'satin' }); for (const a of [-0.65, 0.65]) k.box(0.08, 0.53, 0.6, level === 3 ? M.brass : M.graphite, m.x + a, 0, m.z + 0.12, { r: 0.016, s: 'metal' }); k.box(0.3, 0.012, 0.2, M.metal, m.x - 0.4, 0.58, m.z + 0.2, { r: 0.004, ry: 0.2 }); k.cyl(0.03, 0.026, 0.06, M.white, m.x + 0.3, 0.58, m.z, { seg: 9 }); k.box(0.2, 0.014, 0.26, M.cream, m.x + 0.55, 0.58, m.z + 0.2, { r: 0.004, ry: -0.2 }); solid(m.x, m.z + 0.12, 1.9, 1.0);
      for (const [a, b, f] of [[-0.6, 0.82, 1], [0, 0.82, 1], [0.6, 0.82, 1], [-0.6, -0.6, -1], [0.6, -0.6, -1]]) chair(k, m.x + a, m.z + 0.12 + b, f, Math.max(1, level), { ...th, chair: M.fabric });
      if (level > 1) { const gw = 3.1, gd = 3.3, x0 = m.x - gw / 2, z1 = m.z + 1.6; pane(gd, 2.0, x0, 1.02, z1 - gd / 2, Math.PI / 2); for (const z of [z1, z1 - gd / 2, z1 - gd]) k.box(0.045, 2.05, 0.045, th.frame, x0, 0, z, { r: 0.008, s: 'metal' }); for (const y of [0, 2.03]) k.box(0.05, 0.04, gd, th.frame, x0, y, z1 - gd / 2, { r: 0.008, s: 'metal' }); for (const z of [z1 - gd / 4, z1 - gd * 0.75]) for (let i = 0; i < 2; i++) k.box(0.006, 0.05, gd / 2 - 0.1, M.white, x0, 0.92 + i * 0.12, z, { r: 0 }); solid(x0, z1 - gd / 2 - 0.45, 0.14, gd - 0.9, 0.12); pools.push([m.x, m.z, 4, 0.5]); }
      const y = 2.0; k.cyl(0.42, 0.42, 0.05, level === 3 ? M.brass : M.graphite, m.x, y, m.z + 0.12, { seg: 26, r: 0.014, s: 'satin' }); k.cyl(0.38, 0.38, 0.01, M.lightOn, m.x, y - 0.008, m.z + 0.12, { seg: 22, r: 0, glow: 1 }); k.rod([m.x, y + 0.05, m.z + 0.12], [m.x, y + 0.5, m.z + 0.12], 0.006, M.graphite, { seg: 4 });
    }
    if (mv === 3) { k.cyl(0.24, 0.27, 0.03, M.graphite, m.x, 0.58, m.z + 0.12, { seg: 20, r: 0.008, s: 'metal' }); k.cyl(0.2, 0.2, 0.01, '#9FD8E6', m.x, 0.61, m.z + 0.12, { seg: 18, r: 0, glow: 1 }); for (let i = 0; i < 3; i++) k.ring(0.13 + i * 0.05, 0.006, '#9FD8E6', m.x, 0.72 + i * 0.1, m.z + 0.12, { rx: Math.PI / 2, glow: 0.9, seg: 20 }); k.ball(0.07, '#CFEFF6', m.x, 0.86, m.z + 0.12, { glow: 0.8, seg: 10 }); }
    hit({ type: 'gear', id: 'meet' }, m.x, 0, m.z, 2.4, 1.5, 2.6);
  }
  L.boards.forEach((b, i) => { if (i < [2, 3, 4, 5][gear.meet]) solid(b.x, b.z, 2.1, 0.42, 0.16); });
  L.products.forEach((p, i) => { if (level > i || (level && i === 0)) solid(p.x, p.z, 0.95, 0.95, 0.24); });
  g.add(k.mesh(), sh.mesh());
  const zones = level === 2 ? [[L.lounge.x - 2.3, hd - 4.6, hw, hd], [-hw, hd - 2.2, -hw + 2.6, hd]] : level === 3 ? [[L.lounge.x - 2.8, hd - 5.4, hw, hd]] : [];
  const floor = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: floorTex(level, L, shade, zones), roughness: [0.82, 0.62, 0.95, 0.4][level], metalness: 0 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // 夜里灯下的光斑
  const pm = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: pool(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false }), pools.length), o = new T.Object3D(); pools.forEach(([x, z, s, a], i) => { o.position.set(x, 0.024 + i * 0.0006, z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(s, s, 1); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); pm.setColorAt(i, new T.Color(a, a, a)); }); pm.frustumCulled = false; pm.renderOrder = 1; g.add(pm);

  // 屏幕：亮不亮取决于这个工位上的人是不是真的在干活
  const perSeat = screens.length / L.seats.length, sm = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), screens.length);
  screens.forEach((s, i) => { o.rotation.order = 'YXZ'; o.position.set(s.x + Math.sin(s.ry) * s.f * 0, s.y, s.z + s.f * 0.0155); o.rotation.set(s.f > 0 ? s.tilt : -s.tilt, (s.f > 0 ? 0 : Math.PI) + s.ry, 0); o.scale.set(s.w, s.h, 1); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); sm.setColorAt(i, new T.Color(M.screen)); }); sm.frustumCulled = false; g.add(sm);
  const lm = new T.InstancedMesh(new T.PlaneGeometry(0.028, 0.028), new T.MeshBasicMaterial({ toneMapped: false }), Math.max(1, leds.length)); leds.forEach((p, i) => { o.rotation.set(0, 0, 0); o.position.set(...p); o.scale.set(1, 1, 1); o.updateMatrix(); lm.setMatrixAt(i, o.matrix); lm.setColorAt(i, new T.Color('#7FD3A0')); }); lm.frustumCulled = false; g.add(lm);
  return { group: g, sign, block, hits, screens: sm, perSeat, leds: lm, pools: pm };
}

/* ---------- 窗外 ---------- */
export function buildOutside(level, L) {
  const g = new T.Group(), k = new Kit(), far = new Kit(), { hw, hd } = L, r = seeded(7 + level * 13), Y = -0.56, tone = ['#BCC5CD', '#C9CBCC', '#B1BCC6', '#CDCBC6'];
  const block = (x, z, w, d, h) => {
    const c = tone[Math.floor(r() * 4)], roof = level === 0; far.box(w, h, d, c, x, Y, z, { r: 0.05, top: mix(c, '#FFFFFF', 0.28) });
    if (roof) { far.box(w + 0.16, 0.1, d + 0.16, mix(c, BASE.ink, 0.16), x, Y + h, z, { r: 0.03 }); if (r() < 0.6) far.box(0.35, 0.4, 0.35, mix(c, BASE.ink, 0.1), x + w * 0.2, Y + h, z - d * 0.2, { r: 0.03 }); }
    else { far.box(w * 0.86, 0.08, d * 0.86, mix(c, BASE.ink, 0.12), x, Y + h - 0.01, z, { r: 0.02 }); if (r() < 0.7) far.box(0.6, 0.35, 0.5, mix(c, BASE.ink, 0.08), x - w * 0.15, Y + h + 0.05, z + d * 0.1, { r: 0.03 }); if (r() < 0.3) far.rod([x + w * 0.2, Y + h, z], [x + w * 0.2, Y + h + 0.9, z], 0.02, M.steel); }
    const win = mix(c, '#8497A8', 0.36), fl = Math.floor((h - 0.35) / 0.62), nx = Math.max(2, Math.round(w / 0.62)), nz = Math.max(2, Math.round(d / 0.62));
    for (let j = 0; j < fl; j++) { const y = Y + 0.5 + j * 0.62; for (let i = 0; i < nx; i++) far.quad(w / nx * 0.6, 0.34, win, x - w / 2 + (i + 0.5) * w / nx, y, z + d / 2 + 0.012, { s: 'satin', glow: r() < 0.36 ? -0.75 : 0 }); for (let i = 0; i < nz; i++) far.quad(d / nz * 0.6, 0.34, win, x + w / 2 + 0.012, y, z - d / 2 + (i + 0.5) * d / nz, { ry: Math.PI / 2, s: 'satin', glow: r() < 0.36 ? -0.75 : 0 }); }
  };
  const [h0, h1] = [[1.3, 2.3], [1.8, 3.8], [2.8, 6], [4, 9.5]][level];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const off = 3.4 + row * 4.1, tall = 1 + row * 0.24, sz = () => 1.9 + r() * 1.2, w1 = sz(), d1 = sz(); block(-hw - off - w1 / 2 - r() * 0.6, -hd + 4.6 - i * 3.7 + r(), w1, d1, (h0 + r() * (h1 - h0)) * tall); if (i) { const w2 = sz(), d2 = sz(); block(-hw - 1.2 + i * 3.7 + r(), -hd - off - d2 / 2 - r() * 0.6, w2, d2, (h0 + r() * (h1 - h0)) * tall); } }
  // 人行道、花坛、路灯、长椅
  k.box(L.W + 5.6, 0.07, L.D + 4.4, '#C6CACC', 0.5, Y - 0.01, 0.2, { r: 0.03 }); for (let x = -hw - 2; x < hw + 3; x += 1.4) k.box(0.02, 0.004, L.D + 4.3, '#B6BBBE', x, Y + 0.06, 0.2, { r: 0 }); for (let z = -hd - 1.6; z < hd + 2.4; z += 1.4) k.box(L.W + 5.5, 0.004, 0.02, '#B6BBBE', 0.5, Y + 0.06, z, { r: 0 });
  const tree = (x, z, s = 1) => { k.box(0.74, 0.09, 0.74, '#B4B8BB', x, Y + 0.02, z, { r: 0.02 }); k.box(0.6, 0.05, 0.6, '#8C8880', x, Y + 0.09, z, { r: 0.01 }); k.rod([x, Y + 0.1, z], [x + 0.02, Y + 1.0 * s, z], 0.045, '#8A7563'); [[0, 1.42, 0, 0.44], [0.24, 1.2, 0.12, 0.3], [-0.22, 1.24, 0.1, 0.31], [0.04, 1.2, -0.24, 0.3], [0.02, 1.76, 0.02, 0.28]].forEach(([a, b, c, q], i) => { const cc = mix([M.leaf, M.leafLight, M.leafDark][(i + Math.floor(r() * 3)) % 3], '#B3C0BC', 0.46); k.ball(q * s, cc, x + a * s, Y + b * s, z + c * s, { seg: 9, sy: 0.92, top: mix(cc, '#FFFFFF', 0.16) }); }); };
  for (let i = 0; i < Math.round(L.W / 3.3); i++) tree(-hw + 1.1 + i * 3.3 + r() * 0.5, hd + 1.55, 0.74 + r() * 0.2); for (let i = 0; i < Math.round(L.D / 3.4); i++) tree(hw + 1.75, hd - 1.2 - i * 3.4 + r() * 0.5, 0.74 + r() * 0.2);
  const lampAt = (x, z) => { k.cyl(0.07, 0.09, 0.12, M.graphite, x, Y + 0.05, z, { seg: 10 }); k.rod([x, Y + 0.1, z], [x, Y + 2.0, z], 0.026, M.graphite); k.rod([x, Y + 1.98, z], [x, Y + 2.08, z + 0.42], 0.02, M.graphite); k.box(0.12, 0.035, 0.32, M.graphite, x, Y + 2.06, z + 0.5, { r: 0.012 }); k.box(0.09, 0.01, 0.26, M.lightOn, x, Y + 2.05, z + 0.5, { r: 0, glow: 0.9 }); };
  for (const x of [-hw + 2.2, 0.6, hw - 0.6]) lampAt(x, hd + 2.05); const bench = (x, z) => { for (let i = 0; i < 3; i++) k.box(1.1, 0.03, 0.09, M.oakDark, x, Y + 0.32, z + i * 0.11 - 0.11, { r: 0.008 }); for (const a of [-0.4, 0.4]) k.box(0.05, 0.28, 0.32, M.graphite, x + a, Y + 0.05, z, { r: 0.01 }); }; bench(-hw + 3.4, hd + 1.3); if (level > 1) bench(hw - 2.2, hd + 1.3);
  for (let i = 0; i < 7; i++) k.ball(0.24 + r() * 0.1, mix(M.leafDark, '#B9C4BB', 0.2), -hw - 0.75, Y + 0.2, -hd + 1.2 + i * 0.5, { seg: 8, sy: 0.8 });
  // 路
  const q = new Kit(), rz = hd + 4.5; q.box(90, 0.03, 2.9, '#A4ACB4', 0, Y - 0.02, rz, { r: 0 }); for (let x = -40; x < 40; x += 2.2) if (Math.abs(x + hw - 1.5) > 1.6) q.box(1.0, 0.006, 0.07, '#DDE1E4', x, Y + 0.012, rz, { r: 0 }); for (const a of [-1.5, 1.5]) q.box(90, 0.06, 0.1, '#C6CACC', 0, Y - 0.01, rz + a, { r: 0.01 }); for (let i = 0; i < 6; i++) q.box(1.7, 0.007, 0.25, '#DDE1E4', -hw + 1.5, Y + 0.013, rz - 1.15 + i * 0.46, { r: 0 });
  q.box(90, 0.07, 2.2, '#C6CACC', 0, Y - 0.01, rz + 2.75, { r: 0.02 }); for (let x = -30; x < 30; x += 1.4) q.box(0.02, 0.004, 2.1, '#B6BBBE', x, Y + 0.06, rz + 2.75, { r: 0 }); q.box(90, 0.03, 16, '#B3C0B4', 0, Y - 0.025, rz + 11.8, { r: 0 }); for (let i = 0; i < 26; i++) { const x = -24 + i * 1.9 + r() * 0.6; q.ball(0.34 + r() * 0.16, mix([M.leaf, M.leafDark, M.leafLight][i % 3], '#B3C0BC', 0.42), x, Y + 0.24, rz + 4.35 + r() * 0.3, { seg: 8, sy: 0.8 }); }
  const road = g.userData.road = q.mesh(false, true); g.add(road, k.mesh(true, true), far.mesh(false, false));
  const ground = new T.Mesh(new T.CircleGeometry(110, 40), new T.MeshStandardMaterial({ color: MOOD.day.ground, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = Y - 0.03; ground.receiveShadow = true; g.add(ground); g.userData.ground = ground; return g;
}

/* ---------- 小模型：车、无人机、四种产品、大钟 ---------- */
export function carGeo(color) {
  const k = new Kit(); k.box(1.86, 0.3, 0.84, color, 0, 0.15, 0, { r: 0.09, s: 'satin' }); k.box(1.7, 0.16, 0.8, color, 0, 0.36, 0, { r: 0.07, s: 'satin' }); k.box(1.06, 0.3, 0.7, M.graphite, -0.06, 0.48, 0, { r: 0.12, s: 'satin' }); k.box(0.84, 0.05, 0.64, color, -0.08, 0.755, 0, { r: 0.022, s: 'satin' }); for (const x of [-0.36, 0.14]) k.box(0.05, 0.27, 0.715, color, x, 0.49, 0, { r: 0.01, s: 'satin' });
  for (const x of [-0.58, 0.58]) for (const z of [-0.39, 0.39]) { k.cyl(0.17, 0.17, 0.12, M.black, x, 0.11, z, { rx: Math.PI / 2, seg: 16, r: 0.03 }); k.cyl(0.1, 0.1, 0.13, M.metal, x, 0.105, z, { rx: Math.PI / 2, seg: 10, r: 0.01, s: 'metal' }); }
  for (const z of [-0.28, 0.28]) { k.box(0.02, 0.05, 0.18, M.lightOn, 0.925, 0.36, z, { r: 0.006, glow: 0.8 }); k.box(0.02, 0.04, 0.18, '#C2564C', -0.925, 0.38, z, { r: 0.006, glow: 0.5 }); } return k.geo();
}
export function droneGeo(color) { const k = new Kit(); k.box(0.42, 0.13, 0.28, color, 0, 0.02, 0, { r: 0.05, s: 'satin' }); k.box(0.22, 0.05, 0.18, M.graphite, -0.02, 0.14, 0, { r: 0.02 }); k.ball(0.055, M.black, 0.18, -0.01, 0, { s: 'satin', seg: 10 }); k.ball(0.028, M.glass, 0.222, -0.01, 0, { s: 'satin', seg: 8 }); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.rod([x * 0.14, 0.09, z * 0.1], [x * 0.4, 0.13, z * 0.36], 0.022, M.graphite); k.cyl(0.034, 0.034, 0.075, M.graphite, x * 0.4, 0.11, z * 0.36, { seg: 9 }); k.cyl(0.2, 0.2, 0.006, '#D4DADF', x * 0.4, 0.195, z * 0.36, { seg: 18, r: 0.002 }); k.rod([x * 0.4, 0.11, z * 0.36], [x * 0.43, -0.09, z * 0.39], 0.01, M.graphite, { seg: 5 }); } return k.geo(); }
export function trackModel(track) {
  const k = new Kit();
  if (track === 'ai') { // 小机器人助手
    k.box(0.5, 0.42, 0.42, M.white, 0, 0.34, 0, { r: 0.11, s: 'satin' }); k.box(0.4, 0.27, 0.02, M.black, 0, 0.415, 0.205, { r: 0.03, s: 'satin' }); for (const x of [-0.09, 0.09]) k.box(0.05, 0.085, 0.01, '#BFE6EE', x, 0.51, 0.217, { r: 0.004, glow: 1 }); k.box(0.12, 0.018, 0.01, '#BFE6EE', 0, 0.455, 0.217, { r: 0.003, glow: 1 });
    k.turn([[0, 0], [0.13, 0], [0.19, 0.06], [0.17, 0.2], [0.09, 0.28], [0, 0.29]], M.white, 0, 0.06, 0, { s: 'satin' }); k.cyl(0.05, 0.05, 0.05, BRAND.main, 0, 0.18, 0.15, { rx: Math.PI / 2, seg: 12, s: 'metal' }); for (const x of [-1, 1]) { k.cyl(0.055, 0.055, 0.04, M.steel, x * 0.265, 0.53, 0, { rz: Math.PI / 2, seg: 12 }); k.ball(0.05, M.white, x * 0.22, 0.2, 0.03, { sy: 1.6, seg: 9 }); } k.rod([0, 0.75, 0], [0, 0.88, 0], 0.011, M.steel); k.ball(0.035, BRAND.main, 0, 0.9, 0, { seg: 9, s: 'metal' }); return k.geo();
  }
  if (track === 'drone') { const g = droneGeo(M.white); g.scale(0.86, 0.86, 0.86); g.translate(0, 0.4, 0); return g; }
  if (track === 'drive') { const g = carGeo(M.white); g.scale(0.54, 0.54, 0.54); g.translate(0, 0.1, 0); return g; }
  k.box(0.38, 0.86, 0.3, M.white, 0, 0.08, 0, { r: 0.05, s: 'satin' }); k.box(0.3, 0.24, 0.012, M.black, 0, 0.6, 0.15, { r: 0.012, s: 'satin' }); k.box(0.24, 0.018, 0.012, '#9FD8B4', 0, 0.71, 0.158, { r: 0, glow: 1 }); k.box(0.16, 0.018, 0.012, '#9FD8B4', -0.04, 0.67, 0.158, { r: 0, glow: 1 }); k.box(0.42, 0.04, 0.34, M.graphite, 0, 0.05, 0, { r: 0.012 }); k.add(boltGeo(), BRAND.main, 0, 0.36, 0.156, { sx: 0.13, sy: 0.16, s: 'metal' }); k.box(0.07, 0.15, 0.08, M.graphite, 0.215, 0.44, 0.04, { r: 0.02 });
  for (let i = 0; i < 6; i++) { const a = v => [0.23 + Math.sin(v / 6 * Math.PI) * 0.13, 0.44 - Math.sin(v / 6 * Math.PI) * 0.24 - v / 6 * 0.2, 0.05]; k.rod(a(i), a(i + 1), 0.016, M.graphite, { seg: 6 }); } return k.geo();
}
let bolt = null; const boltGeo = () => { if (!bolt) { const s = new T.Shape([[0.15, 1], [-0.6, -0.12], [-0.05, -0.12], [-0.2, -1], [0.6, 0.2], [0.05, 0.2]].map(p => new T.Vector2(...p))); bolt = new T.ShapeGeometry(s); } return bolt; };

export function bellSet(name = '') {
  const g = new T.Group(), k = new Kit({ ao: 0.12 });
  k.cyl(5.3, 5.4, 0.22, '#E9E2D3', 0, -0.44, 0, { seg: 64, r: 0.03 }); k.cyl(4.9, 4.95, 0.22, '#F3EEE2', 0, -0.22, 0, { seg: 64, r: 0.03 }); k.ring(4.93, 0.018, M.brass, 0, 0.0, 0, { rx: Math.PI / 2, seg: 72, s: 'metal' }); k.cyl(2.15, 2.15, 0.02, '#7E3F38', 0, 0, 0, { seg: 48, r: 0.006, s: 'cloth' }); k.ring(2.02, 0.014, M.brass, 0, 0.022, 0, { rx: Math.PI / 2, seg: 56, s: 'metal' });
  for (const x of [-1.75, 1.75]) { for (const z of [-0.5, 0.5]) k.rod([x * 1.04, 0, z], [x * 0.96, 3.9, z * 0.35], 0.075, M.walnut, { seg: 10 }); k.box(0.34, 0.14, 1.35, M.walnut, x * 1.04, 0, 0, { r: 0.03 }); k.box(0.12, 0.09, 0.86, M.walnut, x * 1.015, 1.2, 0, { r: 0.02 }); k.box(0.36, 0.05, 1.37, M.brass, x * 1.04, 0.14, 0, { r: 0.012, s: 'metal' }); } k.box(4.3, 0.28, 0.42, M.walnut, 0, 3.86, 0, { r: 0.06 }); k.box(4.34, 0.04, 0.46, M.brass, 0, 4.14, 0, { r: 0.012, s: 'metal' }); for (const x of [-2.17, 2.17]) k.ball(0.11, M.brass, x, 4.0, 0, { s: 'metal' });
  for (const [x, z, s] of [[-3.6, -1.6, 1.4], [3.6, -1.6, 1.4], [-2.6, -3.0, 1.15], [2.6, -3.0, 1.15]]) plant(k, x, z, 1, s, M.white);
  // 背后的大屏：公司名和一路向上的曲线
  const t = canvasTex(1024, 460, (c, w, h) => { const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#242B3B'); bg.addColorStop(1, '#343D52'); c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.08)'; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, h * i / 6); c.lineTo(w, h * i / 6); c.stroke(); } const p = []; for (let i = 0; i <= 40; i++) p.push([i / 40 * w, h * 0.93 - h * 0.74 * (i / 40) ** 2 + Math.sin(i * 1.7) * 9 - 6]); c.beginPath(); p.forEach(q => c.lineTo(...q)); c.strokeStyle = BRAND.main; c.lineWidth = 7; c.lineJoin = 'round'; c.stroke(); c.lineTo(w, h); c.lineTo(0, h); c.fillStyle = 'rgba(245,188,60,.13)'; c.fill(); c.fillStyle = '#fff'; c.textAlign = 'left'; let f = 128; do c.font = `${f}px "Smiley Sans","PingFang SC","Microsoft YaHei",sans-serif`; while (c.measureText(name).width > w * 0.66 && (f -= 6) > 40); c.fillText(name, 56, 160); c.font = '44px "Smiley Sans","PingFang SC",sans-serif'; c.fillStyle = 'rgba(255,255,255,.72)'; c.fillText('今日上市', 60, 226); });
  const scr = new T.Mesh(new T.PlaneGeometry(5.6, 2.515), new T.MeshBasicMaterial({ map: t.tex, toneMapped: false })); scr.position.set(0, 2.55, -3.86); g.add(scr); k.box(5.8, 2.7, 0.16, M.black, 0, 1.2, -3.95, { r: 0.03, s: 'satin' }); for (const x of [-2.2, 2.2]) k.box(0.14, 1.25, 0.14, M.graphite, x, 0, -3.95, { r: 0.02 }); g.add(k.mesh());
  const pts = [[0, 1.62], [0.28, 1.6], [0.5, 1.48], [0.62, 1.24], [0.68, 0.86], [0.78, 0.48], [0.98, 0.2], [1.13, 0.06], [1.15, 0], [1.08, -0.03], [0.98, 0.06]].map(p => new T.Vector2(p[0], p[1]));
  const metal = new T.MeshStandardMaterial({ color: '#E0A63A', roughness: 0.24, metalness: 0.92, envMapIntensity: 2.6, side: T.DoubleSide }), swing = new T.Group(); swing.position.y = 3.86; const bell = new T.Mesh(new T.LatheGeometry(pts, 56), metal); bell.position.y = -2.06; bell.castShadow = true; swing.add(bell); for (const [R, y] of [[0.625, 1.24], [0.8, 0.44], [1.06, 0.12]]) { const m = new T.Mesh(new T.TorusGeometry(R, 0.022, 8, 48), metal); m.rotation.x = Math.PI / 2; m.position.y = -2.06 + y; swing.add(m); }
  const c = new Kit(); c.ball(0.17, '#8A5A22', 0, -2.08, 0, { s: 'metal' }); c.rod([0, -2.05, 0], [0, -0.6, 0], 0.03, '#8A5A22'); c.box(0.2, 0.46, 0.2, M.graphite, 0, -0.5, 0, { r: 0.04, s: 'metal' }); swing.add(c.mesh()); const hit = new T.Mesh(new T.BoxGeometry(3, 3.2, 2.2)); hit.position.y = -1.4; hit.visible = false; hit.userData.pick = { type: 'bell' }; swing.add(hit); g.add(swing); return { group: g, swing, hit };
}
