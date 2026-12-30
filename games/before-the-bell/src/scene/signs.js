// 场景里的字和图：白板、产品展台、头顶气泡。颜色只从设计规范里取。
import * as T from 'three';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ICONS } from '../icons.js';
import { BASE, BRAND, SEM, ROLE, MATTER as M } from '../design.js';
import { Kit, paint, canvasTex } from './kit.js';
import { trackModel } from './office.js';

const FONT = '"Smiley Sans","PingFang SC","Microsoft YaHei",sans-serif', NUM = '"Barlow Semi Condensed","PingFang SC",sans-serif';
export function drawIcon(c, name, x, y, size, color, w = 2) { c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; for (const d of ICONS[name] || []) c.stroke(new Path2D(d)); c.restore(); }
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const pickBox = (w, h, d, y, pick) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d)); m.position.y = y; m.visible = false; m.userData.pick = pick; return m; };

export function makeBoard(p, i) {
  const g = new T.Group(), k = new Kit({ ao: 0.1 }); g.position.set(p.x, 0, p.z);
  k.box(2.16, 1.38, 0.05, M.metal, 0, 0.62, 0, { r: 0.018, s: 'metal' }); k.box(2.09, 1.31, 0.052, '#FFFFFF', 0, 0.655, 0.003, { r: 0.008 }); k.box(1.1, 0.025, 0.09, M.metal, 0, 0.615, 0.06, { r: 0.008, s: 'metal' });
  ['dev', 'design', 'biz'].forEach((r, j) => k.rod([-0.3 + j * 0.16, 0.65, 0.07], [-0.19 + j * 0.16, 0.65, 0.075], 0.011, ROLE[r].main, { seg: 6 })); k.box(0.11, 0.035, 0.045, M.graphite, 0.32, 0.64, 0.07, { r: 0.008 });
  for (const x of [-0.86, 0.86]) { k.box(0.045, 1.0, 0.045, M.steel, x, 0.06, -0.045, { r: 0.012, s: 'metal' }); k.box(0.055, 0.04, 0.52, M.steel, x, 0.05, 0, { r: 0.014, s: 'metal' }); for (const z of [-0.23, 0.23]) k.ball(0.034, M.black, x, 0.034, z, { seg: 8 }); } g.add(k.mesh());
  const L = canvasTex(640, 400), face = new T.Mesh(new T.PlaneGeometry(2.05, 1.281), new T.MeshBasicMaterial({ map: L.tex, toneMapped: false })); face.position.set(0, 1.31, 0.032); g.add(face);
  const hit = pickBox(2.2, 2, 0.5, 1, { type: 'board', i }); g.add(hit); return { g, L, face, hit, key: '', i };
}
export function drawBoard(b, S) {
  const P = S.projects.find(p => p.slot === b.i), c = b.L.c, W = 640, H = 400; b.hit.userData.pick = P ? { type: 'project', id: P.id } : { type: 'board', i: b.i };
  const pg = P ? C.progress(P.needs) : 0, left = P && P.due ? Math.ceil(P.due - S.day) : null, key = b.flash ? 'done' : P ? [P.id, Math.floor(pg * 200), left, P.sprint, P.team.length].join() : 'x'; if (key === b.key) return; b.key = key;
  c.textBaseline = 'alphabetic'; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
  if (b.flash) { // 刚做完：先让人看清楚哪一单结束了，再擦掉换下一单
    c.fillStyle = SEM.good; c.fillRect(0, 0, W, H); drawIcon(c, 'check', W / 2 - 62, 62, 124, '#fff', 2.6); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `50px ${FONT}`; let t = b.flash; while (c.measureText(t).width > W - 70 && t.length > 2) t = t.slice(0, -1); c.fillText(t, W / 2, 268); c.font = `42px ${FONT}`; c.fillText('做完了', W / 2, 332); b.L.tex.needsUpdate = true; return;
  }
  if (!P) { c.setLineDash([14, 13]); c.strokeStyle = '#CDD1D9'; c.lineWidth = 5; rr(c, 30, 30, W - 60, H - 60, 24); c.stroke(); c.setLineDash([]); drawIcon(c, 'plus', W / 2 - 42, 100, 84, BASE.mute, 2.2); c.fillStyle = BASE.dim; c.font = `46px ${FONT}`; c.textAlign = 'center'; c.fillText('空项目位', W / 2, 262); b.L.tex.needsUpdate = true; return; }
  c.fillStyle = BASE.ink; c.fillRect(0, 0, W, 92); drawIcon(c, P.kind === 'order' ? P.track : 'products', 22, 19, 54, '#fff', 2.1);
  c.fillStyle = '#fff'; c.font = `46px ${FONT}`; c.textAlign = 'left'; let tt = P.title; while (c.measureText(tt).width > 508 && tt.length > 2) tt = tt.slice(0, -1); c.fillText(tt === P.title ? tt : tt.slice(0, -1) + '…', 94, 62);
  c.fillStyle = BASE.ink; c.font = `700 136px ${NUM}`; const n = String(Math.floor(pg * 100)); c.fillText(n, 28, 224); const w = c.measureText(n).width; c.font = `700 56px ${NUM}`; c.fillStyle = BASE.dim; c.fillText('%', 36 + w, 224);
  c.textAlign = 'right'; c.font = `42px ${FONT}`; if (left != null) { c.fillStyle = left < 0 ? SEM.bad : left <= 4 ? SEM.warn : BASE.ink2; c.fillText(left < 0 ? `晚了 ${-left} 天` : `剩 ${left} 天`, W - 28, 158); } else { c.fillStyle = BASE.ink2; c.fillText(P.kind === 'update' ? '新版本' : '自家产品', W - 28, 158); }
  if (P.sprint) { c.fillStyle = SEM.warn; c.fillText('冲刺中', W - 28, 216); }
  const rs = Object.entries(P.needs), gap = 12, h = Math.min(28, (134 - gap * (rs.length - 1)) / rs.length), y0 = 252; rs.forEach(([r, q], i) => { const y = y0 + i * (h + gap), f = Math.min(1, q.done / q.all); c.fillStyle = ROLE[r].soft; rr(c, 28, y, W - 56, h, h / 2); c.fill(); if (f > 0.01) { c.fillStyle = ROLE[r].main; rr(c, 28, y, Math.max(h, (W - 56) * f), h, h / 2); c.fill(); } });
  b.L.tex.needsUpdate = true;
}

