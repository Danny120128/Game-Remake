// 机器人玩家：按固定策略做决定。
import * as C from '../src/sim/core.js';
import * as D from '../src/sim/data.js';
import { choose, eventView } from '../src/sim/director.js';
export const decide = (S, lazy) => { const v = eventView(S), ok = v.options.map((o, i) => [o, i]).filter(([o]) => !o.off); choose(S, lazy ? ok[ok.length - 1][1] : ok[0][1]); return v.id; };
export function act(S, style, spend, promised, st) {
  if (C.stageReady(S)) { if (S.stage === 3) { C.goPublic(S); return; } C.advance(S, style === 'bold' ? 1 : 0); }
  const free = () => S.staff.filter(p => !C.projectOf(S, p.id) && !(p.away > 0));
  const fixed = C.monthly(S).fixed;
  // 产品优先
  if (S.stage >= 1 && S.products.length + S.projects.filter(p => p.kind === 'product').length < C.productSlots(S) && free().length >= 2 && S.cash > fixed * 2.2) {
    const t = D.TRACK_KEYS.filter(k => !S.products.some(p => p.track === k)).sort((a, b) => S.tracks[b].heat - S.tracks[a].heat)[0];
    const j = C.productJob(S, t), r = C.recommend(S, j); if (r.days < 80) C.startProduct(S, j, r.ids);
  }
  for (const p of S.products) if (p.fresh < 0.62 && !S.projects.some(x => x.product === p.id) && free().length >= 2 && S.cash > fixed) { const j = C.productJob(S, p.track, p), r = C.recommend(S, j); if (r.days < 70) C.startProduct(S, j, r.ids); }
  while (free().length && S.projects.length < C.parallel(S)) {
    let best = null; for (const o of S.orders) { const r = C.recommend(S, o); if (r.days <= o.days * (style === 'lazy' ? 1.2 : 1)) { const v = o.pay * C.payMul(r.q) / r.days; if (!best || v > best.v) best = { o, r, v }; } }
    if (!best) break;
    const f = C.forecast(S, best.o, best.r.ids); const P = C.signOrder(S, best.o.id, best.r.ids); if (!P) break; promised[P.id] = { f: f.days, start: S.day };
  }
  if (style !== 'lazy') C.raiseAll(S);
  if (style !== 'lazy' && S.cash > fixed * 2) { if (S.stage >= 1 && S.perk < Math.min(3, S.stage)) C.setPerk(S, S.perk + 1); if (C.avgMood(S) < 62 && !C.partyReady(S)) C.party(S); }
  for (const k of D.GEAR_KEYS) { const L = D.GEAR[k].levels[S.gear[k] + 1]; if (L && S.cash > L.up / spend + fixed) C.upgradeGear(S, k); }
  if (D.OFFICES[S.office + 1] && C.seatsFree(S) === 0 && S.cash * spend > D.OFFICES[S.office + 1].move + fixed * 0.5) C.moveOffice(S);
  if (C.seatsFree(S) > 0 && (style === 'reckless' || S.cash > fixed * (style === 'bold' ? 2 : 3.2) + 40000 && free().length <= 1)) {
    const n = {}; D.ROLE_KEYS.forEach(r => n[r] = S.staff.filter(p => p.role === r).length);
    const want = { dev: 0.42, algo: 0.25, design: 0.22, biz: 0.11 };
    const role = D.ROLE_KEYS.slice().sort((a, b) => n[a] / want[a] - n[b] / want[b])[0];
    const c = S.candidates.filter(c => c.role === role).sort((a, b) => b.skill - a.skill)[0];
    if (c) C.hire(S, c.id); else C.hunt(S, role);
  }
}

/** 跑到某个条件成立为止，返回当时的局面 */
export function until(test, { seed = 4242, style = 'steady', founder = 'dev', max = 2000, company = '云上小狗', me = '阿北' } = {}) {
  const S = C.newGame({ seed, founder, company, me }), st = {};
  while (!test(S) && S.day < max && !S.over && S.stage < 4) { if (S.event) decide(S); C.tick(S, 0.1); if (Math.floor(S.day * 10) % 20 === 0) act(S, style, 0.55, {}, st); }
  return S;
}
