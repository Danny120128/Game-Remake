// 事件导演：决定什么时候推、推什么。原则：
// 1. 每件事都有看得见的原因（when），不是随机惩罚；
// 2. 两件事至少隔 26 天，坏事之间至少隔 70 天；现金紧张时不推坏事，改推转机；
// 3. 每个选项的后果提前写明，选完才生效；
// 4. 不需要玩家拍板的事只进消息条，不弹窗。
import * as D from './data.js';
import * as C from './core.js';

const scale = S => [1, 2.2, 6, 16, 16][S.stage];
const k = (S, base) => Math.round(base * scale(S) / 500) * 500;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const workers = S => S.staff.filter(p => !p.founder && !(p.away > 0));

export const EVENTS = {
  quit: { kind: 'bad', title: '想离职', manual: true,
    text: (S, e) => `${C.person(S, e.who).name}心情低了很久，把辞职信放在了你桌上。`,
    options: (S, e) => { const p = C.person(S, e.who), to = Math.round(Math.max(D.marketPay(p.skill), p.pay) * 1.12 / 100) * 100; return [
      { t: '加薪挽留', fx: [{ k: 'pay', who: p.id, to }, { k: 'mood', who: p.id, v: 26 }] },
      { t: '放几天假谈一谈', fx: [{ k: 'away', who: p.id, v: 7 }, { k: 'mood', who: p.id, v: 16 }] },
      { t: '祝他前程似锦', label: '好聚好散', fx: [{ k: 'leave', who: p.id }, { k: 'moodAll', v: -4 }] }]; } },

  family: { kind: 'bad', title: '家里有事', cd: 160,
    when: S => S.day > 90 && workers(S).length >= 2, who: S => C.pick(S, workers(S)).id,
    text: (S, e) => `${C.person(S, e.who).name}的家人住院了，想请几天假。`,
    options: (S, e) => [
      { t: '批 5 天假', fx: [{ k: 'away', who: e.who, v: 5 }, { k: 'mood', who: e.who, v: 16 }] },
      { t: '在家办公', fx: [{ k: 'energy', who: e.who, v: -20 }, { k: 'mood', who: e.who, v: 6 }] },
      { t: '项目要紧，先别走', fx: [{ k: 'mood', who: e.who, v: -24 }, { k: 'moodAll', v: -4 }] }] },

  poach: { kind: 'bad', title: '猎头来挖人', cd: 200,
    when: S => S.staff.some(p => !p.founder && p.skill >= 44 && C.fair(p) < 0.98),
    who: S => S.staff.filter(p => !p.founder && p.skill >= 44 && C.fair(p) < 0.98).sort((a, b) => b.skill - a.skill)[0].id,
    text: (S, e) => { const p = C.person(S, e.who); return `${p.name}的薪水是市场价的 ${Math.round(C.fair(p) * 100)}%，有公司开出了更高的价。`; },
    options: (S, e) => { const p = C.person(S, e.who), to = Math.round(D.marketPay(p.skill) * 1.06 / 100) * 100; return [
      { t: '跟上市场价', fx: [{ k: 'pay', who: p.id, to }, { k: 'mood', who: p.id, v: 10 }] },
      p.mood >= 66 ? { t: '聊聊公司的未来', label: '心情不错，愿意留下', fx: [{ k: 'mood', who: p.id, v: -6 }] } : { t: '聊聊公司的未来', label: '心情不到 66，留不住', off: true, fx: [] },
      { t: '让他去吧', label: '好聚好散', fx: [{ k: 'leave', who: p.id }] }]; } },

  change: { kind: 'bad', title: '客户改需求', cd: 90,
    when: S => S.projects.some(p => p.kind === 'order' && C.progress(p.needs) > 0.2 && C.progress(p.needs) < 0.75),
    ref: S => S.projects.find(p => p.kind === 'order' && C.progress(p.needs) > 0.2 && C.progress(p.needs) < 0.75).id,
    text: (S, e) => { const p = S.projects.find(x => x.id === e.ref); return p ? `${p.client}看了「${p.title}」的初版，想多加一个功能。` : ''; },
    options: (S, e) => [
      { t: '免费加，多要几天', fx: [{ k: 'work', ref: e.ref, v: 0.14 }, { k: 'due', ref: e.ref, v: 5 }, { k: 'rep', v: 4 + S.stage * 3 }] },
      { t: '可以加，要加钱', fx: [{ k: 'work', ref: e.ref, v: 0.14 }, { k: 'fee', ref: e.ref, v: 0.14 }] },
      { t: '按合同来', fx: [{ k: 'rep', v: -2 - S.stage * 2 }] }] },

  overload: { kind: 'bad', title: '服务器告急', cd: 120,
    when: S => S.products.length && C.users(S) > C.serverCap(S) * 0.85,
    text: S => `${Math.round(C.users(S))} 个用户挤在一起，服务器负载 ${Math.round(C.users(S) / C.serverCap(S) * 100)}%，开始卡顿。`,
    options: S => [
      { t: '临时租算力', fx: [{ k: 'cash', v: -k(S, 6000) }] },
      { t: '先限流', fx: [{ k: 'users', v: -0.12 }] }] },

  burnout: { kind: 'bad', title: '连着冲刺太久了', cd: 100,
    when: S => S.projects.some(p => p.sprintDays > 12),
    text: () => '茶水间有人小声说：这个月没见过天黑前的地铁。',
    options: S => [
      { t: '全员休息两天', fx: [{ k: 'party', v: 2 }, { k: 'energyAll', v: 22 }, { k: 'moodAll', v: 5 }] },
      { t: '发冲刺奖金', fx: [{ k: 'cash', v: -1200 * S.staff.length }, { k: 'moodAll', v: 8 }] },
      { t: '再坚持一下', fx: [{ k: 'moodAll', v: -9 }] }] },

  rival: { kind: 'bad', title: '对手降价了', cd: 200,
    when: S => S.products.some(p => p.users > 2500), ref: S => S.products.slice().sort((a, b) => b.users - a.users)[0].id,
    text: (S, e) => { const p = S.products.find(x => x.id === e.ref); return p ? `同类产品突然半价，「${p.name}」的用户在观望。` : ''; },
    options: (S, e) => [
      { t: '跟着降价', fx: [{ k: 'cut', ref: e.ref, v: 0.88 }] },
      { t: '花钱做口碑活动', fx: [{ k: 'cash', v: -k(S, 9000) }, { k: 'rep', v: 5 }] },
      { t: '不理会', fx: [{ k: 'users', ref: e.ref, v: -0.16 }] }] },

  slowpay: { kind: 'bad', title: '客户想晚点付款', cd: 220,
    when: S => S.stage >= 1 && S.cash > C.monthly(S).fixed * 2.5 && S.lastDone && S.day - S.lastDone.day < 12,
    text: S => `${S.lastDone.client}说这个月手头紧，后续一笔维护费想晚点给。`,
    options: S => { const a = k(S, 16000); return [
      { t: '等 30 天，收全款', fx: [{ k: 'debt', v: a, days: 30 }] },
      { t: '打七折，现在付', fx: [{ k: 'cash', v: Math.round(a * 0.7) }] },
      { t: '免了，交个朋友', fx: [{ k: 'rep', v: 7 + S.stage * 5 }] }]; } },

  referral: { kind: 'good', title: '老客户介绍了新客户', cd: 110,
    when: S => S.lastDone && S.lastDone.q >= 58 && S.lastDone.onTime && S.day - S.lastDone.day < 30,
    text: S => `${S.lastDone.client}对「${S.lastDone.title}」很满意，介绍来一位朋友。`,
    options: S => [
      { t: '接这张溢价单', label: '订单栏多一张 +25% 的单', fx: [{ k: 'order', v: 1.25 }] },
      { t: '请他在行业里多说两句', fx: [{ k: 'rep', v: 6 + S.stage * 6 }] }] },

  expo: { kind: 'good', title: '行业大会招展', cd: 200,
    when: S => S.stage >= 1 && S.cash > C.monthly(S).fixed * 2,
    text: () => '主办方还剩最后几个展位，去的都是潜在客户。',
    options: S => [
      { t: '拿下主展位', fx: [{ k: 'cash', v: -k(S, 14000) }, { k: 'rep', v: 12 + S.stage * 9 }, { k: 'order', v: 1.1 }] },
      { t: '派人去听听', fx: [{ k: 'cash', v: -k(S, 1500) }, { k: 'exp', v: 60 + S.stage * 60 }] },
      { t: '这次不去', fx: [] }] },

  grant: { kind: 'good', title: '科技补贴开放申请', cd: 260, rescue: true,
    when: S => S.stage <= 2 && C.runway(S) < 4,
    text: () => '政府的科技券开放申请了，符合条件的小公司都能报。',
    options: S => [
      { t: '花时间写材料', fx: [{ k: 'cash', v: k(S, 26000) }, { k: 'energy', who: S.staff[0].id, v: -45 }] },
      { t: '算了，专心做项目', fx: [{ k: 'moodAll', v: 2 }] }] },

  prepay: { kind: 'good', title: '客户愿意预付', cd: 200, rescue: true,
    when: S => C.runway(S) < 2.5 && S.projects.some(p => p.kind === 'order'), ref: S => S.projects.find(p => p.kind === 'order').id,
    text: (S, e) => { const p = S.projects.find(x => x.id === e.ref); return p ? `${p.client}知道你们周转紧，愿意提前付一部分「${p.title}」的款。` : ''; },
    options: (S, e) => { const p = S.projects.find(x => x.id === e.ref); const a = Math.round((p ? p.pay : 0) * 0.35 / 100) * 100; return [
      { t: '收下预付款', fx: [{ k: 'advance', ref: e.ref, v: a }] },
      { t: '谢谢，我们撑得住', fx: [{ k: 'rep', v: 5 }] }]; } },

  rookie: { kind: 'good', title: '有人毛遂自荐', cd: 170,
    when: S => C.seatsFree(S) > 0 && S.stage <= 2,
    data: S => ({ role: C.pick(S, D.ROLE_KEYS), skill: Math.round([22, 30, 40][S.stage] + C.rnd(S) * 6), look: Math.floor(C.rnd(S) * 1e6) }),
    text: (S, e) => `一个年轻人带着作品上门，想做${D.ROLES[e.data.role].name}，说薪水低点没关系。`,
    options: (S, e) => [
      { t: '给他一个工位', label: `L${D.levelOf(e.data.skill)} ${D.ROLES[e.data.role].name}，薪水是市场价八折`, fx: [{ k: 'join', role: e.data.role, skill: e.data.skill, look: e.data.look }] },
      { t: '留个联系方式', fx: [{ k: 'rep', v: 1 }] }] },

  press: { kind: 'good', title: '记者想来采访', cd: 200,
    when: S => S.lastDone && S.lastDone.q >= 70 && S.staff.length >= 3,
    text: S => `「${S.lastDone.title}」被一家科技媒体注意到了，想写写你们。`,
    options: S => [
      { t: '讲技术', fx: [{ k: 'rep', v: 10 + S.stage * 8 }] },
      { t: '讲团队', fx: [{ k: 'moodAll', v: 9 }] },
      ...(S.products.length ? [{ t: '讲产品', fx: [{ k: 'users', v: 0.15 }] }] : [])] },

  open: { kind: 'good', title: '要不要开源', cd: 300,
    when: S => S.patents >= 2 && S.staff.some(p => p.role === 'algo'),
    text: () => '算法组整理出一套工具，外面的人可能也用得上。',
    options: S => [
      { t: '开源出去', fx: [{ k: 'rep', v: 16 + S.stage * 10 }, { k: 'users', v: 0.08 }] },
      { t: '留着申请专利', fx: [{ k: 'research', v: 180 }] }] },
};

