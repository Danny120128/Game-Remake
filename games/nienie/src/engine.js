// 场景和手感：把手指的动作变成「壳受力 → 裂开 → 掉落」「软芯凹下去 → 留住 → 晃两下」，再配上声音。
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeCore, makeShell, Grid, rng } from './geom.js';
import { Core } from './core.js';
import { Fracture, force } from './shell.js';
import { resolve } from './styles.js';
import { Fluid } from './fluid.js';
import * as A from './audio.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), UP = V(0, 1, 0);
const _v = V(), _w = V(), _p = V(), _q = new T.Quaternion(), _m = new T.Matrix4();

/* ---------- 造型缓存：同一配方的软芯网格只算一次，外壳切法留几种轮换 ---------- */
const cores = new Map(), shells = new Map();
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
function coreOf(shape) { let m = cores.get(shape); if (!m) { m = makeCore(shape); m.grid = new Grid(m.P, 0.07); cores.set(shape, m); } return m; }
function shellOf(recipe, P, k) {
  const key = JSON.stringify(recipe), m = coreOf(P.shape); let list = shells.get(key); if (!list) { list = []; shells.set(key, list); if (shells.size > 8) shells.delete(shells.keys().next().value); }
  if (!list[k]) list[k] = makeShell(m, P.shell, hashStr(key) + k * 7919); return list[k];
}

