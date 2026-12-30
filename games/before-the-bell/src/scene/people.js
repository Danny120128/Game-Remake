// 小人：每人一个网格、13 根骨头。头身比统一是 1 : 3.4；发型、眼镜来自长相参数，衣服跟着岗位走。
import * as T from 'three';
import { Kit, paint } from './kit.js';
import { lookOf, outfitOf, mix } from '../looks.js';
import { BASE, BRAND, MATTER } from '../design.js';

const lerp = (a, b, t) => a + (b - a) * t;
// 骨头：[父亲, x, y, z]，站姿下的位置
const B = { hips: 0, torso: 1, head: 2, uaL: 3, faL: 4, uaR: 5, faR: 6, thL: 7, shL: 8, thR: 9, shR: 10, phone: 11, pad: 12 };
export const HIP = 0.62; const SHO = 1.03, NECK = 1.09, UA = 0.215, FA = 0.205, TH = 0.29, SX = 0.182, LX = 0.082;
const BONES = [[-1, 0, HIP, 0], [0, 0, 0.04, 0], [1, 0, NECK - HIP - 0.04, 0], [1, -SX, SHO - HIP - 0.04, 0], [3, 0, -UA, 0], [1, SX, SHO - HIP - 0.04, 0], [5, 0, -UA, 0], [0, -LX, 0, 0], [7, 0, -TH, 0], [0, LX, 0, 0], [9, 0, -TH, 0], [6, 0, -FA - 0.03, 0.02], [4, 0.06, -FA - 0.02, 0.05]];

