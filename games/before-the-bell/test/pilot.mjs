// 机器人玩家：按固定策略做决定。只用玩家也能做的动作。
import * as C from '../src/sim/core.js';
import * as A from '../src/sim/advice.js';
import * as D from '../src/sim/data.js';
import { choose, eventView } from '../src/sim/director.js';
export const decide = (S, lazy) => { const v = eventView(S), ok = v.options.map((o, i) => [o, i]).filter(([o]) => !o.off); choose(S, lazy ? ok[ok.length - 1][1] : ok[0][1]); return v.id; };
/** 五种会玩的打法：稳健、激进扩张、保守攒钱、懒散、不顾现金；再加两种不熟的：看提示和目标走、完全的新手 */
export const STYLES = {
  steady: { spend: 0.55, reserve: 3.2, hire: 2.6, inv: 0 },
  bold: { spend: 0.75, reserve: 2, hire: 1.8, inv: 1 },
  safe: { spend: 0.35, reserve: 5, hire: 4, inv: 0 },
  lazy: { spend: 0.55, reserve: 3.2, hire: 3, inv: 0, lazy: true },
  reckless: { spend: 0.8, reserve: 0.6, hire: 0.9, inv: 1 },
  hint: { inv: 0, hint: true }, // 做提示说的事；没提示时看一眼目标列表缺什么
  novice: { inv: 0, novice: true }, // 一次只接一单、招人晚、不看提示、不调薪不发福利、挑报价最高的单
};
const freeNow = S => C.freeStaff(S).filter(p => !p.rest);
const signBest = (S, rank = x => x.o.pay / x.r.days) => { const o = C.openOrders(S).map(o => ({ o, r: C.fitOf(S, o) })).filter(x => x.r.ok).sort((a, b) => rank(b) - rank(a))[0]; return !!(o && C.signOrder(S, o.o.id, o.r.ids)); };
const newProduct = S => { const t = D.TRACK_KEYS.filter(t => !S.products.some(p => p.track === t)).map(t => { const j = C.productJob(S, t); return { j, r: C.recommend(S, j) }; }).filter(x => x.r.ids.length && x.r.days <= 90).sort((a, b) => S.tracks[b.j.track].heat - S.tracks[a.j.track].heat)[0]; return !!(t && C.startProduct(S, t.j, t.r.ids)); };
const hireOne = (S, role) => { const c = C.openCands(S).filter(c => !role || c.role === role).sort((a, b) => b.skill / b.pay - a.skill / a.pay)[0]; if (!C.seatsFree(S)) return false; return c ? C.hire(S, c.id) : role ? C.hunt(S, role) : false; };
const scarce = S => D.ROLE_KEYS.slice().sort((a, b) => S.staff.filter(p => p.role === a).length / { dev: 0.42, algo: 0.25, design: 0.22, biz: 0.11 }[a] - S.staff.filter(p => p.role === b).length / { dev: 0.42, algo: 0.25, design: 0.22, biz: 0.11 }[b])[0];
/** 照提示条做一步，返回做成没有。做不成就收起，和玩家点叉一样 */
export function follow(S) {
  const n = A.nextStep(S); if (!n) return false; const crew = P => [...C.freeStaff(S), ...P.team.map(i => C.person(S, i))].filter(p => !(p.away > 0));
  const ok = ({ fund: () => C.advance(S, 0), gate: () => C.passGate(S, 0), ipo: () => C.goPublic(S), team: () => C.raiseAll(S), company: () => false, orders: () => !saving(S) && signBest(S), lab: () => newProduct(S),
    crisis: () => (S.stage < 3 && C.stageReady(S) ? C.advance(S, 0) : S.projects.length < C.parallel(S) && signBest(S)),
    order: () => { const o = S.orders.find(o => o.id === n.order), w = C.whyOf(S, o); return w.kind === 'hire' && hireOne(S, w.role); },
    products: () => { const p = S.products.find(p => p.fresh < 0.62 && !S.projects.some(x => x.product === p.id)); if (!p) return false; const j = C.productJob(S, p.track, p); return !!C.startProduct(S, j, C.recommend(S, j).ids); },
    gear: () => C.upgradeGear(S, n.gear),
    project: () => { const P = S.projects.find(p => p.id === n.project), ids = C.recommend(S, P, { pool: crew(P), limit: P.due ? Math.max(1, (P.due - S.day) * 0.85) : null }).ids, was = P.team.join(); C.setTeam(S, P.id, ids); if (P.due && S.day + C.forecast(S, P, P.team, false).days > P.due) P.sprint = true; return P.team.join() !== was || P.sprint; },
    person: () => { const p = C.person(S, n.person); return A.bestFix(S, p) === 'raise' ? C.raise(S, p.id) : C.giveBreak(S, p.id); } })[n.act]();
  if (!ok && n.tone === 'tip') A.snooze(S, n.id); return !!ok;
}
/** 看目标列表：差什么就去那一页做一件 */
function chase(S) {
  const g = C.goals(S).filter(g => !g.ok), has = k => g.some(x => x.k === k), fixed = C.monthly(S).fixed, rich = m => S.cash > fixed * m;
  if (C.seatsFree(S) > 0 && (has('heads') ? rich(1.8) : rich(3) && freeNow(S).length <= 1)) return hireOne(S, scarce(S));
  if (!C.seatsFree(S) && D.OFFICES[S.office + 1] && S.stage >= D.OFFICES[S.office + 1].stage && S.cash > D.OFFICES[S.office + 1].move * 1.6 + fixed) return C.moveOffice(S);
  const old = S.products.find(p => p.fresh < 0.6 && !S.projects.some(x => x.product === p.id)); // 产品页上写着版本旧了
  if (old && freeNow(S).length && S.projects.length < C.parallel(S)) { const j = C.productJob(S, old.track, old), r = C.recommend(S, j); if (r.ids.length && r.days <= 90 && C.startProduct(S, j, r.ids)) return true; }
  if (S.products.length && C.users(S) > C.serverCap(S) * 0.92 && C.upgradeGear(S, 'server')) return true;
  if ((has('prod') || has('share') || has('users')) && S.products.length + S.projects.filter(p => p.kind === 'product').length < C.productSlots(S) && rich(1.6) && S.projects.length < C.parallel(S)) return newProduct(S);
  if (has('patent') && !C.filingWait(S) && S.cash > C.filingCost(S) + fixed * 2) return C.filePatent(S);
  if (has('users') || has('share')) for (const p of S.products) { const a = C.adPlan(S, p); if (!C.adOn(S, p) && a.gain > a.cost && S.cash > a.cost + fixed * 3) return C.startAd(S, p.id); }
  if (has('senior') && rich(4)) { const p = S.staff.filter(p => D.levelOf(p.skill) < 4 && !p.away && !C.projectOf(S, p.id)).sort((a, b) => b.skill - a.skill)[0]; if (p) return C.train(S, p.id); }
  if (rich(6)) for (const k of D.GEAR_KEYS) { const L = !C.gearLock(S, k) && D.GEAR[k].levels[S.gear[k] + 1]; if (L && S.cash > L.up * 2.5 + fixed * 3) return C.upgradeGear(S, k); }
  if (has('mood')) return S.perk < 3 ? C.setPerk(S, S.perk + 1) : C.party(S);
  return false;
}
/** 目标写着要做产品、人又都占着时，先不接新单，等人空出来 */
const saving = S => C.goals(S).some(g => g.k === 'prod' && !g.ok) && !S.projects.some(p => p.kind === 'product') && S.cash > C.monthly(S).fixed * 1.6;
/** 新手：看到什么做什么，动作慢半拍 */
function novice(S) {
  if (C.stageReady(S) && S.day - (S._ready ||= S.day) > 10) { S._ready = 0; if (C.atGate(S)) C.passGate(S, 1); else if (S.stage === 3) { C.goPublic(S); return; } else C.advance(S, 0); }
  if (!saving(S) && S.projects.length < 1 + S.stage && S.projects.length < C.parallel(S) && !signBest(S, x => x.o.pay) && !S.projects.length) { // 没有做得完的就硬接最便宜的一张
    const o = C.openOrders(S).sort((a, b) => a.pay - b.pay)[0], ids = freeNow(S).map(p => p.id); if (o && ids.length && Number.isFinite(C.forecast(S, o, ids).days)) C.signOrder(S, o.id, ids);
  }
  if (S.day > 60) chase(S);
}
export function act(S, style, spend, promised, st) {
  if (STYLES[style].hint) { C.sweep(S); for (let i = 0; i < 8 && !S.event && S.stage < 4 && follow(S); i++) st.sign != null && st.sign++; if (S.stage < 4) chase(S); return; }
  if (STYLES[style].novice) { C.sweep(S); novice(S); return; }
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
