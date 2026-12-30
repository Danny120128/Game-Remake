// 提示：屏幕上最多一条。先说风险，再说阶段达标，最后才是可选的经营建议；没什么要紧的就安静。
// 规则：
//   1. 只说事实和数字，要不要做由玩家定；
//   2. 没有某个岗位，不等于现在的单子缺这个岗位。只有具体某张单因为它做不完，才提；
//   3. 收起一条建议，所有建议都安静一个月，不会马上换另一条类似的；
//   4. 设置里可以只留风险提醒；
//   5. 手上一个项目都没有、又有单能按期做，这条一直挂到开始接单为止，不受上面的安静规则影响。
import * as D from './data.js';
import * as C from './core.js';
import { wan, wanOf } from './director.js';

export const QUIET = 30, GAP = 6, STAY = 14, STAY_MS = 20000, IDLE_REST = 10;

/** 谁最需要照顾、该做什么：薪水低就调薪，累了就放假 */
export const bestFix = (S, p) => (!p.founder && C.fair(p) < 0.97 && !C.inDeal(S, p) ? 'raise' : p.energy < 45 && !(p.away > 0) ? 'break' : p.founder ? 'break' : 'raise');
export const doableNow = S => C.openOrders(S).filter(o => C.fitOf(S, o).ok);
/** 空闲的人 90 天内做得出来，才提产品 */
const canMake = (S, t, p) => C.fitOf(S, { ...C.productJob(S, t, p), id: p ? `up${p.id}` : `np${t}` }).ok;
/** 招一个这样的人之后，现金还能撑几个月 */
export const hireRunway = (S, role) => { const c = C.openCands(S).filter(c => !role || c.role === role).map(c => c.pay), pay = c.length ? C.sum(c) / c.length : C.monthly(S).pay / Math.max(1, S.staff.length - 1) || 12000; return C.runwayAfter(S, pay + (c.length ? 0 : C.huntCost(S)), pay); };
/** 真的因为少一个岗位才做不完的单，按报价从高到低 */
export const blocked = S => C.openOrders(S).filter(o => !C.fitOf(S, o).ok).map(o => ({ o, w: C.whyOf(S, o) })).filter(x => x.w.kind === 'hire' && !x.w.big && !x.w.wait).sort((a, b) => b.o.pay - a.o.pay);
/** 现金是不是在报警：red 已经是负的，thin 照现在的项目推算 45 天内见底。公司页的清算卡、现金栏、红色提示用同一个判断 */
export const danger = S => S.cash < 0 ? 'red' : C.outlook(S).pts.some(p => p[1] < 0 && p[0] <= 45) ? 'thin' : null;

/** 账户是负的时候，把账算清楚：还剩几天、缺多少、期限前最多能进多少。 */
export function rescue(S) {
  if (!(S.cash < 0)) return null;
  const left = C.redLeft(S) ?? C.RED, out = C.outlook(S, left), lack = -Math.max(...out.pts.map(p => p[1])), due = C.sum(out.drops.map(d => d.amount));
  // 定金从高到低，一张一张按推荐阵容派人，派出去的人不能再算给下一张
  const take = []; let pool = C.freeStaff(S);
  for (const o of C.openOrders(S).sort((a, b) => C.depositOf(b) - C.depositOf(a))) { if (S.projects.length + take.length >= C.parallel(S) || !pool.length) break; const f = C.recommend(S, o, { pool: pool.slice() }); if (!Number.isFinite(f.days)) continue; take.push({ d: C.depositOf(o), f }); pool = pool.filter(p => !f.ids.includes(p.id)); }
  const deposit = C.sum(take.map(x => x.d)), fast = Math.min(Infinity, ...take.map(x => x.f.days));
  const fund = S.stage < 3 && C.stageReady(S) ? Math.max(...D.INVESTORS[S.stage].map(v => v.cash)) : 0;
  return { left, days: Math.max(1, Math.ceil(left)), owe: -S.cash, burn: Math.max(0, -C.monthly(S).net * left / D.MONTH), due, deposit, n: take.length, fast, fund, lack: Math.max(0, lack), short: Math.max(0, lack - deposit - fund) };
}