export function maybeEvent(S) {
  const d = S.dir, gap = S.day - d.last;
  if (S.day < 40 || gap < 26) return;
  const tight = C.runway(S) < 2.5 || S.cash < 0;
  const list = Object.entries(EVENTS).filter(([id, E]) => {
    if (E.manual || S.day - (d.cd[id] ?? -999) < E.cd) return false;
    if (E.kind === 'bad' && (tight || S.day - d.lastBad < 70)) return false;
    return E.when(S);
  });
  if (!list.length) return;
  const rescue = tight && list.find(([, E]) => E.rescue);
  // 越久没事发生，概率越高；平均约 45 天一件
  if (!rescue && C.rnd(S) > (gap - 20) / 90) return;
  const [id, E] = rescue || list[Math.floor(C.rnd(S) * list.length)];
  S.event = { id };
  if (E.who) S.event.who = E.who(S);
  if (E.ref) S.event.ref = E.ref(S);
  if (E.data) S.event.data = E.data(S);
  d.last = S.day; d.cd[id] = S.day; if (E.kind === 'bad') d.lastBad = S.day;
}

export function eventView(S) {
  const e = S.event; if (!e) return null;
  const E = EVENTS[e.id];
  return { ...e, kind: E.kind, title: E.title, text: E.text(S, e), options: E.options(S, e).map(o => ({ ...o, hints: o.fx.map(f => hint(S, f)).filter(Boolean) })) };
}

