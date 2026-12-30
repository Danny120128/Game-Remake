import { useEffect, useReducer } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as A from '../sim/advice.js';
import * as K from '../sim/skip.js';
import { store, pack, unpack } from '../../../../shared/save.js';
import { play } from '../../../../shared/sound.js';

export const disk = store('before-the-bell-v3');
const old = store('before-the-bell'); // v2 和更早的存档。这里只读，从不写，v2 页面以后照样能打开
const pref = (k, d) => disk.get(k) ?? old.get(k) ?? d;
export const G = { S: null, scene: null };
// rev：玩家每做一件事就加一。提示和预测靠它知道「局面被玩家改过了」，不用等时间走动。
export const ui = {
  screen: 'title', slot: 0, tab: null, page: null, staff: null, modal: null, coach: 0, speed: 0, last: pref('speed', 1), rev: 0, toasts: [], hover: null, ipo: 0,
  skip: null, peek: false, trail: [], errand: null, card: null, fly: [], from: 0, sound: pref('sound', true), calm: pref('calm', false), riskOnly: disk.get('riskOnly') ?? false, noDisk: false,
};
const wideQ = matchMedia('(min-width:900px),(min-width:620px) and (max-height:520px)');
export const narrow = () => !wideQ.matches; // 和 style.css 里的分界一致
export const short = () => window.innerHeight <= 520;
const subs = new Set();
export const emit = () => subs.forEach(f => f());
export const set = p => { Object.assign(ui, p); emit(); };
export function useUI() { const [, f] = useReducer(x => x + 1, 0); useEffect(() => { subs.add(f); return () => subs.delete(f); }, []); return ui; }

/* ---------- 时间：只有一套说法 ----------
   走着 / 查看中暂停（收起面板就继续）/ 已暂停（玩家按的，收起面板也不动）/ 等你决定 / 快进中 */
export const skipping = () => !!(ui.skip && ui.skip.state === 'run');
export const looking = () => !!(ui.staff || ui.modal || ui.tab);
export const clock = () => !G.S ? 'run' : skipping() ? 'skip' : G.S.event || G.S.over ? 'ask' : ui.speed === 0 ? 'off' : looking() ? 'look' : 'run';
export const CLOCK = { run: '', look: '查看中暂停', off: '已暂停', ask: '等你决定', skip: '快进中' };
export const paused = () => !G.S || ui.screen !== 'game' || ui.ipo > 0 || clock() !== 'run';
export const SPEEDS = [0, 0.5, 1, 2]; // 每秒几天：暂停、1×、2×、4×
/** 按速度键。列表开着时按任何一档，就是「看完了，继续」，先收起列表；派人派到一半时只换档，不收面板，免得丢掉安排。 */
export function setSpeed(v) {
  if (waiting()) return;
  if (skipping()) { stopSkip(); if (!v) return; }
  if (v) { dropSkip(); ui.last = v; disk.set('speed', v); if (ui.staff) { ui.speed = v; flash('安排好或收起面板后，时间就接着走'); return; } if (ui.tab && !ui.modal && !G.S.event) close(); }
  set({ speed: v });
}
export const flipSpeed = () => setSpeed(ui.speed && !ui.tab ? 0 : ui.speed || ui.last);
/** 明确的「继续」：收起面板，时间按上次的速度走 */
export const carryOn = () => { if (waiting()) return; play('tap'); dropSkip(); ui.speed = ui.last; close(); };

/** 玩家动作统一入口：执行、发声、存盘、刷新 */
/** 有事等玩家决定时可以先看公司（peek），但不能做别的事绕过去。answer 是选择本身 */
export function waiting() { if (!(G.S && G.S.event && ui.peek)) return false; play('bad'); flash('先决定眼前这件事，再做别的'); return true; }
export function answer(fn, sound) { ui.peek = false; return act(fn, sound); }
export function act(fn, sound = 'tap') { if (skipping() || waiting()) return false; const r = fn(G.S); play(r !== false && r !== null ? sound : 'bad'); touch(); return r; }
export function touch() { ui.rev++; if (G.S) G.S.rev = ui.rev; save(); emit(); }
export function flash(text) { ui.toasts = [...ui.toasts.filter(t => t.type !== 'info'), { id: `f${performance.now()}`, type: 'info', text, until: performance.now() + 3200 }]; emit(); }

