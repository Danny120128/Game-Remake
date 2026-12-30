// 低多边形积木：所有物件都由几种带倒角的基本体拼成，按顶点颜色合并成一个网格。
// 粗糙度、金属感、发光也写在顶点上，所以一整间办公室只要一次绘制。
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SURFACE } from '../design.js';

const cache = new Map(), col = new T.Color(), mat4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const make = (P, N, I) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; };

/** 夜色 0～1：灯和窗户跟着它亮起来 */
export const uNight = { value: 0 };
function surfaced(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uNight = uNight;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf;').replace('#include <color_vertex>', '#include <color_vertex>\nvSurf = surf;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf; uniform float uNight;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vSurf.z >= 0.0 ? vColor * vSurf.z * mix(0.3, 1.5, uNight) : vec3(1.0, 0.76, 0.42) * -vSurf.z * uNight;');
  };
  return m;
}
export const paint = surfaced(new T.MeshStandardMaterial({ vertexColors: true }));
export const glass = new T.MeshStandardMaterial({ color: '#BFD3DC', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide, envMapIntensity: 2.2 });

/** 倒角方块：24 个顶点、44 个三角形；大面是平的，倒角的法线平滑过渡，看起来像圆角 */
function bevelBox(w, h, d, r) {
  const E = [w / 2, h / 2, d / 2], P = [], N = [], I = [], sg = (c, a) => (c >> a & 1 ? 1 : -1), id = (c, a) => c * 3 + a;
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) { P.push(sg(c, k) * (E[k] - (k === a ? 0 : r))); N.push(k === a ? sg(c, k) : 0); }
  const tri = (a, b, c) => { const p = i => v => P[i * 3 + v], A = p(a), B = p(b), C = p(c), u = [0, 1, 2].map(i => B(i) - A(i)), v = [0, 1, 2].map(i => C(i) - A(i)), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = [0, 1, 2].reduce((s, i) => s + n[i] * (A(i) + B(i) + C(i)) / E[i] ** 1, 0); I.push(a, ...(o > 0 ? [b, c] : [c, b])); };
  for (let a = 0; a < 3; a++) { const b = 1 << (a + 1) % 3, c = 1 << (a + 2) % 3; for (const s of [0, 1 << a]) { tri(id(s, a), id(s | b, a), id(s | b | c, a)); tri(id(s, a), id(s | b | c, a), id(s | c, a)); }
    const p = (a + 1) % 3, q = (a + 2) % 3; for (let m = 0; m < 4; m++) { const c0 = (m & 1 ? 1 << p : 0) | (m & 2 ? 1 << q : 0), c1 = c0 | 1 << a; tri(id(c0, p), id(c1, p), id(c1, q)); tri(id(c0, p), id(c1, q), id(c0, q)); } }
  for (let c = 0; c < 8; c++) tri(id(c, 0), id(c, 1), id(c, 2));
  return make(P, N, I);
}
/** 倒角圆柱：r1 是顶，r2 是底 */
function bevelCyl(r1, r2, h, n, b) {
  const P = [], N = [], I = [], y = h / 2, ring = (r, yy, ny) => { const s = P.length / 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P.push(Math.cos(a) * r, yy, Math.sin(a) * r); N.push(ny ? 0 : Math.cos(a), ny, ny ? 0 : Math.sin(a)); } return s; };
  const R = [ring(Math.max(0.001, r1 - b), y, 1), ring(r1, y - b, 0), ring(r2, -y + b, 0), ring(Math.max(0.001, r2 - b), -y, -1)];
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = R[k] + i, c = R[k] + j, e = R[k + 1] + i, f = R[k + 1] + j; I.push(a, c, e, c, f, e); }
  for (let i = 1; i < n - 1; i++) { I.push(R[0], R[0] + i + 1, R[0] + i); I.push(R[3], R[3] + i, R[3] + i + 1); }
  return make(P, N, I);
}
/** 一片叶子：中线微微折起 */
const leafGeo = () => { const E = [[0, 0], [0.3, 0.14], [0.5, 0.4], [0.44, 0.66], [0.22, 0.88], [0, 1]], P = [], I = [], y = z => 0.16 * Math.sin(z * 2.4) - 0.3 * z * z; for (const [x, z] of E) P.push(x, y(z) + x * 0.22, z, 0, y(z), z, -x, y(z) + x * 0.22, z); for (let i = 0; i < 5; i++) { const a = i * 3, b = a + 3; for (const t of [[a, b, a + 1], [a + 1, b, b + 1], [a + 1, b + 1, a + 2], [a + 2, b + 1, b + 2]]) I.push(...t, t[0], t[2], t[1]); } return make(P, P.map((_, i) => (i % 3 === 1 ? 1 : 0)), I); };

