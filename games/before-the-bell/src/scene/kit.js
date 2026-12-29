// 低多边形积木：把许多小几何体按顶点色合并成一个网格，手机上也跑得动。
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const cache = new Map();
const col = new T.Color(), mat4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3();
export const paint = new T.MeshLambertMaterial({ vertexColors: true });
export const glow = new T.MeshBasicMaterial({ vertexColors: true });
export const glass = new T.MeshLambertMaterial({ color: '#CFE8FF', transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide });

export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    quat.setFromEuler(eul.set(rx, ry, rz)); mat4.compose(v1.set(x, y, z), quat, v2.set(sx, sy, sz)); g.applyMatrix4(mat4);
    col.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  /** 圆角方块；y 是底部高度 */
  box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
    const r = Math.min(o.r ?? 0.04, w / 2.2, h / 2.2, d / 2.2), key = `b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r.toFixed(3)}`;
    if (!cache.has(key)) cache.set(key, r < 0.012 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, r));
    return this.add(cache.get(key), color, x, y + h / 2, z, o);
  }
  cyl(r1, r2, h, color, x = 0, y = 0, z = 0, o = {}) { const s = o.seg || 16, key = `c${r1},${r2},${h},${s}`; if (!cache.has(key)) cache.set(key, new T.CylinderGeometry(r1, r2, h, s)); return this.add(cache.get(key), color, x, y + h / 2, z, o); }
  ball(r, color, x = 0, y = 0, z = 0, o = {}) { const key = `s${o.th || 0}`; if (!cache.has(key)) cache.set(key, new T.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, o.th || Math.PI)); return this.add(cache.get(key), color, x, y, z, { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }
  cone(r, h, color, x = 0, y = 0, z = 0, o = {}) { return this.cyl(0, r, h, color, x, y, z, { seg: 8, ...o }); }
  ring(r, t, color, x = 0, y = 0, z = 0, o = {}) { const key = `t${r},${t},${o.arc || 0}`; if (!cache.has(key)) cache.set(key, new T.TorusGeometry(r, t, 8, 20, o.arc || Math.PI * 2)); return this.add(cache.get(key), color, x, y, z, o); }
  geo() { const g = mergeGeometries(this.parts); this.parts.forEach(p => p.dispose()); this.parts = []; return g; }
  mesh(m = paint, cast = true, receive = true) { const x = new T.Mesh(this.geo(), m); x.castShadow = cast; x.receiveShadow = receive; return x; }
  get empty() { return !this.parts.length; }
}
export const plant = (k, x, z, s = 1, pot = '#FFFFFF') => { k.cyl(0.17 * s, 0.13 * s, 0.26 * s, pot, x, 0, z); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.ball(0.15 * s, i % 2 ? '#2FA866' : '#3FC27A', x + Math.cos(a) * 0.13 * s, (0.42 + (i % 3) * 0.13) * s, z + Math.sin(a) * 0.13 * s, { sy: 1.35 }); } };
