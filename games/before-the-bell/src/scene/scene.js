// 场景总控：读经营状态 → 演出来。场景从不改状态，点击只回报「点到了什么」。
import * as T from 'three';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ICONS } from '../icons.js';
import { layout, buildOffice, buildOutside, THEMES, carGeo, droneGeo, trackModel, bellSet } from './office.js';
import { Agent, Grid } from './people.js';
import { Kit, paint } from './kit.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = '"Smiley Sans","PingFang SC","Microsoft YaHei",sans-serif', NUM = '"Barlow Semi Condensed","PingFang SC",sans-serif';
const free = o => o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.map) { m.material.map.dispose(); m.material.dispose(); } });
export function drawIcon(c, name, x, y, size, color, w = 2) { c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; for (const d of ICONS[name] || []) c.stroke(new Path2D(d)); c.restore(); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

export class Scene {
  constructor(canvas, { onPick, onHover, calm = false }) {
    this.canvas = canvas; this.onPick = onPick; this.onHover = onHover; this.calm = calm;
    const R = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.ratio = Math.min(window.devicePixelRatio || 1, 2); R.setPixelRatio(this.ratio); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping;
    this.s = new T.Scene(); this.s.fog = new T.Fog('#fff', 60, 120); this.s.background = new T.Color('#74D3DE');
    this.cam = new T.PerspectiveCamera(20, 1, 1, 260);
    this.hemi = new T.HemisphereLight('#FFFFFF', '#C9B8E8', 1.75); this.sun = new T.DirectionalLight('#FFF3DC', 2.2); this.sun.position.set(9, 20, 7); this.sun.castShadow = true;
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.camera.left = sc.camera.bottom = -17; sc.camera.right = sc.camera.top = 17; sc.camera.near = 1; sc.camera.far = 60; sc.bias = -0.0006; sc.normalBias = 0.03; sc.radius = 3;
    this.lamp = new T.PointLight('#FFD08A', 0, 26, 1.1); this.lamp.position.set(0, 4.2, 1); this.s.add(this.hemi, this.sun, this.sun.target, this.lamp);
    this.agents = new Map(); this.night = 0; this.t = 0; this.yaw = Math.PI / 4; this.pitch = 0.62; this.zoom = 1; this.panX = 0; this.panZ = 0; this.inset = { t: 0, r: 0, b: 0, l: 0 }; this.v = { dist: 60, dx: 0, dy: 0 }; this.key = ''; this.boards = []; this.pods = []; this.flying = []; this.selected = new Set(); this.focus = null; this.shake = 0;
    this.fxInit(); this.bubbleInit(); this.traffic(); this.input();
    const ring = this.ring = new T.Mesh(new T.RingGeometry(0.42, 0.55, 28), new T.MeshBasicMaterial({ color: '#1B1B2F', transparent: true, opacity: 0.9 })); ring.rotation.x = -Math.PI / 2; ring.visible = false; this.s.add(ring);
    this.rings = new T.InstancedMesh(new T.RingGeometry(0.36, 0.5, 24), new T.MeshBasicMaterial({ color: '#FFFFFF' }), 30); this.rings.frustumCulled = false; this.rings.count = 0; this.s.add(this.rings);
    this.resize();
  }
  /* ---------- 画布与镜头 ---------- */
  resize() { const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit = null; }
  setInset(i) { this.inset = { ...this.inset, ...i }; this.fit = null; }
  look(yaw = this.yaw) { return new T.Vector3(Math.sin(yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(yaw) * Math.cos(this.pitch)); }
  computeFit() {
    const { t, r, b, l } = this.inset, fw = Math.max(120, this.w - l - r), fh = Math.max(120, this.h - t - b);
    const L = this.L, bell = this.mode === 'bell', c = bell ? [5, 5] : [L.hw + 0.3, L.hd + 0.3], top = bell ? 5.6 : 2.4;
    const dir = this.look(Math.PI / 4), right = new T.Vector3(Math.cos(Math.PI / 4), 0, -Math.sin(Math.PI / 4)), up = new T.Vector3().crossVectors(dir, right);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const p = new T.Vector3();
    for (const x of [-c[0], c[0]]) for (const z of [-c[1], c[1]]) for (const y of [-0.5, top]) { if (y > 1 && x > 0 && z > 0) continue; p.set(x, y, z); const u = p.dot(right), v = p.dot(up); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const tan = Math.tan(this.cam.fov * Math.PI / 360), pad = this.w < 700 ? 0.985 : 0.92;
    const upp = Math.max((x1 - x0) / (fw * pad), (y1 - y0) / (fh * pad)); // 每像素对应的世界单位
    this.fit = { dist: upp * this.h / (2 * tan), cx: l + fw / 2, cy: t + fh / 2, mid: new T.Vector3().addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2) };
  }
  camera(dt) {
    if (!this.fit) this.computeFit(); const F = this.fit, k = this.snap ? 1 : 1 - Math.pow(0.002, dt); this.snap = false;
    const z = this.zoom * (this.focus && this.zoom < 1.3 ? 1.35 : 1), v = this.v;
    v.dist = lerp(v.dist, F.dist / z, k); v.dx = lerp(v.dx, this.w / 2 - F.cx, k); v.dy = lerp(v.dy, this.h / 2 - F.cy, k);
    const tg = new T.Vector3().copy(F.mid).multiplyScalar(z > 1 ? 1 / z : 1); const a = this.focus && this.agents.get(this.focus);
    if (a && a.on) tg.lerp(new T.Vector3(a.root.position.x, 0.5, a.root.position.z), 0.7);
    tg.x += this.panX; tg.z += this.panZ; if (this.mode === 'bell') tg.x += 100;
    this.tg = this.tg || tg.clone(); this.tg.lerp(tg, k);
    this.cam.position.copy(this.look()).multiplyScalar(v.dist).add(this.tg); this.cam.lookAt(this.tg);
    this.cam.setViewOffset(this.w, this.h, v.dx, v.dy, this.w, this.h);
    this.s.fog.near = v.dist + 16; this.s.fog.far = v.dist + 62;
  }
  input() {
    const el = this.canvas, P = new Map(); let moved = 0, pinch = 0, down = 0; const ray = this.ray = new T.Raycaster();
    const pickAt = e => { const b = el.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); const h = ray.intersectObjects(this.targets(), false)[0]; return h ? h.object.userData.pick : null; };
    el.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch {} if (P.size === 1) { moved = 0; down = performance.now(); } pinch = 0; });
    el.addEventListener('pointermove', e => {
      const o = P.get(e.pointerId); if (!o) { if (e.pointerType === 'mouse') { const p = pickAt(e); el.style.cursor = p ? 'pointer' : 'grab'; this.onHover && this.onHover(p, e.clientX, e.clientY); } return; }
      const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom = clamp(this.zoom * d / pinch, 0.8, 3); pinch = d; moved = 99; return; }
      moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return;
      if (this.zoom > 1.15 && !e.shiftKey) { const s = this.v.dist * 0.36 / this.h, c = Math.cos(this.yaw), n = Math.sin(this.yaw); this.panX = clamp(this.panX - (dx * c + dy * n * 1.5) * s, -9, 9); this.panZ = clamp(this.panZ - (-dx * n + dy * c * 1.5) * s, -7, 7); }
      else this.yaw = clamp(this.yaw - dx * 0.005, Math.PI / 4 - 0.55, Math.PI / 4 + 0.55);
    });
    const up = e => { const was = P.size; P.delete(e.pointerId); if (e.type === 'pointerup' && was === 1 && moved < 8 && performance.now() - down < 600) this.onPick(pickAt(e)); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => this.onHover && this.onHover(null));
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.0012), 0.8, 3); if (this.zoom <= 1.05) this.panX = this.panZ = 0; }, { passive: false });
  }
  resetView() { this.zoom = 1; this.panX = this.panZ = 0; this.yaw = Math.PI / 4; this.focus = null; }
  targets() { if (this.mode === 'bell') return [this.bell.hit]; return [...[...this.agents.values()].filter(a => a.on).map(a => a.hit), ...this.boards.map(b => b.hit), ...this.pods.filter(p => p.g.visible).map(p => p.hit), ...(this.off ? this.off.hits : [])]; }

  /* ---------- 搭景 ---------- */
  build(S) {
    const lv = S.office, first = !this.L; this.L = layout(lv);
    if (this.off) { this.s.remove(this.off.group); free(this.off.group); } if (this.city && this.cityLv !== lv) { this.s.remove(this.city); free(this.city); this.city = null; }
    this.off = buildOffice(lv, S.gear, this.L); this.s.add(this.off.group); if (!this.city) { this.city = buildOutside(lv, this.L); this.cityLv = lv; this.s.add(this.city); }
    this.grid = new Grid(this.L, this.off.block); this.theme = THEMES[lv]; this.fit = null;
    this.boards.forEach(b => { this.s.remove(b.g); free(b.g); }); this.boards = []; for (let i = 0; i < C.parallel(S); i++) this.boards.push(this.makeBoard(this.L.boards[i], i));
    this.pods.forEach(p => { this.s.remove(p.g); free(p.g); }); this.pods = this.L.products.map((p, i) => this.makePod(p, i));
    for (const a of this.agents.values()) { a.seat = null; a.want = ''; a.path = []; if (!first && this.lastOffice !== lv) { a.root.position.set(this.L.out.x + Math.random() * 1.6, 0, this.L.out.z + (Math.random() - 0.5)); } }
    this.lastOffice = lv; if (first) this.snap = true;
  }
  label(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return { c: c.getContext('2d'), tex: x, w, h }; }
  makeBoard(p, i) {
    const g = new T.Group(), k = new Kit(); g.position.set(p.x, 0, p.z); k.box(2.24, 1.5, 0.08, '#FFFFFF', 0, 0.72, 0, { r: 0.06 }); for (const x of [-0.85, 0.85]) { k.box(0.07, 0.8, 0.07, '#8D94B5', x, 0, 0); k.box(0.09, 0.06, 0.5, '#8D94B5', x, 0, 0); } g.add(k.mesh());
    const L = this.label(560, 360), face = new T.Mesh(new T.PlaneGeometry(2.1, 1.35), new T.MeshBasicMaterial({ map: L.tex, toneMapped: false })); face.position.set(0, 1.47, 0.046); g.add(face);
    const hit = new T.Mesh(new T.BoxGeometry(2.3, 2.3, 0.5)); hit.position.y = 1.15; hit.visible = false; hit.userData.pick = { type: 'board', i }; g.add(hit); this.s.add(g); return { g, L, hit, key: '', i };
  }
  drawBoard(b, S) {
    const P = S.projects.find(p => p.slot === b.i), c = b.L.c, W = 560, H = 360; b.hit.userData.pick = P ? { type: 'project', id: P.id } : { type: 'board', i: b.i };
    const pg = P ? C.progress(P.needs) : 0, left = P && P.due ? Math.ceil(P.due - S.day) : null, key = P ? [P.id, Math.floor(pg * 200), left, P.sprint, P.team.length].join() : 'x'; if (key === b.key) return; b.key = key;
    c.clearRect(0, 0, W, H);
    if (!P) { c.fillStyle = '#F2F4FC'; c.fillRect(0, 0, W, H); c.setLineDash([16, 14]); c.strokeStyle = '#A9B0CE'; c.lineWidth = 6; rr(c, 26, 26, W - 52, H - 52, 22); c.stroke(); c.setLineDash([]); drawIcon(c, 'plus', W / 2 - 44, 84, 88, '#8890B5', 2.4); c.fillStyle = '#6A7196'; c.font = `46px ${FONT}`; c.textAlign = 'center'; c.fillText('空项目位', W / 2, 250); b.L.tex.needsUpdate = true; return; }
    const T0 = D.TRACKS[P.track]; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H); c.fillStyle = T0.color; c.fillRect(0, 0, W, 86); drawIcon(c, P.kind === 'order' ? P.track : 'products', 18, 17, 54, '#fff', 2.2);
    c.fillStyle = '#fff'; c.font = `44px ${FONT}`; c.textAlign = 'left'; let tt = P.title; while (c.measureText(tt).width > 440 && tt.length > 2) tt = tt.slice(0, -1); c.fillText(tt === P.title ? tt : tt.slice(0, -1) + '…', 86, 59);
    c.fillStyle = '#1B1B2F'; c.font = `700 124px ${NUM}`; c.fillText(Math.floor(pg * 100), 24, 210); const w = c.measureText(String(Math.floor(pg * 100))).width; c.font = `700 54px ${NUM}`; c.fillText('%', 30 + w, 210);
    c.textAlign = 'right'; if (left != null) { c.fillStyle = left < 0 ? '#E5383B' : left <= 4 ? '#E07A00' : '#4A5078'; c.font = `40px ${FONT}`; c.fillText(left < 0 ? `晚了 ${-left} 天` : `剩 ${left} 天`, W - 24, 150); } else { c.fillStyle = '#4A5078'; c.font = `40px ${FONT}`; c.fillText(P.kind === 'update' ? '新版本' : '自家产品', W - 24, 150); }
    if (P.sprint) { c.fillStyle = '#E5383B'; c.font = `36px ${FONT}`; c.fillText('冲刺中', W - 24, 204); }
    const rs = Object.entries(P.needs), h = Math.min(30, 100 / rs.length - 6); rs.forEach(([r, n], i) => { const y = 238 + i * (h + 8); c.fillStyle = D.ROLES[r].soft; rr(c, 24, y, W - 48, h, h / 2); c.fill(); const f = n.done / n.all; if (f > 0.01) { c.fillStyle = D.ROLES[r].color; rr(c, 24, y, Math.max(h, (W - 48) * f), h, h / 2); c.fill(); } });
    b.L.tex.needsUpdate = true;
  }
  makePod(p, i) {
    const g = new T.Group(), k = new Kit(); g.position.set(p.x, 0, p.z); k.cyl(0.62, 0.7, 0.42, '#FFFFFF', 0, 0, 0, { seg: 32 }); k.cyl(0.5, 0.5, 0.04, '#DCE2F3', 0, 0.42, 0, { seg: 32 }); g.add(k.mesh());
    const L = this.label(256, 96), tag = new T.Sprite(new T.SpriteMaterial({ map: L.tex, depthTest: false })); tag.scale.set(1.5, 0.5625, 1); tag.position.y = 1.95; tag.renderOrder = 5; g.add(tag);
    const arc = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: '#16A05A' })); arc.rotation.x = -Math.PI / 2; arc.position.y = 0.03; g.add(arc);
    const hit = new T.Mesh(new T.BoxGeometry(1.5, 2.1, 1.5)); hit.position.y = 1; hit.visible = false; hit.userData.pick = { type: 'product', i }; g.add(hit); g.visible = false; this.s.add(g); return { g, L, tag, arc, hit, key: '', model: null, track: '' };
  }
  drawPod(p, i, S) {
    const P = S.products[i]; p.g.visible = i < C.productSlots(S); if (!p.g.visible) return; const track = P ? P.track : '';
    if (p.track !== track) { p.track = track; if (p.model) { p.g.remove(p.model); p.model.geometry.dispose(); p.model = null; } if (P) { p.model = new T.Mesh(trackModel(track), paint); p.model.castShadow = true; p.model.position.y = 0.6; p.g.add(p.model); } }
    const u = P ? Math.round(P.users) : 0, f = P ? Math.min(1, P.users / Math.max(1, C.demand(S, P))) : 0, key = P ? `${u >= 1000 ? Math.floor(u / 100) : u}|${Math.floor(f * 40)}|${P.fresh < 0.55}` : 'x'; if (key === p.key) return; p.key = key;
    p.arc.geometry.dispose(); p.arc.geometry = new T.RingGeometry(0.78, 0.92, 40, 1, Math.PI / 2, P ? -Math.PI * 2 * Math.max(0.02, f) : Math.PI * 2); p.arc.material.side = T.DoubleSide; p.arc.material.color.set(P ? D.TRACKS[P.track].color : '#C3CAE2');
    const c = p.L.c; c.clearRect(0, 0, 256, 96); c.fillStyle = P ? '#1B1B2F' : '#FFFFFF'; rr(c, 6, 10, 244, 72, 36); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (P) { drawIcon(c, 'team', 24, 24, 44, P.fresh < 0.55 ? '#FFB38A' : '#FFD93B', 2.4); c.fillStyle = '#fff'; c.font = `700 48px ${NUM}`; c.fillText(u >= 1e4 ? (u / 1e4).toFixed(1) + '万' : String(u), 152, 49); } else { c.fillStyle = '#4A5078'; c.font = `38px ${FONT}`; c.fillText('空展台', 128, 48); } p.L.tex.needsUpdate = true;
  }
  traffic() { const cs = ['#FFFFFF', '#3D8BFF', '#E5402F', '#1B1B2F']; this.cars = cs.map((c, i) => { const m = new T.Mesh(carGeo(c), paint); m.castShadow = true; m.userData = { v: (i % 2 ? -1 : 1) * (3.4 + i * 0.5), x: -30 + i * 17, lane: i % 2 ? -0.62 : 0.62 }; this.s.add(m); return m; }); this.drones = [0, 1].map(i => { const m = new T.Mesh(droneGeo(['#FF5A3C', '#7A45E6'][i]), paint); this.s.add(m); return m; }); }

  /* ---------- 气泡：只在需要玩家知道的时候出现 ---------- */
  bubbleInit() {
    const mk = (icon, bg, fg) => { const L = this.label(96, 110), c = L.c; c.fillStyle = bg; c.beginPath(); c.arc(48, 46, 40, 0, 7); c.fill(); c.beginPath(); c.moveTo(34, 78); c.lineTo(48, 104); c.lineTo(62, 78); c.fill(); drawIcon(c, icon, 20, 18, 56, fg, 2.6); return new T.SpriteMaterial({ map: L.tex, depthTest: false, transparent: true }); };
    this.mats = { rest: mk('zzz', '#FFFFFF', '#3D5AFE'), sad: mk('cloud', '#1B1B2F', '#FFFFFF'), quit: mk('alert', '#E5383B', '#FFFFFF'), idle: mk('more', '#FFFFFF', '#1B1B2F'), sell: mk('phone', '#F08A00', '#FFFFFF'), pay: mk('coin', '#FFD93B', '#1B1B2F'), tired: mk('bolt', '#FF7A4D', '#FFFFFF') };
  }
  bubbleOf(S, p, st) { if (st === 'party') return null; if (p.low > 0) return 'quit'; if (p.mood < 38) return 'sad'; if (st === 'rest') return 'rest'; if (st === 'work' && p.energy < 28) return 'tired'; if (C.fair(p) < 0.9) return 'pay'; if (st === 'idle') return 'idle'; if (st === 'sell') return 'sell'; return null; }

  /* ---------- 粒子 ---------- */
  fxInit() {
    const mk = (g, m, n) => { const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; x.count = 0; x.setColorAt(0, new T.Color()); this.s.add(x); return x; };
    this.dots = mk(new T.SphereGeometry(0.075, 8, 6), new T.MeshBasicMaterial(), 140); this.dotL = [];
    this.coins = mk(new T.CylinderGeometry(0.15, 0.15, 0.04, 14), new T.MeshLambertMaterial(), 90); this.coinL = [];
    this.conf = mk(new T.PlaneGeometry(0.16, 0.1), new T.MeshBasicMaterial({ side: T.DoubleSide }), 320); this.confL = []; this.o = new T.Object3D(); this.cc = new T.Color();
  }
  coinsAt(x, z, n = 16, y = 1.6) { if (this.calm) n = 4; for (let i = 0; i < n && this.coinL.length < 90; i++) { const a = Math.random() * 7, s = 1 + Math.random() * 1.8; this.coinL.push({ x, y, z, vx: Math.cos(a) * s, vy: 4 + Math.random() * 2.5, vz: Math.sin(a) * s + 0.6, r: Math.random() * 7, l: 1.7 + Math.random() * 0.5 }); } }
  confetti(x, z, n = 90, y = 2.5, spread = 3) { if (this.calm) n = Math.min(n, 12); const cs = ['#FFD93B', '#FF5A3C', '#2F6BFF', '#F0427F', '#16A05A', '#FFFFFF']; for (let i = 0; i < n && this.confL.length < 320; i++) { const a = Math.random() * 7, s = Math.random() * spread; this.confL.push({ x, y, z, vx: Math.cos(a) * s, vy: 3.5 + Math.random() * 4.5, vz: Math.sin(a) * s, r: Math.random() * 7, w: 4 + Math.random() * 7, l: 2.6 + Math.random() * 1.6, c: cs[i % 6] }); } }
  fx(dt) {
    const o = this.o; const draw = (mesh, list, step) => { for (let i = list.length - 1; i >= 0; i--) if (!step(list[i])) list.splice(i, 1); mesh.count = list.length; list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); o.scale.setScalar(p.s ?? 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, this.cc.set(p.c || '#FFC629')); }); mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; };
    draw(this.dots, this.dotL, p => { p.k += dt / p.d; if (p.k >= 1) return false; const k = p.k; p.x = lerp(p.a[0], p.b[0], k); p.z = lerp(p.a[2], p.b[2], k); p.y = lerp(p.a[1], p.b[1], k) + Math.sin(k * Math.PI) * p.h; p.s = 0.6 + Math.sin(k * Math.PI) * 0.7; return true; });
    draw(this.coins, this.coinL, p => { p.l -= dt; p.vy -= 13 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } p.r += dt * 9; p.rx = Math.PI / 2; p.rz = p.r; p.s = Math.min(1, p.l * 3); return p.l > 0; });
    draw(this.conf, this.confL, p => { p.l -= dt; p.vy -= 5.5 * dt; p.vy = Math.max(p.vy, -1.9); p.vx *= 0.985; p.vz *= 0.985; p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt; p.r += dt * p.w; p.rx = p.r; p.ry = p.r * 0.7; p.s = Math.min(1, p.l * 2); return p.l > 0; });
  }
  /** 经营事件 → 画面反应 */
  play(n, S) {
    const L = this.L; if (!L) return;
    if (n.fx === 'deliver' || n.fx === 'launch') { const b = L.boards[Math.max(0, Math.min(this.boards.length - 1, n.slot ?? 0))]; this.coinsAt(b.x, b.z + 0.6, n.fx === 'deliver' ? 18 : 6); this.confetti(b.x, b.z + 0.8, n.fx === 'launch' ? 130 : 46); for (const id of n.team || []) { const a = this.agents.get(id); if (a) a.cheer = 1.8; } }
    else if (n.fx === 'stage' || n.fx === 'move') { this.confetti(0, 0, 220, 3, 5); for (const a of this.agents.values()) a.cheer = 2.6; }
    else if (n.fx === 'party') { this.confetti(L.lounge.x, L.lounge.z, 120, 2, 3); }
    else if (n.fx === 'patent') this.confetti(L.meet.x, L.meet.z, 40, 1.5, 2);
    else if (n.fx === 'gear') { const p = n.gear === 'server' ? L.server : n.gear === 'lounge' ? L.lounge : n.gear === 'meet' ? L.meet : L.seats[0]; this.confetti(p.x, p.z, 50, 1.4, 2.4); }
  }

  /* ---------- 敲钟 ---------- */
  startBell(S) {
    this.mode = 'bell'; this.resetView(); this.bell = bellSet(); this.bell.group.position.x = 100; this.s.add(this.bell.group); this.bellV = 0; this.bellA = 0; this.fit = null; this.snap = true; this.tg = null; this.inset = { t: 90, r: 0, b: 190, l: 0 };
    let i = 0; const n = this.agents.size; for (const a of this.agents.values()) { const row = i % 2, t = -1.45 + 2.9 * (n > 1 ? i / (n - 1) : 0.5); a.on = a.root.visible = true; a.path = []; a.root.position.set(100 + Math.sin(t) * (3.0 + row * 0.8), 0, -0.3 + Math.cos(t) * (2.2 + row * 0.9)); a.face = Math.atan2(100 - a.root.position.x, -a.root.position.z); a.root.rotation.y = a.face; a.act = 'stand'; i++; }
    if (this.city) this.city.position.x = 100; this.off.group.visible = false; this.boards.forEach(b => b.g.visible = false); this.pods.forEach(p => p.g.visible = false); this.sun.position.x += 100; this.sun.target.position.x = 100; this.sun.target.updateMatrixWorld(); this.sprites().forEach(s => s.visible = false);
  }
  strike(n) { this.bellV += 2.7; for (const a of this.agents.values()) a.cheer = n >= 3 ? 999 : 0.9; this.confetti(100, 0, n >= 3 ? 300 : 40, 4, n >= 3 ? 7 : 3); if (n >= 3) this.party = 6; }
  endBell() { if (this.mode !== 'bell') return; this.mode = ''; this.s.remove(this.bell.group); free(this.bell.group); if (this.city) this.city.position.x = 0; this.off.group.visible = true; this.boards.forEach(b => b.g.visible = true); this.sun.position.x -= 100; this.sun.target.position.x = 0; this.sun.target.updateMatrixWorld(); for (const a of this.agents.values()) { a.cheer = 0; a.want = ''; a.root.position.set(this.L.door.x + 0.8, 0, this.L.door.z); } this.fit = null; this.snap = true; this.tg = null; this.party = 0; }
  sprites() { return [...this.agents.values()].map(a => a.bub).filter(Boolean); }

  /* ---------- 每帧 ---------- */
  frame(S, dt, running) {
    this.t += dt; const t = this.t;
    if (this.city) { const show = !this.demo || this.w < 900; this.city.userData.road.visible = show; this.cars.forEach(c => c.visible = show); }
    if (S) {
      const key = [S.gid, S.office, ...D.GEAR_KEYS.map(k => S.gear[k])].join(); if (key !== this.key) { this.key = key; this.build(S); }
      if (this.mode !== 'bell') { this.people(S, dt); if ((this.tk = (this.tk || 0) + dt) > 0.18) { this.tk = 0; this.boards.forEach(b => this.drawBoard(b, S)); this.pods.forEach((p, i) => this.drawPod(p, i, S)); this.screens(S); this.leds(S); } if (running) this.particles(S, dt); }
      const n = this.mode !== 'bell' && S.projects.some(p => p.sprint && p.team.length) ? 1 : 0; this.night = lerp(this.night, n, Math.min(1, dt * 1.6));
      const bg = this.cc.set(this.theme.bg).lerp(new T.Color('#1E2258'), this.night * 0.92); this.s.background.copy(bg); this.s.fog.color.copy(bg); this.hemi.intensity = lerp(1.75, 0.62, this.night); this.sun.intensity = lerp(2.2, 0.32, this.night); this.sun.color.set('#FFF3DC').lerp(new T.Color('#8FA4FF'), this.night); this.lamp.intensity = this.night * 46;
    }
    for (const a of this.agents.values()) { if (a.cheer > 0) { a.cheer -= dt; if (!a.path.length) { const keep = a.act; a.act = 'cheer'; a.update(dt, t, 2.4); a.act = keep; } else a.update(dt, t, 2.4); } else if (a.root.visible) a.update(dt, t, 2.4); }
    if (this.mode === 'bell') { this.bellV += -this.bellA * 26 * dt; this.bellV *= Math.pow(0.42, dt); this.bellA += this.bellV * dt; this.bell.swing.rotation.z = this.bellA; if (this.party > 0) { this.party -= dt; if (Math.random() < dt * 5) this.confetti(100 + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, 24, 3.5, 4); } }
    const X = this.mode === 'bell' ? 100 : 0, hd = this.L ? this.L.hd : 5; for (const c of this.cars) { const u = c.userData; u.x += u.v * dt * (this.calm ? 0.3 : 1); if (Math.abs(u.x) > 34) u.x = -Math.sign(u.v) * 34; c.position.set(X + u.x, -0.54, hd + 4.2 + u.lane); c.rotation.y = u.v > 0 ? 0 : Math.PI; }
    this.drones.forEach((d, i) => { const W = this.L ? this.L.hw : 5, u = ((t * (0.9 + i * 0.35) + i * 17) % 34) - 17; if (i) d.position.set(X + u, 4.6 + Math.sin(t * 1.4) * 0.2, -hd - 3.4); else d.position.set(X - W - 3.2, 5.4 + Math.sin(t * 1.4) * 0.2, -u); d.rotation.y = i ? 0 : Math.PI / 2; d.rotation.z = Math.sin(t) * 0.06; });
    for (const p of this.pods) if (p.model) { p.model.rotation.y = t * 0.6; p.model.position.y = 0.6 + Math.sin(t * 1.6) * 0.05; }
    this.fx(dt); if (this.L) this.camera(dt); this.r.render(this.s, this.cam); this.perf(dt);
  }
  perf(dt) { this.pn = (this.pn || 0) + 1; this.ps = (this.ps || 0) + Math.min(dt, 0.2); if (this.pn >= 90) { const ms = this.ps / this.pn * 1000; this.pn = this.ps = 0; this.ms = ms; if (ms > 30 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.35); this.r.setPixelRatio(this.ratio); this.resize(); } else if (ms > 38 && this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } } } }
  people(S, dt) {
    const L = this.L, ids = new Set(S.staff.map(p => p.id));
    for (const [id, a] of this.agents) if (!ids.has(id)) { // 离职：自己走出门
      if (!a.leaving) { a.leaving = true; if (a.bub) a.bub.visible = false; a.walkTo(this.grid.path(a.root.position.x, a.root.position.z, L.out.x, L.out.z), 0, 'stand'); a.onArrive = () => { a.gone = true; }; }
      if (a.gone || !a.path.length) { this.s.remove(a.root); a.dispose(); this.agents.delete(id); }
    }
    let ri = 0, pi = 0; const taken = new Set([...this.agents.values()].map(a => a.seat).filter(x => x != null));
    for (const p of S.staff) {
      let a = this.agents.get(p.id);
      if (!a) { a = new Agent(p, D.ROLES[p.role].color); a.root.position.set(this.fresh ? L.out.x : L.out.x, 0, L.out.z); this.agents.set(p.id, a); this.s.add(a.root); a.bub = new T.Sprite(this.mats.idle); a.bub.scale.set(0.62, 0.71, 1); a.bub.visible = false; a.bub.renderOrder = 6; this.s.add(a.bub); const d = a.dispose.bind(a); a.dispose = () => { this.s.remove(a.bub); d(); }; if (this.instant) { a.jump = true; } }
      if (a.seat == null) { for (let i = 0; i < L.seats.length; i++) if (!taken.has(i)) { a.seat = i; taken.add(i); break; } if (a.seat == null) a.seat = 0; }
      const st = C.doing(S, p), seat = L.seats[a.seat]; let want = st, to = seat, face = seat.dir, act = st;
      if (st === 'rest') { const r = L.rest[ri++ % L.rest.length]; to = r; face = Math.PI * 0.25; }
      else if (st === 'away') { to = L.out; act = 'stand'; }
      else if (st === 'party') { const n = pi++, q = n * 2.4, d = 0.5 + Math.sqrt(n) * 0.62; to = { x: clamp(L.lounge.x - 0.4 + Math.cos(q) * d, -L.hw + 0.6, L.hw - 0.5), z: clamp(L.lounge.z + Math.sin(q) * d, -L.hd + 1.6, L.hd - 0.5) }; act = 'cheer'; }
      else if (st === 'sell') { a.pace = (a.pace || 0) - dt; if (a.pace <= 0 || !a.spot) { a.pace = 6 + Math.random() * 6; const k = Math.floor(Math.random() * 3); a.spot = [{ x: L.door.x + 1.4, z: L.door.z - 0.4 }, { x: seat.x, z: seat.z }, { x: L.hw - 1.0, z: 0 }][k]; a.sIdx = k; } to = a.spot; want = 'sell' + a.sIdx; face = Math.PI * (a.sIdx === 1 ? seat.dir / Math.PI : 0.25); }
      if (want !== a.want || a.jump) { a.want = want; a.root.visible = a.on = true; if (a.jump) { a.jump = false; a.root.position.set(to.x, 0, to.z); a.path = []; a.act = act; a.face = face; a.root.rotation.y = face; if (st === 'away') a.root.visible = a.on = false; } else { a.walkTo(this.grid.path(a.root.position.x, a.root.position.z, to.x, to.z), face, act); a.onArrive = st === 'away' ? () => { a.root.visible = a.on = false; } : null; } }
      a.sel = this.selected.has(p.id);
      const b = this.bubbleOf(S, p, st), show = b && a.on && a.root.visible && !(a.cheer > 0); a.bub.visible = !!show; if (show) { a.bub.material = this.mats[b]; a.bub.position.set(a.root.position.x, 1.86 + Math.sin(this.t * 2 + a.phase) * 0.04 + a.lift, a.root.position.z); }
    }
    this.instant = false;
    let n = 0; const o = this.o; for (const id of this.selected) { const a = this.agents.get(id); if (!a || !a.on) continue; o.position.set(a.root.position.x, 0.04, a.root.position.z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.setScalar(1.05 + Math.sin(this.t * 5) * 0.06); o.updateMatrix(); this.rings.setMatrixAt(n++, o.matrix); } this.rings.count = n; this.rings.instanceMatrix.needsUpdate = true;
    const f = this.focus && this.agents.get(this.focus); this.ring.visible = !!(f && f.on); if (f) this.ring.position.set(f.root.position.x, 0.045, f.root.position.z);
  }
  screens(S) {
    const m = this.off.screens, on = {}; for (const p of S.staff) { const a = this.agents.get(p.id); if (a && a.act === 'work' && !a.path.length) on[a.seat] = D.ROLES[p.role].color; }
    for (let i = 0; i < m.count; i++) { const c = on[Math.floor(i / this.off.perSeat)]; this.cc.set(c || '#3A4066'); if (c) this.cc.lerp(new T.Color('#FFFFFF'), 0.3 + 0.14 * Math.sin(this.t * 6 + i * 2.3)); m.setColorAt(i, this.cc); } m.instanceColor.needsUpdate = true;
  }
  leds(S) { const m = this.off.leds, load = C.users(S) / C.serverCap(S), c = load > 0.92 ? '#FF4B3E' : load > 0.7 ? '#FFC629' : '#46E08A'; for (let i = 0; i < m.count; i++) m.setColorAt(i, this.cc.set(Math.random() < 0.25 + load * 0.6 ? c : '#2C3052')); if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  particles(S, dt) { // 每个人的产出飞向他正在做的项目板
    S.projects.forEach(P => { const b = this.L.boards[P.slot]; if (!b) return; for (const id of P.team) { const a = this.agents.get(id), p = C.person(S, id); if (!a || !p || a.act !== 'work' || a.path.length) continue; a.em = (a.em ?? Math.random()) - dt * (0.45 + p.skill / 70); if (a.em <= 0) { a.em = 1; if (this.dotL.length < 140) this.dotL.push({ a: [a.root.position.x, 1.25, a.root.position.z], b: [b.x + (Math.random() - 0.5) * 1.4, 1.2, b.z + 0.1], k: 0, d: 0.9 + Math.random() * 0.4, h: 1.5, c: D.ROLES[p.role].color, x: 0, y: 0, z: 0 }); } } });
  }
  project(id) { const a = this.agents.get(id); if (!a || !a.on) return null; const v = new T.Vector3(a.root.position.x, 1.6, a.root.position.z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  redraw() { this.boards.forEach(b => b.key = ''); this.pods.forEach(p => p.key = ''); }
  reset() { for (const a of this.agents.values()) { this.s.remove(a.root); a.dispose(); } this.agents.clear(); this.key = ''; this.instant = true; this.selected.clear(); this.focus = null; this.L = this.L && null; this.dotL = []; this.coinL = []; }
}