export const wan = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e8 ? `${s}${(a / 1e8).toFixed(2)} 亿` : a >= 1e4 ? `${s}${+(a / 1e4).toFixed(a >= 1e6 ? 0 : 1)} 万` : `${s}${Math.round(a)}`; };
const sg = v => (v > 0 ? '+' : '−') + Math.abs(v);
function hint(S, f) {
  const nm = f.who ? (C.person(S, f.who) || {}).name : '', good = f.v > 0;
  switch (f.k) {
    case 'cash': return { text: `现金 ${f.v > 0 ? '+' : ''}${wan(f.v)}`, good };
    case 'debt': return { text: `${f.days} 天后 +${wan(f.v)}`, good: true };
    case 'advance': return { text: `现在 +${wan(f.v)}，从尾款里扣`, good: true };
    case 'pay': return { text: `月薪涨到 ${wan(f.to)}`, good: false };
    case 'mood': return { text: `${nm}心情 ${sg(f.v)}`, good };
    case 'moodAll': return { text: `全员心情 ${sg(f.v)}`, good };
    case 'energy': return { text: `${nm}精力 ${sg(f.v)}`, good };
    case 'energyAll': return { text: `全员精力 ${sg(f.v)}`, good };
    case 'away': return { text: `离岗 ${f.v} 天`, good: false };
    case 'leave': return { text: `${nm}离开`, good: false };
    case 'rep': return { text: `口碑 ${sg(f.v)}`, good };
    case 'work': return { text: `工作量 +${Math.round(f.v * 100)}%`, good: false };
    case 'due': return { text: `期限 +${f.v} 天`, good: true };
    case 'fee': return { text: `报酬 +${Math.round(f.v * 100)}%`, good: true };
    case 'users': return { text: `用户 ${f.v > 0 ? '+' : '−'}${Math.round(Math.abs(f.v) * 100)}%`, good };
    case 'cut': return { text: `每个用户收入 −${Math.round((1 - f.v) * 100)}%`, good: false };
    case 'exp': return { text: `最热赛道经验 +${f.v}`, good: true };
    case 'research': return { text: `专利进度 +${f.v}`, good: true };
    case 'party': return { text: `停工 ${f.v} 天`, good: false };
    default: return null;
  }
}

