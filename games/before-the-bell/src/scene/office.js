// 办公室布景：四级办公室 × 四类设备，每次升级都能在画面里看到。
import * as T from 'three';
import { Kit, paint, glow, glass, plant } from './kit.js';

export const THEMES = [
  { bg: '#FF9C80', ground: '#F58A6C', road: '#D96F53', floor: '#C9CCDA', tile: '#BFC3D3', wall: '#F4F0FF', trim: '#5B5F86', far: ['#F9A78F', '#EE7F62', '#FFC2AE'] },
  { bg: '#74D3DE', ground: '#5FC4D0', road: '#48A9B6', floor: '#EFD9BC', tile: '#E8CFAF', wall: '#FFFFFF', trim: '#23527A', far: ['#8FE0E8', '#4DB3C1', '#B5EEF2'] },
  { bg: '#7E9DFF', ground: '#6B8CF5', road: '#5574DB', floor: '#E8ECF8', tile: '#DCE2F3', wall: '#FFFFFF', trim: '#28336B', far: ['#94B0FF', '#5B7CEB', '#B3C6FF'] },
  { bg: '#FFC94A', ground: '#F7BA2F', road: '#DB9D16', floor: '#F3F1EC', tile: '#E7E4DC', wall: '#FFFFFF', trim: '#33304A', far: ['#FFD873', '#EBA91C', '#FFE6A3'] },
];

export function layout(level) {
  const [W, D] = [[9.6, 8], [13, 10.4], [17, 13], [20.500, 15.6]][level], hw = W / 2, hd = D / 2;
  const cols = [2, 4, 4, 4][level], rows = [1, 1, 2, 3][level];
  const cx = [-0.9, -1.1, -1.9, -2.3][level], cz = [0.9, 0.7, 0.85, 0.9][level];
  const seats = [];
  for (let r = 0; r < rows; r++) {
    const z0 = cz + (r - (rows - 1) / 2) * 3.35;
    for (let s = 0; s < 2; s++) for (let c = 0; c < cols; c++) seats.push({ x: cx + (c - (cols - 1) / 2) * 1.72, z: z0 + (s ? 1.02 : -1.02), dir: s ? Math.PI : 0, bz: z0 });
  }
  const boards = Array.from({ length: [2, 3, 4, 5][level] + 0 }, (_, i) => ({ x: -hw + 1.95 + i * 2.55, z: -hd + 0.75 }));
  while (boards.length < 5) { const i = boards.length; boards.push({ x: -hw + 1.95 + i * 2.55, z: -hd + 0.75 }); }
  const products = [0, 1, 2].map(i => ({ x: -hw + 1.05, z: -hd + 3.3 + i * 2.35 }));
  const lx = hw - [1.5, 1.9, 2.3, 2.9][level], lz = hd - [1.6, 1.9, 2.4, 2.9][level];
  const rest = []; const n = [2, 4, 6, 9][level];
  for (let i = 0; i < n; i++) rest.push({ x: lx - 0.75 + (i % 3) * 0.75, z: lz - 0.55 + Math.floor(i / 3) * 1.05 });
  return { W, D, hw, hd, seats, boards, products, lounge: { x: lx, z: lz }, rest, server: { x: hw - [1.0, 1.3, 1.7, 2.1][level], z: -hd + 0.95 }, meet: { x: hw - [0, 2.4, 3.1, 3.5][level], z: -hd + [0, 3.5, 4.4, 5.0][level] }, door: { x: -hw + 0.15, z: hd - 1.25 }, out: { x: -hw - 2.6, z: hd - 1.25 } };
}