export function makePod(p, i) {
  const g = new T.Group(), k = new Kit({ ao: 0.12 }); g.position.set(p.x, 0, p.z);
  k.cyl(0.47, 0.5, 0.07, M.graphite, 0, 0, 0, { seg: 32, r: 0.012 }); k.cyl(0.46, 0.46, 0.36, M.white, 0, 0.07, 0, { seg: 32, r: 0.03, s: 'satin' }); k.ring(0.447, 0.012, M.brass, 0, 0.415, 0, { rx: Math.PI / 2, seg: 36, s: 'metal' }); k.cyl(0.38, 0.38, 0.014, '#FFFFFF', 0, 0.428, 0, { seg: 28, r: 0.004 }); g.add(k.mesh());
  const L = canvasTex(256, 96), tag = new T.Sprite(new T.SpriteMaterial({ map: L.tex, depthTest: false, toneMapped: false })); tag.scale.set(1.25, 0.469, 1); tag.position.y = 1.62; tag.renderOrder = 5; g.add(tag);
  const base = new T.Mesh(new T.RingGeometry(0.58, 0.68, 48), new T.MeshBasicMaterial({ color: '#C9CCD2', toneMapped: false, transparent: true, opacity: 0.75 })); base.rotation.x = -Math.PI / 2; base.position.y = 0.02; g.add(base);
  const arc = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: BASE.ink, side: T.DoubleSide, toneMapped: false })); arc.rotation.x = -Math.PI / 2; arc.position.y = 0.024; g.add(arc);
  const hit = pickBox(1.2, 1.8, 1.2, 0.9, { type: 'product', i }); g.add(hit); g.visible = false; return { g, L, tag, arc, hit, key: '', model: null, track: '' };
}
export function drawPod(p, i, S) {
  const P = S.products[i]; p.g.visible = i < C.productSlots(S); if (!p.g.visible) return; const track = P ? P.track : '';
  if (p.track !== track) { p.track = track; if (p.model) { p.g.remove(p.model); p.model.geometry.dispose(); p.model = null; } if (P) { p.model = new T.Mesh(trackModel(track), paint); p.model.castShadow = true; p.model.scale.setScalar(0.92); p.model.position.y = 0.44; p.g.add(p.model); } }
  const u = P ? Math.round(P.users) : 0, f = P ? Math.min(1, P.users / Math.max(1, C.demand(S, P))) : 0, old = P && P.fresh < 0.55, key = P ? `${u >= 1000 ? Math.floor(u / 100) : u}|${Math.floor(f * 40)}|${old}` : 'x'; if (key === p.key) return; p.key = key;
  p.arc.geometry.dispose(); p.arc.geometry = P ? new T.RingGeometry(0.58, 0.68, 48, 1, Math.PI / 2, -Math.PI * 2 * Math.max(0.02, f)) : new T.BufferGeometry(); p.arc.material.color.set(old ? SEM.warn : BASE.ink); p.tag.position.y = P ? 1.62 : 0.86;
  const c = p.L.c; c.clearRect(0, 0, 256, 96); c.fillStyle = P ? BASE.ink : 'rgba(255,255,255,.94)'; rr(c, 8, 12, 240, 70, 35); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
  if (P) { drawIcon(c, 'team', 28, 25, 44, old ? '#F3B07A' : BRAND.main, 2.2); c.fillStyle = '#fff'; c.font = `700 48px ${NUM}`; c.fillText(u >= 1e4 ? (u / 1e4).toFixed(1) + '万' : String(u), 154, 50); } else { c.fillStyle = BASE.dim; c.font = `36px ${FONT}`; c.fillText('空展台', 128, 48); } p.L.tex.needsUpdate = true;
}

/** 头顶气泡：只在需要玩家知道的时候出现 */
export function bubbles() {
  const mk = (icon, bg, fg) => { const L = canvasTex(128, 144, c => { c.shadowColor = 'rgba(20,24,36,.28)'; c.shadowBlur = 10; c.shadowOffsetY = 4; c.fillStyle = bg; c.beginPath(); c.arc(64, 60, 46, 0.66 * Math.PI, 0.34 * Math.PI); c.lineTo(64, 128); c.closePath(); c.fill(); c.shadowColor = 'transparent'; drawIcon(c, icon, 35, 31, 58, fg, 2.4); }); return new T.SpriteMaterial({ map: L.tex, depthTest: false, transparent: true, toneMapped: false }); };
  return { rest: mk('zzz', '#FFFFFF', BASE.dim), sad: mk('cloud', '#FFFFFF', BASE.ink), quit: mk('alert', SEM.bad, '#FFFFFF'), pay: mk('coin', '#FFFFFF', SEM.warn), tired: mk('bolt', '#FFFFFF', SEM.warn) };
}
export function bubbleOf(S, p, st) { if (st === 'party' || st === 'away') return null; if (p.low > 0) return 'quit'; if (p.mood < 38) return 'sad'; if (st === 'rest') return 'rest'; if (st === 'work' && p.energy < 28) return 'tired'; if (!C.inDeal(S, p) && C.fair(p) < 0.9) return 'pay'; return null; }