export function applyFx(S, f) {
  const p = f.who && C.person(S, f.who), P = f.ref && (S.projects.find(x => x.id === f.ref) || S.products.find(x => x.id === f.ref));
  const cl = v => clamp(v, 0, 100);
  switch (f.k) {
    case 'cash': C.money(S, f.v, f.v < 0 ? 'invest' : 'other'); break;
    case 'debt': S.receivables.push({ amount: f.v, day: S.day + f.days, from: S.lastDone ? S.lastDone.client : '客户' }); break;
    case 'advance': if (P) { P.paid += f.v; C.money(S, f.v, 'project'); } break;
    case 'pay': if (p) p.pay = f.to; break;
    case 'mood': if (p) { p.mood = cl(p.mood + f.v); p.boost = clamp(p.boost + f.v * 0.5, -20, 16); p.low = 0; } break;
    case 'moodAll': S.staff.forEach(x => { x.mood = cl(x.mood + f.v); x.boost = clamp(x.boost + f.v * 0.5, -20, 16); }); break;
    case 'energy': if (p) p.energy = cl(p.energy + f.v); break;
    case 'energyAll': S.staff.forEach(x => { x.energy = cl(x.energy + f.v); }); break;
    case 'away': if (p) { p.away = f.v; p.awayWhy = 'break'; } break;
    case 'leave': C.removePerson(S, f.who); S.stat.left++; break;
    case 'rep': S.rep = Math.max(0, S.rep + f.v); break;
    case 'work': if (P) for (const r in P.needs) P.needs[r].all = Math.round(P.needs[r].all * (1 + f.v)); break;
    case 'due': if (P) { P.due += f.v; P.days += f.v; } break;
    case 'fee': if (P) P.pay = Math.round(P.pay * (1 + f.v) / 100) * 100; break;
    case 'users': (P ? [P] : S.products).forEach(x => { x.users *= 1 + f.v; }); break;
    case 'cut': if (P) P.cut *= f.v; break;
    case 'order': { if (S.orders.length >= C.boardSize(S) + 1) S.orders.shift(); C.spawnOrder(S, { easy: true, bonus: f.v }); break; }
    case 'exp': { const t = D.TRACK_KEYS.reduce((a, b) => S.tracks[a].heat > S.tracks[b].heat ? a : b); S.tracks[t].exp += f.v; break; }
    case 'research': S.research += f.v; break;
    case 'party': S.partyUntil = S.day + f.v; break;
    case 'join': { const c = C.makePerson(S, f.role, f.skill, { mood: 82, ...(f.look != null ? { look: f.look } : {}) }); c.pay = Math.round(D.marketPay(c.skill) * 0.8 / 100) * 100; S.staff.push(c); S.stat.hired++; C.note(S, 'people', `${c.name}加入了`, { person: c.id }); break; }
  }
}
export function choose(S, i) {
  const v = eventView(S); if (!v) return; const o = v.options[i]; if (!o || o.off) return;
  if (v.id === 'quit') { const p = C.person(S, v.who); if (p) p.low = 0; }
  S.event = null; o.fx.forEach(f => applyFx(S, f));
}