function hairOn(k, st, h, trim) {
  const R = 0.2, y = NECK + 0.2, cap = (s = 1.09, th = 1.72, rx = -0.4) => k.ball(R * s, h, 0, y + 0.008, -0.012, { th, rx, sy: 1.03, seg: 16 }), hi = mix(h, '#FFFFFF', 0.1);
  switch (st) {
    case 0: cap(); k.box(0.3, 0.07, 0.1, hi, 0.03, y + 0.1, 0.13, { r: 0.03, rz: -0.16, rx: 0.3 }); k.box(0.1, 0.06, 0.09, h, -0.13, y + 0.085, 0.12, { r: 0.028, rz: 0.4 }); break;
    case 1: cap(1.12, 1.85); k.box(0.42, 0.26, 0.24, h, 0, y - 0.17, -0.09, { r: 0.09 }); k.box(0.34, 0.06, 0.08, hi, 0, y + 0.095, 0.15, { r: 0.028 }); break;
    case 2: cap(); k.ball(0.095, h, 0, y + 0.24, -0.06, { seg: 12 }); k.ring(0.06, 0.018, trim, 0, y + 0.185, -0.05, { rx: Math.PI / 2 - 0.2, seg: 12 }); k.box(0.26, 0.05, 0.07, hi, 0, y + 0.115, 0.14, { r: 0.022 }); break;
    case 3: cap(1.12, 1.85); k.box(0.38, 0.42, 0.16, h, 0, y - 0.36, -0.13, { r: 0.07 }); k.box(0.2, 0.06, 0.08, hi, -0.07, y + 0.1, 0.14, { r: 0.026, rz: 0.24 }); k.box(0.14, 0.05, 0.08, h, 0.1, y + 0.1, 0.14, { r: 0.024, rz: -0.3 }); break;
    case 4: cap(1.08); [[-0.09, 0.17, 0.09, 0.075], [0.02, 0.2, 0.06, 0.085], [0.11, 0.165, 0.04, 0.072], [-0.03, 0.2, -0.05, 0.085], [0.07, 0.19, -0.08, 0.075], [-0.11, 0.15, -0.03, 0.07]].forEach(([a, b, c, r], i) => k.ball(r, i % 2 ? hi : h, a, y + b, c, { seg: 9 })); break;
    case 5: k.ball(R * 1.12, trim, 0, y + 0.02, -0.01, { th: 1.42, rx: -0.1, seg: 16 }); k.box(0.26, 0.022, 0.17, mix(trim, '#000000', 0.12), 0, y + 0.055, 0.225, { r: 0.01, rx: 0.12 }); k.ball(0.022, mix(trim, '#FFFFFF', 0.3), 0, y + 0.245, -0.03, { seg: 8 }); k.box(0.36, 0.13, 0.1, h, 0, y - 0.11, -0.12, { r: 0.045 }); break;
    case 6: cap(1.045, 1.6, -0.34); break;
    case 7: cap(1.05); for (let i = 0; i < 15; i++) { const a = i * 2.4, q = i / 15, rr = 0.2 * Math.sqrt(1 - (q * 0.96) ** 2); k.ball(0.07, i % 3 ? h : hi, Math.cos(a) * rr * 0.95, y + 0.05 + q * 0.17, Math.sin(a) * rr * 0.95 - 0.02 + (Math.sin(a) > 0.55 ? -0.035 : 0), { seg: 8 }); } break;
    case 8: cap(); k.ball(0.05, trim, 0, y + 0.08, -0.21, { seg: 8 }); k.box(0.1, 0.3, 0.09, h, 0, y - 0.22, -0.25, { r: 0.042, rx: 0.16 }); k.box(0.24, 0.05, 0.07, hi, 0.03, y + 0.112, 0.14, { r: 0.022, rz: -0.12 }); break;
    case 9: cap(1.13, 1.95); k.box(0.42, 0.15, 0.26, h, 0, y - 0.1, -0.07, { r: 0.06 }); k.box(0.36, 0.07, 0.08, hi, 0, y + 0.075, 0.15, { r: 0.03 }); break;
    case 10: k.ball(R * 1.08, h, 0, y, -0.012, { th: 1.8, rx: -0.5, seg: 16 }); k.box(0.4, 0.2, 0.2, h, 0, y - 0.13, -0.09, { r: 0.08 }); k.box(0.3, 0.05, 0.07, h, 0, y + 0.07, 0.155, { r: 0.022 }); k.ball(0.225, trim, 0.025, y + 0.135, -0.03, { sy: 0.42, rz: -0.18, seg: 16 }); k.cyl(0.01, 0.014, 0.05, trim, 0.045, y + 0.21, -0.03, { seg: 6 }); break;
    case 11: cap(1.09, 1.6, -0.62); k.box(0.3, 0.075, 0.18, hi, 0, y + 0.15, 0.03, { r: 0.034, rx: -0.3 }); break;
  }
}
function wear(k, role, o, founder) {
  const y = HIP, white = MATTER.white, top = [[0.0, 0], [0.128, 0.01], [0.14, 0.1], [0.162, 0.27], [0.158, 0.36], [0.105, 0.425], [0.05, 0.45], [0, 0.452]], torso = (c, s = 1, o2 = {}) => k.turn(top, c, 0, y, 0, { sx: s, sz: s * 0.74, s: 'cloth', seg: 16, ...o2 });
  k.bone = B.torso;
  if (founder) { torso(o.main); k.box(0.09, 0.3, 0.03, o.inner, 0, y + 0.1, 0.108, { r: 0.012, rx: -0.1 }); for (const x of [-1, 1]) k.box(0.05, 0.23, 0.02, mix(o.main, '#FFFFFF', 0.14), x * 0.062, y + 0.19, 0.118, { r: 0.008, rz: x * 0.2, rx: -0.12 }); k.ball(0.017, o.trim, 0.112, y + 0.31, 0.098, { s: 'metal', seg: 8 }); k.ring(0.062, 0.018, mix(o.main, '#FFFFFF', 0.14), 0, NECK - 0.03, 0, { rx: Math.PI / 2, seg: 12 }); return; }
  if (role === 'dev') { torso(o.main); k.ring(0.088, 0.036, o.trim, 0, NECK - 0.045, -0.022, { rx: Math.PI / 2 - 0.34, seg: 14, s: 'cloth' }); k.box(0.17, 0.09, 0.03, o.trim, 0, y + 0.06, 0.1, { r: 0.014, s: 'cloth' }); for (const x of [-1, 1]) k.rod([x * 0.032, NECK - 0.06, 0.1], [x * 0.036, NECK - 0.17, 0.125], 0.006, white, { seg: 5 }); }
  if (role === 'design') { torso(o.main); k.cyl(0.066, 0.076, 0.085, o.trim, 0, NECK - 0.075, 0, { seg: 14, r: 0.02, s: 'cloth' }); k.box(0.2, 0.02, 0.012, o.trim, 0, y + 0.2, 0.12, { r: 0.004 }); k.box(0.05, 0.055, 0.012, mix(o.main, '#FFFFFF', 0.4), 0.075, y + 0.27, 0.113, { r: 0.01, rx: -0.1 }); }
  if (role === 'algo') { torso(white, 0.985); k.turn([[0.143, 0.0], [0.15, 0.1], [0.171, 0.27], [0.163, 0.35], [0.128, 0.4]], o.main, 0, y, 0, { sz: 0.75, s: 'cloth', seg: 16 }); k.add(vee(), white, 0, y + 0.3, 0.125, { sx: 0.075, sy: 0.12, rx: -0.12 }); for (let i = 0; i < 3; i++) k.ball(0.008, MATTER.graphite, 0, y + 0.08 + i * 0.055, 0.116, { seg: 6 }); for (const x of [-1, 1]) k.box(0.05, 0.026, 0.045, white, x * 0.038, NECK - 0.05, 0.075, { r: 0.008, rz: x * 0.5, rx: 0.4 }); }
  if (role === 'biz') { torso(white, 0.97); k.turn(top.slice(1, 6), o.main, 0, y, 0, { sx: 1.03, sz: 0.74, s: 'cloth', seg: 16 }); k.add(vee(), white, 0, y + 0.27, 0.122, { sx: 0.085, sy: 0.18, rx: -0.1 }); k.box(0.028, 0.17, 0.012, o.trim, 0, y + 0.17, 0.13, { r: 0.006, rx: -0.12 }); for (const x of [-1, 1]) k.box(0.036, 0.21, 0.014, mix(o.main, '#FFFFFF', 0.16), x * 0.062, y + 0.2, 0.122, { r: 0.006, rz: x * 0.3, rx: -0.12 }); k.box(0.05, 0.065, 0.01, white, -0.085, y + 0.1, 0.115, { r: 0.008 }); k.box(0.05, 0.018, 0.012, o.main, -0.085, y + 0.145, 0.116, { r: 0.004 }); }
}
let veeG = null; const vee = () => { if (!veeG) { veeG = new T.BufferGeometry(); veeG.setAttribute('position', new T.Float32BufferAttribute([-1, 1, 0, 0, -1, 0, 1, 1, 0], 3)); veeG.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); veeG.setIndex([0, 1, 2]); } return veeG; };