/** 收起一条建议 */
export function snooze(S, id) { const idle = id === 'allidle'; (S.snooze ||= {})[id] = S.day + (idle ? IDLE_REST : 90); S.quiet = Math.max(S.quiet || 0, S.day + (idle ? IDLE_REST : QUIET)); S.tip = null; }
/** 旧存档里可能记着更久的安静期，没活干这条最多只认 10 天 */
const asleep = (S, id) => { const d = S.snooze && S.snooze[id] - S.day; return d > 0 && (id !== 'allidle' || d <= IDLE_REST); };
/** 达标了但想再等等：不再每天催着去融资，「公司」上的红点还在 */
export const hold = S => { S.hold = { stage: S.stage, step: S.step, until: S.day + 60 }; };
const held = S => S.hold && S.hold.stage === S.stage && S.hold.step === S.step && S.hold.until > S.day;

export function nextStep(S, { riskOnly = false } = {}) {
  for (const x of risks(S)) return x;
  const spare = !riskOnly && !asleep(S, 'allidle') && allIdle(S); if (spare) return spare;
  if (!riskOnly && S.stage < 4 && C.stageReady(S) && !held(S)) return S.stage < 3 ? { id: 'fund', tone: 'go', text: `${D.STAGES[S.stage + 1].name}的条件齐了`, act: 'fund' } : C.atGate(S) ? { id: 'gate', tone: 'go', text: `${D.GATES[S.step].name}的条件齐了`, act: 'gate' } : { id: 'ipo', tone: 'go', text: '可以去敲钟了', act: 'ipo' };
  if (riskOnly) return null;
  if ((S.quiet || 0) > S.day) return null; let top = null;
  for (const x of tips(S)) if (!asleep(S, x.id)) { top ||= x; if (!S.tip || S.tip.id === x.id) { top = x; break; } } // 正挂着的那条只要还成立就不换
  return top && { tone: 'tip', ...top };
}
/** 建议的节奏：同一条最多挂两周，而且现实里至少看得到 20 秒；换下一条之前先安静几天。没活干那条不限时。
    现实时间只记在这里，不进存档；提示条被面板或快进挡住的那段不算（hide 之后到下一次 pace）。 */
const seen = { key: '', ms: 0, last: null };
export const hide = () => { seen.last = null; };
export function pace(S, n, now = performance.now()) {
  const t = S.tip, key = n && `${S.gid}|${n.id}`; if (key !== seen.key) { seen.key = key; seen.ms = 0; } else if (seen.last != null) seen.ms += now - seen.last; seen.last = now;
  if (n && n.tone !== 'tip') return n;
  if (t && n && n.id === t.id) { if (n.id === 'allidle' || S.day - t.at <= STAY || seen.ms < STAY_MS) return n; (S.snooze ||= {})[n.id] = S.day + 45; }
  if (t) { S.tip = null; S.quiet = Math.max(S.quiet || 0, S.day + GAP); return null; }
  if (n) S.tip = { id: n.id, at: S.day }; return n;
}

