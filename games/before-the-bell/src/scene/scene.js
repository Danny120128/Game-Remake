// 场景总控：读经营状态 → 演出来。场景从不改状态，点击只回报「点到了什么」。
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { BRAND, ROLE, MOOD, MATTER as M } from '../design.js';
import { layout, buildOffice, buildOutside, carGeo, droneGeo, bellSet, WALL } from './office.js';
import { Agent, Cat, Grid, SEATED } from './people.js';
import { makeBoard, drawBoard, makePod, drawPod, bubbles, bubbleOf } from './signs.js';
import { Fx } from './fx.js';
import { paint, uNight, canvasTex } from './kit.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), WALK = 1.9, YAW = Math.PI / 4, BELL_YAW = 0.4, BX = 100;
const free = o => o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material && m.material.map) { m.material.map.dispose(); m.material.dispose(); } });
const mood = Object.fromEntries(Object.entries(MOOD).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, x]) => [n, typeof x === 'string' ? new T.Color(x) : x]))]));

export class Scene {
  constructor(canvas, { onPick, onHover, calm = false }) {
    this.canvas = canvas; this.onPick = onPick; this.onHover = onHover;
    const R = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.ratio = Math.min(window.devicePixelRatio || 1, 2); R.setPixelRatio(this.ratio); R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false;
    const s = this.s = new T.Scene(); s.fog = new T.Fog('#fff', 60, 120); s.background = new T.Color(MOOD.day.sky); const pm = new T.PMREMGenerator(R); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.cam = new T.PerspectiveCamera(20, 1, 1, 260);
    this.hemi = new T.HemisphereLight(); this.sun = new T.DirectionalLight(); this.sun.castShadow = true; const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.camera.near = 1; sc.camera.far = 70; sc.bias = -0.0004; sc.normalBias = 0.025; sc.radius = 3.2;
    this.lamp = new T.PointLight('#FFC67E', 0, 0, 1.3); s.add(this.hemi, this.sun, this.sun.target, this.lamp);
    this.agents = new Map(); this.night = 0; this.t = 0; this.n = 0; this.yaw = YAW; this.pitch = 0.62; this.zoom = 1; this.panX = 0; this.panZ = 0; this.inset = { t: 0, r: 0, b: 0, l: 0 }; this.v = { dist: 60, dx: 0, dy: 0 }; this.key = ''; this.boards = []; this.pods = []; this.selected = new Set(); this.focus = null; this.mode = '';
    this.fx = new Fx(s); this.calm = calm; this.mats = bubbles(); this.o = new T.Object3D(); this.traffic(); this.input();
    // 脚下：接触阴影、选中圈
    const soft = canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(24,22,36,.5)'); g.addColorStop(0.5, 'rgba(24,22,36,.2)'); g.addColorStop(1, 'rgba(24,22,36,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }).tex;
    const inst = (g, m, n) => { const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; x.count = 0; s.add(x); return x; };
    this.blob = inst(new T.PlaneGeometry(0.78, 0.78), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false }), 40); this.rings = inst(new T.RingGeometry(0.33, 0.43, 32), new T.MeshBasicMaterial({ color: BRAND.main, toneMapped: false }), 40);
    this.resize();
  }
  get calm() { return this.fx.calm; } set calm(v) { this.fx.calm = v; }
  /* ---------- 画布与镜头 ---------- */
  resize() { const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit = null; }
  setInset(i) { this.inset = { ...this.inset, ...i }; this.fit = null; }
  get base() { return this.mode === 'bell' ? BELL_YAW : YAW; }
  look(yaw = this.yaw) { return new T.Vector3(Math.sin(yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(yaw) * Math.cos(this.pitch)); }
  computeFit() {
    const { t, r, b, l } = this.inset, sg = this.mode !== 'bell' && this.L.level === 3 ? this.off && this.off.sign : null, fw = Math.max(120, this.w - l - r), fh = Math.max(120, this.h - t - b), L = this.L, bell = this.mode === 'bell', c = bell ? [4.4, 4.1] : [L.hw + 0.3, L.hd + 0.3], top = bell ? 4.3 : WALL[L.level] + 0.1;
    const yaw = this.base, dir = this.look(yaw), right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new T.Vector3().crossVectors(dir, right);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const p = new T.Vector3();
    for (const x of [-c[0], c[0]]) for (const z of [-c[1], c[1]]) for (const y of [-0.5, top]) { if (y > 1 && z > 0 && (bell || x > 0)) continue; p.set(x, y, z); const u = p.dot(right), v = p.dot(up); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    if (sg) for (const x of [sg.x - sg.w / 2, sg.x + sg.w / 2]) { p.set(x, sg.top, sg.z); const u = p.dot(right), v = p.dot(up); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y1 = Math.max(y1, v); } // 楼顶招牌也要在画面里
    const tan = Math.tan(this.cam.fov * Math.PI / 360), pad = this.w < 700 ? 0.985 : 0.93, upp = Math.max((x1 - x0) / (fw * pad), (y1 - y0) / (fh * pad)); // 每像素对应的世界单位
    this.fit = { dist: upp * this.h / (2 * tan), cx: l + fw / 2, cy: t + fh / 2, mid: new T.Vector3().addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2) };
  }
  camera(dt) {
    if (!this.fit) this.computeFit(); const F = this.fit, k = this.snap ? 1 : 1 - Math.pow(0.002, dt), v = this.v; this.snap = false;
    const a = this.focus && this.agents.get(this.focus), on = a && a.on, q = !on && this.glance && this.glance.until > this.t && this.zoom < 1.3 && !this.mode ? this.glance : null, z = this.zoom * (on && this.zoom < 1.3 ? 1.45 : q ? 1.3 : 1);
    v.dist = lerp(v.dist, F.dist / z, k); v.dx = lerp(v.dx, this.w / 2 - F.cx, k); v.dy = lerp(v.dy, this.h / 2 - F.cy, k);
    const tg = new T.Vector3().copy(F.mid).multiplyScalar(z > 1 ? 1 / z : 1); if (on) tg.lerp(new T.Vector3(a.root.position.x, 0.6, a.root.position.z), 0.75); else if (q) tg.lerp(new T.Vector3(q.x, 0.6, q.z), 0.55);
    tg.x += this.panX; tg.z += this.panZ; if (this.mode === 'bell') tg.x += BX;
    this.tg = this.tg || tg.clone(); this.tg.lerp(tg, k);
    this.cam.position.copy(this.look()).multiplyScalar(v.dist).add(this.tg); this.cam.lookAt(this.tg);
    this.cam.setViewOffset(this.w, this.h, v.dx, v.dy, this.w, this.h); this.s.fog.near = v.dist + 11; this.s.fog.far = v.dist + 46;
  }
  input() {
    const el = this.canvas, P = new Map(), ray = new T.Raycaster(); let moved = 0, pinch = 0, down = 0;
    const pickAt = e => { const b = el.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); const h = ray.intersectObjects(this.targets(), false)[0]; return h ? h.object.userData.pick : null; };
    el.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch {} if (P.size === 1) { moved = 0; down = performance.now(); } pinch = 0; });
    el.addEventListener('pointermove', e => {
      const o = P.get(e.pointerId); if (!o) { if (e.pointerType === 'mouse') { const p = pickAt(e); el.style.cursor = p ? 'pointer' : 'grab'; this.onHover && this.onHover(p, e.clientX, e.clientY); } return; }
      const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom = clamp(this.zoom * d / pinch, 0.8, 3.4); pinch = d; moved = 99; return; }
      moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return;
      if (this.zoom > 1.15 && !e.shiftKey) { const s = this.v.dist * 0.36 / this.h, c = Math.cos(this.yaw), n = Math.sin(this.yaw), L = this.L || { hw: 9, hd: 7 }; this.panX = clamp(this.panX - (dx * c + dy * n * 1.5) * s, -L.hw, L.hw); this.panZ = clamp(this.panZ - (-dx * n + dy * c * 1.5) * s, -L.hd, L.hd); }
      else this.yaw = clamp(this.yaw - dx * 0.005, this.base - 0.55, this.base + 0.55);
    });
    const up = e => { const was = P.size; P.delete(e.pointerId); if (e.type === 'pointerup' && was === 1 && moved < 8 && performance.now() - down < 600) this.onPick(pickAt(e)); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => this.onHover && this.onHover(null));
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.0012), 0.8, 3.4); if (this.zoom <= 1.05) this.panX = this.panZ = 0; }, { passive: false });
  }
  resetView() { this.zoom = 1; this.panX = this.panZ = 0; this.yaw = this.base; this.focus = null; }
  targets() { if (this.mode === 'bell') return [this.bell.hit]; return [...[...this.agents.values()].filter(a => a.on).map(a => a.hit), ...this.boards.map(b => b.hit), ...this.pods.filter(p => p.g.visible).map(p => p.hit), ...(this.off ? this.off.hits : [])]; }

  /* ---------- 搭景 ---------- */
  build(S) {
    const lv = S.office, first = !this.L, L = this.L = layout(lv), s = this.s, drop = a => { a.forEach(b => { s.remove(b.g); free(b.g); }); };
    if (this.off) { s.remove(this.off.group); free(this.off.group); } if (this.city && this.cityLv !== lv) { s.remove(this.city); free(this.city); this.city = null; }
    this.off = buildOffice(lv, S.gear, L, S.company); s.add(this.off.group); if (!this.city) { this.city = buildOutside(lv, L); this.cityLv = lv; s.add(this.city); }
    this.grid = new Grid(L, this.off.block); this.fit = null; this.spots = [[L.door.x + 1.5, L.door.z - 0.5], [0.2, L.hd - 0.7], [-0.6, -L.hd + 1.7], [L.hw - 1.0, 0.2]].map(q => this.grid.free(...q));
    drop(this.boards); this.boards = L.boards.slice(0, C.parallel(S)).map(makeBoard); drop(this.pods); this.pods = L.products.map(makePod); for (const x of [...this.boards, ...this.pods]) s.add(x.g);
    const q = this.sun.shadow.camera, R = Math.hypot(L.hw, L.hd) + 1.2; q.left = q.bottom = -R; q.right = q.top = R; q.updateProjectionMatrix(); this.lamp.position.set(-0.4, WALL[lv] + 0.5, 0.6); this.lamp.distance = Math.hypot(L.hw, L.hd) * 1.75;
    const moved = !first && this.lastOffice !== lv; for (const a of this.agents.values()) { a.seat = null; a.want = ''; a.path = []; if (moved && this.still) a.jump = true; else if (moved) { a.root.position.set(L.out.x, 0, L.out.z); this.queue(a, Math.min(0.55, 7 / this.agents.size)); } }
    if (this.cat) { const p = this.grid.free(L.lounge.x - 0.6, L.lounge.z + 0.5); this.cat.root.position.set(p.x, 0, p.z); this.cat.path = []; } this.lastOffice = lv; if (first) this.snap = true;
  }
  /** 进门排队：一个一个来，不在门口叠成一团 */
  queue(a, gap = 0.55) { this.door = Math.max(this.door || 0, this.t); a.wait = this.door; this.door += gap; a.on = a.root.visible = false; if (a.bub) a.bub.visible = false; }
  /** 镜头凑近看一眼，一会儿自己回来。玩家自己放大过、或关了动画就不动 */
  peek(x, z, s = 2.8) { if (!this.calm) this.glance = { x, z, until: this.t + s }; }
  boardAt(slot) { const b = this.L && this.L.boards[clamp(slot, 0, this.boards.length - 1)]; if (!b || this.mode === 'bell') return null; const v = new T.Vector3(b.x, 1.5, b.z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  traffic() {
    this.cars = [M.white, M.graphite, M.steel, M.cream].map((c, i) => { const m = new T.Mesh(carGeo(c), paint); m.castShadow = true; m.userData = { v: (i % 2 ? -1 : 1) * (2.8 + i * 0.45), x: -30 + i * 17, lane: i % 2 ? -0.72 : 0.72 }; this.s.add(m); return m; });
    this.drones = [M.white, M.graphite].map(c => { const m = new T.Mesh(droneGeo(c), paint); this.s.add(m); return m; });
  }
  /** 经营事件 → 画面反应 */
  play(n, S) {
    const L = this.L, F = this.fx; if (!L || this.mode === 'bell') return;
    if (n.fx === 'deliver' || n.fx === 'launch') { const b = L.boards[clamp(n.slot ?? 0, 0, this.boards.length - 1)]; F.coinsAt(b.x, b.z + 0.6, n.fx === 'deliver' ? 18 : 6); F.confetti(b.x, b.z + 0.8, n.fx === 'launch' ? 120 : 40); const w = this.boards[clamp(n.slot ?? 0, 0, this.boards.length - 1)]; if (w && n.title) { w.flash = n.title; w.flashEnd = this.t + 2.8; } if (n.pod != null) { const p = L.products[n.pod]; if (p) { F.confetti(p.x, p.z, 60, 1.2, 1.6); if (!n.pod) this.peek(p.x + 0.8, p.z, 3.4); } } for (const id of n.team || []) { const a = this.agents.get(id); if (a) a.cheer = 1.8; } }
    else if (n.fx === 'stage' || n.fx === 'move') { F.confetti(0, 0, 220, 3, 5); for (const a of this.agents.values()) a.cheer = 2.6; }
    else if (n.fx === 'join') { F.confetti(L.door.x + 0.7, L.door.z, S.staff.length === 2 ? 70 : 14, 1.6, 1.4); if (S.staff.length === 2) { this.peek(L.door.x + 1.6, L.door.z - 0.4, 3.2); for (const a of this.agents.values()) a.cheer = 1.6; } }
    else if (n.fx === 'party') F.confetti(L.lounge.x, L.lounge.z, 110, 2, 3);
    else if (n.fx === 'patent') F.confetti(L.meet.x, L.meet.z, 40, 1.5, 2);
    else if (n.fx === 'gear') { const p = n.gear === 'server' ? L.server : n.gear === 'lounge' ? L.lounge : n.gear === 'meet' ? L.meet : L.seats[0]; F.confetti(p.x, p.z, 50, 1.4, 2.4); }
  }

  /* ---------- 敲钟 ---------- */
  startBell(S) {
    this.mode = 'bell'; this.resetView(); this.bell = bellSet(S.company); this.bell.group.position.x = BX; this.s.add(this.bell.group); this.bellV = this.bellA = 0; this.fit = null; this.snap = true; this.tg = null; this.rang = 0;
    let i = 0; for (const a of [...this.agents.values()].sort((a, b) => a.id - b.id)) { const q = Math.floor(i / 2), row = q % 4, x = (i % 2 ? 1 : -1) * (2.5 + Math.floor(q / 4) * 0.64 + (row % 2) * 0.2), z = 1.55 - row * 0.74; a.on = a.root.visible = true; a.path = []; a.cheer = 0; a.root.position.set(BX + x, 0, z); a.face = Math.atan2(-x * 0.8, 3.2); a.root.rotation.y = a.face; a.act = 'stand'; i++; }
    if (this.city) this.city.position.x = BX; if (this.off) this.off.group.visible = false; for (const x of [...this.boards, ...this.pods]) x.g.visible = false; if (this.cat) this.cat.root.visible = false; for (const a of this.agents.values()) a.bub.visible = false; this.rings.count = 0;
    const q = this.sun.shadow.camera; q.left = q.bottom = -7; q.right = q.top = 7; q.updateProjectionMatrix(); this.lamp.position.set(BX, 4.6, 3.4); this.lamp.distance = 14;
  }
  strike(n) { this.bellV += 2.7; this.rang = n; for (const a of this.agents.values()) { a.act = 'clap'; if (n >= 3) a.cheer = 999; } this.fx.confetti(BX, 0, n >= 3 ? 320 : 40, 4, n >= 3 ? 6 : 3); if (n >= 3) this.party = 7; }
  endBell() { if (this.mode !== 'bell') return; this.mode = ''; this.s.remove(this.bell.group); free(this.bell.group); this.bell = null; if (this.city) this.city.position.x = 0; for (const a of this.agents.values()) { a.cheer = 0; a.want = ''; a.path = []; a.onArrive = null; a.jump = true; } /* 直接坐回各自的位置，不从门口挤进来 */ this.door = 0; this.yaw = YAW; this.snap = true; this.tg = null; this.party = 0; this.key = ''; if (this.cat) this.cat.root.visible = true; }

  /* ---------- 每帧 ---------- */
  /** still：玩家按了暂停。人和猫停在原地做小动作，不走路；街上照常 */
  frame(S, dt, running, still = false) {
    this.still = still;
    this.t += dt; const t = this.t, bell = this.mode === 'bell';
    if (this.city) { const show = !this.demo || this.w < 900; this.city.userData.road.visible = show; this.cars.forEach(c => c.visible = show); this.drones[0].visible = show; }
    if (S) {
      const key = [S.gid, S.office, ...D.GEAR_KEYS.map(k => S.gear[k])].join(); if (key !== this.key && !bell) { this.key = key; this.build(S); }
      if (!bell) { this.people(S, dt); if ((this.tk = (this.tk || 0) + dt) > 0.18 || this.snap) { this.tk = 0; this.boards.forEach(b => { if (b.flash && this.t > b.flashEnd) b.flash = null; drawBoard(b, S); }); this.pods.forEach((p, i) => drawPod(p, i, S)); this.screens(S); this.leds(S); } if (running) this.output(S, dt); this.kitty(S, dt); }
      this.light(dt, bell, S.projects.some(p => p.sprint && p.team.length));
    }
    let n = 0; const o = this.o; for (const a of this.agents.values()) {
      if (!a.root.visible) continue; const c = a.cheer > 0 && !a.path.length; if (a.cheer > 0) a.cheer -= dt; if (c) { const keep = a.act; a.act = SEATED.has(keep) ? 'cheerSit' : 'cheer'; a.update(dt, t, WALK); a.act = keep; } else a.update(dt, t, still ? 0 : WALK);
      if (n < 40) { o.position.set(a.root.position.x, 0.03, a.root.position.z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.blob.setMatrixAt(n++, o.matrix); }
    } this.blob.count = n; this.blob.instanceMatrix.needsUpdate = true;
    if (bell) { this.bellV -= this.bellA * 26 * dt; this.bellV *= Math.pow(0.42, dt); this.bellA += this.bellV * dt; this.bell.swing.rotation.z = this.bellA; if (this.party > 0) { this.party -= dt; if (Math.random() < dt * 5) this.fx.confetti(BX + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, 24, 3.5, 4); } }
    const X = bell ? BX : 0, L = this.L || { hw: 5, hd: 5 }; for (const c of this.cars) { const u = c.userData; u.x += u.v * dt * (this.calm ? 0.3 : 1); if (Math.abs(u.x) > 34) u.x = -Math.sign(u.v) * 34; c.position.set(X + u.x, -0.55, L.hd + 4.5 + u.lane); c.rotation.y = u.v > 0 ? 0 : Math.PI; }
    this.drones.forEach((d, i) => { const u = ((t * (0.8 + i * 0.3) + i * 17) % 34) - 17; if (i) d.position.set(X + u, 4.3 + Math.sin(t * 1.4) * 0.15, -L.hd - 1.9); else d.position.set(X - L.hw - 1.9, 4.7 + Math.sin(t * 1.3) * 0.15, -u); d.rotation.set(0, i ? 0 : Math.PI / 2, Math.sin(t) * 0.05); });
    if (!this.calm) for (const p of this.pods) if (p.model) p.model.rotation.y = t * 0.5; this.fx.update(dt); if (this.L) this.camera(dt); this.r.shadowMap.needsUpdate = this.n++ % 2 === 0 || dt > 0.03; this.r.render(this.s, this.cam); this.perf(dt);
  }
  /** 白天 ↔ 加班夜 ↔ 敲钟，颜色和亮度一起过渡 */
  light(dt, bell, late) {
    this.night = this.snap && !this.lit ? (late ? 1 : 0) : lerp(this.night, !bell && late ? 1 : 0, Math.min(1, dt * 1.6)); if (bell) this.night = 0; this.lit = true; const k = this.night, a = bell ? mood.bell : mood.day, b = mood.night, m = (n, o) => (a[n].isColor ? o.copy(a[n]).lerp(b[n], k) : lerp(a[n], b[n], k)), H = this.hemi, U = this.sun, s = this.s;
    m('sky', s.background); s.fog.color.copy(s.background); m('hemiSky', H.color); m('hemiGround', H.groundColor); H.intensity = m('hemi'); m('sun', U.color); U.intensity = m('sunI'); s.environmentIntensity = m('env'); this.r.toneMappingExposure = m('exposure'); if (this.city) m('ground', this.city.userData.ground.material.color);
    uNight.value = bell ? 0.35 : k; const X = bell ? BX : 0; U.target.position.set(X, 0, 0); if (bell) U.position.set(X + 7, 13, 12); else U.position.set(12, 17, 6.5); U.target.updateMatrixWorld(); const lv = this.L ? this.L.level : 0; this.lamp.intensity = bell ? 16 : k * [30, 40, 54, 70][lv]; if (this.off) this.off.pools.material.opacity = k * 0.5; this.blob.material.opacity = 1 - k * 0.35;
  }
  perf(dt) { // 掉帧就依次降：像素比 → 阴影分辨率 → 关掉车流阴影
    this.pn = (this.pn || 0) + 1; this.ps = (this.ps || 0) + Math.min(dt, 0.2); if (this.pn < 90) return; const ms = this.ps / this.pn * 1000; this.pn = this.ps = 0; this.ms = ms; const sh = this.sun.shadow;
    if (ms > 24 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.35); this.r.setPixelRatio(this.ratio); this.resize(); } else if (ms > 30 && sh.mapSize.x > 1024) { sh.mapSize.set(1024, 1024); if (sh.map) { sh.map.dispose(); sh.map = null; } }
  }
  people(S, dt) {
    if (this.still && this.door) this.door += dt;
    const L = this.L, G = this.grid, ids = new Set(S.staff.map(p => p.id));
    for (const [id, a] of this.agents) if (!ids.has(id)) { // 离职：自己走出门
      if (this.still) { this.s.remove(a.root); a.dispose(); this.agents.delete(id); continue; }
      if (!a.leaving) { a.leaving = true; a.bub.visible = false; a.walkTo(G.path(a.root.position.x, a.root.position.z, L.out.x, L.out.z), 0, 'stand'); a.onArrive = () => { a.gone = true; }; }
      if (a.gone || !a.path.length) { this.s.remove(a.root); a.dispose(); this.agents.delete(id); }
    }
    let ri = 0, pi = 0, ci = 0; const taken = new Set([...this.agents.values()].map(a => a.seat).filter(x => x != null)), live = L.products.filter((_, i) => S.products[i]);
    for (const p of S.staff) {
      let a = this.agents.get(p.id);
      if (!a) { a = new Agent(p); a.root.position.set(L.out.x, 0, L.out.z); this.agents.set(p.id, a); this.s.add(a.root); a.bub = new T.Sprite(this.mats.rest); a.bub.scale.set(0.5, 0.5625, 1); a.bub.visible = false; a.bub.renderOrder = 6; this.s.add(a.bub); const d = a.dispose.bind(a); a.dispose = () => { this.s.remove(a.bub); d(); }; if (this.instant || this.still) a.jump = true; else this.queue(a); }
      if (a.seat == null) { for (let i = 0; i < L.seats.length; i++) if (!taken.has(i)) { a.seat = i; taken.add(i); break; } if (a.seat == null) a.seat = 0; }
      if (a.wait) { if (this.still) { a.wait += dt; continue; } if (a.wait > this.t) continue; a.wait = 0; a.want = ''; }
      const st = C.doing(S, p), duty = st === 'duty' ? C.dutyOf(S, p) : '', seat = L.seats[a.seat]; let want = st + duty + a.seat, to = seat, face = seat.dir, act = st;
      if (duty) { act = { lab: 'think', brand: 'type', train: 'read' }[duty] || 'type'; if (duty === 'care' && live.length) { const i = ci++, q = live[i % live.length], up = i >= live.length; to = { x: q.x + (up ? 0.35 : 0.98), z: q.z + (up ? 0.92 : 0.15) }; face = Math.atan2(q.x - to.x, q.z - to.z); act = 'care'; want += i; } }
      if (st === 'rest') { const i = ri++ % L.rest.length; to = L.rest[i]; face = to.face; want += i; }
      else if (st === 'away') { to = L.out; act = 'stand'; }
      else if (st === 'party') { const n = pi++, q = n * 2.4 + 0.5, d = 0.75 + Math.sqrt(n) * 0.6; to = G.free(clamp(L.lounge.x - 0.4 + Math.cos(q) * d, -L.hw + 0.6, L.hw - 0.5), clamp(L.lounge.z + Math.sin(q) * d, -L.hd + 1.6, L.hd - 0.5)); face = Math.atan2(L.lounge.x - to.x, L.lounge.z - to.z); }
      else if (st === 'sell') { a.pace = (a.pace || 0) - (this.still ? 0 : dt); if (a.pace <= 0 || a.sIdx == null) { a.pace = 7 + Math.random() * 7; a.sIdx = ((a.sIdx ?? p.id) + 1 + Math.floor(Math.random() * 2)) % 4; } const q = this.spots[a.sIdx]; to = G.free(q.x + (p.id % 3 - 1) * 0.6, q.z); want = 'sell' + a.sIdx; face = Math.PI * 0.25 + (p.id % 3 - 1) * 0.6; }
      if (want !== a.want || a.jump) {
        a.want = want; a.root.visible = a.on = true; const hide = () => { a.root.visible = a.on = false; };
        if (a.jump) { a.jump = false; a.root.position.set(to.x, 0, to.z); a.path = []; a.act = act; a.face = face; a.root.rotation.y = face; if (st === 'away') hide(); }
        else { const there = a.goTo(G, to.x, to.z, face, act); a.onArrive = st === 'away' && !there ? hide : null; if (st === 'away' && there) hide(); }
      }
      a.sel = this.selected.has(p.id); const b = bubbleOf(S, p, st), show = !!b && a.on && a.root.visible && !(a.cheer > 0); a.bub.visible = show; if (show) { a.bub.material = this.mats[b]; a.bub.position.set(a.root.position.x, (a.top || 1.6) + 0.27 + Math.sin(this.t * 2 + a.phase) * 0.03, a.root.position.z); }
    }
    this.instant = false;
    let n = 0; const o = this.o; for (const id of new Set([...this.selected, this.focus])) { const a = this.agents.get(id); if (!a || !a.on) continue; o.position.set(a.root.position.x, 0.045, a.root.position.z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.setScalar(1.05 + Math.sin(this.t * 5) * 0.05); o.updateMatrix(); this.rings.setMatrixAt(n++, o.matrix); } this.rings.count = n; this.rings.instanceMatrix.needsUpdate = true;
  }
  kitty(S, dt) { const has = !!(S.flags && S.flags.cat); if (has && !this.cat) { const c = this.cat = new Cat(), p = this.grid.free(this.L.lounge.x - 0.6, this.L.lounge.z + 0.5); c.root.position.set(p.x, 0, p.z); this.s.add(c.root); } else if (!has && this.cat) { this.s.remove(this.cat.root); this.cat.dispose(); this.cat = null; } if (this.cat) this.cat.update(dt, this.t, this.grid, this.L, this.still); }
  screens(S) {
    const m = this.off.screens, on = {}, c = this.o.c1 ||= new T.Color(); for (const p of S.staff) { const a = this.agents.get(p.id); if (a && !a.path.length && (a.act === 'work' || a.act === 'type' || a.act === 'think')) on[a.seat] = ROLE[p.role].main; }
    for (let i = 0; i < m.count; i++) { const r = on[Math.floor(i / this.off.perSeat)]; c.set(r || M.screen); if (r) c.lerp(this.o.c2 ||= new T.Color('#FFFFFF'), 0.34 + 0.05 * Math.sin(this.t * 3 + i * 2.3)); m.setColorAt(i, c); } m.instanceColor.needsUpdate = true;
  }
  leds(S) { const m = this.off.leds, load = C.users(S) / C.serverCap(S), c = load > 0.92 ? '#FF6A5C' : load > 0.7 ? '#FFC45A' : '#7FE0A6', k = this.o.c1; for (let i = 0; i < m.count; i++) m.setColorAt(i, k.set(Math.random() < 0.25 + load * 0.6 ? c : '#2C3346')); if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  output(S, dt) { // 每个人的产出飞向他正在做的项目板
    for (const P of S.projects) { const b = this.L.boards[P.slot]; if (!b) continue; for (const id of P.team) { const a = this.agents.get(id), p = C.person(S, id); if (!a || !p || a.act !== 'work' || a.path.length) continue; a.em = (a.em ?? Math.random()) - dt * (0.45 + p.skill / 70); if (a.em <= 0) { a.em = 1; this.fx.dot([a.root.position.x, 1.15, a.root.position.z], [b.x + (Math.random() - 0.5) * 1.4, 1.1, b.z + 0.1], ROLE[p.role].main); } } }
  }
  project(id) { const a = this.agents.get(id); if (!a || !a.on) return null; const v = new T.Vector3(a.root.position.x, 1.6, a.root.position.z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  redraw() { this.boards.forEach(b => b.key = ''); this.pods.forEach(p => p.key = ''); if (this.L && this.L.level === 3) this.key = ''; }
  reset() { for (const a of this.agents.values()) { this.s.remove(a.root); a.dispose(); } this.agents.clear(); if (this.cat) { this.s.remove(this.cat.root); this.cat.dispose(); this.cat = null; } this.key = ''; this.instant = true; this.lit = false; this.selected.clear(); this.focus = null; this.L = null; this.fx.clear(); }
}