/* ---------- 快进到项目完成 ---------- */
export function startSkip(pid) {
  if (skipping() || waiting()) return; const run = K.begin(G.S, pid); if (!run) return; play('sign'); wrapCoach(); // 连点只算一次
  set({ skip: run, card: null, toasts: [] });
}
export function resumeSkip() { if (waiting()) return; if (K.resume(G.S, ui.skip)) { play('sign'); set({ card: null, toasts: [], modal: null, staff: null }); } else emit(); }
export function stopSkip() { if (!skipping()) return; K.halt(ui.skip); endSkip(); }
/** 停下来：暂停、存盘。原来的倍速留在 ui.last，按「继续」还是那个速度 */
export function endSkip() { ui.speed = 0; ui.rev++; if (G.S) G.S.rev = ui.rev; save(); emit(); }
export const dropSkip = () => { if (!skipping()) set({ skip: null }); };

/* ---------- 存档：三个位置，新开公司不会盖掉旧的 ---------- */
export const SLOTS = [0, 1, 2];
export const valid = S => !!(S && S.v >= 1 && S.v <= C.VERSION && Array.isArray(S.staff) && S.staff.length && Number.isFinite(S.cash));
export function save() { if (G.S && ui.screen === 'game') ui.noDisk = !disk.set('s' + ui.slot, G.S); }
export function checkpoint(why) { disk.set('ck' + ui.slot, C.keepPoints(checkpoints(), G.S, why)); }
export const checkpoints = () => disk.get('ck' + ui.slot) || [];
export const slots = () => SLOTS.map(i => { const S = disk.get('s' + i); return valid(S) ? S : null; });
/** 旧版页面留下的存档，还没带过来的那些。选中时复制一份，原来的不动。 */
export function oldSaves() {
  const mine = new Set(slots().filter(Boolean).map(S => S.gid + S.company));
  return [...SLOTS.map(i => ['s' + i, 'ck' + i]), ['auto', 'ck']].map(([k, ck]) => ({ k, S: old.get(k), ck: old.get(ck) })).filter(x => valid(x.S) && x.S.v < C.VERSION && !mine.has(x.S.gid + x.S.company));
}
export const freeSlot = () => { const i = slots().findIndex(x => !x); return i < 0 ? null : i; };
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
/** 换了排序方式：忘掉旧顺序，重新排一次 */
export const reorder = key => { delete orderMemo[key]; };
const thaw = () => { for (const k in orderMemo) delete orderMemo[k]; if (G.S) C.sweep(G.S); };

/* ---------- 去哪里 ---------- */
let calls = 0; // 同一页已经开着时，再点一次警告也要滚回清算卡
const VIEW = {
  orders: () => ({ tab: 'orders', page: null }), doing: x => ({ tab: 'orders', page: { doing: true, at: x } }),
  team: () => ({ tab: 'team', page: null }), hire: x => ({ tab: 'team', page: { hire: true, role: x || null } }), perks: x => ({ tab: 'team', page: { perks: true, at: x } }), senior: () => ({ tab: 'team', page: { senior: true } }),
  person: (x, want) => ({ tab: 'team', page: { person: x, want } }),
  products: () => ({ tab: 'products', page: null }), live: () => ({ tab: 'products', page: { live: true } }), lab: () => ({ tab: 'products', page: { lab: true } }), patent: () => ({ tab: 'products', page: { lab: true, patent: true } }),
  office: () => ({ tab: 'office', page: null }), gear: x => x === 'perk' || x === 'party' ? VIEW.perks(x) : { tab: 'office', page: { gear: x } },
  company: () => ({ tab: 'company', page: null }), crisis: () => ({ tab: 'company', page: { open: 'crisis', n: ++calls } }), money: () => ({ tab: 'company', page: { open: 'money' } }), profit: () => ({ tab: 'company', page: { open: 'profit' } }), rev: () => ({ tab: 'company', page: { open: 'rev' } }), log: () => ({ tab: 'company', page: { open: 'log' } }),
};
/** 所有「去做」按钮、提示、消息都走这里 */
export function go(where, extra, want) {
  if (skipping()) return; play('tap'); keepDraft(); if (ui.coach === 2) wrapCoach(); if (ui.skip && ui.skip.state === 'end') ui.skip = null;
  if (where === 'project') return openTeam(extra); if (where === 'order') { set({ ...VIEW.orders(), trail: [] }); return openOrder(extra); }
  if (['fund', 'gate', 'ipo'].includes(where) && waiting()) return;
  if (['fund', 'gate', 'ipo', 'guide', 'settings'].includes(where)) return set({ modal: where });
  if (where === 'person' && G.scene) G.scene.focus = extra;
  set({ ...VIEW[where](extra, want), staff: null, trail: [] });
}
/** 从一件事跳去办另一件事，记住来处，面板上会有「回到…」 */
export function jump(label, where, extra, want) { const from = { label, tab: ui.tab, page: ui.page, staff: ui.staff }, trail = [...ui.trail, from].slice(-4); go(where, extra, want); set({ trail }); }
export function back() { const t = ui.trail[ui.trail.length - 1]; if (!t) return; play('tap'); if (G.scene) G.scene.focus = null; const st = t.staff && (t.staff.kind !== 'order' || G.S.orders.some(o => o.id === t.staff.id && !o.gone)) ? { ...t.staff, ids: freeIds(t.staff.ids, t.staff.kind === 'project' ? [t.staff.id] : [], t.staff.lent) } : null; set({ tab: t.tab, page: t.page, staff: st, trail: ui.trail.slice(0, -1) }); }
export function close() { keepDraft(); if (ui.coach === 2) wrapCoach(); if (G.scene) { G.scene.focus = null; G.scene.selected.clear(); } thaw(); set({ tab: null, page: null, staff: null, trail: [] }); }