/* ---------- 材质：壳的裂纹、软芯的馅和碎屑都在着色器里画 ---------- */
const NOISE = `float h3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
function shellMaterial() {
  const u = { uCrack: { value: new T.Color() }, uCrackW: { value: 0.02 } };
  const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEdge;attribute float aCrack;varying float vEdge;varying float vCrack;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge=aEdge;vCrack=aCrack;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCrack;uniform float uCrackW;varying float vEdge;varying float vCrack;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ck=vCrack*(1.0-smoothstep(uCrackW*0.3,uCrackW,vEdge));diffuseColor.rgb=mix(diffuseColor.rgb,uCrack,ck*0.92);');
  };
  m.customProgramCacheKey = () => 'nienie-shell'; m.u = u; return m;
}
function coreMaterial() {
  const u = { uBase: { value: new T.Color() }, uFill: { value: new T.Color() }, uCrumb: { value: new T.Color() }, uWet: { value: new T.Color() }, uStrand: { value: new T.Color() }, uStrandK: { value: 0 }, uFluffy: { value: 0 }, uSand: { value: 0 }, uGlow: { value: 0.08 } };
  const m = new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest;attribute vec4 aFx;varying vec3 vRest;varying vec4 vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=aRest;vFx=aFx;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uBase,uFill,uCrumb,uWet,uStrand;uniform float uStrandK,uFluffy,uSand,uGlow;varying vec3 vRest;varying vec4 vFx;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float n1=vn(vRest*5.0),n2=vn(vRest*26.0),n3=vn(vRest*64.0);vec3 cc=uBase*(0.95+0.1*n2);
if(uStrandK>0.0){float st=vn(vec3(vRest.x*4.0+n1*3.0,vRest.y*46.0+n1*7.0,vRest.z*46.0));cc=mix(cc,uStrand,smoothstep(0.58,0.78,st)*uStrandK);}
if(uFluffy>0.0){cc*=1.0-smoothstep(0.72,0.92,n3)*0.16*uFluffy;}
float rv=smoothstep(0.25,0.6,vFx.x+(n1-0.5)*0.4);vec3 fc=uFill*(1.0-uSand*0.22+uSand*0.42*n3);cc=mix(cc,fc,rv);
float cr=step(0.004,vFx.y)*smoothstep(1.0-vFx.y*0.55,1.03-vFx.y*0.55,n3);cc=mix(cc,uCrumb,cr);
float wt=smoothstep(0.12,0.55,vFx.z);cc=mix(cc,uWet,wt*0.82);diffuseColor.rgb=cc;totalEmissiveRadiance+=cc*uGlow;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.12,wt);roughnessFactor=mix(roughnessFactor,0.9,rv*uSand);roughnessFactor=mix(roughnessFactor,0.3,cr);');
  };
  m.customProgramCacheKey = () => 'nienie-core'; m.u = u; return m;
}
const softTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 6, 64, 64, 63); r.addColorStop(0, 'rgba(70,50,40,.42)'); r.addColorStop(0.45, 'rgba(70,50,40,.2)'); r.addColorStop(1, 'rgba(70,50,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

export class Engine {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas; this.hooks = hooks; this.calm = false;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__TEST__ });
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2.5); this.ratio = Math.min(this.maxRatio, 2); r.setPixelRatio(this.ratio); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02;
    const s = this.scene = new T.Scene(), bg = new T.Color('#F2EAE1'); s.background = bg; s.fog = new T.Fog(bg, 16, 34);
    const pm = new T.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); s.environmentIntensity = 0.5;
    const hemi = new T.HemisphereLight('#FFF8EF', '#D8C6B6', 1.1), key = new T.DirectionalLight('#FFF1E2', 1.9), rim = new T.DirectionalLight('#E4EEFF', 0.7); key.position.set(-2.5, 6, 4); rim.position.set(3, 3, -4); s.add(hemi, key, rim);
    const table = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: '#EFE4D8', roughness: 0.95 })); table.rotation.x = -Math.PI / 2; s.add(table);
    this.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: softTex(), transparent: true, depthWrite: false, toneMapped: false })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.002; this.shadow.renderOrder = -1; s.add(this.shadow);
    this.cam = new T.PerspectiveCamera(26, 1, 0.1, 80); this.rc = new T.Raycaster();
    this.toy = new T.Group(); s.add(this.toy); this.shellMat = shellMaterial(); this.coreMat = coreMaterial(); this.fluid = new Fluid(s);
    this.vis = []; this.loose = []; this.swept = new Map(); this.ptrs = new Map(); this.wob = { x: 0, v: 0 }; this.spin = { x: 0, y: 0 }; this.awake = 0; this.inset = 0; this.variant = 0; this.frames = []; this.stats = { squeezed: 0 };
    this.input(); this.size(); new ResizeObserver(() => this.size()).observe(canvas.parentElement || canvas);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); hooks.lost && hooks.lost(true); }); canvas.addEventListener('webglcontextrestored', () => { hooks.lost && hooks.lost(false); this.poke(); });
    this.last = performance.now(); const loop = t => { this.raf = requestAnimationFrame(loop); this.frame(t); }; this.raf = requestAnimationFrame(loop);
  }

  /* ---------- 换一只 ---------- */
  /** 按配方放一只新的；same 为真时换一种裂法（再来一只） */
  set(recipe, same = false) {
    this.recipe = recipe; this.P = resolve(recipe); if (same) this.variant = (this.variant + 1) % 3; else this.variant = 0;
    const m = this.m = coreOf(this.P.shape), sh = this.sh = shellOf(recipe, this.P, this.variant); this.clear();
    const P = this.P, ext = this.ext = Math.max(m.hi[0] - m.lo[0], m.hi[2] - m.lo[2]) / 2;
    this.core = new Core(m, { ...P.core, give: P.core.give * ext, flow: P.core.flow * ext }); this.frac = new Fracture(sh, P.shell, rng(Date.now()), m.P);
    this.rf = 0.2 * ext; this.shellLim = [0.032, 0.02, 0.012][P.shell.layers_n - 1] * ext;
    // 软芯
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.core.X, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(this.core.N, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aRest', new T.BufferAttribute(m.P, 3)); this.fx = new Float32Array(m.n * 4); g.setAttribute('aFx', new T.BufferAttribute(this.fx, 4).setUsage(T.DynamicDrawUsage)); g.setIndex(new T.BufferAttribute(m.idx, 1));
    this.coreMesh = new T.Mesh(g, this.coreMat); this.coreMesh.frustumCulled = false; this.toy.add(this.coreMesh);
    const cu = this.coreMat.u, C = P.core; cu.uBase.value.setRGB(...C.base); cu.uFill.value.setRGB(...(C.fill || C.base)); cu.uWet.value.setRGB(...(C.oil || C.fill || C.base)); cu.uStrand.value.setRGB(...(C.strand || C.base)); cu.uStrandK.value = C.strand ? 0.9 : 0; cu.uFluffy.value = C.fluffy || 0; cu.uSand.value = C.type === 'sand' ? 1 : 0;
    cu.uCrumb.value.setRGB(...P.shell.layers[0]); this.coreMat.roughness = C.type === 'clay' && C.fluffy ? 0.78 : 0.6;
    // 外壳
    const su = this.shellMat.u; su.uCrack.value.setRGB(...P.shell.crack); su.uCrackW.value = m.edge * 0.9; this.shellMat.roughness = P.shell.rough; this.shellMat.clearcoat = P.shell.coat; this.shellMat.clearcoatRoughness = 0.1 + P.shell.rough * 0.3;
    for (const p of sh.pieces) {
      const pg = new T.BufferGeometry(), pos = Float32Array.from(p.geo.rest), crack = new Float32Array(pos.length / 3);
      pg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); pg.setAttribute('normal', new T.BufferAttribute(p.geo.normal, 3)); pg.setAttribute('color', new T.BufferAttribute(p.geo.color, 3));
      pg.setAttribute('aEdge', new T.BufferAttribute(p.geo.edge, 1)); pg.setAttribute('aCrack', new T.BufferAttribute(crack, 1).setUsage(T.DynamicDrawUsage)); pg.setIndex(new T.BufferAttribute(p.geo.index, 1));
      const mesh = new T.Mesh(pg, this.shellMat); mesh.frustumCulled = false; this.toy.add(mesh); this.vis.push({ i: p.id, p, mesh, pos, crack, st: 'on' });
    }
    for (let v = 0; v < m.n; v++) this.core.setLim(v, this.shellLim);
    for (let v = 0; v < m.n; v++) this.fx[v * 4 + 3] = m.tag[v];
    this.burstDone = false; this.firstDone = false; this.opened = 0; this.embedded = 0; this.knead = 0; this.toy.quaternion.setFromEuler(new T.Euler(0.08, P.shape === 'donut' ? 0 : -0.18, 0));
    this.appear = this.calm ? 1 : 0; this.wob.x = 0; this.wob.v = 0; this.frame0 = true; this.size(); this.poke(2000);
    this.hooks.change && this.hooks.change({ ratio: 0 });
    // 空闲时先把下一种裂法算好，「再来一只」就不用等
    clearTimeout(this.pre); const pre = () => { if (this.ptrs.size || performance.now() < this.awake - 900) { this.pre = setTimeout(pre, 700); return; } shellOf(recipe, P, (this.variant + 1) % 3); };
    this.pre = setTimeout(pre, 1200);
  }
  /** 清掉上一只：几何体全部释放，场景里的物体数量不会越来越多 */
  clear() {
    for (const v of this.vis) { v.mesh.parent && v.mesh.parent.remove(v.mesh); v.mesh.geometry.dispose(); } this.vis = []; this.loose = [];
    if (this.coreMesh) { this.toy.remove(this.coreMesh); this.coreMesh.geometry.dispose(); this.coreMesh = null; }
    this.fluid.clear(); this.pr = null; this.pinch = null; this.swept.clear();
  }

  /* ---------- 画面尺寸和镜头 ---------- */
  size() {
    const c = this.canvas, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; if (!w || !h) return; this.w = w; this.h = h; this.r.setSize(w, h, false);
    const cam = this.cam, m = this.m; cam.aspect = w / h; if (!m) { cam.updateProjectionMatrix(); return; }
    const W = Math.max(m.hi[0] - m.lo[0], m.hi[2] - m.lo[2]), H = m.hi[1] - m.lo[1], tan = Math.tan(cam.fov * Math.PI / 360), free = (h - this.inset) / h;
    const D = Math.max(W / (0.66 * 2 * tan * cam.aspect), (Math.max(H, W * 0.5) + 0.35) / (0.42 * free * 2 * tan)), el = 0.62;
    this.target = V(0, Math.max(0.25, H * 0.45), 0); this.tableR = Math.max(1.2, D * tan * cam.aspect * 0.8); cam.position.set(0, this.target.y + Math.sin(el) * D, Math.cos(el) * D); cam.lookAt(this.target);
    if (this.inset) cam.setViewOffset(w, h, 0, this.inset / 2, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); this.poke();
  }
  /** 底部面板拉起来时，把捏捏挪到上面空出来的地方 */
  setInset(px) { if (Math.abs(px - this.inset) < 2) return; this.inset = px; this.size(); }

  /* ---------- 手指 ---------- */
  input() {
    const c = this.canvas, opt = { passive: false };
    c.addEventListener('pointerdown', e => this.down(e), opt); window.addEventListener('pointermove', e => this.move(e), opt); window.addEventListener('pointerup', e => this.up(e), opt); window.addEventListener('pointercancel', e => this.up(e, true), opt);
    c.addEventListener('contextmenu', e => e.preventDefault()); c.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, opt); c.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, opt);
    c.addEventListener('touchend', () => A.unlock(), opt); ['gesturestart', 'gesturechange'].forEach(n => document.addEventListener(n, e => e.preventDefault(), opt));
  }
  ray(x, y) { const b = this.canvas.getBoundingClientRect(); this.rc.setFromCamera({ x: (x - b.left) / b.width * 2 - 1, y: -(y - b.top) / b.height * 2 + 1 }, this.cam); return this.rc.ray; }
  local(ray) { this.toy.updateMatrixWorld(); _m.copy(this.toy.matrixWorld).invert(); const o = ray.origin.clone().applyMatrix4(_m), d = ray.direction.clone().transformDirection(_m); return [o.toArray(), d.toArray()]; }
  pan(x) { return clamp(((x - this.canvas.getBoundingClientRect().left) / this.w) * 2 - 1, -1, 1) * 0.7; }
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); A.unlock(); if (!this.core) return;
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }); this.poke(); this.hooks.busy && this.hooks.busy(true);
    if (this.ptrs.size === 2) { this.startPinch(); return; } if (this.ptrs.size > 2) return;
    const ray = this.ray(e.clientX, e.clientY).clone(), [o, d] = this.local(ray); this.core.snap(); const h = this.core.ray(o, d), frag = this.pickFrag(e.clientX, e.clientY);
    if (h && (!frag || frag.t > ray.origin.distanceTo(V(...h.p).applyMatrix4(this.toy.matrixWorld)))) {
      const piece = this.sh.triPiece[h.tri], v = this.vis[piece], intact = this.frac.state[piece] === 0;
      this.pr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: 0, c: h.p, d, piece, moved: 0, grab: null, dirty: false, vel: V() };
      if (intact) { A.knock(this.P.sound, this.pan(e.clientX), 0.75); this.wob.v -= this.calm ? 0.3 : 0.9; }
      else { if (v.st === 'pop' || v.st === 'stuck') this.fall(v, V()); A.squish(this.pan(e.clientX), 0.5, this.wetness()); }
    } else if (frag) this.crush(frag.v, e.clientX);
    else this.rot = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  }
  move(e) {
    const p = this.ptrs.get(e.pointerId); if (!p) return; e.preventDefault(); p.x = e.clientX; p.y = e.clientY; this.poke();
    if (this.pr && this.pr.id === e.pointerId) { const pr = this.pr; pr.moved = Math.max(pr.moved, Math.hypot(p.x - p.x0, p.y - p.y0)); pr.x = p.x; pr.y = p.y; pr.dirty = true; }
    if (this.rot && this.rot.id === e.pointerId) {
      const r = this.rot, dx = e.clientX - r.x, dy = e.clientY - r.y, k = 4.2 / Math.min(this.w, this.h), now = performance.now(), dt = Math.max(8, now - r.t) / 1000; r.x = e.clientX; r.y = e.clientY; r.t = now;
      this.turn(dx * k, dy * k); this.spin.x = this.spin.x * 0.5 + dx * k / dt * 0.5; this.spin.y = this.spin.y * 0.5 + dy * k / dt * 0.5;
    }
  }
  up(e, cancel) {
    const p = this.ptrs.get(e.pointerId); if (!p) return; this.ptrs.delete(e.pointerId); A.unlock(); this.poke();
    if (this.pinch) { if (this.ptrs.size < 2) this.endPinch(); }
    if (this.pr && this.pr.id === e.pointerId) this.release(cancel);
    if (this.rot && this.rot.id === e.pointerId) { if (performance.now() - this.rot.t > 80 || this.calm) this.spin.x = this.spin.y = 0; this.rot = null; }
    if (!this.ptrs.size) this.hooks.busy && this.hooks.busy(false);
  }
  turn(ax, ay) { _q.setFromAxisAngle(UP, ax); this.toy.quaternion.premultiply(_q); _v.set(1, 0, 0).applyQuaternion(this.cam.quaternion); _q.setFromAxisAngle(_v, ay); this.toy.quaternion.premultiply(_q).normalize(); }
  release() {
    const pr = this.pr; this.pr = null; if (!pr) return; this.core.release();
    const tap = pr.t < 0.22 && pr.moved < 12; if (tap && this.frac.state[pr.piece] === 0) this.wob.v += this.calm ? 0.2 : 0.6; // 轻点：整只轻轻晃一下
    if (!tap && this.frac.state[pr.piece] !== 0) A.squish(this.pan(pr.x), 0.35, this.wetness());
  }

  /* ---------- 每帧 ---------- */
  poke(ms = 1500) { this.awake = Math.max(this.awake, performance.now() + ms); }
  frame(now) {
    const dt = Math.min(0.1, Math.max(0.001, (now - this.last) / 1000)); this.last = now; const subs = Math.ceil(dt * 40 - 1e-6), sub = dt / subs; if (!this.core) return;
    const live = this.ptrs.size || now < this.awake; if (!live && !this.frame0) return; this.frame0 = false;
    const t0 = performance.now(), P = this.P, core = this.core, frac = this.frac, S = P.sound, rate = { creak: 0, rustle: 0, squish: 0, sand: 0 }; let pan = 0, busy = false;
    // 转动的惯性
    if (!this.rot && (Math.abs(this.spin.x) + Math.abs(this.spin.y) > 0.02)) { this.turn(this.spin.x * dt, this.spin.y * dt); this.spin.x *= Math.pow(0.04, dt); this.spin.y *= Math.pow(0.04, dt); busy = true; }
    if (this.pr) { this.pressing(dt, rate); pan = this.pan(this.pr.x); busy = true; }
    if (this.pinch) { this.pinching(dt, rate); busy = true; }
    frac.update(dt); this.events(); for (let k = 0; k < subs; k++) { this.pieces(sub, rate); core.step(sub, this.calm); }
    // 软芯
    const changed = core.sync(); if (changed) { this.coreMesh.geometry.attributes.position.needsUpdate = true; this.coreMesh.geometry.attributes.normal.needsUpdate = true; this.follow(); busy = true; }
    if (core.fxDirty) { const F = this.fx; for (let i = 0; i < core.n; i++) { F[i * 4] = core.reveal[i]; F[i * 4 + 1] = core.crumb[i]; F[i * 4 + 2] = core.wet[i]; } this.coreMesh.geometry.attributes.aFx.needsUpdate = true; core.fxDirty = false; }
    if (frac.dirty) this.cracks();
    // 整只的晃动和出场
    const wb = this.wob; for (let k = 0; k < subs; k++) { wb.v += (-300 * wb.x - 11 * wb.v) * sub; wb.x += wb.v * sub; } wb.x = clamp(wb.x, -0.12, 0.12); if (Math.abs(wb.x) + Math.abs(wb.v) > 1e-3) busy = true;
    if (this.appear < 1) { this.appear = Math.min(1, this.appear + dt * 4.5); busy = true; }
    const ap = this.appear, s = 1 - Math.pow(1 - ap, 3) * 0.25 + Math.sin(ap * Math.PI) * 0.05, k = wb.x * (this.calm ? 0.4 : 1);
    this.toy.scale.set(s * (1 - k * 0.5), s * (1 + k), s * (1 - k * 0.5)); this.place();
    // 颗粒
    if (this.fluid.step(dt, this.toy, core, this.m.grid, { wet: (v, r) => core.wetAt(v, 0.35, r * 1.6), drip: p => A.drip(this.panOf(p), 0.7) })) busy = true;
    A.drive(dt, rate, S, pan, this.wetness());
    if (busy) this.poke(600);
    this.r.render(this.scene, this.cam); this.perf(performance.now() - t0, dt); this.ms = performance.now() - t0;
  }
  /** 捏捏贴着桌面：转到哪个角度，最低点都落在桌上 */
  place() {
    const X = this.core.X, q = this.toy.quaternion, sc = this.toy.scale; let lo = 1e9, cx = 0, cz = 0, n = 0, rad = 0;
    for (let i = 0; i < this.core.n; i += 23) { _v.set(X[i * 3] * sc.x, X[i * 3 + 1] * sc.y, X[i * 3 + 2] * sc.z).applyQuaternion(q); lo = Math.min(lo, _v.y); cx += _v.x; cz += _v.z; n++; rad = Math.max(rad, Math.hypot(_v.x, _v.z)); }
    this.toy.position.set(0, -lo + 0.004, 0); this.shadow.position.set(cx / n * 0.5, 0.002, cz / n * 0.5); this.shadow.scale.setScalar(rad * 2.7);
  }
  /** 没掉的壳跟着软芯变形 */
  follow() {
    const X = this.core.X, Pp = this.m.P;
    for (const v of this.vis) { if (v.st !== 'on' && v.st !== 'pop' && v.st !== 'stuck' && v.st !== 'sink') continue; const r = v.p.geo.rest, src = v.p.geo.src, pos = v.pos; for (let k = 0; k < src.length; k++) { const s3 = src[k] * 3, k3 = k * 3; pos[k3] = r[k3] + X[s3] - Pp[s3]; pos[k3 + 1] = r[k3 + 1] + X[s3 + 1] - Pp[s3 + 1]; pos[k3 + 2] = r[k3 + 2] + X[s3 + 2] - Pp[s3 + 2]; } v.mesh.geometry.attributes.position.needsUpdate = true; }
  }
  /** 裂纹从受力点沿着碎片边界长出去 */
  cracks() {
    const fr = this.frac, w = 0.07 * this.ext, set = fr.dirty; fr.dirty = null;
    const g = (k, p) => { const L = fr.crackLen(k); if (!L) return 0; const o = fr.origin; return clamp((L - Math.hypot(p[0] - o[k * 3], p[1] - o[k * 3 + 1], p[2] - o[k * 3 + 2])) / w, 0, 1); };
    for (const i of set) {
      const v = this.vis[i]; if (!v || v.st === 'gone') continue; const cv = v.p.geo.crack, r = v.p.geo.rest, c = v.crack, p = [0, 0, 0];
      for (let j = 0; j < cv.length; j += 2) { const k = cv[j]; p[0] = r[k * 3]; p[1] = r[k * 3 + 1]; p[2] = r[k * 3 + 2]; c[k] = Math.max(g(i, p), g(cv[j + 1], p)); }
      v.mesh.geometry.attributes.aCrack.needsUpdate = true;
    }
  }
  wetness() { return this.P.core.type === 'clay' ? 0.1 : 0.6; }
  panOf(p) { _v.copy(p).project(this.cam); return clamp(_v.x, -1, 1) * 0.7; }

  /* ---------- 按、揉、拉 ---------- */
  pressing(dt, rate) {
    const pr = this.pr, core = this.core, frac = this.frac, P = this.P; pr.t += dt;
    const F = force(pr.t);
    if (pr.dirty) {
      pr.dirty = false; const [o, d] = this.local(this.ray(pr.x, pr.y));
      if (!pr.grab) {
        const h = core.ray(o, d);
        if (h) {
          const delta = [h.p[0] - pr.c[0], h.p[1] - pr.c[1], h.p[2] - pr.c[2]], dist = Math.hypot(...delta);
          if (dist > 1e-4) {
            pr.c = h.p; pr.d = d; pr.piece = this.sh.triPiece[h.tri]; const sp = dist / dt; pr.vel.set(...delta).multiplyScalar(1 / dt);
            if (sp > 0.6 * this.ext) { // 蹭：有裂纹的壳被蹭掉，翘起来的直接掉
              const push = V(...delta).normalize().multiplyScalar(1.4 * this.ext).applyQuaternion(this.toy.quaternion);
              for (const i of frac.sweep(h.p, this.rf * 1.1, 0.3)) this.swept.set(i, push);
              for (const v of this.vis) if ((v.st === 'pop' || v.st === 'stuck') && this.near(v, h.p, this.rf * 1.3)) { this.fall(v, push); rate.rustle += 6; }
            }
            if (frac.state[pr.piece] !== 0) { // 揉软芯
              core.smear(h.p, delta.map(x => x * 0.4), this.rf, 1); this.kneadAt(h.p, dist, rate); rate.squish += clamp(sp / this.ext, 0, 8) * 3;
            } else rate.rustle += clamp(sp / this.ext, 0, 6) * 2;
          }
        } else if (pr.t > 0.08 && frac.state[pr.piece] !== 0) { pr.grab = core.grabAt(pr.c, this.rf * 1.8); pr.gp = pr.c.slice(); pr.g0 = pr.c.slice(); pr.plane = d; }
      }
      if (pr.grab) { // 拉长：手指拖到捏捏外面，抓住那一块往外拉
        const n = pr.plane, den = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
        if (Math.abs(den) > 1e-4) {
          const t = ((pr.gp[0] - o[0]) * n[0] + (pr.gp[1] - o[1]) * n[1] + (pr.gp[2] - o[2]) * n[2]) / den, p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
          let delta = [p[0] - pr.gp[0], p[1] - pr.gp[1], p[2] - pr.gp[2]]; const far = Math.hypot(p[0] - pr.g0[0], p[1] - pr.g0[1], p[2] - pr.g0[2]), lim = this.ext * 0.55 * P.core.stretch;
          if (far > lim) delta = delta.map(x => x * 0.15);
          core.pull(pr.grab, delta.map(x => x * 0.7)); pr.gp = p; rate.squish += clamp(Math.hypot(...delta) / dt / this.ext, 0, 8) * 2.5;
        }
      }
    }
    if (pr.grab) return;
    // 手指慢慢陷进去：按得越久越深；软的陷得快，黄油这样的慢
    const intact = frac.state[pr.piece] === 0, goal = intact ? 0.02 * this.ext + F * 0.05 * this.ext : 0.03 * this.ext + F * 0.42 * this.ext;
    pr.depth = pr.depth == null ? 0 : pr.depth; const d0 = pr.depth; pr.depth += Math.min(goal - pr.depth, P.core.flow * this.ext * 0.35 * dt);
    // 一帧陷得太多就分几步压，低帧率时手指也不会穿过去
    const nstep = Math.min(8, Math.ceil(Math.abs(pr.depth - d0) / (this.rf * 0.2))); for (let k = 1; k < nstep; k++) core.press(pr.c, pr.d, d0 + (pr.depth - d0) * k / nstep, this.rf, dt / nstep);
    if (intact) { frac.load(pr.c, F, this.rf * 1.05, dt); core.press(pr.c, pr.d, pr.depth, this.rf, dt); if (F > 0.05) rate.creak += 8 + F * 34 / P.shell.layers_n; }
    else {
      const vol = core.press(pr.c, pr.d, pr.depth, this.rf, dt); frac.load(pr.c, 0.25 + F * 0.5, this.rf * 1.35, dt);
      const q = vol / dt / (this.ext ** 3); this.lastQ = q; rate.squish += clamp(q * 40, 0, 10); const tip = [0, 1, 2].map(k => pr.c[k] + pr.d[k] * pr.depth); core.tip = core.near(tip, this.rf * 1.7); this.fill(dt, q + F * 0.004, rate);
      this.kneadAt(pr.c, 0, rate);
    }
  }
  /** 揉的时候：翘着的壳被揉进去，碎屑混进软泥，声音变成沙沙声 */
  kneadAt(c, dist, rate) {
    const core = this.core; let got = 0;
    if (dist > 0) for (const v of this.vis) if (v.st === 'stuck' && this.near(v, c, this.rf * 1.1)) { v.st = 'sink'; v.t = 0; got++; }
    if (got) { this.embedded += got; A.crunch(this.P.sound, this.pan(this.pr ? this.pr.x : this.w / 2), 0.5); }
    const cap = Math.min(0.9, this.embedded * 0.1 + this.frac.ratio() * 1.2); if (dist > 0 && cap > 0.05) core.crumbAt(c, this.rf * 1.2, dist / this.ext * 0.6, cap);
    let cr = 0; for (const i of core.hitList.length ? core.hitList : []) cr += core.crumb[i]; cr = core.hitList.length ? cr / core.hitList.length : 0; if (dist > 0) rate.rustle += cr * 30 * clamp(dist / this.ext * 40, 0, 1);
    this.knead += dist;
  }
  near(v, c, r) { const p = v.p.center; return (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2 < (r + v.p.radius * 0.6) ** 2; }
  /** 馅：出沙、流心、爆浆 */
  fill(dt, q, rate) {
    const C = this.P.core, core = this.core; if (!C.fill) return; core.uncover(C.depth * this.ext, C.only); const L = core.tip || []; if (!L.length) return;
    let rv = 0; for (const i of L) rv += core.reveal[i]; rv = L.length ? rv / L.length : 0; if (rv < 0.25) return;
    const pick = () => L[Math.floor(Math.random() * L.length)], world = v => V(core.X[v * 3], core.X[v * 3 + 1], core.X[v * 3 + 2]).applyMatrix4(this.toy.matrixWorld), nrm = v => V(core.N[v * 3], core.N[v * 3 + 1], core.N[v * 3 + 2]).applyQuaternion(this.toy.quaternion);
    if (C.type === 'burst' && !this.burstDone && rv > 0.35) {
      this.burstDone = true; const v = pick(), p = world(v), n = nrm(v); A.splat(this.panOf(p), 1); A.buzz(22); this.wob.v -= 1.2;
      for (let k = 0; k < (this.calm ? 8 : 18); k++) this.fluid.fling(p, n.clone().multiplyScalar(R(1.2, 3)).add(V(R(-1.2, 1.2), R(0.8, 2.2), R(-1.2, 1.2))), C.fill, R(0.03, 0.06) * this.ext);
      for (let k = 0; k < 4; k++) this.fluid.ooze(pick(), C.fill, R(0.05, 0.08) * this.ext); core.wetAt(v, 1, this.rf * 2.2); return;
    }
    if (C.type === 'sand') { this.sandAcc = (this.sandAcc || 0) + (q * 2500 + 18) * rv * dt * (this.calm ? 0.5 : 1); const n = Math.min(8, Math.floor(this.sandAcc)); this.sandAcc -= n; for (let k = 0; k < n; k++) { const v = pick(); this.fluid.sand(world(v), nrm(v).multiplyScalar(R(0.4, 1.2)).add(V(R(-0.4, 0.4), R(0.3, 1), R(-0.4, 0.4))), C.fill); } rate.sand += clamp((q * 2500 + 18) * rv * 1.5, 0, 90); if (C.oil && Math.random() < (q * 40 + 0.5) * dt) this.fluid.ooze(pick(), C.oil, R(0.035, 0.055) * this.ext); }
    if (C.type === 'flow' || C.type === 'burst') { if (Math.random() < (q * 60 + 0.8) * dt) this.fluid.ooze(pick(), C.fill, R(0.045, 0.075) * this.ext); }
  }

  /* ---------- 两指往中间捏 ---------- */
  startPinch() {
    if (this.pr) { this.pr = null; this.core.release(); } this.rot = null; const [a, b] = [...this.ptrs.values()]; this.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y), last: Math.hypot(a.x - b.x, a.y - b.y), hold: 0 };
  }
  endPinch() { this.pinch = null; }
  pinching(dt, rate) {
    const [a, b] = [...this.ptrs.values()], pi = this.pinch, core = this.core, frac = this.frac; if (!b) return; const d = Math.hypot(a.x - b.x, a.y - b.y), ds = (pi.last - d) / Math.max(60, pi.d0); pi.last = d;
    pi.hold = clamp(pi.hold + ds * 3, 0, 1); // 越挤越用力
    // 两指连线换到捏捏自己的坐标里
    const ra = this.ray(a.x, a.y).clone(), rb = this.ray(b.x, b.y).clone(), pa = ra.at(ra.origin.distanceTo(this.target), V()), pb = rb.at(rb.origin.distanceTo(this.target), V());
    this.toy.updateMatrixWorld(); _m.copy(this.toy.matrixWorld).invert(); pa.applyMatrix4(_m); pb.applyMatrix4(_m); const ax = pb.clone().sub(pa); ax.y *= 0.3; if (ax.length() < 1e-4) return; ax.normalize();
    const m = this.m, mid = [(m.lo[0] + m.hi[0]) / 2, (m.lo[1] + m.hi[1]) / 2, (m.lo[2] + m.hi[2]) / 2], e = this.ext * 0.95;
    const c1 = [mid[0] - ax.x * e, mid[1] - ax.y * e, mid[2] - ax.z * e], c2 = [mid[0] + ax.x * e, mid[1] + ax.y * e, mid[2] + ax.z * e];
    if (pi.hold > 0.05) { frac.load(c1, pi.hold, this.rf * 1.6, dt, 1.7); frac.load(c2, pi.hold, this.rf * 1.6, dt, 1.7); rate.creak += pi.hold * 30; }
    const amt = clamp(ds * 1.1, -0.05, 0.06); if (Math.abs(amt) > 1e-4) { const vol = core.squeeze(mid, ax.toArray(), amt, dt); const q = vol / dt / this.ext ** 3; rate.squish += clamp(q * 25, 0, 10); this.squeezeOut(q * Math.max(0, Math.sign(amt)), dt); }
  }
  squeezeOut(q, dt) {
    const C = this.P.core, core = this.core; if (!C.fill || C.type === 'clay' || q <= 0) return; const open = []; for (let i = 0; i < core.n; i += 3) if (core.reveal[i] > 0.5) open.push(i); if (!open.length) return;
    if (Math.random() < q * dt * 30) this.fluid.ooze(open[Math.floor(Math.random() * open.length)], C.type === 'sand' ? (C.oil || C.fill) : C.fill, R(0.04, 0.07) * this.ext);
  }

  /* ---------- 壳片：翘起、粘着、掉落、落桌 ---------- */
  events() {
    for (const e of this.frac.take()) {
      if (e.type !== 'break') { if (e.type === 'spread') A.creak(this.P.sound, 0, 0.9); continue; }
      const v = this.vis[e.i]; this.pop(v, e.at); if (this.swept.has(e.i)) { this.fall(v, this.swept.get(e.i)); this.swept.delete(e.i); } const p = V(...v.p.center).applyMatrix4(this.toy.matrixWorld);
      A.snap(this.P.sound, this.panOf(p), clamp(v.p.area / (this.ext * this.ext) * 6, 0.2, 1.2)); A.buzz(e.hop ? 6 : 12); this.wob.v -= this.calm ? 0.2 : 0.5 / (1 + e.hop);
      if (!this.firstDone) { this.firstDone = true; this.stats.squeezed++; this.hooks.first && this.hooks.first(this.recipe); }
      // 这片下面的软芯可以动了
      for (const c of v.p.verts) this.core.setLim(c, this.sh.vertPieces[c].some(j => this.frac.state[j] === 0) ? this.shellLim : this.core.mat.give);
      this.hooks.change && this.hooks.change({ ratio: this.frac.ratio() });
    }
  }
  pop(v, at) {
    const p = v.p, c = V(...p.center), n = V(...p.normal), o = at ? V(...at) : c.clone(); const dir = c.clone().sub(o); dir.addScaledVector(n, -dir.dot(n)); if (dir.length() < 1e-4) dir.copy(n).cross(Math.abs(n.y) < 0.9 ? UP : V(1, 0, 0));
    dir.normalize(); v.hinge = c.clone().addScaledVector(dir, p.radius * 0.7); v.axis = n.clone().cross(dir).normalize(); v.n = n;
    // 让靠近手指那边往外翘
    _v.copy(dir).negate(); _w.copy(_v).applyAxisAngle(v.axis, 0.2); v.sign = _w.dot(n) > _v.dot(n) ? 1 : -1;
    v.st = 'pop'; v.t = 0; v.ang = 0; v.angV = R(6, 10); v.target = R(0.3, 0.6) * (this.calm ? 0.6 : 1); v.lift = 0; v.stay = Math.random() < (this.P.shell.layers_n > 2 ? 0.25 : 0.42);
  }
  fall(v, push) {
    if (v.st === 'fall' || v.st === 'rest' || v.st === 'gone') return; this.toy.updateMatrixWorld(); this.scene.attach(v.mesh);
    const wn = v.p.normal ? V(...v.p.normal).applyQuaternion(this.toy.quaternion) : UP.clone(); v.vel = wn.multiplyScalar(R(0.7, 1.5)).add(V(R(-0.3, 0.3), R(0.8, 1.6), R(-0.3, 0.3))).add(push || V());
    v.av = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(R(4, 11)); v.st = 'fall'; v.t = 0; v.bounce = 0; this.loose.push(v);
  }
  pieces(dt, rate) {
    const toyQ = this.toy.quaternion, g = 16 * this.ext; let i = 0;
    for (const v of this.vis) {
      i++;
      if (v.st === 'pop' || v.st === 'stuck') {
        v.t += dt; v.angV += ((v.target - v.ang) * 160 - v.angV * 13) * dt; v.ang += v.angV * dt; v.lift = Math.min(1, v.lift + dt * 8);
        _q.setFromAxisAngle(v.axis, v.ang * v.sign); v.mesh.quaternion.copy(_q); v.mesh.position.copy(v.hinge).sub(_v.copy(v.hinge).applyQuaternion(_q)).addScaledVector(v.n, v.lift * 0.012 * this.ext);
        const down = _w.copy(v.n).applyQuaternion(toyQ).y < -0.3;
        if (v.st === 'pop' && v.t > 0.22) { if (v.stay && !down) v.st = 'stuck'; else if (v.t > 0.22 + (v.stay ? 0 : R(0, 0.5))) this.fall(v, V()); }
        else if (v.st === 'stuck' && down) this.fall(v, V());
      } else if (v.st === 'sink') { // 被揉进软泥里
        v.t += dt; const k = Math.max(0, 1 - v.t / 0.35); v.mesh.scale.setScalar(k); v.mesh.position.copy(_v.set(...v.p.center).multiplyScalar(1 - k)).addScaledVector(v.n, -(1 - k) * 0.03 * this.ext);
        rate.rustle += 10; if (k <= 0) { this.core.crumbAt(v.p.center, this.rf * 1.4, 0.4, 0.9); v.st = 'gone'; v.mesh.parent.remove(v.mesh); v.mesh.geometry.dispose(); }
      } else if (v.st === 'fall') this.fly(v, dt, g);
      else if (v.st === 'settle') { v.t += dt; const q1 = v.mesh.quaternion.clone().slerp(v.flat, Math.min(1, dt * 14)); this.spinAbout(v, q1.multiply(v.mesh.quaternion.clone().invert())); this.ground(v, true); if (v.t > 0.3) { v.st = 'rest'; v.c = this.centerOf(v); } }
      else if (v.st === 'fade') { v.t += dt; const k = Math.max(0, 1 - v.t / 0.5); v.mesh.scale.setScalar(k); if (k <= 0) { v.st = 'gone'; this.scene.remove(v.mesh); v.mesh.geometry.dispose(); } }
    }
    // 桌上的碎片设上限，旧的慢慢淡出
    const rest = this.vis.filter(v => v.st === 'rest'); if (rest.length > 60) for (const v of rest.slice(0, rest.length - 60)) { v.st = 'fade'; v.t = 0; }
  }
  fly(v, dt, g) {
    v.t += dt; v.vel.y -= g * dt; v.mesh.position.addScaledVector(v.vel, dt); const a = v.av.length(); if (a > 1e-3) { _q.setFromAxisAngle(_v.copy(v.av).multiplyScalar(1 / a), a * dt); this.spinAbout(v, _q); }
    // 别穿过捏捏本体（按椭球算）
    const m = this.m, c = this.centerOf(v), loc = this.toy.worldToLocal(c.clone()), mid = V((m.lo[0] + m.hi[0]) / 2, (m.lo[1] + m.hi[1]) / 2, (m.lo[2] + m.hi[2]) / 2), h = V((m.hi[0] - m.lo[0]) / 2, (m.hi[1] - m.lo[1]) / 2, (m.hi[2] - m.lo[2]) / 2).multiplyScalar(0.9), q = loc.clone().sub(mid).divide(h), e = q.length();
    if (e < 1 && v.t > 0.05) { const out = q.clone().multiplyScalar(1 / Math.max(e, 0.2)).multiply(h).add(mid); const d = this.toy.localToWorld(out).sub(c); v.mesh.position.add(d); const nn = d.normalize(); const vn = v.vel.dot(nn); if (vn < 0) v.vel.addScaledVector(nn, -vn * 1.3); _w.copy(c).sub(this.toy.position); _w.y = 0; if (_w.lengthSq() < 1e-6) _w.set(1, 0, 0); v.vel.addScaledVector(_w.normalize(), 3 * this.ext * 0.016); } // 落在捏捏上面就滑下去
    const lo = this.ground(v);
    if (lo) { const imp = -v.vel.y; if (imp > 0) { v.vel.y = imp * 0.3; v.vel.x *= 0.6; v.vel.z *= 0.6; v.av.multiplyScalar(0.55); if (imp > 0.8) A.tick(this.P.sound, this.panOf(v.mesh.position), clamp(imp / 4, 0.2, 1)); } if (v.vel.length() < 0.5 * this.ext && v.t > 0.15) this.settle(v); }
    if (c.y < 0.6 * this.ext) { const s = _p.copy(c).project(this.cam); if (Math.abs(s.x) > 0.84 && s.x * v.vel.x > 0) v.vel.x *= -0.4; if ((s.y < -0.58 && v.vel.z > 0) || (s.y > 0.78 && v.vel.z < 0)) v.vel.z *= -0.4; } // 碎片留在屏幕里，不钻到按钮底下
    if (v.t > 6 && v.mesh.position.y < 0.3 * this.ext) this.settle(v); if (v.t > 12) { v.st = 'fade'; v.t = 0; }
  }
  /** 碎片最低点不低于桌面；碰到桌面返回 true */
  ground(v, snap = false) { const pos = v.pos, m = v.mesh; m.updateMatrix(); let lo = 1e9; for (const k of v.p.samples) { _w.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]).applyMatrix4(m.matrix); lo = Math.min(lo, _w.y); } if (lo < 0.001 || snap) { m.position.y += 0.001 - lo; return true; } return false; }
  settle(v) { v.st = 'settle'; v.t = 0; const wn = V(...v.p.normal).applyQuaternion(v.mesh.quaternion); v.flat = new T.Quaternion().setFromUnitVectors(wn, wn.y >= 0 ? UP : V(0, -1, 0)).multiply(v.mesh.quaternion); }
  /** 绕碎片自己的中心转（网格的原点在捏捏中心，直接转会甩出去、悬在半空） */
  spinAbout(v, dq) { const c = this.centerOf(v); v.mesh.quaternion.premultiply(dq).normalize(); v.mesh.position.sub(c).applyQuaternion(dq).add(c); }
  centerOf(v) { return V(...v.p.center).applyMatrix4(v.mesh.matrixWorld.compose(v.mesh.position, v.mesh.quaternion, v.mesh.scale)); }
  /** 屏幕上这一点有没有点到捏捏本体 */
  hitToy(x, y) { const [o, d] = this.local(this.ray(x, y).clone()); this.core.snap(); return !!this.core.ray(o, d); }
  /** 桌上的碎片：点到了哪片（返回到相机的距离） */
  pickFrag(x, y) {
    const ray = this.ray(x, y); let best = null;
    for (const v of this.vis) { if (v.st !== 'rest' || !v.c) continue; const d = ray.distanceSqToPoint(v.c); if (d < (v.p.radius * 0.9) ** 2) { const t = ray.origin.distanceTo(v.c); if (!best || t < best.t) best = { v, t }; } }
    return best;
  }
  /** 按碎桌上的碎片 */
  crush(v, x) {
    const c = v.c, n = this.calm ? 6 : 12, col = this.P.shell.layers[0]; for (let k = 0; k < n; k++) this.fluid.crumb(c.clone().add(V(R(-1, 1), R(0, 0.5), R(-1, 1)).multiplyScalar(v.p.radius * 0.5)), V(R(-0.8, 0.8), R(0.5, 1.6), R(-0.8, 0.8)).multiplyScalar(this.ext), col);
    A.crunch(this.P.sound, this.pan(x), 1); A.buzz(8); v.st = 'gone'; this.scene.remove(v.mesh); v.mesh.geometry.dispose(); this.poke();
  }

  /* ---------- 性能：卡了就降清晰度，不降触摸反应 ---------- */
  perf(ms, dt) {
    const f = this.frames; f.push(dt); if (f.length < 45) return; const avg = f.reduce((a, b) => a + b, 0) / f.length; f.length = 0;
    if (avg > 1 / 42 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.8); this.r.setPixelRatio(this.ratio); this.size(); }
    else if (avg < 1 / 58 && this.ratio < Math.min(this.maxRatio, 2) && !this.lowered) { this.ratio = Math.min(this.maxRatio, 2, this.ratio * 1.1); this.r.setPixelRatio(this.ratio); this.size(); }
    if (avg > 1 / 42) this.lowered = true;
  }
  /** 测试和调试用：当前状态 */
  snapshot() {
    const c = this.core, st = {}; for (const v of this.vis) st[v.st] = (st[v.st] || 0) + 1; let dent = 0, sum = 0; for (let i = 0; i < c.n; i++) { const k = i * 3, d = -(c.U[k] * this.m.N[k] + c.U[k + 1] * this.m.N[k + 1] + c.U[k + 2] * this.m.N[k + 2]); dent = Math.max(dent, d); sum += Math.abs(c.U[k]) + Math.abs(c.U[k + 1]) + Math.abs(c.U[k + 2]); }
    return { pieces: this.vis.length, st, broken: this.frac.broken, D: Array.from(this.frac.D), state: Array.from(this.frac.state), from: Array.from(this.frac.from), dent: dent / this.ext, usum: sum, objects: this.scene.children.length, toyKids: this.toy.children.length, geos: this.r.info.memory.geometries, particles: this.fluid.count(), ratio: this.ratio, calls: this.r.info.render.calls, tris: this.r.info.render.triangles };
  }
}