export function buildOffice(level, gear, L) {
  const g = new T.Group(), k = new Kit(), gl = new Kit(), th = THEMES[level], { W, D, hw, hd } = L, wallH = [2.5, 2.7, 2.9, 3.1][level];
  const block = [];           // 寻路用的障碍矩形
  const hits = [];            // 可点击的区域
  const solid = (x, z, w, d) => block.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const hit = (pick, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d)); m.position.set(x, y + h / 2, z); m.visible = false; m.userData.pick = pick; hits.push(m); g.add(m); };

  // 地台、地板
  k.box(W + 0.5, 0.5, D + 0.5, th.trim, 0, -0.56, 0, { r: 0.12 });
  k.box(W, 0.08, D, th.floor, 0, -0.08, 0, { r: 0.01 });
  const step = level === 1 ? 0.62 : 1.6;
  for (let x = -hw + step, i = 0; x < hw - 0.05; x += step, i++) k.box(0.025, 0.012, D - 0.1, th.tile, x, -0.004, 0, { r: 0 });
  if (level !== 1) for (let z = -hd + step; z < hd - 0.05; z += step) k.box(W - 0.1, 0.012, 0.025, th.tile, 0, -0.004, z, { r: 0 });

  // 两面背墙；高级别换成玻璃幕墙
  const wall = (len, x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = u => [x + c * u, z - s * u];
    if (level < 2) k.box(len, wallH, 0.18, th.wall, x, 0, z, { ry, r: 0.03 });
    else {
      k.box(len, 0.62, 0.18, th.wall, x, 0, z, { ry, r: 0.03 });
      k.box(len, 0.16, 0.2, th.trim, x, wallH - 0.16, z, { ry, r: 0.03 });
      const n = Math.round(len / 2.4); for (let i = 0; i <= n; i++) { const [px, pz] = at(-len / 2 + i * len / n); k.box(0.1, wallH, 0.2, th.trim, px, 0, pz, { ry, r: 0.02 }); }
      const pane = new T.Mesh(new T.PlaneGeometry(len, wallH - 0.7), glass); pane.position.set(x, 0.62 + (wallH - 0.7) / 2, z); pane.rotation.y = ry; g.add(pane);
    }
    k.box(len, 0.1, 0.24, th.trim, x, 0, z, { ry, r: 0.02 });
  };
  wall(W + 0.18, 0, -hd, 0); wall(D, -hw, 0, Math.PI / 2);

  if (level === 0) {
    // 车库：卷帘门、工具墙、纸箱、自行车
    for (let i = 0; i < 9; i++) k.box(3.0, 0.2, 0.06, i % 2 ? '#8F95B8' : '#A0A6C6', 0.2 - hw + 6.9, 0.12 + i * 0.235, -hd + 0.12, { r: 0.02 });
    k.box(1.7, 0.9, 0.05, '#7277A0', -hw + 0.13, 1.05, -0.4, { ry: Math.PI / 2, r: 0.03 });
    [['#FF6B4A', -0.95], ['#FFD93B', -0.5], ['#3D8BFF', -0.05], ['#FFFFFF', 0.25]].forEach(([c, z], i) => k.box(0.07, 0.42 - i * 0.05, 0.12, c, -hw + 0.2, 1.3, z, { r: 0.02 }));
    [[-hw + 0.7, 1.3, 0.62], [-hw + 0.65, 2.05, 0.5], [-hw + 0.72, 1.35, 0.42]].forEach(([x, z, s], i) => k.box(s, s * 0.8, s, i === 2 ? '#D9A066' : '#C98B4E', x, i === 2 ? 0.5 : 0, z, { ry: i * 0.4 }));
    solid(-hw + 0.7, 1.65, 1.1, 1.5);
  } else {
    if (level === 1) for (const x of [-hw + 1.7, -hw + 5.1, -hw + 8.5]) { gl.box(2.5, 1.0, 0.05, '#CDEFFF', x, 1.62, -hd + 0.1, { r: 0.05 }); k.box(2.62, 0.07, 0.09, th.trim, x, 1.55, -hd + 0.12, { r: 0.02 }); k.box(0.06, 1.0, 0.08, '#FFFFFF', x, 1.62, -hd + 0.12, { r: 0.02 }); }
    plant(k, hw - 0.5, -hd + 2.2, 1.2, '#FF8D6B'); plant(k, -hw + 0.55, hd - 2.7, 1.2, '#FFFFFF'); solid(hw - 0.5, -hd + 2.2, 0.6, 0.6); solid(-hw + 0.55, hd - 2.7, 0.6, 0.6);
    if (level >= 2) { plant(k, L.lounge.x - 2.4, hd - 0.6, 1.4, '#FFD93B'); solid(L.lounge.x - 2.4, hd - 0.6, 0.6, 0.6); }
    const lamps = level === 1 ? [L.seats[0].bz] : [...new Set(L.seats.map(s => s.bz))];
    const cx = L.seats.reduce((a, s) => a + s.x, 0) / L.seats.length;
    for (const z of lamps) { gl.box(4.6, 0.06, 0.16, '#FFF8DC', cx, 2.72, z, { r: 0.03 }); k.box(4.7, 0.05, 0.2, th.trim, cx, 2.78, z, { r: 0.02 }); }
  }
  if (level === 3) { // 前台与公司墙
    k.box(0.7, 0.9, 2.2, '#FFFFFF', -hw + 1.6, 0, hd - 3.9, { r: 0.12 }); k.box(0.74, 0.12, 2.26, '#FF5A3C', -hw + 1.6, 0.9, hd - 3.9, { r: 0.05 }); solid(-hw + 1.6, hd - 3.9, 0.8, 2.3);
  }
  // 门
  k.box(0.26, 2.05, 1.3, th.trim, -hw, 0, L.door.z, { r: 0.03 }); k.box(0.3, 1.9, 1.05, ['#FF6B4A', '#FFD93B', '#FF6B4A', '#FF5A3C'][level], -hw, 0, L.door.z, { r: 0.03 }); k.ball(0.05, '#FFFFFF', -hw + 0.18, 0.95, L.door.z - 0.35);
  hit({ type: 'hire' }, -hw + 0.1, 0, L.door.z, 0.8, 2.1, 1.4);

  // 工位：两两相对
  const top = ['#D9A066', '#FFFFFF', '#FFFFFF', '#FFFFFF'][level], screens = [];
  for (const s of L.seats) {
    const f = s.dir ? 1 : -1; // 人坐在 bz 的哪一侧
    const dz = s.bz + f * 0.37, x = s.x;
    k.box(1.62, 0.07, 0.7, top, x, 0.62, dz, { r: 0.03 });
    for (const lx of [-0.72, 0.72]) k.box(0.06, 0.62, 0.56, level === 0 ? '#A97843' : '#C5CBE0', x + lx, 0, dz, { r: 0.02 });
    const pc = gear.pc, n = pc === 0 ? 1 : pc === 3 ? 3 : 2;
    if (pc === 0) { k.box(0.5, 0.03, 0.34, '#5A6086', x, 0.69, dz + f * 0.06); k.box(0.5, 0.34, 0.03, '#5A6086', x, 0.71, dz - f * 0.13, { rx: f * -0.2 }); screens.push({ x, y: 0.88, z: dz - f * 0.105, w: 0.44, h: 0.27, f, ry: 0 }); }
    else for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.5, ry = -(i - (n - 1) / 2) * 0.35 * f; k.box(0.48, 0.34, 0.04, '#2B2F4A', x + o, 0.86, dz - f * 0.2 + Math.abs(i - (n - 1) / 2) * 0.05 * f, { ry, r: 0.02 }); k.box(0.06, 0.18, 0.05, '#8D94B5', x + o, 0.69, dz - f * 0.2, { r: 0.01 }); screens.push({ x: x + o + Math.sin(ry) * 0.03, y: 1.03, z: dz - f * 0.17 + Math.abs(i - (n - 1) / 2) * 0.05 * f, w: 0.43, h: 0.29, f, ry }); }
    k.box(0.42, 0.025, 0.14, '#E3E7F5', x, 0.69, dz + f * 0.17, { r: 0.01 });
    if (pc >= 2) k.box(0.18, 0.4, 0.42, pc === 3 ? '#FF5A3C' : '#2B2F4A', x + 0.55, 0.02, dz, { r: 0.03 });
    if ((x * 7 + dz * 3) % 2 > 0.7) k.cyl(0.045, 0.04, 0.1, ['#FF6B4A', '#FFD93B', '#3D8BFF'][Math.abs(Math.round(x * 3)) % 3], x - 0.55, 0.69, dz + f * 0.1, { seg: 10 });
    // 椅子
    const cz = s.z; k.box(0.46, 0.08, 0.44, '#4B5280', x, 0.36, cz, { r: 0.04 }); k.box(0.44, 0.44, 0.07, '#4B5280', x, 0.46, cz + f * 0.24, { r: 0.04 }); k.cyl(0.04, 0.04, 0.3, '#9AA1C2', x, 0.06, cz); k.cyl(0.2, 0.22, 0.05, '#9AA1C2', x, 0, cz, { seg: 8 });
    solid(x, dz, 1.62, 0.72);
  }
  for (const z of new Set(L.seats.map(s => s.bz))) { const xs = L.seats.filter(s => s.bz === z).map(s => s.x); const a = Math.min(...xs), b = Math.max(...xs); hit({ type: 'gear', id: 'pc' }, (a + b) / 2, 0.6, z, b - a + 1.6, 0.6, 1.2); if (level) k.box(b - a + 1.6, 0.42, 0.04, ['#FFFFFF', '#BFE9EF', '#C9D6FF', '#FFE7A8'][level], (a + b) / 2, 0.69, z, { r: 0.02 }); }

  // 服务器
  const sv = L.server, racks = [1, 1, 3, 4][gear.server], leds = [];
  for (let i = 0; i < racks; i++) {
    const x = sv.x - i * 0.78, small = gear.server === 0, h = small ? 0.5 : gear.server === 1 ? 1.35 : 2.05;
    k.box(0.68, h, 0.7, '#2B2F4A', x, small ? 0.45 : 0, sv.z, { r: 0.04 }); if (small) k.box(0.8, 0.45, 0.7, '#D9A066', x, 0, sv.z);
    for (let j = 0; j < Math.floor(h / 0.22); j++) { k.box(0.58, 0.15, 0.03, '#454B75', x, (small ? 0.5 : 0.08) + j * 0.22, sv.z + 0.35, { r: 0.01 }); leds.push([x - 0.2, (small ? 0.575 : 0.155) + j * 0.22, sv.z + 0.375], [x - 0.1, (small ? 0.575 : 0.155) + j * 0.22, sv.z + 0.375]); }
    solid(x, sv.z, 0.8, 0.9);
  }
  if (gear.server === 3) { k.box(3.6, 0.12, 1.0, '#FF5A3C', sv.x - 1.17, 2.1, sv.z, { r: 0.04 }); }
  hit({ type: 'gear', id: 'server' }, sv.x - (racks - 1) * 0.39, 0, sv.z, racks * 0.78 + 0.2, 2.1, 1);

  // 休息区
  const { x: lx, z: lz } = L.lounge, lv = gear.lounge, rw = [2.4, 3.0, 3.8, 4.8][level], rd = [2.4, 2.9, 3.8, 4.7][level];
  k.box(rw, 0.03, rd, ['#8E86C9', '#FF8D6B', '#FFD93B', '#3D8BFF'][lv], lx, 0, lz, { r: 0.012 });
  if (lv === 0) { k.box(0.5, 0.06, 0.5, '#3D8BFF', lx, 0.4, lz - 0.7); k.box(0.5, 0.5, 0.06, '#3D8BFF', lx, 0.45, lz - 0.97); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.cyl(0.02, 0.02, 0.4, '#C5CBE0', lx + a, 0, lz - 0.7 + b); solid(lx, lz - 0.8, 0.5, 0.5); }
  else {
    const zb = lz - rd / 2 + 0.42; // 靠里一侧的沙发
    k.box(rw - 0.7, 0.34, 0.8, '#F0427F', lx, 0.06, zb, { r: 0.12 }); k.box(rw - 0.7, 0.5, 0.24, '#D92E6A', lx, 0.3, zb - 0.32, { r: 0.1 }); k.box(0.24, 0.5, 0.82, '#D92E6A', lx - rw / 2 + 0.4, 0.08, zb, { r: 0.1 }); k.box(0.24, 0.5, 0.82, '#D92E6A', lx + rw / 2 - 0.4, 0.08, zb, { r: 0.1 }); solid(lx, zb, rw - 0.6, 0.9);
    const bx = lx + rw / 2 - 0.3; // 咖啡吧台
    k.box(0.5, 0.85, 1.1, '#FFFFFF', bx, 0, lz + 0.35, { r: 0.05 }); k.box(0.56, 0.06, 1.16, '#D9A066', bx, 0.85, lz + 0.35); k.box(0.3, 0.42, 0.34, '#E5402F', bx, 0.91, lz + 0.1, { r: 0.05 }); k.cyl(0.05, 0.04, 0.09, '#FFFFFF', bx - 0.05, 0.91, lz + 0.55, { seg: 10 }); solid(bx, lz + 0.35, 0.6, 1.2);
    if (lv >= 2) { k.cyl(0.42, 0.42, 0.05, '#FFFFFF', lx - 0.4, 0.42, lz + 0.9); k.cyl(0.05, 0.05, 0.42, '#C5CBE0', lx - 0.4, 0, lz + 0.9); k.ball(0.1, '#16A05A', lx - 0.4, 0.55, lz + 0.9); solid(lx - 0.4, lz + 0.9, 0.6, 0.6); }
    if (lv >= 3) for (let i = 0; i < 2; i++) { const px = lx - rw / 2 - 0.75, pz = lz - 0.6 + i * 1.25; k.box(1.0, 0.34, 1.05, '#FFFFFF', px, 0, pz, { r: 0.16 }); k.ball(0.55, '#CFE8FF', px, 0.3, pz, { sy: 0.85, th: Math.PI / 2 }); gl.box(0.7, 0.04, 0.05, '#7CF0FF', px, 0.12, pz + 0.53, { r: 0.01 }); solid(px, pz, 1.0, 1.1); }
  }
  hit({ type: 'gear', id: 'lounge' }, lx, 0, lz, rw, 0.7, rd);

  // 协作区：评审桌
  if (level > 0) {
    const m = L.meet, mv = gear.meet;
    if (mv >= 1) { k.box(1.7, 1.0, 0.07, '#2B2F4A', m.x + 0.3, 0.75, m.z - 1.25, { r: 0.04 }); gl.box(1.56, 0.86, 0.02, '#8FB4FF', m.x + 0.3, 0.82, m.z - 1.205, { r: 0 }); k.box(0.08, 0.75, 0.08, '#8D94B5', m.x + 0.3, 0, m.z - 1.25); solid(m.x + 0.3, m.z - 1.25, 1.8, 0.3); }
    if (mv >= 2) { k.cyl(0.95, 0.95, 0.08, mv === 3 ? '#FFFFFF' : '#D9A066', m.x, 0.6, m.z + 0.2, { seg: 28 }); k.cyl(0.14, 0.3, 0.6, '#8D94B5', m.x, 0, m.z + 0.2); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.4; k.cyl(0.18, 0.16, 0.38, ['#FF6B4A', '#3D8BFF', '#FFD93B', '#F0427F', '#16A05A'][i], m.x + Math.cos(a) * 1.3, 0, m.z + 0.2 + Math.sin(a) * 1.3, { seg: 12 }); } solid(m.x, m.z + 0.2, 1.9, 1.9); }
    if (mv === 3) { gl.cyl(0.5, 0.2, 0.5, '#7CD8FF', m.x, 0.72, m.z + 0.2, { seg: 20 }); }
    hit({ type: 'gear', id: 'meet' }, m.x, 0, m.z, 2.4, 1.6, 2.6);
  }
  L.boards.forEach(b => solid(b.x, b.z, 2.2, 0.5)); 
  g.add(k.mesh()); if (!gl.empty) { const m = gl.mesh(glow, false, false); m.userData.glow = true; g.add(m); }

  // 屏幕：实例化，亮不亮取决于这个工位上的人是不是真的在干活
  const perSeat = screens.length / L.seats.length, sm = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide }), screens.length);
  const o = new T.Object3D(); screens.forEach((s, i) => { o.position.set(s.x, s.y, s.z + s.f * 0.012); o.rotation.set(0, (s.f > 0 ? 0 : Math.PI) + s.ry, 0); o.scale.set(s.w, s.h, 1); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); sm.setColorAt(i, new T.Color('#3A4066')); });
  sm.frustumCulled = false; g.add(sm);
  // 服务器指示灯
  const lm = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.05, 0.02), new T.MeshBasicMaterial(), Math.max(1, leds.length));
  leds.forEach((p, i) => { o.position.set(...p); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); lm.setMatrixAt(i, o.matrix); lm.setColorAt(i, new T.Color('#46E08A')); }); lm.frustumCulled = false; g.add(lm);
  return { group: g, block, hits, screens: sm, perSeat, leds: lm };
}