export function personGeo(p) {
  const L = lookOf(p.look), o = outfitOf(p.role, L.tone, p.founder), k = new Kit({ skin: true }), skin = L.skin, sleeve = !p.founder && p.role === 'algo' ? MATTER.white : o.main, R = 0.2, hy = NECK + 0.2;
  k.bone = B.hips; k.box(0.255, 0.13, 0.18, o.pants, 0, HIP - 0.075, 0, { r: 0.055, s: 'cloth' });
  wear(k, p.role, o, p.founder);
  k.bone = B.torso; k.cyl(0.048, 0.052, 0.09, mix(skin, '#A05A3C', 0.14), 0, NECK - 0.045, 0, { seg: 10 });
  // 头
  k.bone = B.head; k.ball(R, skin, 0, hy, 0, { sx: 0.98, sy: 1.02, sz: 0.95, seg: 18 }); k.ball(0.021, mix(skin, '#D0725A', 0.3), 0, hy - 0.028, R * 0.955, { seg: 8 });
  for (const x of [-1, 1]) { k.ball(0.036, mix(skin, '#C96F55', 0.12), x * R * 0.97, hy - 0.015, 0, { sx: 0.55, seg: 8 }); k.ball(0.021, '#26222E', x * 0.07, hy + 0.008, R * 0.885, { sy: 1.35, sz: 0.45, s: 'satin', seg: 8 }); k.ball(0.031, '#EE8F7A', x * 0.112, hy - 0.05, R * 0.775, { sy: 0.62, sz: 0.35, seg: 8 }); k.box(0.052, 0.01, 0.012, mix(L.hair, '#000000', 0.12), x * 0.07, hy + 0.05, R * 0.91, { r: 0.004, rz: x * -0.1 }); }
  k.ring(0.03, 0.0055, '#9C4F40', 0, hy - 0.066, R * 0.9, { arc: Math.PI * 0.8, rz: Math.PI * 1.1, rx: 0.32, seg: 8 });
  hairOn(k, L.style, L.hair, p.founder ? BRAND.main : o.trim);
  if (L.glasses) { for (const x of [-1, 1]) { k.ring(0.047, 0.0075, BASE.ink, x * 0.071, hy + 0.006, R * 0.96, { seg: 14, s: 'satin' }); k.rod([x * 0.115, hy + 0.012, R * 0.9], [x * 0.196, hy + 0.012, 0.0], 0.006, BASE.ink, { seg: 4 }); } k.rod([-0.026, hy + 0.01, R * 0.98], [0.026, hy + 0.01, R * 0.98], 0.006, BASE.ink, { seg: 4 }); }
  if (L.phones) { k.ring(R * 1.13, 0.015, MATTER.graphite, 0, hy + 0.01, -0.01, { arc: Math.PI, seg: 18, s: 'satin' }); for (const x of [-1, 1]) { k.cyl(0.055, 0.055, 0.045, MATTER.graphite, x * R * 1.09, hy - 0.035, -0.005, { rz: Math.PI / 2, seg: 12, r: 0.015, s: 'satin' }); k.cyl(0.036, 0.036, 0.01, MATTER.metal, x * (R * 1.09 + 0.025), hy - 0.02, -0.005, { rz: Math.PI / 2, seg: 10 }); } }
  if (L.mic) { k.ring(R * 1.08, 0.009, MATTER.graphite, 0, hy + 0.01, -0.01, { arc: Math.PI, seg: 14 }); k.cyl(0.036, 0.036, 0.03, MATTER.graphite, R * 1.03, hy - 0.03, 0, { rz: Math.PI / 2, seg: 10 }); k.rod([R * 1.03, hy - 0.04, 0.02], [0.07, hy - 0.105, R * 0.92], 0.006, MATTER.graphite, { seg: 5 }); k.ball(0.014, MATTER.graphite, 0.066, hy - 0.105, R * 0.93, { seg: 7 }); }
  // 手臂、腿：两段，关节处有球，弯起来不断开
  for (const [x, u, f, t, s] of [[-1, B.uaL, B.faL, B.thL, B.shL], [1, B.uaR, B.faR, B.thR, B.shR]]) {
    k.bone = u; k.ball(0.062, sleeve, x * SX * 0.95, SHO - 0.012, 0, { s: 'cloth', seg: 10 }); k.cyl(0.056, 0.047, UA, sleeve, x * SX, SHO - UA, 0, { seg: 9, r: 0.02, s: 'cloth' });
    k.bone = f; const fy = SHO - UA; k.ball(0.048, sleeve, x * SX, fy, 0, { s: 'cloth', seg: 9 }); k.cyl(0.047, 0.04, FA * 0.84, sleeve, x * SX, fy - FA * 0.84, 0, { seg: 9, r: 0.015, s: 'cloth' }); k.cyl(0.043, 0.043, 0.024, p.founder ? o.inner : o.trim, x * SX, fy - FA * 0.9, 0, { seg: 9, r: 0.008 }); k.ball(0.042, skin, x * SX, fy - FA - 0.028, 0.004, { sy: 1.15, sx: 0.85, seg: 9 }); k.ball(0.017, skin, x * (SX - 0.03), fy - FA - 0.012, 0.022, { sy: 1.5, seg: 6 });
    k.bone = t; k.ball(0.073, o.pants, x * LX, HIP - 0.01, 0, { s: 'cloth', seg: 9 }); k.cyl(0.071, 0.058, TH, o.pants, x * LX, HIP - TH, 0, { seg: 10, r: 0.02, s: 'cloth' });
    k.bone = s; const ky = HIP - TH; k.ball(0.058, o.pants, x * LX, ky, 0, { s: 'cloth', seg: 9 }); k.cyl(0.056, 0.05, ky - 0.085, o.pants, x * LX, 0.085, 0, { seg: 10, r: 0.015, s: 'cloth' }); k.cyl(0.041, 0.041, 0.04, skin, x * LX, 0.055, 0, { seg: 8, r: 0 }); k.box(0.092, 0.062, 0.165, p.founder ? MATTER.leather : L.tone === 1 ? BASE.ink2 : MATTER.white, x * LX, 0.016, 0.026, { r: 0.03, s: 'satin' }); k.box(0.098, 0.022, 0.172, MATTER.white, x * LX, 0, 0.026, { r: 0.01 });
  }
  // 手机和平板：平时缩到看不见，用到时才放大
  k.bone = B.phone; k.box(0.055, 0.115, 0.014, MATTER.black, SX, SHO - UA - FA - 0.09, 0.03, { r: 0.006, s: 'satin' });
  k.bone = B.pad; k.box(0.2, 0.145, 0.014, MATTER.graphite, -SX + 0.08, SHO - UA - FA - 0.09, 0.06, { r: 0.006, s: 'satin' }); k.box(0.178, 0.123, 0.004, MATTER.glass, -SX + 0.08, SHO - UA - FA - 0.079, 0.067, { r: 0, glow: 0.7 });
  return k.geo();
}