function* risks(S) {
  const idle = C.freeStaff(S).filter(p => !p.rest), bad = (id, text, act, more) => ({ id, tone: 'bad', text, act, ...more });
  const r = rescue(S);
  if (r && S.redSince != null) { const wan = wanOf(r.owe, r.due + r.deposit); yield bad('red', `${r.days} 天后清算，账上缺 ${wan(r.owe)}`, 'crisis', { sub: r.fund ? '融资条件已经齐了' : `期限前最多还能进约 ${wan(r.due + r.deposit)}` }); }
  else if (S.cash >= 0 && S.cash < C.monthly(S).fixed * 1.6) { const z = C.outlook(S, 45).pts.find(p => p[1] < 0); if (z) yield bad('thin', `照现在的开支，约 ${Math.max(1, Math.ceil(z[0]))} 天后现金见底`, 'crisis'); }
  const empty = S.projects.find(p => !p.team.length); if (empty) yield bad('empty', `「${empty.title}」没人在做`, 'project', { project: empty.id });
  for (const P of S.projects) if (P.due && P.team.length) {
    const now = C.forecast(S, P, P.team, P.sprint).days, over = S.day + now - P.due; if (over <= 0.5) continue;
    const more = idle.length && C.forecast(S, P, [...P.team, ...idle.map(p => p.id)], P.sprint).days < now * 0.85, dash = !P.sprint && S.day + C.forecast(S, P, P.team, true).days <= P.due + 0.5;
    if (more || dash) yield bad('late', `「${P.title}」预计晚 ${Number.isFinite(over) ? Math.ceil(over) : '很多'} 天`, 'project', { project: P.id, sub: more ? '有人空着，可以加进去' : '开冲刺赶得上' });
  }
  const mad = S.staff.find(p => p.mood < 34 && !p.founder && !(p.away > 0) && C.moodGoal(S, p) < p.mood + 3); // 已经在好转的不催
  if (mad) yield bad('mad', `${mad.name}快待不下去了`, 'person', { person: mad.id });
}
/** 手上一个项目都没有，又有按期做得完的单 */
function allIdle(S) { const n = S.projects.length ? 0 : doableNow(S).length; return n ? { id: 'allidle', tone: 'tip', text: `${S.stat.delivered ? '手上没有项目了' : '还没有项目'}，有 ${n} 张单能按期做完`, act: 'orders' } : null; }
function* tips(S) {
  const idle = C.freeStaff(S).filter(p => !p.rest), slot = S.projects.length < C.parallel(S), n = idle.length && slot ? doableNow(S).length : 0, name = p => p.founder ? '你' : p.name;
  if (n && S.projects.length && !S.auto && idle.length >= (S.staff.length >= 6 ? 2 : 1)) yield { id: 'idle', text: `${idle.length === 1 ? name(idle[0]) : `${idle.length} 个人`}有空，${n} 张单能按期做完`, act: 'orders' };
  if (idle.length && slot && !n && C.seatsFree(S) > 0) { const b = blocked(S)[0]; if (b && hireRunway(S, b.w.role) >= 5) yield { id: 'blocked', text: `「${b.o.title}」少一个${D.ROLES[b.w.role].name}，按期做不完`, act: 'order', order: b.o.id }; }
  const fixed = C.monthly(S).fixed, making = S.projects.filter(p => p.kind === 'product').length;
  if (slot && idle.length >= 2 && S.products.length + making < C.productSlots(S) && S.cash > fixed * 2.2 && D.TRACK_KEYS.some(t => canMake(S, t))) yield { id: 'product', text: S.products.length ? '还能再做一款产品' : '可以做自家产品了，上线后每月有收入', act: 'lab' };
  const old = S.products.find(p => p.fresh < 0.62 && !S.projects.some(x => x.product === p.id)); if (old) yield { id: 'old', text: `「${old.name}」版本旧了，用户涨得慢`, act: 'products' };
  const load = C.users(S) / C.serverCap(S); if (load > 0.85 && S.gear.server < C.gearLimit(S)) yield { id: 'cap', text: `服务器用了 ${Math.min(100, Math.round(load * 100))}%，满了新用户进不来`, act: 'gear', gear: 'server' };
  const low = C.underpaid(S); if (low.length) yield { id: 'pay', text: `半年调薪：${low.length === 1 ? low[0].name : low.length + ' 个人'}落后市场价`, act: 'team' };
  const left = C.goals(S).filter(g => !g.ok); if (left.length === 1 && left[0].p > 0.6) { const g = left[0], f = v => g.fmt === 'm' ? wan(v) : g.fmt === 'p' ? `${Math.round(v)}%` : Math.round(v); yield { id: 'near', text: `${S.stage === 3 ? D.GATES[S.step].name : '离' + D.STAGES[S.stage + 1].full}只差一条：${g.name} ${f(Math.max(0, g.now))} / ${f(g.need)}`, act: 'company' }; }
}