/** 窗外：每一级的城市都不一样 */
export function buildOutside(level, L) {
  const g = new T.Group(), k = new Kit(), th = THEMES[level], { hw, hd } = L; let s = 7 + level;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const ground = new T.Mesh(new T.CircleGeometry(90, 40), new T.MeshLambertMaterial({ color: th.ground })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.56; ground.receiveShadow = true; g.add(ground);
  const q = new Kit(); q.box(120, 0.02, 2.6, th.road, 0, -0.55, hd + 4.2, { r: 0 }); for (let x = -50; x < 50; x += 3) q.box(1.2, 0.015, 0.09, '#FFFFFF', x, -0.53, hd + 4.2, { r: 0 }); const road = g.userData.road = q.mesh(paint, false, true); g.add(road);
  const house = (x, z, w, h, c, roof) => { k.box(w, h, w * 0.9, c, x, -0.56, z, { r: 0.05 }); if (roof) k.add(new T.ConeGeometry(w * 0.82, w * 0.55, 4), roof, x, -0.56 + h + w * 0.27, z, { ry: Math.PI / 4 }); for (let i = 0; i < Math.floor(h / 0.8); i++) for (let j = -1; j < 2; j += 2) { k.box(w * 0.22, 0.32, 0.04, '#FFFFFF', x + j * w * 0.23, -0.2 + i * 0.8, z + w * 0.45, { r: 0.01 }); k.box(0.04, 0.32, w * 0.2, '#FFFFFF', x + w * 0.5, -0.2 + i * 0.8, z + j * w * 0.2, { r: 0.01 }); } };
  const tree = (x, z, c) => { k.cyl(0.07, 0.09, 0.5, '#8A5A3B', x, -0.56, z, { seg: 6 }); k.ball(0.5, c, x, 0.32, z, { sy: 1.15 }); };
  const hs = [[1.2, 2.2], [1.8, 3.6], [3.2, 6.5], [5, 11]][level], ws = [[2, 2.8], [2, 3], [2.2, 3.4], [2.4, 3.8]][level];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const w = ws[0] + r() * (ws[1] - ws[0]), h = (hs[0] + r() * (hs[1] - hs[0])) * (1 + row * 0.18), off = 3.6 + row * 4.4;
    const c = th.far[(i + row) % 3], roof = level === 0 ? '#E0573B' : level === 1 && r() < 0.4 ? '#FF8D6B' : null;
    house(-hw - off - r(), -hd + 5 - i * 3.9 + r(), w, h, c, roof); if (i) house(-hw - 1 + i * 3.9 + r(), -hd - off - r(), w, h, c, roof);
  }
  for (let i = 0; i < 9; i++) tree(-hw - 1 + i * 3.4 + r(), hd + 2.1 + r() * 0.3, i % 2 ? '#2FA866' : '#3FC27A');
  for (let i = 0; i < 7; i++) tree(hw + 2.2 + r(), hd - 1 - i * 3 + r(), i % 2 ? '#3FC27A' : '#2FA866');
  const m = k.mesh(paint, true, true); g.add(m); return g;
}

