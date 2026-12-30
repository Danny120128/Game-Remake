// 事件导演：决定什么时候推、推什么。原则：
// 1. 每件事都有看得见的原因（when），不是随机惩罚；
// 2. 两件事至少隔 26 天，坏事之间至少隔 70 天，同一件事至少隔 180 天；现金紧张时不推坏事，改推转机；
// 3. 每个选项的后果提前写明，选完才生效；
// 4. 不需要玩家拍板的事只进消息条，不弹窗；
// 5. 没发生过的事优先，文案轮着用；目标两个月没动静时，优先来一次帮忙的事。
import * as D from './data.js';
import * as C from './core.js';
import { EVENTS, rookiePay } from './events.js';
export { EVENTS };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MIN_CD = 180;

export function maybeEvent(S) {
  const d = S.dir, gap = S.day - d.last; d.n ||= {};
  if (S.day < 40 || gap < 26) return;
  const tight = C.runway(S) < 2.5 || S.cash < 0;
  const list = Object.entries(EVENTS).filter(([id, E]) => {
    if (E.manual || S.day - (d.cd[id] ?? -9999) < Math.max(MIN_CD, E.cd)) return false;
    if (E.kind === 'bad' && (tight || S.day - d.lastBad < 70)) return false;
    return E.when(S);
  });
  if (!list.length) return;
  const help = (tight && list.find(([, E]) => E.rescue)) || list.find(([, E]) => E.stall);
  // 越久没事发生，概率越高；平均约 40 天一件
  if (!help && C.rnd(S) > (gap - 20) / 80) return;
  let one = help;
  if (!one) { const w = list.map(([id]) => 1 / (1 + 2 * (d.n[id] || 0))); let x = C.rnd(S) * C.sum(w); for (let i = 0; i < list.length; i++) { x -= w[i]; if (x <= 0) { one = list[i]; break; } } one ||= list[0]; }
  const [id, E] = one, n = d.n[id] = (d.n[id] || 0) + 1;
  S.event = { id, n };
  if (E.who) S.event.who = E.who(S);
  if (E.ref) S.event.ref = E.ref(S);
  if (E.data) S.event.data = E.data(S);
  d.last = S.day; d.cd[id] = S.day; if (E.kind === 'bad') d.lastBad = S.day;
}

export function eventView(S) {
  const e = S.event; if (!e) return null;
  const E = EVENTS[e.id], T = E.text, opts = E.options(S, e), w = wanOf(...opts.flatMap(o => o.fx.flatMap(f => f.k === 'pay' ? [f.to, (C.person(S, f.who) || {}).pay || 0] : MONEY.has(f.k) ? [f.v] : [])));
  return { ...e, kind: E.kind, title: typeof E.title === 'function' ? E.title(S, e) : E.title, text: T[Math.max(0, (e.n || 1) - 1) % T.length](S, e), options: opts.map(o => ({ ...o, hints: hintsOf(S, o.fx, w) })) };
}
const MONEY = new Set(['cash', 'debt', 'contract', 'advance']);
export const hintsOf = (S, fx, w = wan) => fx.map(f => hint(S, f, w)).filter(Boolean);

