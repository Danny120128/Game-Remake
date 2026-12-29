import { useEffect, useReducer } from 'preact/hooks';
import * as C from '../sim/core.js';
import { store, pack, unpack } from '../../../../shared/save.js';
import { play } from '../../../../shared/sound.js';

export const disk = store('before-the-bell');
export const G = { S: null, scene: null };
// rev：玩家每做一件事就加一。提示条和预测靠它知道「局面被玩家改过了」，不用等时间走动。
export const ui = { screen: 'title', slot: 0, tab: null, page: null, staff: null, modal: null, coach: 0, speed: disk.get('speed') || 1, last: disk.get('speed') || 1, rev: 0, toasts: [], hover: null, ipo: 0, sound: disk.get('sound') ?? true, calm: disk.get('calm') ?? false, noDisk: false };
const wideQ = matchMedia('(min-width:900px),(min-width:620px) and (max-height:520px)');
export const narrow = () => !wideQ.matches; // 和 style.css 里的分界一致
export const short = () => window.innerHeight <= 520;
const subs = new Set();
export const emit = () => subs.forEach(f => f());
export const set = p => { Object.assign(ui, p); emit(); };
export function useUI() { const [, f] = useReducer(x => x + 1, 0); useEffect(() => { subs.add(f); return () => subs.delete(f); }, []); return ui; }

/** 玩家在看东西：任何列表、详情、弹窗开着，时间都停；关掉就按原来的速度继续（ui.speed 从头到尾没动过）。 */
export const thinking = () => !!(G.S && (G.S.event || G.S.over || ui.staff || ui.modal || ui.tab || ui.coach));
export const paused = () => !G.S || ui.speed === 0 || ui.screen !== 'game' || ui.ipo > 0 || thinking();
export const SPEEDS = [0, 0.5, 1, 2]; // 每秒几天：暂停、1×、2×、4×
/** 按速度键：列表开着时按任何一档，就是「看完了，继续」，先收起列表。选的档位会记住。 */
export function setSpeed(v) {
  if (v) { ui.last = v; disk.set('speed', v); if ((ui.tab || ui.staff) && !ui.coach && !ui.modal && !G.S.event) close(); }
  set({ speed: v });
}
export const flipSpeed = () => setSpeed(ui.speed && !(ui.tab || ui.staff) ? 0 : ui.speed || ui.last);

/** 玩家动作统一入口：执行、发声、存盘、刷新 */
export function act(fn, sound = 'tap') { const r = fn(G.S); play(r !== false && r !== null ? sound : 'bad'); touch(); return r; }
export function touch() { ui.rev++; if (G.S) G.S.rev = ui.rev; save(); emit(); }

/* ---------- 存档：三个位置，新开公司不会盖掉旧的 ---------- */
export const SLOTS = [0, 1, 2];
export const valid = S => !!(S && S.v >= 1 && S.v <= C.VERSION && Array.isArray(S.staff) && S.staff.length && Number.isFinite(S.cash));
export function save() { if (G.S && ui.screen === 'game') ui.noDisk = !disk.set('s' + ui.slot, G.S); }
export function checkpoint() { const k = 'ck' + ui.slot, a = disk.get(k) || []; a.push(G.S); while (a.length > 3) a.shift(); disk.set(k, JSON.parse(JSON.stringify(a))); }
export const checkpoints = () => disk.get('ck' + ui.slot) || [];
export function slots() {
  const old = disk.get('auto'); // v1 只有一个存档位，搬进第一个空位
  if (old) { const i = SLOTS.find(i => !valid(disk.get('s' + i))); if (i != null && valid(old)) { disk.set('s' + i, old); const ck = disk.get('ck'); if (ck) disk.set('ck' + i, ck); } if (i != null || !valid(old)) { disk.del('auto'); disk.del('ck'); } }
  return SLOTS.map(i => { const S = disk.get('s' + i); return valid(S) ? S : null; });
}
export const freeSlot = () => { const a = slots(); const i = a.findIndex(x => !x); return i < 0 ? null : i; };
export function wipe(i) { disk.del('s' + i); disk.del('ck' + i); }
export const exportCode = () => pack(G.S);
/** 读存档码。旧版的会升级；读不懂就抛错，说明原因。 */
export function importCode(t) {
  let S; try { S = unpack(t); } catch { throw new Error('这段存档码读不出来，检查有没有漏字'); }
  if (S && S.v > C.VERSION) throw new Error('这是更新版本的存档，先刷新页面再载入');
  if (!valid(S)) throw new Error('这不是《敲钟之前》的存档码'); return S;
}

/** 列表打开期间顺序不变：第一次打开时记下顺序，关掉才忘 */
const orderMemo = {};
export function frozen(key, list) {
  const m = orderMemo[key]; if (!m) { orderMemo[key] = list.map(x => x.id); return list; }
  const by = new Map(list.map(x => [x.id, x])), out = m.map(id => by.get(id)).filter(Boolean), had = new Set(m);
  for (const x of list) if (!had.has(x.id)) { out.push(x); m.push(x.id); } return out;
}
const thaw = () => { for (const k in orderMemo) delete orderMemo[k]; if (G.S) C.sweep(G.S); };

export function go(where, extra, want) {
  // 所有「去做」按钮、提示条、消息条都走这里
  play('tap');
  switch (where) {
    case 'orders': set({ tab: 'orders', page: null, staff: null }); break;
    case 'doing': set({ tab: 'orders', page: { doing: true }, staff: null }); break;
    case 'team': case 'products': case 'office': case 'company': set({ tab: where, page: null, staff: null }); break;
    case 'hire': set({ tab: 'team', page: { hire: true, want: extra }, staff: null }); break;
    case 'patent': set({ tab: 'products', page: { patent: true }, staff: null }); break;
    case 'person': set({ tab: 'team', page: { person: extra, want }, staff: null }); if (G.scene) G.scene.focus = extra; break;
    case 'gear': set({ tab: 'office', page: { gear: extra }, staff: null }); break;
    case 'project': openTeam(extra); break;
    case 'fund': case 'ipo': case 'gate': set({ modal: where }); break;
  }
}
export function close() { if (G.scene) { G.scene.focus = null; G.scene.selected.clear(); } thaw(); set({ tab: null, page: null, staff: null }); }
/** 人手不够时不预选，免得默认签下一个迟到方案 */
const seed = r => ({ ids: r.ok ? r.ids : [], short: !r.ok });
export function openOrder(id) { const S = G.S, o = S.orders.find(x => x.id === id); if (!o || o.gone) return; const r = C.recommend(S, o); play('tap'); set({ staff: { kind: 'order', id, sprint: false, ...seed(r) } }); }
export function openTeam(pid) { const P = G.S.projects.find(x => x.id === pid); if (!P) return; play('tap'); set({ staff: { kind: 'project', id: pid, ids: P.team.slice(), sprint: P.sprint } }); }
export function openProduct(track, product = null) { const S = G.S, job = C.productJob(S, track, product), r = C.recommend(S, job); play('tap'); set({ staff: { kind: 'product', job, sprint: false, ...seed(r) } }); }