/* ---------- 派人 ---------- */
/** 改过但还没签的安排先记着，换个页面、收起再打开都还在 */
const drafts = new Map(), keyOf = st => st.kind === 'product' ? `p${st.job.track}${st.job.product || ''}` : st.kind + st.id;
export function keepDraft() { const st = ui.staff; if (st && st.touched) drafts.set(keyOf(st), { ids: st.ids, lent: st.lent || [], sprint: st.sprint, rec: !!st.rec }); }
export const dropDraft = st => drafts.delete(keyOf(st));
export const forget = () => { drafts.clear(); thaw(); };
const freeIds = (ids, own = [], lent = []) => ids.filter(i => { const p = C.person(G.S, i), q = p && C.projectOf(G.S, i); return p && !(p.away > 0) && (!q || own.includes(q.id) || lent.includes(i)); });
/** 人手不够时不预选，免得默认签下一个迟到方案 */
function openStaff(st, r) {
  const d = drafts.get(keyOf(st)), ids = d ? freeIds(d.ids, st.kind === 'project' ? [st.id] : [], d.lent) : null;
  set({ staff: { sprint: false, short: r ? !r.ok : false, ids: r && r.ok ? r.ids : [], ...st, ...(d ? { ids, lent: d.lent, sprint: d.sprint, touched: true, rec: d.rec, kept: true } : {}) } });
}
export function openOrder(id) { const S = G.S, o = S.orders.find(x => x.id === id); if (!o || o.gone || skipping()) return; play('tap'); openStaff({ kind: 'order', id }, C.recommend(S, o)); }
export function openTeam(pid) { const P = G.S.projects.find(x => x.id === pid); if (!P || skipping()) return; play('tap'); openStaff({ kind: 'project', id: pid, ids: P.team.slice(), sprint: P.sprint }); }
export function openProduct(track, product = null) { if (skipping()) return; const S = G.S, job = C.productJob(S, track, product); play('tap'); openStaff({ kind: 'product', job }, C.recommend(S, job)); }

/** 带着一张单去招人：记住是哪张、已经选了谁，招完能回来 */
export function hireFor(st, role) {
  const S = G.S, o = st.kind === 'order' ? S.orders.find(x => x.id === st.id) : st.job, d = drafts.get(keyOf(st)), hand = st.touched && !st.rec ? st : !st.ids && d && !d.rec ? d : null; // hand：玩家自己点过头像选人
  ui.errand = { kind: st.kind, id: st.id, track: o.track, product: o.product || null, title: o.title, role, picked: hand && hand.ids.length ? hand.ids : null, sprint: !!(st.sprint || (d && d.sprint)), knew: S.staff.map(p => p.id) };
  go('hire', role);
}
/** 这趟差事还算不算数 */
export const errandAlive = () => { const e = ui.errand; if (!e) return false; if (e.kind === 'product') return true; const o = G.S.orders.find(x => x.id === e.id); return !!(o && !o.gone); };
export function backToErrand() {
  const e = ui.errand, S = G.S; if (!e) return; if (!errandAlive()) { play('bad'); set({ errand: null, ...VIEW.orders() }); return; }
  const job = e.kind === 'order' ? S.orders.find(x => x.id === e.id) : C.productJob(S, e.track, e.product ? S.products.find(p => p.id === e.product) : null);
  const r = C.comeBack(S, job, { picked: e.picked, knew: e.knew, sprint: e.sprint });
  play('tap'); set({ errand: null, trail: [], ...(e.kind === 'order' ? VIEW.orders() : VIEW.lab()), staff: { kind: e.kind, ...(e.kind === 'order' ? { id: e.id } : { job }), ids: r.ids, sprint: r.mine && e.sprint, short: !C.recommend(S, job).ok, touched: true, rec: !r.mine, came: r } });
}

/* ---------- 引导 ---------- */
export const SEEN = 3;
export const wrapCoach = () => { if (ui.coach) { disk.set('seen', SEEN); ui.coach = 0; } };
export { A, K };