const N = BONES.length, OUT = new Float32Array(N * 3 + 4), set = (b, x = 0, y = 0, z = 0) => { OUT[b * 3] = x; OUT[b * 3 + 1] = y; OUT[b * 3 + 2] = z; };
const PHONE = N * 3, PAD = PHONE + 1, HY = PHONE + 2, HZ = PHONE + 3, SEAT = -0.262;
const sit = (lean = 0, spread = 0.06) => { OUT[HY] = SEAT; set(B.thL, -1.5, 0, -spread); set(B.thR, -1.5, 0, spread); set(B.shL, 1.46); set(B.shR, 1.46); set(B.torso, lean); };
/** 每个动作的目标姿势；p 是这个人自己的时间，互相错开 */
export const SEATED = new Set(['work', 'type', 'think', 'read', 'rest']);
const POSE = {
  walk(p, w) { const s = Math.sin(w), c = Math.cos(w); set(B.thL, -0.56 * s); set(B.thR, 0.56 * s); set(B.shL, 0.12 + 0.85 * Math.max(0, c)); set(B.shR, 0.12 + 0.85 * Math.max(0, -c)); set(B.uaL, 0.46 * s, 0, -0.07); set(B.uaR, -0.46 * s, 0, 0.07); set(B.faL, -0.34 - 0.2 * Math.max(0, -s)); set(B.faR, -0.34 - 0.2 * Math.max(0, s)); set(B.torso, 0.06, 0.09 * s, 0); set(B.head, -0.03, -0.06 * s, 0); OUT[HY] = -0.022 + 0.03 * Math.abs(c); },
  work(p) { sit(0.1 + Math.sin(p * 0.9) * 0.012); const g = Math.sin(p * 0.37), look = g > 0.86 ? 0.35 : 0; set(B.uaL, -0.5, 0, 0.1); set(B.uaR, -0.5, 0, -0.1); set(B.faL, -1.02 + Math.sin(p * 15) * 0.07, 0, 0.12); set(B.faR, -1.02 + Math.sin(p * 17 + 1) * 0.07, 0, -0.12); set(B.head, 0.07 + Math.sin(p * 1.3) * 0.03, look, Math.sin(p * 0.6) * 0.03); },
  type(p) { POSE.work(p * 0.55); set(B.head, 0.12, Math.sin(p * 0.5) * 0.12, 0.05); },
  think(p) { sit(0.16); set(B.uaL, -0.62, 0, 0.28); set(B.faL, -0.95, 0, 0.55); set(B.uaR, -0.92, 0, -0.06); set(B.faR, -1.98, 0, -0.18); set(B.head, 0.1, -0.16 + Math.sin(p * 0.5) * 0.12, 0.13 + Math.sin(p * 0.8) * 0.03); },
  read(p) { sit(0.02); set(B.uaL, -0.62, 0, 0.12); set(B.faL, -1.2, 0, 0.2); set(B.uaR, -0.5, 0, -0.12); set(B.faR, -1.1 + (Math.sin(p * 0.9) > 0.93 ? -0.3 : 0), 0, -0.4); set(B.head, 0.3 + Math.sin(p * 0.7) * 0.02, 0.08, 0); OUT[PAD] = 1; },
  care(p) { POSE.stand(p); set(B.uaL, -0.62, 0, 0.1); set(B.faL, -1.15, 0, 0.2); const t = Math.sin(p * 0.8) > 0.2; set(B.uaR, t ? -0.62 : -0.1, 0, t ? -0.1 : 0.06); set(B.faR, t ? -1.12 + Math.sin(p * 7) * 0.08 : -0.2, 0, t ? -0.5 : 0); set(B.head, t ? 0.3 : 0.02, t ? 0.1 : Math.sin(p) * 0.35, 0); OUT[PAD] = 1; },
  sell(p) { POSE.stand(p); set(B.uaR, -0.5, 0, 1.2); set(B.faR, -0.25, 0, 2.28); set(B.uaL, -0.32 + Math.sin(p * 2.1) * 0.22, 0, -0.12); set(B.faL, -0.9 + Math.sin(p * 2.6) * 0.3); set(B.head, 0.04 + Math.sin(p * 2.4) * 0.05, Math.sin(p * 0.9) * 0.16, -0.13); OUT[PHONE] = 1; },
  callwalk(p, w) { POSE.walk(p, w); set(B.uaR, -0.5, 0, 1.2); set(B.faR, -0.25, 0, 2.28); set(B.head, 0, 0, -0.12); OUT[PHONE] = 1; },
  rest(p) { sit(-0.24 + Math.sin(p * 1.5) * 0.014, 0.1); OUT[HY] = SEAT + 0.02; set(B.thL, -1.36, 0, -0.1); set(B.thR, -1.36, 0, 0.1); set(B.shL, 1.02); set(B.shR, 1.1); set(B.uaL, 0.02, 0, 0.12); set(B.uaR, 0.02, 0, -0.12); set(B.faL, -1.05, 0, 0.62); set(B.faR, -1.05, 0, -0.62); set(B.head, 0.42 + Math.sin(p * 1.5) * 0.05, 0, 0.2); },
  cheer(p) { const s = Math.sin(p * 7.5), u = Math.max(0, s), d = Math.max(0, -s); OUT[HY] = u * 0.17 - d * 0.075; set(B.thL, -d * 0.5 - u * 0.1); set(B.thR, -d * 0.5 + u * 0.12); set(B.shL, d * 0.95 + u * 0.35); set(B.shR, d * 0.95 + u * 0.2); set(B.uaL, -2.75 + d * 0.5, 0, -0.32 - u * 0.12); set(B.uaR, -2.75 + d * 0.5, 0, 0.32 + u * 0.12); set(B.faL, -0.35 - d * 0.5); set(B.faR, -0.35 - d * 0.5); set(B.head, -0.16 * u, 0, Math.sin(p * 3.7) * 0.08); set(B.torso, -0.05 * u + 0.1 * d); },
  cheerSit(p) { const u = Math.max(0, Math.sin(p * 7.5)); sit(-0.05 * u); OUT[HY] = SEAT + u * 0.035; set(B.uaL, -2.6 - u * 0.2, 0, -0.34 - u * 0.12); set(B.uaR, -2.6 - u * 0.2, 0, 0.34 + u * 0.12); set(B.faL, -0.45 + u * 0.3); set(B.faR, -0.45 + u * 0.3); set(B.head, -0.14 * u, 0, Math.sin(p * 3.7) * 0.08); },
  clap(p) { POSE.stand(p); const s = Math.sin(p * 13); set(B.uaL, -0.85, 0, 0.12); set(B.uaR, -0.85, 0, -0.12); set(B.faL, -1.05, 0, 0.5 + s * 0.2); set(B.faR, -1.05, 0, -0.5 - s * 0.2); set(B.head, -0.08, 0, Math.sin(p * 1.7) * 0.06); },
  party(p) { const s = Math.sin(p * 5.2), c = Math.cos(p * 5.2); OUT[HY] = -0.03 + Math.abs(s) * 0.035; set(B.torso, 0.03, s * 0.16, c * 0.05); set(B.uaL, -1.1 - s * 0.55, 0, -0.35); set(B.uaR, -1.1 + s * 0.55, 0, 0.35); set(B.faL, -1.25); set(B.faR, -1.25); set(B.thL, -0.1 - Math.max(0, s) * 0.25); set(B.thR, -0.1 - Math.max(0, -s) * 0.25); set(B.shL, 0.2 + Math.max(0, s) * 0.45); set(B.shR, 0.2 + Math.max(0, -s) * 0.45); set(B.head, Math.abs(s) * 0.07, 0, -c * 0.07); },
  stand(p) { const s = Math.sin(p * 0.7); OUT[HY] = -0.004; set(B.torso, 0.01 + Math.sin(p * 1.6) * 0.012, s * 0.04, 0); set(B.uaL, 0.03, 0, -0.09); set(B.uaR, 0.03, 0, 0.09); set(B.faL, -0.16); set(B.faR, -0.16); set(B.head, 0.01, s * 0.28, 0); },
};