export function carGeo(color) { const k = new Kit(); k.box(1.9, 0.42, 0.9, color, 0, 0.16, 0, { r: 0.16 }); k.box(1.1, 0.36, 0.78, '#2B2F4A', -0.05, 0.52, 0, { r: 0.14 }); k.box(1.0, 0.05, 0.72, color, -0.05, 0.86, 0, { r: 0.02 }); for (const x of [-0.6, 0.6]) for (const z of [-0.42, 0.42]) k.cyl(0.18, 0.18, 0.1, '#23263D', x, 0.1, z, { rx: Math.PI / 2, seg: 14 }); k.box(0.04, 0.08, 0.7, '#FFF6C9', 0.95, 0.34, 0, { r: 0.01 }); return k.geo(); }
export function droneGeo(color) { const k = new Kit(); k.box(0.5, 0.18, 0.36, color, 0, 0, 0, { r: 0.08 }); k.ball(0.09, '#2B2F4A', 0.22, 0.0, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.box(0.42, 0.05, 0.06, '#FFFFFF', x * 0.32, 0.08, z * 0.27, { ry: -x * z * 0.75 }); k.cyl(0.05, 0.05, 0.1, '#2B2F4A', x * 0.48, 0.1, z * 0.44, { seg: 8 }); k.cyl(0.24, 0.24, 0.015, '#DCE6FF', x * 0.48, 0.21, z * 0.44, { seg: 16 }); } return k.geo(); }
export function trackModel(track) {
  const k = new Kit();
  if (track === 'ai') { k.box(0.8, 0.16, 0.8, '#7A45E6', 0, 0.3, 0, { r: 0.06 }); k.box(0.44, 0.08, 0.44, '#EADFFF', 0, 0.45, 0, { r: 0.04 }); for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { k.box(0.08, 0.05, 0.16, '#FFD93B', i * 0.15, 0.32, s * 0.46, { r: 0.01 }); k.box(0.16, 0.05, 0.08, '#FFD93B', s * 0.46, 0.32, i * 0.15, { r: 0.01 }); } return k.geo(); }
  if (track === 'drone') { const g = droneGeo('#0A9DB0'); g.scale(1.05, 1.05, 1.05); g.translate(0, 0.4, 0); return g; }
  if (track === 'drive') { const g = carGeo('#E5402F'); g.scale(0.55, 0.55, 0.55); g.translate(0, 0.12, 0); return g; }
  k.box(0.52, 0.8, 0.52, '#16A05A', 0, 0.1, 0, { r: 0.1 }); k.box(0.24, 0.1, 0.24, '#FFFFFF', 0, 0.9, 0, { r: 0.03 }); k.box(0.54, 0.2, 0.54, '#FFFFFF', 0, 0.42, 0, { r: 0.06 }); return k.geo();
}
export function bellSet() {
  const g = new T.Group(), k = new Kit();
  k.cyl(5.2, 5.4, 0.4, '#FFFFFF', 0, -0.4, 0, { seg: 48 }); k.cyl(4.5, 4.5, 0.03, '#FF5A3C', 0, 0, 0, { seg: 48 });
  for (const x of [-2, 2]) { k.box(0.34, 4.6, 0.34, '#2B2F4A', x, 0, 0, { r: 0.08 }); k.box(0.9, 0.3, 0.9, '#2B2F4A', x, 0, 0, { r: 0.1 }); } k.box(5, 0.4, 0.5, '#2B2F4A', 0, 4.5, 0, { r: 0.12 });
  g.add(k.mesh());
  const pts = [[0, 1.75], [0.35, 1.72], [0.62, 1.5], [0.74, 1.15], [0.8, 0.7], [0.95, 0.32], [1.25, 0.08], [1.3, 0], [1.2, -0.03], [1.12, 0.05]].map(p => new T.Vector2(p[0], p[1]));
  const metal = new T.MeshPhongMaterial({ color: '#F4B41A', specular: '#FFF3C4', shininess: 90, emissive: '#7A4A00', emissiveIntensity: 0.35, side: T.DoubleSide });
  const swing = new T.Group(); swing.position.y = 4.4; const bell = new T.Mesh(new T.LatheGeometry(pts, 48), metal); bell.position.y = -2.25; bell.castShadow = true; swing.add(bell);
  const c = new Kit(); c.ball(0.22, '#8A5A12', 0, -2.25, 0); c.cyl(0.04, 0.04, 1.5, '#8A5A12', 0, -2.1, 0); c.box(0.2, 0.5, 0.2, '#8A5A12', 0, -0.6, 0); swing.add(c.mesh());
  const hit = new T.Mesh(new T.BoxGeometry(3.4, 3.4, 2.4)); hit.position.y = -1.6; hit.visible = false; hit.userData.pick = { type: 'bell' }; swing.add(hit);
  g.add(swing); return { group: g, swing, hit };
}
