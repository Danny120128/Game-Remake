import { useEffect, useReducer } from 'preact/hooks';
import * as C from '../sim/core.js';
import { store, pack, unpack } from '../../../../shared/save.js';
import { play } from '../../../../shared/sound.js';

export const disk = store('before-the-bell');
export const G = { S: null, scene: null };
export const ui = { screen: 'title', tab: null, page: null, staff: null, modal: null, speed: 1, toasts: [], hover: null, ipo: 0, sound: disk.get('sound') ?? true, calm: disk.get('calm') ?? false };
const wideQ = matchMedia('(min-width:900px),(min-width:620px) and (max-height:520px)');
export const narrow = () => !wideQ.matches; // 和 style.css 里的分界一致
export const short = () => window.innerHeight <= 520;
const subs = new Set();
export const emit = () => subs.forEach(f => f());
export const set = p => { Object.assign(ui, p); emit(); };
export function useUI() { const [, f] = useReducer(x => x + 1, 0); useEffect(() => { subs.add(f); return () => subs.delete(f); }, []); return ui; }

export const paused = () => !G.S || ui.speed === 0 || !!G.S.event || !!G.S.over || !!ui.staff || !!ui.modal || ui.ipo > 0 || ui.screen !== 'game';
export const thinking = () => !!(G.S && (G.S.event || ui.staff || ui.modal));

/** 玩家动作统一入口：执行、发声、存盘、刷新 */
export function act(fn, sound = 'tap') { const r = fn(G.S); if (r !== false && r !== null) play(sound); else play('bad'); save(); emit(); return r; }
export function save() { if (G.S && ui.screen === 'game') disk.set('auto', G.S); }
export function checkpoint() { const a = disk.get('ck') || []; a.push(G.S); while (a.length > 3) a.shift(); disk.set('ck', JSON.parse(JSON.stringify(a))); }
export const valid = S => !!(S && S.v === C.VERSION && Array.isArray(S.staff) && S.staff.length && Number.isFinite(S.cash));
export const exportCode = () => pack(G.S);
export const importCode = t => { const S = unpack(t); if (!valid(S)) throw new Error('bad'); return S; };

export function go(where, extra, want) {
  // 所有「去做」按钮、提示条、消息条都走这里
  play('tap');
  switch (where) {
    case 'orders': case 'team': case 'products': case 'office': case 'company': set({ tab: where, page: null, staff: null }); break;
    case 'hire': set({ tab: 'team', page: { hire: true }, staff: null }); break;
    case 'person': set({ tab: 'team', page: { person: extra, want }, staff: null }); if (G.scene) G.scene.focus = extra; break;
    case 'gear': set({ tab: 'office', page: { gear: extra }, staff: null }); break;
    case 'project': openTeam(extra); break;
    case 'fund': set({ modal: 'fund' }); break;
    case 'ipo': set({ modal: 'ipo' }); break;
  }
}
export function close() { if (G.scene) { G.scene.focus = null; G.scene.selected.clear(); } set({ tab: null, page: null, staff: null }); }
export function openOrder(id) { const S = G.S, o = S.orders.find(x => x.id === id); if (!o) return; const r = C.recommend(S, o); play('tap'); set({ staff: { kind: 'order', id, ids: r.ids, sprint: false, rec: r.ids.slice() } }); }
export function openTeam(pid) { const P = G.S.projects.find(x => x.id === pid); if (!P) return; play('tap'); set({ staff: { kind: 'project', id: pid, ids: P.team.slice(), sprint: P.sprint, rec: null } }); }
export function openProduct(track, product = null) { const S = G.S, job = C.productJob(S, track, product), r = C.recommend(S, job); play('tap'); set({ staff: { kind: 'product', job, ids: r.ids, sprint: false, rec: r.ids.slice() } }); }