export class Kit {
  /** ao：离地近的顶点压暗一点，物件像是真的踩在地上 */
  constructor({ ao = 0, skin = false } = {}) { this.parts = []; this.ao = ao; this.skin = skin; this.bone = 0; }
  add(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, s = 'matte', glow = 0, top = null } = {}) {
    const g = geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    quat.setFromEuler(eul.set(rx, ry, rz)); mat4.compose(v1.set(x, y, z), quat, v2.set(sx, sy, sz)); g.applyMatrix4(mat4);
    const S = SURFACE[s], p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), u = new Float32Array(n * 3), c2 = top && new T.Color(top); col.set(color);
    let lo = 0, hi = 1; if (top) { lo = Infinity; hi = -Infinity; for (let i = 0; i < n; i++) { const v = p.getY(i); lo = Math.min(lo, v); hi = Math.max(hi, v); } }
    for (let i = 0; i < n; i++) {
      const yy = p.getY(i), k = this.ao && yy < 0.5 && !glow ? 1 - this.ao * (1 - Math.max(0, yy) / 0.5) ** 2 : 1, t = top ? (yy - lo) / (hi - lo || 1) : 0;
      a[i * 3] = (top ? col.r + (c2.r - col.r) * t : col.r) * k; a[i * 3 + 1] = (top ? col.g + (c2.g - col.g) * t : col.g) * k; a[i * 3 + 2] = (top ? col.b + (c2.b - col.b) * t : col.b) * k; u[i * 3] = S.roughness; u[i * 3 + 1] = S.metalness; u[i * 3 + 2] = glow;
    }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); g.setAttribute('surf', new T.BufferAttribute(u, 3));
    if (this.skin) { const w = new Float32Array(n * 4), b = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { w[i * 4] = 1; b[i * 4] = this.bone; } g.setAttribute('skinIndex', new T.BufferAttribute(b, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4)); }
    this.parts.push(g); return this;
  }
  /** 方块；y 是底部高度，r 是倒角 */
  box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { const r = Math.min(o.r ?? 0.025, w / 2.1, h / 2.1, d / 2.1), f = v => v.toFixed(3); return this.add(memo(`b${f(w)},${f(h)},${f(d)},${f(r)}`, () => r < 0.004 ? new T.BoxGeometry(w, h, d) : bevelBox(w, h, d, r)), color, x, y + h / 2, z, o); }
  cyl(r1, r2, h, color, x = 0, y = 0, z = 0, o = {}) { const n = o.seg || 14, b = Math.min(o.r ?? 0.02, h / 2.1, Math.max(r1, r2) * 0.9); return this.add(memo(`c${r1},${r2},${h},${n},${b}`, () => bevelCyl(r1, r2, h, n, b)), color, x, y + h / 2, z, o); }
  /** 从 a 到 b 的一根杆 */
  rod(a, b, r, color, o = {}) { const d = v2.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return this.add(memo(`r${r},${len.toFixed(3)},${o.seg || 6}`, () => bevelCyl(r, r, len, o.seg || 6, 0.004)), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { rx: e.x, ry: e.y, rz: e.z, ...o }); }
  ball(r, color, x = 0, y = 0, z = 0, o = {}) { const w = o.seg || 14, h = Math.max(5, Math.round(w * 0.7)), th = o.th || Math.PI; return this.add(memo(`s${w},${th}`, () => new T.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, th)), color, x, y, z, { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }
  cone(r, h, color, x = 0, y = 0, z = 0, o = {}) { return this.cyl(0.001, r, h, color, x, y, z, { seg: 7, r: 0, ...o }); }
  ring(r, t, color, x = 0, y = 0, z = 0, o = {}) { return this.add(memo(`t${r},${t},${o.arc || 0},${o.seg || 18}`, () => new T.TorusGeometry(r, t, 6, o.seg || 18, o.arc || Math.PI * 2)), color, x, y, z, o); }
  /** 车削体：pts 是 [半径, 高度]，从下往上 */
  turn(pts, color, x = 0, y = 0, z = 0, o = {}) { return this.add(memo('l' + pts.join() + (o.seg || 14), () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), o.seg || 14)), color, x, y, z, o); }
  leaf(w, l, color, x, y, z, o = {}) { return this.add(memo('leaf', leafGeo), color, x, y, z, { ...o, sx: w, sy: w, sz: l }); }
  quad(w, h, color, x, y, z, o = {}) { return this.add(memo('q', () => new T.PlaneGeometry(1, 1)), color, x, y, z, { ...o, sx: w, sy: h }); }
  geo() { const g = mergeGeometries(this.parts); this.parts.forEach(p => p.dispose()); this.parts = []; return g; }
  mesh(cast = true, receive = true, m = paint) { const x = new T.Mesh(this.geo(), m); x.castShadow = cast; x.receiveShadow = receive; return x; }
  get empty() { return !this.parts.length; }
}
/** 一张画布贴图 */
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (draw) draw(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return { c: x, tex: t, w, h }; }
/** 固定种子的随机数：同一间办公室每次长得一样 */
export const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