export const wan = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e8 ? `${s}${(a / 1e8).toFixed(2)} 亿` : a >= 1e4 ? `${s}${+(a / 1e4).toFixed(a >= 1e6 ? 0 : 1)} 万` : `${s}${Math.round(a)}`; };
/** 放在同一行、同一张卡片里的几个金额，用同一种写法：都写全数，或者都用「万」 */
export const wanOf = (...vals) => {
  const a = vals.map(v => Math.abs(Math.round(v || 0))).filter(Boolean), hi = Math.max(0, ...a), lo = Math.min(...a), neg = v => v < 0 ? '−' : '';
  if (hi >= 1e8 && lo < 1e8 && lo >= 1e7) return v => `${neg(v)}${(Math.abs(v) / 1e8).toFixed(2)} 亿`;
  if (hi < 1e4 || lo >= 1e4) return wan;
  if (hi < 1e5) return v => `${neg(v)}${Math.abs(Math.round(v)).toLocaleString('en-US')}`;
  return v => { const x = Math.abs(v); return x >= 1e4 || x < 50 ? wan(v) : `${neg(v)}${+(x / 1e4).toFixed(2)} 万`; };
};
const sg = v => (v > 0 ? '+' : '−') + Math.abs(v), pc = v => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`;
function hint(S, f, wan) {
  const nm = f.who ? (C.person(S, f.who) || {}).name : '', good = f.v > 0, tn = f.track ? D.TRACKS[f.track].name : '最热赛道', pn = f.ref ? (S.products.find(p => p.id === f.ref) || {}).name : '';
  switch (f.k) {
    case 'cash': return { text: `现金 ${f.v > 0 ? '+' : ''}${wan(f.v)}`, good };
    case 'debt': return { text: `${f.days} 天后 +${wan(f.v)}`, good: true };
    case 'contract': return { text: `每月 +${wan(f.v)}，共 ${f.left} 个月`, good: true };
    case 'advance': return { text: `现在 +${wan(f.v)}，从尾款里扣`, good: true };
    case 'pay': { const p = C.person(S, f.who); return { text: `月薪 ${p ? wan(p.pay) + ' → ' : ''}${wan(f.to)}`, good: false }; }
    case 'mood': return { text: `${nm}心情 ${sg(f.v)}`, good };
    case 'moodAll': return { text: `全员心情 ${sg(f.v)}`, good };
    case 'energy': return { text: `${nm}精力 ${sg(f.v)}`, good };
    case 'energyAll': return { text: `全员精力 ${sg(f.v)}`, good };
    case 'skill': return { text: `${nm}能力 ${sg(f.v)}`, good };
    case 'skillAll': return { text: `全员能力 ${sg(f.v)}`, good };
    case 'away': return { text: `离岗 ${f.v} 天`, good: false };
    case 'leave': return { text: `${nm}离开`, good: false };
    case 'rep': return { text: `口碑 ${sg(f.v)}`, good };
    case 'work': return { text: `工作量 +${Math.round(f.v * 100)}%`, good: false };
    case 'due': return { text: `期限 +${f.v} 天`, good: true };
    case 'fee': return { text: `报酬 +${Math.round(f.v * 100)}%`, good: true };
    case 'users': return { text: `${pn ? `「${pn}」` : ''}用户 ${pc(f.v)}`, good };
    case 'fresh': return { text: `产品新鲜度 ${pc(f.v)}`, good };
    case 'cut': return { text: `每个用户收入 −${Math.round((1 - f.v) * 100)}%`, good: false };
    case 'exp': return { text: `${tn}经验 +${f.v}`, good: true };
    case 'heat': return { text: `${tn}热度 ${pc(f.v)}`, good };
    case 'research': return { text: `专利进度 +${f.v}`, good: true };
    case 'party': return { text: `停工 ${f.v} 天`, good: false };
    default: return null;
  }
}

export function applyFx(S, f) {
  const p = f.who && C.person(S, f.who), P = f.ref && (S.projects.find(x => x.id === f.ref) || S.products.find(x => x.id === f.ref));
  const cl = v => clamp(v, 0, 100), mood = (x, v) => { x.mood = cl(x.mood + v); x.boost = clamp(x.boost + v * 0.5, -20, 16); };
  switch (f.k) {
    case 'cash': C.money(S, f.v, f.v < 0 ? 'invest' : 'other'); break;
    case 'debt': S.receivables.push({ amount: f.v, day: S.day + f.days, from: S.lastDone ? S.lastDone.client : '客户' }); break;
    case 'contract': S.contracts.push({ from: S.lastDone ? S.lastDone.client : '客户', title: S.lastDone ? S.lastDone.title : '长期合作', fee: f.v, left: f.left, next: S.day + D.MONTH }); break;
    case 'advance': if (P) { P.paid += f.v; C.money(S, f.v, 'project'); } break;
    case 'pay': if (p) C.setPay(S, p, f.to); break;
    case 'mood': if (p) { mood(p, f.v); p.low = 0; } break;
    case 'moodAll': S.staff.forEach(x => mood(x, f.v)); break;
    case 'energy': if (p) p.energy = cl(p.energy + f.v); break;
    case 'energyAll': S.staff.forEach(x => { x.energy = cl(x.energy + f.v); }); break;
    case 'skill': if (p) p.skill = clamp(p.skill + f.v, 12, 96); break;
    case 'skillAll': S.staff.forEach(x => { x.skill = clamp(x.skill + f.v, 12, 96); }); break;
    case 'away': if (p) { p.away = f.v; p.awayWhy = 'break'; } break;
    case 'leave': C.removePerson(S, f.who); S.stat.left++; break;
    case 'rep': S.rep = Math.max(0, S.rep + f.v); break;
    case 'work': if (P) for (const r in P.needs) P.needs[r].all = Math.round(P.needs[r].all * (1 + f.v)); break;
    case 'due': if (P) { P.due += f.v; P.days += f.v; } break;
    case 'fee': if (P) P.pay = Math.round(P.pay * (1 + f.v) / 100) * 100; break;
    case 'users': (P ? [P] : S.products).forEach(x => { x.users *= 1 + f.v; }); break;
    case 'fresh': S.products.forEach(x => { x.fresh = Math.min(1, x.fresh + f.v); }); break;
    case 'cut': if (P) P.cut *= f.v; break;
    case 'order': C.spawnOrder(S, { easy: true, bonus: f.v }); break;
    case 'exp': { const t = f.track || D.TRACK_KEYS.reduce((a, b) => S.tracks[a].heat > S.tracks[b].heat ? a : b); S.tracks[t].exp += f.v; break; }
    case 'heat': { const T = S.tracks[f.track]; T.heat = clamp(T.heat + f.v, 0.5, 1.6); T.goal = clamp(T.goal + f.v, 0.6, 1.5); break; }
    case 'research': S.research += f.v; break;
    case 'party': S.partyUntil = S.day + f.v; break;
    case 'flag': (S.flags ||= {})[f.f] = { day: S.day, who: f.who }; break;
    case 'unflag': if (S.flags) delete S.flags[f.f]; break;
    case 'join': { if (C.seatsFree(S) <= 0) break; const c = C.makePerson(S, f.role, f.skill, { mood: 82, look: f.look }); c.pay = rookiePay(f.skill); C.join(S, c); C.note(S, 'people', `${c.name}加入了`, { person: c.id }); break; }
  }
}
export function choose(S, i) {
  const v = eventView(S); if (!v) return false; const o = v.options[i]; if (!o || o.off) return false;
  if (v.id === 'quit') { const p = C.person(S, v.who); if (p) p.low = 0; }
  S.event = null; o.fx.forEach(f => applyFx(S, f)); return true;
}
