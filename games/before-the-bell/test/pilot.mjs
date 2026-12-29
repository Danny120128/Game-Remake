// 机器人玩家：按固定策略做决定。只用玩家也能做的动作。
import * as C from '../src/sim/core.js';
import * as D from '../src/sim/data.js';
import { choose, eventView } from '../src/sim/director.js';
export const decide = (S, lazy) => { const v = eventView(S), ok = v.options.map((o, i) => [o, i]).filter(([o]) => !o.off); choose(S, lazy ? ok[ok.length - 1][1] : ok[0][1]); return v.id; };
/** 五种打法：稳健、激进扩张、保守攒钱、懒散、不顾现金；再加一种只跟提示走的新手 */
export const STYLES = {
  steady: { spend: 0.55, reserve: 3.2, hire: 2.6, inv: 0 },
  bold: { spend: 0.75, reserve: 2, hire: 1.8, inv: 1 },
  safe: { spend: 0.35, reserve: 5, hire: 4, inv: 0 },
  lazy: { spend: 0.55, reserve: 3.2, hire: 3, inv: 0, lazy: true },
  reckless: { spend: 0.8, reserve: 0.6, hire: 0.9, inv: 1 },
  hint: { inv: 0, hint: true }, // 自己不拿主意，只点提示条
};
/** 照提示条做一步，返回局面有没有变。变不了的就收起，和玩家点叉一样 */
export function follow(S) {
  const n = C.nextStep(S), up = k => D.GEAR[k] && D.GEAR[k].levels[S.gear[k] + 1]; if (!n || (n.tone === 'calm' && !(n.act === 'gear' && S.cash * 0.55 > up(n.gear).up))) return false;
  const sig = () => JSON.stringify([S.cash, S.projects.map(x => x.team), S.staff.length, S.stage, S.step, S.candidates.map(x => x.id), S.staff.map(x => [x.pay, x.away])]), was = sig(), crew = P => [...C.freeStaff(S), ...P.team.map(i => C.person(S, i))].filter(p => !(p.away > 0));
  ({ fund: () => C.advance(S, 0), gate: () => C.passGate(S, 0), ipo: () => C.goPublic(S), team: () => C.raiseAll(S), company: () => 0, patent: () => C.filePatent(S),
    orders: () => { const o = C.openOrders(S).filter(o => C.fitOf(S, o).ok).map(o => ({ o, r: C.fitOf(S, o) })).sort((a, b) => b.o.pay / b.r.days - a.o.pay / a.r.days)[0]; if (o) C.signOrder(S, o.o.id, o.r.ids); },
    products: () => { const p = n.id === 'old' && S.products.find(p => p.fresh < 0.62 && !S.projects.some(x => x.product === p.id)), t = p ? p.track : D.TRACK_KEYS.filter(t => !S.products.some(p => p.track === t)).sort((a, b) => S.tracks[b].heat - S.tracks[a].heat)[0], j = C.productJob(S, t, p || undefined); C.startProduct(S, j, C.recommend(S, j).ids); },
    hire: () => { const r = C.shortRole(S), c = C.openCands(S).find(c => c.role === r); if (c) C.hire(S, c.id); else C.hunt(S, r); },
    gear: () => n.gear === 'perk' ? C.setPerk(S, S.perk + 1) : n.gear === 'party' ? C.party(S) : n.gear === 'move' ? C.moveOffice(S) : C.upgradeGear(S, n.gear),
    project: () => { const P = S.projects.find(p => p.id === n.project); C.setTeam(S, P.id, C.recommend(S, P, { pool: crew(P), limit: P.due ? Math.max(1, (P.due - S.day) * 0.85) : null }).ids); },
    person: () => { const p = C.person(S, n.person), w = n.want || C.bestFix(S, p); w === 'train' ? C.train(S, p.id) : w === 'raise' ? C.raise(S, p.id) : C.giveBreak(S, p.id); } })[n.act]();
  const ok = sig() !== was; if (!ok) C.snooze(S, n.id); return ok;
}
export function act(S, style, spend, promised, st) {
  if (STYLES[style].hint) { C.sweep(S); for (let i = 0; i < 8 && !S.event && S.stage < 4 && follow(S); i++) st.sign != null && st.sign++; return; }
  const Y = STYLES[style], fixed = C.monthly(S).fixed, free = () => C.freeStaff(S).filter(p => !p.rest); C.sweep(S);
  if (C.stageReady(S)) { if (C.atGate(S)) C.passGate(S, 0); else if (S.stage === 3) { C.goPublic(S); return; } else C.advance(S, Y.inv); }
  const making = S.projects.filter(p => p.kind === 'product').length;
  if (S.stage >= 1 && S.products.length + making < C.productSlots(S) && free().length >= 2 && S.cash > fixed * 2.2) {
    const t = D.TRACK_KEYS.filter(k => !S.products.some(p => p.track === k)).sort((a, b) => S.tracks[b].heat - S.tracks[a].heat)[0];
    const j = C.productJob(S, t), r = C.recommend(S, j); if (r.days < 80) C.startProduct(S, j, r.ids);
  }
  for (const p of S.products) if (p.fresh < 0.62 && !S.projects.some(x => x.product === p.id) && free().length >= 2 && S.cash > fixed) { const j = C.productJob(S, p.track, p), r = C.recommend(S, j); if (r.days < 70) C.startProduct(S, j, r.ids); }
  if (!Y.lazy) for (const p of S.products) if (!C.adOn(S, p) && S.cash > fixed * 5 + C.adCost(S, p)) { const a = C.adPlan(S, p); if (a.gain > a.cost) C.startAd(S, p.id); }
  while (free().length && S.projects.length < C.parallel(S)) {
    let best = null; for (const o of C.openOrders(S)) { const r = C.recommend(S, o, { pool: free() }); if (r.days <= o.days * (Y.lazy ? 1.2 : 1)) { const v = o.pay * C.payMul(r.q) / r.days; if (!best || v > best.v) best = { o, r, v }; } }
    if (!best) break;
    const P = C.signOrder(S, best.o.id, best.r.ids); if (!P) break; promised[P.id] = { f: best.r.days, start: S.day }; if (st.sign != null) st.sign++;
  }
  if (!Y.lazy) { C.raiseAll(S); if (S.cash > fixed * 2) { if (S.stage >= 1 && S.perk < Math.min(3, S.stage)) C.setPerk(S, S.perk + 1); if (C.avgMood(S) < 62 && !C.partyReady(S)) C.party(S); } }
  if (!Y.lazy && C.goals(S).some(g => g.k === 'patent' && !g.ok) && S.cash > C.filingCost(S) + fixed * Y.reserve) C.filePatent(S);
  for (const k of D.GEAR_KEYS) { const L = D.GEAR[k].levels[S.gear[k] + 1]; if (L && S.cash > L.up / Y.spend + fixed && (k !== 'server' || C.users(S) > C.serverCap(S) * 0.6)) C.upgradeGear(S, k); }
  if (D.OFFICES[S.office + 1] && C.seatsFree(S) === 0 && S.cash * Y.spend > D.OFFICES[S.office + 1].move + fixed * 0.5) C.moveOffice(S);
  const lackHeads = C.goals(S).some(g => g.k === 'heads' && !g.ok) && S.cash > fixed * Math.min(2.2, Y.hire); // 目标写着缺人，谁都会去招
  if (C.seatsFree(S) > 0 && (lackHeads || S.cash > fixed * Y.hire + 40000 && free().length <= 2)) {
    const n = {}; D.ROLE_KEYS.forEach(r => n[r] = S.staff.filter(p => p.role === r).length);
    const want = { dev: 0.42, algo: 0.25, design: 0.22, biz: 0.11 };
    const role = D.ROLE_KEYS.slice().sort((a, b) => n[a] / want[a] - n[b] / want[b])[0];
    const c = C.openCands(S).filter(c => c.role === role).sort((a, b) => b.skill - a.skill)[0];
    if (c) C.hire(S, c.id); else C.hunt(S, role);
  }
}
/** 跑到某个条件成立为止，返回当时的局面 */
export function until(test, { seed = 4242, style = 'steady', founder = 'dev', max = 2400, company = '云上小狗', me = '阿北' } = {}) {
  const S = C.newGame({ seed, founder, company, me }), st = {};
  while (!test(S) && S.day < max && !S.over && S.stage < 4) { if (S.event) decide(S); C.tick(S, 0.1); if (Math.floor(S.day * 10) % 20 === 0) act(S, style, 0.55, {}, st); }
  return S;
}