export class Agent {
  constructor(p) {
    this.id = p.id; const root = this.root = new T.Group(), bones = this.bones = BONES.map(([, x, y, z]) => { const b = new T.Bone(); b.position.set(x, y, z); return b; });
    BONES.forEach(([q], i) => { if (q >= 0) bones[q].add(bones[i]); });
    this.g = personGeo(p); const m = this.mesh = new T.SkinnedMesh(this.g, paint); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; m.add(bones[0]); m.updateMatrixWorld(true); this.skel = new T.Skeleton(bones); m.bind(this.skel); root.add(m);
    this.hit = new T.Mesh(new T.BoxGeometry(0.75, 1.6, 0.75)); this.hit.position.y = 0.8; this.hit.visible = false; this.hit.userData.pick = { type: 'person', id: p.id }; root.add(this.hit);
    this.phase = (p.look % 97) * 0.41; this.path = []; this.face = 0; this.act = 'stand'; this.on = true; this.lift = 0; this.stride = 0; this.sel = false; this.cur = new Float32Array(OUT.length); this.first = true;
  }
  walkTo(path, face, act) { this.path = path; this.goalFace = face; this.goalAct = act; }
  update(dt, t, speed) {
    const r = this.root;
    if (this.path.length && !speed) this.act = this.goalAct === 'sell' ? 'sell' : 'stand'; // 暂停：站在原地
    else if (this.path.length) {
      const n = this.path[0], dx = n.x - r.position.x, dz = n.z - r.position.z, d = Math.hypot(dx, dz), v = speed * dt;
      this.act = this.goalAct === 'sell' ? 'callwalk' : 'walk'; if (d > 0.01) this.face = Math.atan2(dx, dz); this.stride += v / 0.205;
      if (d <= v) { r.position.x = n.x; r.position.z = n.z; this.path.shift(); if (!this.path.length) { this.act = this.goalAct; this.face = this.goalFace; if (this.onArrive) { const f = this.onArrive; this.onArrive = null; f(); } } }
      else { r.position.x += dx / d * v; r.position.z += dz / d * v; }
    }
    let df = this.face - r.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); r.rotation.y += df * Math.min(1, dt * 10);
    OUT.fill(0); (POSE[this.act] || POSE.stand)(t + this.phase, this.stride);
    const fast = this.act === 'walk' || this.act === 'callwalk' || this.act === 'cheer', k = this.first ? 1 : 1 - Math.exp(-dt * (fast ? 22 : 9)), c = this.cur; this.first = false;
    for (let i = 0; i < c.length; i++) c[i] = lerp(c[i], OUT[i], k);
    for (let i = 0; i < N; i++) this.bones[i].rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    this.bones[B.phone].scale.setScalar(Math.max(0.001, c[PHONE])); this.bones[B.pad].scale.setScalar(Math.max(0.001, c[PAD])); this.bones[B.pad].rotation.x = 1.75;
    this.lift = lerp(this.lift, this.sel ? 0.05 : 0, Math.min(1, dt * 10)); this.bones[0].position.y = HIP + c[HY]; r.position.y = this.lift; this.top = 1.62 + c[HY] + this.lift;
  }
  /** 直接换动作或走过去：已经在原地就不再绕一圈 */
  goTo(grid, x, z, face, act) { const p = this.root.position; if (!this.path.length && Math.hypot(p.x - x, p.z - z) < 0.06) { this.act = act; this.face = face; this.goalAct = act; return true; } this.walkTo(grid.path(p.x, p.z, x, z), face, act); return false; }
  dispose() { this.g.dispose(); this.skel.dispose(); this.hit.geometry.dispose(); }
}
/** 办公室的猫：睡一会儿、走一会儿、坐着看人干活 */
export class Cat {
  constructor() {
    const c = '#5A5560', w = MATTER.white, r = this.root = new T.Group(), k = new Kit(); k.box(0.17, 0.16, 0.38, c, 0, -0.08, 0, { r: 0.07 }); k.box(0.12, 0.05, 0.2, w, 0, -0.09, 0.08, { r: 0.024 }); k.ball(0.095, c, 0, 0.1, 0.22, { seg: 12 }); k.ball(0.045, w, 0, 0.075, 0.29, { sy: 0.75, seg: 8 }); k.ball(0.012, '#D98A84', 0, 0.092, 0.334, { seg: 6 });
    for (const x of [-1, 1]) { k.cone(0.035, 0.075, c, x * 0.055, 0.165, 0.205, { seg: 5, rz: x * -0.12 }); k.ball(0.013, BRAND.main, x * 0.038, 0.118, 0.3, { seg: 6 }); } for (let i = 0; i < 5; i++) { const a = v => [Math.sin(v * 0.6) * 0.03, 0.02 + v * 0.055 + v * v * 0.004, -0.18 - Math.sin(v / 5 * 2.2) * 0.13]; k.rod(a(i), a(i + 1), 0.022 - i * 0.002, i > 3 ? w : c, { seg: 6 }); } k.ring(0.075, 0.012, BRAND.main, 0, 0.045, 0.17, { rx: 0.9, seg: 12 });
    this.body = k.mesh(true, false); r.add(this.body); this.legs = [0, 1].map(i => { for (const [x, z] of i ? [[-0.055, 0.13], [0.055, -0.13]] : [[0.055, 0.13], [-0.055, -0.13]]) { k.cyl(0.026, 0.022, 0.14, c, x, -0.14, z, { seg: 7 }); k.ball(0.028, w, x, -0.135, z + 0.01, { sy: 0.7, seg: 7 }); } const m = k.mesh(true, false); m.position.y = 0.155; r.add(m); return m; }); this.path = []; this.wait = 0; this.mode = 'sit'; this.lie = 0; this.sit = 0;
  }
  update(dt, t, grid, L, still = false) {
    const r = this.root; if (still) { /* 暂停：不走动 */ } else if (this.path.length) { const n = this.path[0], dx = n.x - r.position.x, dz = n.z - r.position.z, d = Math.hypot(dx, dz), v = 0.75 * dt, f = Math.atan2(dx, dz); let e = f - r.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); r.rotation.y += e * Math.min(1, dt * 7); if (d <= v) this.path.shift(); else { r.position.x += dx / d * v; r.position.z += dz / d * v; } if (!this.path.length) { this.wait = 6 + Math.random() * 14; this.mode = Math.random() < 0.5 ? 'lie' : 'sit'; } }
    else if ((this.wait -= dt) <= 0) { const q = Math.random(), to = q < 0.4 ? [L.lounge.x - 0.6, L.lounge.z + 0.5] : [(Math.random() - 0.5) * L.W * 0.8, (Math.random() - 0.3) * L.D * 0.7], p = grid.free(...to); this.path = grid.path(r.position.x, r.position.z, p.x, p.z); }
    const go = this.path.length > 0 && !still; this.lie = lerp(this.lie, !go && this.mode === 'lie' ? 1 : 0, Math.min(1, dt * 5)); this.sit = lerp(this.sit, !go && this.mode === 'sit' ? 1 : 0, Math.min(1, dt * 5)); const s = go ? Math.sin(t * 13) * 0.55 : 0;
    this.legs[0].rotation.x = s; this.legs[1].rotation.x = -s; this.body.position.y = 0.2 - this.lie * 0.115 + this.sit * 0.02 + (go ? Math.abs(Math.cos(t * 13)) * 0.012 : 0); this.body.rotation.x = -this.sit * 0.42; this.body.scale.y = 1 + Math.sin(t * 2.2) * 0.02 * this.lie; for (const l of this.legs) l.scale.y = 1 - this.lie * 0.7;
  }
  dispose() { this.body.geometry.dispose(); this.legs.forEach(l => l.geometry.dispose()); }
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
  /** 离这个点最近的空地 */
  free(x, z) { const n = this.near(x, z), [a, b] = this.at(n % this.w, Math.floor(n / this.w)); return { x: a, z: b }; }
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
