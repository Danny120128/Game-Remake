// 经营内核：纯逻辑，不碰界面。界面、3D 场景和测试机器人都只通过这里读写状态。
import * as D from './data.js';
import { maybeEvent, applyFx, wan, EVENTS } from './director.js';

export const VERSION = 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 随机数：状态存在存档里，同一个种子结果可复现 ---------- */
export function rnd(S) {
  let t = (S.seed = (S.seed + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const range = (S, a, b) => a + (b - a) * rnd(S);
export const pick = (S, arr) => arr[Math.floor(rnd(S) * arr.length)];
const gauss = S => (rnd(S) + rnd(S) + rnd(S) - 1.5) / 0.87;
const uid = S => ++S.uid;
export const sum = a => a.reduce((x, y) => x + y, 0);

/* ---------- 开局 ---------- */
export function newGame({ company = '新芽科技', founder = 'dev', me = '你', seed = Date.now() | 0 } = {}) {
  const f = D.FOUNDERS.find(x => x.id === founder) || D.FOUNDERS[0];
  const S = {
    v: VERSION, gid: `${seed}`, seed, uid: 0, nameI: 0, company, founder: f.id, day: 0, stage: 0, step: 0, stageDay: 0, ease: 0, equity: 1,
    cash: 200000 + (f.cash || 0), rep: 4 + (f.rep || 0), research: 0, patents: 0,
    office: 0, perk: 0, gear: { pc: 0, server: 0, lounge: 0, meet: 0 },
    staff: [], candidates: [], orders: [], projects: [], products: [], receivables: [], contracts: [],
    tracks: {}, log: [], event: null, over: null, ipo: null, rev: 0,
    lastOrder: -9, lastHire: 0, lastParty: -99, partyUntil: -1, redSince: null, auto: false,
    dir: { last: 0, lastBad: -60, cd: {}, n: {} }, months: [], cur: blankMonth(0),
    rev90: Array(90).fill(0), prod90: Array(90).fill(0), cost90: Array(90).fill(0), books: [], best: { v: 0, day: 0 },
    stat: { delivered: 0, onTime: 0, late: 0, hired: 0, left: 0, best: 0, raised: 0, milestones: [] }, news: [], nid: 0, trail: [],
  };
  S.nameI = Math.floor(rnd(S) * D.NAME_SPACE);
  D.TRACK_KEYS.forEach((k, i) => { S.tracks[k] = { heat: 1, goal: range(S, 0.8, 1.25), exp: 0, hist: Array(8).fill(1), next: 20 + i * 18 }; });
  S.staff.push(makePerson(S, f.role, f.skill, { name: me, founder: true, pay: 0, mood: 80, look: f.look }));
  refreshCandidates(S);
  spawnOrder(S, { power: teamPower(S), easy: true });
  spawnOrder(S, { power: teamPower(S), easy: true });
  mile(S, `${company}在车库里开张`);
  return S;
}
/** 旧版存档补上新版才有的字段，数值原样保留。返回 null 表示读不懂。 */
export function migrate(S) {
  if (!S || typeof S !== 'object' || !Array.isArray(S.staff) || !S.staff.length || !Number.isFinite(S.cash) || !(S.v >= 1 && S.v <= VERSION)) return null;
  if (S.v === VERSION) return S;
  const today = Math.floor(S.day);
  Object.assign(S, { step: 0, ease: 0, stageDay: S.day, contracts: [], rev: 0, best: { v: 0, day: S.day }, prod90: Array(90).fill(0) });
  S.books = []; S.rev90.forEach((a, i) => { if (a > 3000) S.books.push({ day: today - 89 + i, amount: Math.round(a), title: '旧版存档的收入' }); });
  S.dir.n ||= {}; S.event = null; delete S.snooze;
  for (const p of S.staff) { p.duty = null; p.payLv = D.levelOf(p.skill); if (!p.founder && fair(p) < 0.97) p.deal = S.day + 60; }
  for (const P of S.projects) P.paid ||= 0;
  S.v = VERSION; S.from = 1; return S;
}
function blankMonth(i) { return { i, project: 0, product: 0, funding: 0, other: 0, pay: 0, rent: 0, gear: 0, perk: 0, invest: 0, cash: 0, users: 0, mood: 0, heads: 0 }; }
function mile(S, text) { S.stat.milestones.push({ day: S.day, text }); }

export function makePerson(S, role, skill, more = {}) {
  let name;
  const used = new Set([...S.staff, ...S.candidates].map(p => p.name));
  do { name = D.nameAt(S.nameI++ % D.NAME_SPACE); } while (used.has(name));
  skill = clamp(skill, 12, 96);
  return {
    id: uid(S), name, role, skill, mood: 66, energy: 92, pay: D.marketPay(skill), look: Math.floor(rnd(S) * 1e6), boost: 0,
    rest: false, away: 0, awayWhy: '', low: 0, done: 0, joined: S.day, founder: false, duty: null, deal: 0, payLv: D.levelOf(skill), ...more,
  };
}

/* ---------- 钱：唯一的进出口，保证每一分都进报表 ----------
   现金和营收分开记：定金一到就进现金，但要等交付那天才和尾款一起算营收（earn）。 */
export function money(S, amount, cat) {
  S.cash += amount; S.cur[cat] += Math.abs(amount);
  if (cat === 'product') { S.rev90[89] += amount; S.prod90[89] += amount; }
  else if (amount < 0 && cat !== 'funding') S.cost90[89] += -amount;
}
function earn(S, amount, title) { S.rev90[89] += amount; S.books.push({ day: Math.floor(S.day), amount: Math.round(amount), title }); }
export const rev90 = S => sum(S.rev90);
export const cost90 = S => sum(S.cost90);
/** 自家产品占近 90 天营收的比例 */
export const share90 = S => { const r = rev90(S); return r > 0 ? sum(S.prod90) / r : 0; };
/** 在手订单：签了还没交付的单。定金已经在账上，但还不算营收。 */
export const backlog = S => { const a = S.projects.filter(p => p.kind === 'order'); return { n: a.length, deposit: sum(a.map(p => p.paid)), rest: sum(a.map(p => Math.max(0, p.pay - p.paid))) }; };
export function monthly(S) {
  const pay = sum(S.staff.map(p => p.pay));
  const rent = D.OFFICES[S.office].rent;
  const gear = sum(D.GEAR_KEYS.map(k => D.GEAR[k].levels[S.gear[k]].keep));
  const perk = D.PERKS[S.perk].cost * S.staff.length;
  const product = sum(S.products.map(p => productIncome(S, p)));
  const fixed = pay + rent + gear + perk;
  return { pay, rent, gear, perk, fixed, product, net: product - fixed };
}
/** 不再接任何新单，现金还能撑几个月。产品收入已经覆盖开支时返回 Infinity。 */
export function runway(S) { return runwayAfter(S, 0, 0); }
/** 先花 once 元、每月多花 per 元之后，还能撑几个月 */
export function runwayAfter(S, once, per) { const net = monthly(S).net - per; return net >= 0 ? Infinity : Math.max(0, S.cash - once) / -net; }

/* ---------- 人 ---------- */
export const person = (S, id) => S.staff.find(p => p.id === id);
export const projectOf = (S, id) => S.projects.find(p => p.team.includes(id));
export const seatsFree = S => D.OFFICES[S.office].seats - S.staff.length;
export const avgMood = S => sum(S.staff.map(p => p.mood)) / S.staff.length;
export const fair = p => p.founder ? 1 : p.pay / D.marketPay(p.skill);
/** 约定期：入职时说好拿低一点的人，期内不因为薪水低掉心情 */
export const inDeal = (S, p) => p.deal > S.day;
export const seniors = S => S.staff.filter(p => D.levelOf(p.skill) >= 4).length;
export const freeStaff = S => S.staff.filter(p => !projectOf(S, p.id) && !(p.away > 0));
/** 没派到项目上时做哪件内部任务 */
export function dutyOf(S, p) {
  if (p.duty && D.DUTIES[p.duty] && (!D.DUTIES[p.duty].product || S.products.length)) return p.duty;
  return p.role === 'biz' ? 'sell' : p.role === 'algo' ? 'lab' : p.role === 'design' ? 'brand' : S.products.length ? 'care' : 'train';
}
/** 一个人现在在干什么。界面文字和 3D 动作都用这一个判断，避免画面和逻辑对不上。 */
export function doing(S, p) {
  if (p.away > 0) return 'away';
  if (S.day < S.partyUntil) return 'party';
  if (p.rest) return 'rest';
  if (projectOf(S, p.id)) return 'work';
  return dutyOf(S, p) === 'sell' ? 'sell' : 'duty';
}
const onDuty = (S, k) => S.staff.filter(p => !projectOf(S, p.id) && !p.rest && !(p.away > 0) && dutyOf(S, p) === k);
/** 心情由哪些原因组成。心情每天向这个目标靠近，所以每一项都能被玩家改变。 */
export function moodParts(S, p) {
  const out = [{ k: '基础', v: 48 }], f = fair(p);
  if (p.founder) out.push({ k: '自己的公司', v: 18 });
  else if (f < 0.97 && inDeal(S, p)) out.push({ k: '薪水按约定来', v: 5 });
  else out.push({ k: f >= 1.02 ? '薪水高于市场' : f < 0.97 ? '薪水低于市场' : '薪水公道', v: Math.round(clamp((f - 1) * 90, -28, 14)) + (f >= 0.97 ? 5 : 0) });
  out.push({ k: D.OFFICES[S.office].name, v: D.OFFICES[S.office].comfort });
  out.push({ k: D.GEAR.lounge.levels[S.gear.lounge].name, v: D.GEAR.lounge.levels[S.gear.lounge].mood });
  out.push({ k: D.PERKS[S.perk].name, v: D.PERKS[S.perk].mood });
  if (p.energy < 40) out.push({ k: '太累了', v: -Math.round((40 - p.energy) * 0.5) });
  const pr = projectOf(S, p.id);
  if (pr && pr.sprint) out.push({ k: '正在冲刺', v: -12 });
  if (Math.abs(p.boost) >= 1) out.push({ k: p.boost > 0 ? '最近的好事' : '最近的糟心事', v: Math.round(p.boost) });
  return out.filter(x => x.v !== 0);
}
export const moodGoal = (S, p) => clamp(sum(moodParts(S, p).map(x => x.v)), 0, 100);

export function refreshCandidates(S, role = null) {
  const mean = [27, 37, 47, 57, 66][S.stage];
  const roles = role ? [role, role, role] : shuffle(S, D.ROLE_KEYS.slice());
  S.candidates = [];
  for (const r of roles) {
    const c = makePerson(S, r, mean + gauss(S) * 9 + (role ? 3 : 0));
    c.pay = Math.round(D.marketPay(c.skill) * pick(S, [0.94, 1, 1, 1.06]) / 100) * 100;
    S.candidates.push(c);
  }
  S.lastHire = S.day;
}
function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- 干活：预测和实际用同一套公式，所以预计天数是可信的 ---------- */
export const SPRINT = 1.35;
export const crowd = (tier, n) => { const free = tier * 2 + 1; return n <= free ? 1 : Math.max(0.5, 1 - (n - free) * 0.07); };
const moodRate = m => 0.7 + 0.45 * m / 100;
export function outputOf(S, p, sprint = false) {
  return p.skill / 10 * moodRate(p.mood) * (1 + D.GEAR.pc.levels[S.gear.pc].v) * (sprint ? SPRINT : 1);
}
/** 不是本岗位的活，效率打折；创始人是多面手 */
export const helpRate = p => p.founder ? 0.75 : 0.4;
function tireStep(p, working, sprint, recover, dt) {
  if (p.rest) { p.energy = Math.min(100, p.energy + recover * dt); if (p.energy >= 78) p.rest = false; }
  else if (working) { p.energy = Math.max(0, p.energy - (sprint ? 2.6 : 1.5) * dt); if (p.energy < 20) p.rest = true; }
  else p.energy = Math.min(100, p.energy + recover * 0.5 * dt);
}
/** 推进一个项目 dt 天；needs: {role:{all,done}}；返回这段时间算法贡献的点数。 */
function workStep(S, needs, tier, team, sprint, dt) {
  const k = crowd(tier, team.length); let algo = 0;
  for (const p of team) {
    if (p.rest || p.away > 0) continue;
    let left = outputOf(S, p, sprint) * k * dt;
    const own = needs[p.role];
    if (own && own.done < own.all) { const g = Math.min(left, own.all - own.done); own.done += g; left -= g; if (p.role === 'algo') algo += g; }
    if (left > 1e-6) {
      let t = null; for (const r in needs) if (needs[r].done < needs[r].all && (!t || needs[r].all - needs[r].done > needs[t].all - needs[t].done)) t = r;
      if (t) needs[t].done = Math.min(needs[t].all, needs[t].done + left * helpRate(p));
    }
  }
  return algo;
}
const finished = needs => { for (const r in needs) if (needs[r].done < needs[r].all - 1e-6) return false; return true; };
export function progress(needs) { let a = 0, d = 0; for (const r in needs) { a += needs[r].all; d += needs[r].done; } return d / a; }

export function qualityOf(S, tier, team, sprint) {
  if (!team.length) return 0;
  const f = D.FOUNDERS.find(x => x.id === S.founder);
  const skill = sum(team.map(p => p.skill)) / team.length, mood = sum(team.map(p => p.mood)) / team.length;
  return clamp(Math.round(54 + (skill - D.TIERS[tier].ref) * 0.9 + D.GEAR.meet.levels[S.gear.meet].v + (mood - 60) * 0.2 + (f.quality || 0) - (sprint ? 8 : 0)), 15, 100);
}
export const payMul = q => 0.8 + 0.4 * q / 100;

/** 预测：这几个人做这件事要多久。slow 是「没有对口的人、拖在最后」的岗位。 */
export function forecastTeam(S, job, people, sprint = false) {
  const team = people.map(p => ({ ...p }));
  if (!team.length) return { days: Infinity, q: 0, crowd: 1, slow: null };
  const needs = {}; for (const r in job.needs) needs[r] = { ...job.needs[r] };
  const rec = D.GEAR.lounge.levels[S.gear.lounge].v, dt = 0.5;
  let d = 0;
  while (!finished(needs) && d < 240) {
    workStep(S, needs, job.tier, team, sprint, dt);
    for (const p of team) { if (p.away > 0) p.away -= dt; else tireStep(p, true, sprint, rec, dt); }
    d += dt;
  }
  let slow = null; for (const r in job.needs) { const n = job.needs[r]; if (n.done < n.all && !people.some(p => p.role === r) && (!slow || n.all - n.done > job.needs[slow].all - job.needs[slow].done)) slow = r; }
  return { days: d >= 240 ? Infinity : d, q: qualityOf(S, job.tier, people, sprint), crowd: crowd(job.tier, team.length), slow };
}
export const forecast = (S, job, ids, sprint = false) => forecastTeam(S, job, ids.map(id => person(S, id)).filter(Boolean), sprint);
/** 冲刺到底快多少：拿同一套预测，比较冲刺和不冲刺。 */
export function sprintGain(S, job, ids) {
  const a = forecast(S, job, ids, false).days, b = forecast(S, job, ids, true).days;
  return { from: a, to: b, pct: Number.isFinite(a) && Number.isFinite(b) && b > 0 ? Math.round((a / b - 1) * 100) : 0 };
}
/** 推荐阵容：每个岗位先放一个对口的人，不够再加对口的，最后才找人打下手；够用就停。 */
function assemble(S, job, pool, target) {
  const left = pool.slice(), team = []; let best = { days: Infinity, q: 0, crowd: 1, slow: null };
  const take = p => { team.push(p); left.splice(left.indexOf(p), 1); };
  for (const r of Object.keys(job.needs).filter(r => job.needs[r].done < job.needs[r].all).sort((a, b) => job.needs[b].all - job.needs[a].all)) {
    const c = left.filter(p => p.role === r).sort((a, b) => b.skill - a.skill)[0];
    if (!c) continue; const f = forecastTeam(S, job, [...team, c]); if (!team.length || f.days < best.days - 0.4) { take(c); best = f; }
  }
  for (const own of [true, false]) while (best.days > target && team.length < 14) {
    let top = null;
    for (const p of left) { if (!!job.needs[p.role] !== own && !(own && p.founder)) continue; const f = forecastTeam(S, job, [...team, p]), score = Math.min(f.days, 239) - f.q * 0.06; if (!top || score < top.score) top = { p, f, score }; }
    if (!top || (team.length && top.f.days > best.days - 0.6)) break;
    take(top.p); best = top.f;
  }
  return { ids: team.map(p => p.id), ...best };
}
export function recommend(S, job, { pool = null, limit = null } = {}) {
  const r = assemble(S, job, pool || freeStaff(S), limit || (job.days ? job.days * 0.85 : 40));
  return { ...r, ok: job.days ? r.days <= job.days : r.days <= 90 };
}
/** 现在的人做不完时，说清楚差在哪：等谁空出来，还是先招哪种人。 */
export function whyNot(S, job) {
  const all = S.staff.filter(p => !(p.away > 0)), due = job.days || 90;
  if (freeStaff(S).length < all.length && assemble(S, job, all, due * 0.85).days <= due) {
    const p = S.projects.filter(p => p.team.length).map(p => ({ p, d: forecast(S, p, p.team, p.sprint).days })).sort((a, b) => a.d - b.d)[0];
    if (p) return { kind: 'wait', title: p.p.title, days: p.d };
  }
  const lv = S.staff.length > 1 ? sum(S.staff.map(p => p.skill)) / S.staff.length : 30; let best = null;
  for (const r in job.needs) { const f = forecastTeam(S, job, [...all.filter(p => job.needs[p.role] || p.founder), { role: r, skill: lv, mood: 68, energy: 92, founder: false }]); if (!best || f.days < best.days - 0.2) best = { role: r, days: f.days }; }
  return { kind: 'hire', role: best.role, big: best.days > due * 1.6 };
}
/** 每张单只算一次：局面没变就用上次的结果，卡片、提示条、机器人看到的是同一个结论。 */
let fitKey = '', fitMap = new Map();
export function fitOf(S, o) {
  const k = [S.gid, S.rev, Math.floor(S.day), S.gear.pc, S.gear.lounge, S.gear.meet, freeStaff(S).map(p => p.id + (p.rest ? 'r' : '')).join()].join('|');
  if (k !== fitKey) { fitKey = k; fitMap = new Map(); }
  if (!fitMap.has(o.id)) fitMap.set(o.id, recommend(S, o)); return fitMap.get(o.id);
}

/* ---------- 订单 ---------- */
export const trackLevel = (S, k) => { const e = S.tracks[k].exp; let l = 0; D.TRACK_EXP.forEach((x, i) => { if (e >= x) l = i; }); return l; };
export const maxTier = S => { let t = 1; for (let i = 1; i < D.TIERS.length; i++) if (S.rep >= D.TIERS[i].rep) t = i; return t; };
export const parallel = S => D.GEAR.meet.levels[S.gear.meet].cap;
export const boardSize = S => 3 + Math.min(2, S.stage);
/** 还能签的单。已签约、已撤单的会留在列表原位变灰，关掉列表才清走。 */
export const openOrders = S => S.orders.filter(o => !o.gone);
export const openCands = S => S.candidates.filter(c => !c.hired);
export function sweep(S) { S.orders = openOrders(S); S.candidates = openCands(S); }
const freeSlot = S => { let i = 0; while (S.projects.some(p => p.slot === i)) i++; return i; };
export const powerOf = (S, a) => sum(a.map(p => outputOf(S, p)));
export const teamPower = S => powerOf(S, S.staff);
/** 2～3 个人就做得完的单。中后期列表里一直留着，不让剩下的人没单可接。 */
export const isSmall = (S, o) => sum(Object.values(o.needs).map(n => n.all)) / o.days <= teamPower(S) / S.staff.length * 2.4;

/** power：按多少产出来定这张单的大小和期限，不填就按全公司的产出。 */
export function spawnOrder(S, { easy = false, tier = null, bonus = 1, from = '', power = 0, track = null } = {}) {
  const pw = power || teamPower(S), cap = maxTier(S);
  let fit = 1; for (let i = 1; i <= cap; i++) if (pw >= D.TIERS[i].pace * 0.62) fit = i;
  const t = tier || (easy || power ? fit : clamp(fit + pick(S, [-1, 0, 0, 0, 1]), 1, cap)), T = D.TIERS[t];
  if (!track) {
    const w = D.TRACK_KEYS.map(k => S.tracks[k].heat * (S.orders.some(o => o.track === k) ? 0.35 : 1));
    let x = rnd(S) * sum(w); track = D.TRACK_KEYS[0];
    for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) { track = D.TRACK_KEYS[i]; break; } }
  }
  const K = D.TRACKS[track], size = Math.round(range(S, ...T.size));
  // 需求配比：小单只要一两种人，而且优先贴合现有团队，避免「接不了的单」占满列表
  let mix = Object.entries(K.needs).map(([r, v]) => [r, v * range(S, 0.75, 1.25)]);
  const have = new Set((power ? freeStaff(S) : S.staff).map(p => p.role));
  if (t === 1) mix = mix.sort((a, b) => (have.has(b[0]) - have.has(a[0])) || b[1] - a[1]).slice(0, easy && S.staff.length === 1 ? 1 : 2);
  if (t >= 3) mix.push(['biz', 0.16]);
  if (easy || power) mix.forEach(m => { if (!have.has(m[0])) m[1] *= 0.35; });
  const tot = sum(mix.map(m => m[1])), needs = {};
  mix.forEach(([r, v]) => { needs[r] = { all: Math.max(6, Math.round(size * v / tot)), done: 0 }; });
  const all = sum(Object.values(needs).map(n => n.all)), heat = S.tracks[track].heat;
  let pay = all * T.rate * (0.55 + 0.45 * heat) * (1 + 0.04 * trackLevel(S, track)) * range(S, 0.93, 1.08) * bonus;
  const pace = Math.max(T.pace * 0.72, Math.min(T.pace * 1.15, pw * 0.7)); let days = Math.max(12, Math.round(all / pace * 1.45));
  const term = !easy && S.stat.delivered >= 2 && rnd(S) < 0.4 ? pick(S, ['rush', 'care', 'star']) : null;
  if (term === 'rush') { days = Math.max(10, Math.round(days * 0.78)); pay *= 1.28; } else if (term === 'care') pay *= 0.92; else if (term === 'star') pay *= 0.88;
  const jobs = K.jobs[t <= 1 ? 0 : t <= 3 ? 1 : 2], used = new Set([...S.orders, ...S.projects].map(x => x.title)), fresh = jobs.filter(j => !used.has(j));
  const o = { id: uid(S), track, tier: t, title: pick(S, fresh.length ? fresh : jobs), client: from || pick(S, K.clients), needs, pay: Math.round(pay / 100) * 100, days, born: S.day, ttl: Math.round(range(S, 26, 38)), bonus: bonus > 1, term };
  S.orders.push(o); S.lastOrder = S.day; return o;
}
export const depositOf = o => Math.round(o.pay * 0.3 / 100) * 100;
export function signOrder(S, orderId, ids, sprint = false, auto = false) {
  const o = S.orders.find(x => x.id === orderId);
  if (!o || o.gone || !ids.length || S.projects.length >= parallel(S)) return null;
  const deposit = depositOf(o);
  const P = { ...o, needs: Object.fromEntries(Object.entries(o.needs).map(([r, n]) => [r, { ...n }])), kind: 'order', start: S.day, due: S.day + o.days, team: ids.slice(), sprint, paid: deposit, sprintDays: 0, slot: freeSlot(S) };
  o.gone = 'signed'; o.goneAt = S.day; if (auto) S.orders = S.orders.filter(x => x !== o);
  S.projects.push(P); money(S, deposit, 'project');
  note(S, auto ? 'auto' : 'money', auto ? `自动接了「${P.title}」，派了 ${ids.length} 个人` : `签下「${o.title}」，先收三成定金`, { project: P.id, amount: deposit, tab: 'doing' });
  return P;
}
export function setTeam(S, pid, ids) {
  const p = S.projects.find(x => x.id === pid); if (!p) return;
  for (const o of S.projects) if (o !== p) o.team = o.team.filter(i => !ids.includes(i));
  p.team = ids.slice();
}
/** 退单：定金退回去，口碑受损。给「怎么都做不完」留一条出路。 */
export const dropRep = P => P.kind === 'order' ? D.TIERS[P.tier].repGain : 0;
export function dropProject(S, pid) {
  const P = S.projects.find(x => x.id === pid); if (!P) return false;
  S.projects = S.projects.filter(x => x !== P);
  if (P.kind === 'order') { money(S, -P.paid, 'invest'); S.rep = Math.max(0, S.rep - dropRep(P)); }
  note(S, 'bad', P.kind === 'order' ? `退掉了「${P.title}」，定金退回` : `停掉了「${P.title}」`, { amount: P.kind === 'order' ? -P.paid : 0 }); return true;
}
const lateStep = P => P.term === 'rush' ? 0.04 : 0.02;
export function lateMul(S, p, at = S.day) { return p.due ? 1 - clamp(Math.floor(at - p.due) * lateStep(p), 0, 0.5) : 1; }
/** 这张单做完总共能拿多少 */
export const payTotal = (S, P, q, at) => Math.round(P.pay * payMul(q) * lateMul(S, P, at) / 100) * 100;

/** 准时交付涨多少口碑：单越大、品质越高涨得越多；名气已经很大时，同样的单涨得少一些 */
export const repGain = (S, o, q) => D.TIERS[o.tier].repGain * (0.6 + q / 125) * (o.term === 'star' ? 2 : 1) / (1 + S.rep / 500);

function deliver(S, P) {
  const team = P.team.map(id => person(S, id)).filter(Boolean), q = qualityOf(S, P.tier, team, P.sprintDays > 6);
  S.projects = S.projects.filter(x => x !== P);
  const T = S.tracks[P.track], size = sum(Object.values(P.needs).map(n => n.all)), lv = trackLevel(S, P.track);
  T.exp += size; S.stat.delivered++;
  if (trackLevel(S, P.track) > lv) note(S, 'good', `${D.TRACKS[P.track].name}经验升到 ${trackLevel(S, P.track)} 级，这类单报价 +4%`, { tab: 'orders' });
  for (const p of team) { p.boost = clamp(p.boost + 5, -20, 16); p.done++; }
  if (P.kind === 'order') {
    const total = payTotal(S, P, q), rest = Math.max(0, total - P.paid);
    money(S, rest, 'project'); earn(S, P.paid + rest, P.title);
    const onTime = S.day < P.due + 1; // 和扣款规则一致：晚满一天才算迟
    S.stat[onTime ? 'onTime' : 'late']++; S.stat.best = Math.max(S.stat.best, total);
    S.rep = Math.max(0, S.rep + (onTime ? repGain(S, P, q) : -0.4 * D.TIERS[P.tier].repGain));
    if (P.term === 'care') S.contracts.push({ from: P.client, title: P.title, fee: Math.round(P.pay * 0.06 / 100) * 100, left: 6, next: S.day + D.MONTH });
    S.lastDone = { title: P.title, q, client: P.client, track: P.track, tier: P.tier, day: S.day, onTime };
    note(S, onTime ? 'cash' : 'bad', onTime ? `「${P.title}」交付，品质 ${q}，尾款到账` : `「${P.title}」晚交了，尾款被扣`, { amount: rest, fx: 'deliver', slot: P.slot, team: P.team });
  } else if (P.kind === 'product') {
    const n = S.products.filter(x => x.track === P.track).length;
    const pd = { id: uid(S), track: P.track, name: P.title, q, fresh: 1, ver: 1, users: launchUsers(S, P.track, q), born: S.day, hist: [0], cut: 1, size, n };
    S.products.push(pd); mile(S, `「${pd.name}」上线`);
    note(S, 'good', `「${pd.name}」上线了，品质 ${q}`, { tab: 'products', fx: 'launch', slot: P.slot, team: P.team });
  } else {
    const pd = S.products.find(x => x.id === P.product);
    if (pd) { pd.ver++; pd.fresh = 1; pd.q = updatedQ(pd.q, q); }
    note(S, 'good', `「${pd ? pd.name : P.title}」更新到第 ${pd ? pd.ver : 2} 版`, { tab: 'products', fx: 'launch', slot: P.slot, team: P.team });
  }
}

/* ---------- 自家产品 ---------- */
export const productSlots = S => Math.min(3, S.stage);
export const serverCap = S => D.GEAR.server.levels[S.gear.server].v;
export const users = S => sum(S.products.map(p => p.users));
export const arpu = (S, p) => D.TRACKS[p.track].arpu * p.cut * (1 + Math.min(0.3, S.patents * 0.02));
export const productIncome = (S, p) => p.users * arpu(S, p);
export const updatedQ = (was, q) => Math.max(Math.round(was * 0.35 + q * 0.65), Math.min(100, was + 2));
/** 市场愿意给这个产品的用户上限：赛道大小 × 品质 × 新鲜度 × 赛道热度 × 版本。 */
export function demand(S, p) {
  const T = D.TRACKS[p.track];
  return T.market * Math.pow(p.q / 60, 1.5) * (0.35 + 0.65 * p.fresh) * (0.6 + 0.4 * S.tracks[p.track].heat) * (1 + 0.12 * trackLevel(S, p.track)) * (1 + 0.16 * Math.min(8, p.ver - 1));
}
const launchUsers = (S, track, q) => Math.round(demand(S, { track, q, fresh: 1, ver: 1 }) * 0.055 + S.rep * 3);
export function growth(S) { return 0.010 + 0.0003 * sum(onDuty(S, 'sell').map(p => p.skill * moodRate(p.mood))) / Math.max(1, S.products.length); }
/** 新鲜度每天掉多少：有人维护就掉得慢，最多慢六成 */
export const fade = S => 0.0024 * (1 - Math.min(0.6, sum(onDuty(S, 'care').map(p => p.skill)) / 160 / Math.max(1, S.products.length)));
function growStep(p, room, g, dt) { const du = p.users < room ? p.users * g * (1 - p.users / room) : -(p.users - room) * 0.03; p.users = Math.max(20, p.users + du * dt); }
/** 投放：花一笔钱，30 天里每天多涨 2% 用户。离市场上限越远越划算。 */
export const AD = { days: 30, g: 0.02 };
export const adCost = (S, p) => Math.max(6000, Math.round(demand(S, p) * arpu(S, p) * 0.3 / 1000) * 1000);
export const adOn = (S, p) => (p.adUntil || 0) > S.day;
export function adPlan(S, p) {
  const room = Math.min(demand(S, p), Math.max(50, serverCap(S) - (users(S) - p.users))), g = growth(S), a = { users: p.users }, b = { users: p.users }; let gain = 0;
  for (let d = 0; d < 120; d++) { growStep(a, room, g, 1); growStep(b, room, g + (d < AD.days ? AD.g : 0), 1); gain += (b.users - a.users) * arpu(S, p) / D.MONTH; if (d === AD.days - 1) { a.at = a.users; b.at = b.users; } }
  return { cost: adCost(S, p), more: Math.round(b.at - a.at), gain: Math.round(gain), room: 1 - p.users / room };
}
export function startAd(S, id) { const p = S.products.find(x => x.id === id), c = p && adCost(S, p); if (!p || adOn(S, p) || S.cash < c) return false; money(S, -c, 'invest'); p.adUntil = S.day + AD.days; note(S, 'money', `「${p.name}」开始投放`); return true; }
export function productJob(S, track, product = null) {
  const K = D.TRACKS[track], size = product ? 170 + product.size * 0.3 * Math.sqrt(product.ver) : 260 * (1 + 0.75 * S.products.length);
  const needs = {}; for (const r in K.needs) needs[r] = { all: Math.round(size * K.needs[r]), done: 0 };
  const taken = new Set([...S.products.map(p => p.name), ...S.projects.map(p => p.title)]);
  return {
    id: 'job', track, tier: [2, 2, 3, 4, 4][S.stage], needs, days: 0, kind: product ? 'update' : 'product', product: product ? product.id : null,
    title: product ? product.name : K.products.find(n => !taken.has(n)) || K.products[0] + ' Pro',
  };
}
export const productCost = (S, job) => Math.round(sum(Object.values(job.needs).map(n => n.all)) * 55 / 100) * 100;
/** 开工前算账：上线后一年的用户和收入，投入（开发费 + 这段时间的人力）几个月回本。 */
export function productPlan(S, job, q, days, ids = []) {
  const T = { ...S, products: S.products.slice() }, old = job.kind === 'update' ? S.products.find(p => p.id === job.product) : null, g = growth(S), fd = fade(S), cap = serverCap(S), others = users(S) - (old ? old.users : 0);
  const run = p => { let inc = 0, peak = 0, u90 = 0, i90 = 0, back = Infinity; const cost = productCost(S, job) + sum(ids.map(i => person(S, i)).filter(Boolean).map(x => x.pay)) * days / D.MONTH, a = arpu(S, p); const line = [];
    for (let d = 0; d <= 360; d += 2) { growStep(p, Math.min(demand(T, p), Math.max(50, cap - others)), g, 2); p.fresh = Math.max(0.25, p.fresh - fd * 2); inc += p.users * a / 15; line.push(p.users); peak = Math.max(peak, p.users); if (d === 90) { u90 = p.users; i90 = p.users * a; } if (back === Infinity && inc >= cost) back = d / 30; }
    return { cost, u90, i90, peak, income: peak * a, year: inc, back, line, full: peak > (cap - others) * 0.95 }; };
  if (!old) return run({ track: job.track, q, fresh: 1, ver: 1, users: launchUsers(S, job.track, q), cut: 1 });
  const keep = run({ ...old }), up = run({ ...old, q: updatedQ(old.q, q), fresh: 1, ver: old.ver + 1 }), gain = up.year - keep.year;
  return { ...up, q: updatedQ(old.q, q), was: keep, gain, back: gain > 0 ? up.cost / (gain / 12) : Infinity };
}
export function startProduct(S, job, ids, sprint = false) {
  const cost = productCost(S, job);
  if (!ids.length || S.cash < cost || S.projects.length >= parallel(S)) return null;
  if (job.kind === 'product' && S.products.length + S.projects.filter(p => p.kind === 'product').length >= productSlots(S)) return null;
  money(S, -cost, 'invest');
  const P = { ...job, id: uid(S), start: S.day, due: 0, team: ids.slice(), sprint, paid: 0, pay: 0, sprintDays: 0, client: S.company, slot: freeSlot(S) };
  S.projects.push(P); return P;
}
export function closeProduct(S, id) { S.products = S.products.filter(p => p.id !== id); S.projects = S.projects.filter(p => p.product !== id); }

/* ---------- 玩家动作 ---------- */
/** 薪水低于市场价入职的人，说好 120 天内不谈薪水 */
export const DEAL_DAYS = 120;
export function join(S, c) { c.joined = S.day; c.payLv = D.levelOf(c.skill); if (fair(c) < 0.97) c.deal = S.day + DEAL_DAYS; S.staff.push(c); S.stat.hired++; }
export function hire(S, id) {
  const c = S.candidates.find(x => x.id === id), fee = c ? c.pay : 0;
  if (!c || c.hired || seatsFree(S) <= 0 || S.cash < fee) return false;
  c.hired = true; const p = { ...c, mood: 68 }; delete p.hired; money(S, -fee, 'invest'); join(S, p);
  note(S, 'people', `${p.name}入职，${D.ROLES[p.role].name}`, { person: p.id }); return true;
}
export const huntCost = S => [6000, 12000, 25000, 45000, 45000][S.stage];
export function hunt(S, role) { const c = huntCost(S); if (S.cash < c) return false; money(S, -c, 'invest'); refreshCandidates(S, role); return true; }
export function fire(S, id) { const p = person(S, id); if (!p || p.founder) return false; money(S, -p.pay, 'pay'); removePerson(S, id); for (const x of S.staff) if (!x.founder) x.boost = clamp(x.boost - 4, -20, 16); return true; }
export function removePerson(S, id) { S.staff = S.staff.filter(p => p.id !== id); for (const o of S.projects) o.team = o.team.filter(i => i !== id); }
export const raiseTo = p => { const m = D.marketPay(p.skill); return p.pay < m * 0.99 ? m : Math.round(p.pay * 1.08 / 100) * 100; };
export function setPay(S, p, to) { p.pay = to; p.payLv = D.levelOf(p.skill); if (fair(p) >= 0.97) p.deal = 0; }
export function raise(S, id) { const p = person(S, id); if (!p || p.founder) return false; setPay(S, p, raiseTo(p)); p.boost = clamp(p.boost + 7, -20, 16); return true; }
/** 约定期内的人不算「薪水低于市场」 */
export const underpaid = S => S.staff.filter(p => !p.founder && !inDeal(S, p) && fair(p) < 0.93);
export const raiseAllCost = S => sum(underpaid(S).map(p => raiseTo(p) - p.pay));
export function raiseAll(S) { const a = underpaid(S); for (const p of a) raise(S, p.id); return a.length > 0; }
export const trainCost = p => Math.round((4000 + p.skill * 180) / 100) * 100;
export const trainGain = p => Math.max(1, Math.round((100 - p.skill) * 0.13));
export function train(S, id) { const p = person(S, id); if (!p || p.away > 0 || S.cash < trainCost(p)) return false; money(S, -trainCost(p), 'invest'); p.away = 14; p.awayWhy = 'study'; p.gain = trainGain(p); return true; }
export function giveBreak(S, id) { const p = person(S, id); if (!p || p.away > 0) return false; p.away = 5; p.awayWhy = 'break'; return true; }
export function setDuty(S, id, k) { const p = person(S, id); if (p) p.duty = k; }
export function gearLimit(S) { return Math.min(3, S.office + 1); }
export function upgradeGear(S, k) { const l = S.gear[k] + 1, L = D.GEAR[k].levels[l]; if (!L || l > gearLimit(S) || S.cash < L.up) return false; money(S, -L.up, 'invest'); S.gear[k] = l; note(S, 'good', `${D.GEAR[k].name}换成${L.name}`, { fx: 'gear', gear: k }); return true; }
export function moveOffice(S) { const o = D.OFFICES[S.office + 1]; if (!o || S.stage < o.stage || S.cash < o.move) return false; money(S, -o.move, 'invest'); S.office++; for (const p of S.staff) p.boost = clamp(p.boost + 6, -20, 16); mile(S, `搬进${o.name}`); note(S, 'good', `搬进${o.name}，现在有 ${o.seats} 个工位`, { fx: 'move' }); return true; }
export function setPerk(S, i) { S.perk = i; }
export const partyCost = S => 1500 * S.staff.length;
export const partyReady = S => Math.max(0, Math.ceil(S.lastParty + 60 - S.day));
export function party(S) { if (partyReady(S) > 0 || S.cash < partyCost(S)) return false; money(S, -partyCost(S), 'invest'); S.lastParty = S.day; S.partyUntil = S.day + 2; for (const p of S.staff) { p.boost = clamp(p.boost + 9, -20, 18); p.energy = Math.min(100, p.energy + 12); } note(S, 'people', '全员团建，大家心情变好了', { fx: 'party' }); return true; }

/* ---------- 融资与上市 ---------- */
/** 门槛现在打几折（0 = 不打折）。见 data.js 的 EASE。 */
export const easeOf = S => S.ease || 0;
export function goals(S) {
  const cut = 1 - easeOf(S), G = [], N = D.NEED;
  const add = (k, name, now, n, go, o = {}) => { const raw = n * cut, need = o.fmt === 'm' ? Math.round(raw / 10000) * 10000 : Math.ceil(raw - 0.001); G.push({ k, name, now, need, full: n, go, fmt: o.fmt || 'n', ok: S.met || now >= need, p: S.met || now >= need ? 1 : clamp((o.p ?? now / n) / cut, 0, 0.99) }); };
  const all = g => {
    if (g.done) add('done', '交付项目', S.stat.delivered, g.done, 'orders');
    if (g.rep) add('rep', '口碑', Math.floor(S.rep), g.rep, 'orders', { p: S.rep / g.rep });
    if (g.heads) add('heads', '团队人数', S.staff.length, g.heads, 'hire');
    if (g.rev) add('rev', '近 90 天营收', rev90(S), g.rev, 'orders', { fmt: 'm' });
    if (g.profit) add('profit', '近 90 天赚的钱', Math.round(rev90(S) - cost90(S)), g.profit, 'company', { fmt: 'm' });
    if (g.prod) add('prod', '上线自家产品', S.products.length, g.prod, 'products', { p: Math.max(0, ...S.projects.filter(p => p.kind === 'product').map(p => progress(p.needs) * 0.9)) });
    if (g.users) add('users', '产品用户', Math.floor(users(S)), g.users, 'products');
    if (g.share) add('share', '自家产品占营收', Math.round(share90(S) * 100), g.share, 'products', { fmt: 'p' });
    if (g.senior) add('senior', '骨干（L4 以上）', seniors(S), g.senior, 'team', { p: sum(S.staff.map(p => Math.min(1, p.skill / 55) ** 2).sort((a, b) => b - a).slice(0, g.senior)) / g.senior });
    if (g.patent) add('patent', '专利', S.patents, g.patent, 'patent', { p: (S.patents + S.research / patentNeed(S)) / g.patent });
    if (g.mood) add('mood', '平均心情', Math.round(avgMood(S)), g.mood, 'team');
  };
  if (S.stage < 4) all(S.stage === 3 ? N[3][Math.min(2, S.step)] : N[S.stage]);
  return G;
}
/** 目标总进度 0～1：顶栏的进度条、停滞判断和机器人统计都用它 */
/** 有进展就记下来。条件同时齐过一次就锁定：营收滚出窗口也不会收回，什么时候去融资由玩家决定 */
function track(S) { const v = goalScore(S); if (v > S.best.v + 0.002) S.best = { v, day: S.day }; if (S.stage < 4 && v >= 1) S.met = true; return v; }
export const goalScore = S => { const g = goals(S); return g.length ? sum(g.map(x => x.p)) / g.length : 1; };
export const stageReady = S => S.stage < 4 && goals(S).every(g => g.ok);
export const atGate = S => S.stage === 3 && S.step < 2;
function nextChapter(S) { S.stageDay = S.day; S.ease = 0; S.met = false; S.best = { v: goalScore(S), day: S.day }; }
/** choice: 0/1 选投资人，-1 不融资 */
export function advance(S, choice) {
  if (!stageReady(S) || S.stage >= 3) return false;
  const inv = choice >= 0 ? D.INVESTORS[S.stage][choice] : null;
  if (inv) { S.equity *= 1 - inv.eq; money(S, inv.cash, 'funding'); S.stat.raised += inv.cash; }
  S.stage++; nextChapter(S);
  mile(S, inv ? `${D.STAGES[S.stage].name}，${inv.who}投资` : `进入${D.STAGES[S.stage].name}阶段，没有出让股份`);
  S.rep += [0, 6, 20, 40][S.stage];
  note(S, 'good', `公司进入${D.STAGES[S.stage].name}`, { fx: 'stage' });
  refreshCandidates(S); return true;
}
/** 过上市前的一关，选一种奖励 */
export function passGate(S, i) {
  if (!atGate(S) || !stageReady(S)) return false;
  const g = D.GATES[S.step], o = g.opts[i]; if (!o) return false;
  S.step++; nextChapter(S); mile(S, `过了${g.name}，${g.done}`); o.fx.forEach(f => applyFx(S, f));
  note(S, 'good', `${g.name}通过，接下来是${g.next}`, { fx: 'stage' }); return true;
}
export function valuation(S) {
  const heat = sum(D.TRACK_KEYS.map(k => S.tracks[k].heat)) / 4;
  const prod = monthly(S).product * 12, proj = Math.max(0, rev90(S) * 4 - prod);
  return Math.round((prod * 9 + proj * 2.2) * (0.7 + avgMood(S) / 230) * (0.75 + heat * 0.25) * (1 + Math.min(0.3, S.patents * 0.012)) + Math.max(0, S.cash));
}
export function goPublic(S) {
  if (S.stage !== 3 || S.step < 2 || !stageReady(S)) return false;
  const val = valuation(S), years = S.day / D.YEAR, mine = Math.round(val * S.equity);
  S.stage = 4; mile(S, '敲钟上市');
  const score = mine / 1e6 * (years < 3 ? 1.15 : years < 4 ? 1 : 0.85), R = D.RANKS.find(r => score >= r[0]);
  S.ipo = { day: S.day, val, mine, equity: S.equity, rank: R[1], title: R[2] }; return true;
}

/* ---------- 营收时间轴：哪笔钱哪天滚出 90 天窗口，手上的项目哪天补上 ---------- */
export function revOutlook(S, span = 120) {
  const prod = monthly(S).product / D.MONTH, today = Math.floor(S.day), gains = [];
  for (const P of S.projects) if (P.kind === 'order' && P.team.length) { const f = forecast(S, P, P.team, P.sprint); if (f.days <= span) gains.push({ in: f.days, amount: Math.max(P.paid, payTotal(S, P, f.q, S.day + f.days)), title: P.title }); }
  for (const c of S.contracts) for (let i = 0; i < c.left; i++) { const d = c.next + i * D.MONTH - S.day; if (d <= span) gains.push({ in: Math.max(0, d), amount: c.fee, title: `${c.title}维护费`, small: true }); }
  gains.sort((a, b) => a.in - b.in);
  const drops = S.books.filter(b => b.day > today - 90).map(b => ({ in: b.day + 90 - today, amount: b.amount, title: b.title })).sort((a, b) => a.in - b.in);
  const pts = []; for (let t = 0; t <= span; t++) { let v = prod * Math.min(t, 90); for (let i = t; i < 90; i++) v += S.rev90[i]; for (const g of gains) if (g.in <= t && t - g.in < 90) v += g.amount; pts.push(v); }
  const G = goals(S).find(g => g.k === 'rev'), need = G ? G.need : 0, eta = need ? pts.findIndex(v => v >= need) : -1;
  return { pts, gains, drops, need, eta, peak: Math.max(...pts), lack: Math.max(0, need - Math.max(...pts)) };
}

/* ---------- 消息：同类合并，分轻重。真正要玩家拍板的才走 S.event ---------- */
export function note(S, type, text, extra = {}) {
  const n = { id: ++S.nid, day: S.day, type, text, ...extra };
  S.news.push(n); if (S.news.length > 30) S.news.shift();
  S.log.unshift({ day: S.day, type, text, amount: extra.amount }); if (S.log.length > 80) S.log.pop();
}

/* ---------- 时间 ---------- */
export const filingCost = S => D.FILING.cost(S.patents);
export const filingWait = S => Math.max(0, Math.ceil(D.FILING.gap - (S.day - (S.filed ?? -99))));
export function filePatent(S) { const c = filingCost(S); if (filingWait(S) > 0 || S.cash < c) return false; money(S, -c, 'invest'); S.filed = S.day; S.research += patentNeed(S) * D.FILING.boost; grant(S); return true; }
function grant(S) { while (S.research >= patentNeed(S)) { S.research -= patentNeed(S); S.patents++; note(S, 'good', `拿到第 ${S.patents} 项专利，产品单价 +2%`, { fx: 'patent' }); } }
export const patentNeed = S => 220 * Math.pow(1.11, S.patents);
export function tick(S, dt) {
  if (S.over || S.event) return;
  const before = Math.floor(S.day); S.day += dt; const dawn = Math.floor(S.day) > before;
  if (dawn) { for (const k of ['rev90', 'prod90', 'cost90']) { S[k].push(0); S[k].shift(); } S.books = S.books.filter(b => b.day > Math.floor(S.day) - 90); } // 新的一天先翻账本
  const m = monthly(S), d = dt / D.MONTH;
  money(S, -m.pay * d, 'pay'); money(S, -m.rent * d, 'rent'); if (m.gear) money(S, -m.gear * d, 'gear'); if (m.perk) money(S, -m.perk * d, 'perk'); if (m.product) money(S, m.product * d, 'product');

  // 项目
  for (const P of S.projects.slice()) {
    const team = P.team.map(id => person(S, id)).filter(Boolean);
    if (P.sprint) P.sprintDays += dt;
    if (S.day >= S.partyUntil) S.research += workStep(S, P.needs, P.tier, team, P.sprint, dt);
    if (finished(P.needs)) { deliver(S, P); track(S); }
  }
  // 内部任务：攒专利、写案例
  if (S.day >= S.partyUntil) { for (const p of onDuty(S, 'lab')) S.research += outputOf(S, p) * 0.45 * dt; for (const p of onDuty(S, 'brand')) S.rep += p.skill * 0.0011 * dt; }
  grant(S);

  // 人
  const rec = D.GEAR.lounge.levels[S.gear.lounge].v;
  for (const p of S.staff.slice()) {
    if (p.away > 0) {
      p.away -= dt; p.energy = Math.min(100, p.energy + rec * 0.6 * dt);
      if (p.away <= 0) {
        p.away = 0; p.rest = false;
        if (p.awayWhy === 'study') { p.skill = Math.min(96, p.skill + p.gain); note(S, 'people', `${p.name}进修回来，能力 +${p.gain}`, { person: p.id }); }
        else { p.energy = Math.max(p.energy, 90); p.boost = clamp(p.boost + 8, -20, 16); }
      }
      continue;
    }
    const P = projectOf(S, p.id), duty = P ? null : dutyOf(S, p);
    if (S.day >= S.partyUntil) tireStep(p, !!P, P && P.sprint, rec, dt);
    const lv = D.levelOf(p.skill);
    p.skill = Math.min(96, p.skill + (P ? 0.042 : duty === 'train' ? 0.06 : 0.026) * (1 - p.skill / 104) * dt);
    if (D.levelOf(p.skill) > lv) note(S, 'people', p.founder ? `你升到 L${lv + 1} 了` : `${p.name}升到 L${lv + 1}${inDeal(S, p) ? '' : '，市场价也涨了'}`, { person: p.id });
    p.boost *= Math.pow(0.975, dt);
    p.mood += (moodGoal(S, p) - p.mood) * Math.min(1, 0.05 * dt);
    p.low = p.mood < 26 && !p.founder ? p.low + dt : 0;
  }

  // 产品
  if (S.products.length) {
    const g = growth(S), total = users(S), cap = serverCap(S), fd = fade(S);
    for (const p of S.products) { p.fresh = Math.max(0.25, p.fresh - fd * dt); growStep(p, Math.min(demand(S, p), Math.max(50, cap - (total - p.users))), g + (adOn(S, p) ? AD.g : 0), dt); }
  }
  if (dawn) daily(S);
}

function daily(S) {
  const d = Math.floor(S.day);
  for (const k of D.TRACK_KEYS) {
    const T = S.tracks[k];
    T.heat += (T.goal - T.heat) * 0.03;
    if (S.day >= T.next) { T.next = S.day + range(S, 80, 130); const was = T.goal; T.goal = range(S, 0.6, 1.5); if (S.day > 60 && Math.abs(T.goal - was) > 0.35) note(S, 'market', `${D.TRACKS[k].name}${T.goal > was ? '正在升温，报价会涨' : '开始降温，报价会跌'}`, { tab: 'orders' }); }
    if (d % 15 === 0) { T.hist.push(T.heat); if (T.hist.length > 16) T.hist.shift(); }
  }
  if (d % 3 === 0) for (const p of S.products) { p.hist.push(Math.round(p.users)); if (p.hist.length > 80) p.hist.shift(); }

  // 收款：欠款、长约维护费
  for (const r of S.receivables.slice()) if (S.day >= r.day) { S.receivables.splice(S.receivables.indexOf(r), 1); money(S, r.amount, 'project'); earn(S, r.amount, `${r.from}的欠款`); note(S, 'cash', `${r.from}的欠款到账`, { amount: r.amount }); }
  for (const c of S.contracts.slice()) if (S.day >= c.next) { money(S, c.fee, 'project'); earn(S, c.fee, `${c.title}维护费`); c.next += D.MONTH; if (--c.left <= 0) { S.contracts.splice(S.contracts.indexOf(c), 1); note(S, 'cash', `「${c.title}」的长约结束，最后一笔维护费到账`, { amount: c.fee }); } }

  // 订单推送。到期的先变灰标「已撤单」，在列表原位留 10 天
  S.orders = S.orders.filter(o => !o.gone || (o.gone === 'late' && S.day - o.goneAt < 10));
  for (const o of S.orders) if (!o.gone && S.day - o.born >= o.ttl) { o.gone = 'late'; o.goneAt = S.day; }
  const live = openOrders(S), since = S.day - S.lastOrder, sellers = sum(onDuty(S, 'sell').map(p => p.skill));
  const gap = 7.5 / (1 + S.rep / 260 + sellers / 130), free = freeStaff(S).filter(p => !p.rest);
  if (live.length < boardSize(S) + 1) {
    const small = S.stage && S.staff.length >= 5 ? Math.min(2, S.stage) : 0;
    if (since >= 2 && free.length && !live.some(o => fitOf(S, o).ok)) spawnOrder(S, { power: powerOf(S, free) });
    else if (since >= 3 && live.filter(o => isSmall(S, o)).length < small) spawnOrder(S, { power: teamPower(S) / S.staff.length * range(S, 1.9, 3.1) });
    else if (since >= gap && live.length < boardSize(S)) spawnOrder(S);
  }
  if (d % 5 === 0) { S.trail.push([d, Math.round(S.cash)]); if (S.trail.length > 146) S.trail.shift(); }
  if (S.day - S.lastHire >= 30) refreshCandidates(S);
  if (S.auto) autopilot(S);
  for (const p of S.staff) if (p.deal && p.deal <= S.day) { p.deal = 0; if (fair(p) < 0.97) note(S, 'people', `和${p.name}说好的约定期到了，该谈薪水了`, { person: p.id }); }

  // 现金红线
  if (S.cash < 0) {
    if (S.redSince == null) { S.redSince = S.day; note(S, 'bad', '账户见底了，45 天内转正，否则清算', { tab: 'company' }); }
    if (S.day - S.redSince >= 45) { S.over = { why: 'cash', day: S.day }; return; }
  } else S.redSince = null;

  // 目标进度：有进展就记下来；45 天没进展，门槛放宽到又看得见进展为止
  const gs = track(S);
  if (S.stage < 4 && gs < 1 && S.day - S.best.day >= D.EASE.days && easeOf(S) < D.EASE.max) {
    do S.ease = Math.min(D.EASE.max, easeOf(S) + D.EASE.step); while (S.ease < D.EASE.max && goalScore(S) <= S.best.v + 0.002);
    S.best = { v: Math.max(S.best.v, goalScore(S)), day: S.day }; note(S, 'market', `目标一个半月没有进展，门槛放宽到原来的 ${Math.round(100 - S.ease * 100)}%`, { tab: 'company' });
  }

  // 想走的人：先弹事件谈；半年内刚谈过一次的，改用红色提示催，再拖下去就真的走
  const q = S.staff.find(p => p.low > 12);
  if (q && S.day - (S.dir.cd.quit ?? -999) >= 180) { S.dir.cd.quit = S.day; S.dir.n.quit = (S.dir.n.quit || 0) + 1; S.event = { id: 'quit', who: q.id, n: S.dir.n.quit }; }
  else if (q && q.low > 40) { removePerson(S, q.id); S.stat.left++; note(S, 'bad', `${q.name}等了很久没等到改变，离职了`, { tab: 'team' }); }
  else if (d % D.MONTH !== 0) maybeEvent(S);

  if (d % D.MONTH === 0) {
    Object.assign(S.cur, { cash: Math.round(S.cash), users: Math.round(users(S)), mood: Math.round(avgMood(S)), heads: S.staff.length });
    S.months.push(S.cur); if (S.months.length > 120) S.months.shift();
    S.cur = blankMonth(d / D.MONTH);
  }
}

/** 自动接单（A 轮后可开）的规则。界面上的说明直接用 AUTO_RULES，规则和说明不会对不上。 */
export const AUTO_RULES = ['有项目位、至少 2 个人空着时才接', '只接按期做得完的单，留 5% 余量', '品质预计不到 45 的不接', '有几张能接时，挑每天赚得最多的', '不碰自家产品、不开冲刺'];
export function autopilot(S) {
  if (S.stage < 2 || S.projects.length >= parallel(S)) return;
  const free = freeStaff(S).filter(p => !p.rest && p.energy > 45);
  if (free.length < 2) return;
  let best = null;
  for (const o of openOrders(S)) { const r = recommend(S, o, { pool: free }); if (r.days <= o.days * 0.95 && r.q >= 45) { const v = o.pay * payMul(r.q) / r.days; if (!best || v > best.v) best = { o, r, v }; } }
  if (best) signOrder(S, best.o.id, best.r.ids, false, true);
}

/* ---------- 下一步建议：只推一条，按紧急程度排，点了就能直接去做 ---------- */
/** 团队里最缺哪种人：看板上的需求占比，对比现有人手的能力总和 */
export function shortRole(S) {
  const base = { dev: 0.42, algo: 0.25, design: 0.22, biz: 0.11 }, tot = {}; let all = 0;
  for (const o of openOrders(S)) for (const r in o.needs) { tot[r] = (tot[r] || 0) + o.needs[r].all; all += o.needs[r].all; }
  const load = r => sum(S.staff.filter(p => p.role === r).map(p => p.skill)) / (base[r] * 0.7 + (all ? (tot[r] || 0) / all : base[r]) * 0.3);
  return D.ROLE_KEYS.slice().sort((a, b) => load(a) - load(b))[0];
}
/** 谁最需要照顾、该做什么：薪水低就调薪，累了就放假 */
export const bestFix = (S, p) => (!p.founder && fair(p) < 0.97 && !inDeal(S, p) ? 'raise' : p.energy < 45 && !(p.away > 0) ? 'break' : p.founder ? 'break' : 'raise');
/** 空闲的人 90 天内做得出来，才提醒做产品 */
const canMake = (S, t, p) => fitOf(S, { ...productJob(S, t, p), id: p ? `up${p.id}` : `np${t}` }).ok;
export const doableNow = S => openOrders(S).filter(o => fitOf(S, o).ok);
export const snooze = (S, id) => { (S.snooze ||= {})[id] = S.day + 45; };
export const TIGHT = 6; // 跑道少于 6 个月，不推花钱的事
/** 招一个人之后的跑道：对口候选人的平均薪水，没有候选人就按现有同事的平均薪水加一次猎聘费 */
const hireRunway = (S, role) => { const c = openCands(S).filter(c => !role || c.role === role).map(c => c.pay), pay = c.length ? sum(c) / c.length : monthly(S).pay / Math.max(1, S.staff.length - 1) || 12000; return runwayAfter(S, pay + (c.length ? 0 : huntCost(S)), pay); };
/** 下一步该做什么。规则：只推现在就能做成的事；一次一件；按紧急程度排；玩家收起的，45 天内不再推。 */
export function nextStep(S) {
  const say = (id, tone, text, act, more) => ((tone === 'tip' && S.snooze && S.snooze[id] > S.day) ? null : { id, tone, text, act, ...more });
  for (const x of steps(S, say)) if (x) return x;
  return null;
}
function* steps(S, say) {
  const fixed = monthly(S).fixed, run = runway(S), rich = run >= TIGHT, idle = freeStaff(S).filter(p => !p.rest), slot = S.projects.length < parallel(S);
  const can = () => idle.length && slot && doableNow(S).length;
  const afford = (once, per = 0) => rich && S.cash > once && runwayAfter(S, once, per) >= 4; // 花完还得剩 4 个月
  if (S.stage < 4 && stageReady(S)) yield S.stage < 3 ? say('fund', 'go', `可以进入${D.STAGES[S.stage + 1].full}了`, 'fund') : atGate(S) ? say('gate', 'go', `${D.GATES[S.step].name}的条件齐了`, 'gate') : say('ipo', 'go', '条件齐了，去敲钟', 'ipo');
  if (S.redSince != null) { const left = Math.max(0, Math.ceil(45 - (S.day - S.redSince))); yield can() ? say('red', 'bad', `账户是负的，还剩 ${left} 天，先接单`, 'orders') : say('red', 'bad', `账户是负的，还剩 ${left} 天`, 'company'); }
  else if (S.cash < fixed * 1.6 && !can()) { const z = outlook(S, 60).pts.find(p => p[1] < 0); if (z) yield say('thin', 'bad', `照现在的开支，${Math.max(1, Math.ceil(z[0]))} 天内会见底`, 'company'); }
  const mad = S.staff.find(p => p.mood < 34 && !p.founder && !(p.away > 0) && moodGoal(S, p) < p.mood + 3); // 已经在好转的不再催
  if (mad) yield say('mad', 'bad', `${mad.name}快待不下去了`, 'person', { person: mad.id });
  const empty = idle.length && S.projects.find(p => !p.team.length); if (empty) yield say('empty', 'bad', `「${empty.title}」没人在做`, 'project', { project: empty.id });
  if (idle.length) for (const P of S.projects) if (P.due && P.team.length) {
    const now = forecast(S, P, P.team, P.sprint).days; if (S.day + now <= P.due + 0.5) continue;
    if (forecast(S, P, [...P.team, ...idle.map(p => p.id)], P.sprint).days < now * 0.85) yield say('late', 'bad', `「${P.title}」会迟到，加人`, 'project', { project: P.id });
  }
  const making = S.projects.filter(p => p.kind === 'product').length;
  if (slot && idle.length >= 2 && S.products.length + making < productSlots(S) && S.cash > fixed * 2.2 && D.TRACK_KEYS.some(t => canMake(S, t))) yield say('product', 'tip', S.products.length ? '还能再做一款产品' : '做一款自家产品，每月都有收入', 'products');
  const old = slot && idle.length >= 2 && S.cash > fixed && S.products.find(p => p.fresh < 0.62 && !S.projects.some(x => x.product === p.id) && canMake(S, p.track, p));
  if (old) yield say('old', 'tip', `「${old.name}」该更新了`, 'products');
  if (can()) yield say('idle', 'tip', idle.length === 1 ? `${idle[0].founder ? '你' : idle[0].name}有空，可以接一单` : `${idle.length} 个人有空，可以接一单`, 'orders');
  // 只有一个人、差得不多，先攒着，免得隔几天催一次
  const low = underpaid(S); if ((low.length > 1 || low.some(p => fair(p) < 0.92)) && runwayAfter(S, 0, raiseAllCost(S)) >= 2) yield say('pay', 'tip', `${low.length === 1 ? low[0].name : low.length + ' 个人'}的薪水低于市场`, 'team');
  const lim = gearLimit(S), up = k => { const L = D.GEAR[k].levels[S.gear[k] + 1]; return L && S.gear[k] < lim && S.cash * 0.55 > L.up && afford(L.up, L.keep - D.GEAR[k].levels[S.gear[k]].keep); };
  const cap = serverCap(S), load = users(S) / cap, want = sum(S.products.map(p => demand(S, p))) / cap; // want：产品本来能涨到服务器上限的几倍
  if ((load > 0.7 || want > 1.3) && up('server')) yield say('cap', 'tip', load > 0.7 ? `服务器用了 ${Math.round(load * 100)}%，扩容` : `服务器只够 ${wan(cap)}${cap < 1e4 ? " " : ""}人用，扩容`, 'gear', { gear: 'server' });
  if (!slot && idle.length >= 2 && up('meet')) yield say('meet', 'tip', '项目位满了，升级协作区', 'gear', { gear: 'meet' });
  if (avgMood(S) < 62 && S.staff.length > 1 && !partyReady(S) && afford(partyCost(S))) yield say('party', 'tip', '大家心情一般，团建一次', 'gear', { gear: 'party' });
  if (S.stage >= 1 && S.perk < Math.min(3, S.stage) && avgMood(S) < 78 && afford(0, (D.PERKS[S.perk + 1].cost - D.PERKS[S.perk].cost) * S.staff.length)) yield say('perk', 'tip', `福利可以升到「${D.PERKS[S.perk + 1].name}」`, 'gear', { gear: 'perk' });
  const nx = D.OFFICES[S.office + 1]; if (seatsFree(S) === 0 && nx && S.stage >= nx.stage && S.cash * 0.55 > nx.move && runwayAfter(S, nx.move, nx.rent - D.OFFICES[S.office].rent) >= 3) yield say('move', 'tip', `坐满了，搬去${nx.name}`, 'gear', { gear: 'move' });
  const need = shortRole(S), room = seatsFree(S) > 0, short = goals(S).find(g => g.k === 'heads' && !g.ok); // 招人也要算账：入职后还撑得住 3 个月才提醒
  if (room && idle.length <= 2 && S.cash > fixed * 2.6 + 40000 && hireRunway(S, need) >= (short ? 3.5 : 5)) { const r = need; yield say('hire', 'tip', `缺${D.ROLES[r].name}，招一个`, 'hire'); }
  if (short && room && hireRunway(S) >= 3) yield say('heads', 'tip', `离${S.stage === 3 ? D.GATES[S.step].name : D.STAGES[S.stage + 1].full}还差 ${short.need - short.now} 个人，去招人`, 'hire');
  const g = D.GEAR_KEYS.find(k => (k !== 'server' || load > 0.7) && up(k)); if (g) yield say('up-' + g, 'tip', `可以升级${D.GEAR[g].name}了`, 'gear', { gear: g });
  const left = goals(S).filter(x => !x.ok), sen = left.find(x => x.k === 'senior');
  if (sen && afford(20000)) { const p = idle.filter(p => D.levelOf(p.skill) < 4).sort((a, b) => b.skill - a.skill)[0]; if (p) yield say('study', 'tip', `送${p.founder ? '自己' : p.name}去进修，离骨干更近`, 'person', { person: p.id, want: 'train' }); }
  const pat = left.find(x => x.k === 'patent');
  if (pat && !filingWait(S) && afford(filingCost(S))) yield say('patent', 'tip', `专利还差 ${pat.need - pat.now} 项，请事务所集中申请`, 'patent');
  if (!rich && S.stage < 4) { // 手头紧：不推花钱的事，只说清楚卡在哪、在等什么钱
    const next = k => S.gear[k] < lim && D.GEAR[k].levels[S.gear[k] + 1];
    if (load > 0.95 && next('server')) yield say('full', 'calm', `服务器满了，用户停在 ${wan(cap)}`, 'gear', { gear: 'server' });
    if (!slot && idle.length >= 2 && next('meet')) yield say('slots', 'calm', `项目位满了，${idle.length} 个人没单做`, 'gear', { gear: 'meet' });
    const d = outlook(S, 60).drops[0]; if (d) yield say('wait', 'calm', `${Math.max(1, Math.ceil(d.day))} 天后「${d.title}」到账 ${wan(d.amount)}`, 'company');
  }
  if (left.length) {
    const x = left.slice().sort((a, b) => a.p - b.p)[0], f = v => x.fmt === 'm' ? wan(v) : x.fmt === 'p' ? `${Math.round(v)}%` : Math.round(v);
    yield say('goal', 'calm', `目标：${x.name} ${f(Math.max(0, x.now))} / ${f(x.need)}`, 'company');
  }
}
/** 现金预测：按现有团队把手上的项目做完，未来 90 天的账户曲线。 */
export function outlook(S, span = 90) {
  const m = monthly(S), daily = m.net / D.MONTH, drops = [];
  for (const P of S.projects) if (P.kind === 'order' && P.team.length) { const f = forecast(S, P, P.team, P.sprint); if (f.days <= span) drops.push({ day: f.days, amount: Math.max(0, payTotal(S, P, f.q, S.day + f.days) - P.paid), title: P.title }); }
  for (const r of S.receivables) if (r.day - S.day <= span) drops.push({ day: Math.max(0, r.day - S.day), amount: r.amount, title: '欠款' });
  for (const c of S.contracts) for (let i = 0; i < c.left; i++) { const d = c.next + i * D.MONTH - S.day; if (d <= span) drops.push({ day: Math.max(0, d), amount: c.fee, title: `${c.title}维护费`, small: true }); }
  drops.sort((a, b) => a.day - b.day);
  const pts = [[0, S.cash]]; let c = S.cash, d = 0;
  for (const x of drops) { c += daily * (x.day - d); pts.push([x.day, c]); c += x.amount; pts.push([x.day, c]); d = x.day; }
  pts.push([span, c + daily * (span - d)]);
  return { pts, drops, low: Math.min(...pts.map(p => p[1])) };
}
/** 标题页背后的样板公司 */
export function showcase() {
  const S = newGame({ seed: 20261, company: '样板间', founder: 'dev' }); S.stage = 2; S.office = 2; S.gear = { pc: 2, server: 2, lounge: 2, meet: 2 }; S.rep = 90; S.cash = 9e6; S.patents = 5; S.perk = 2;
  for (const r of ['dev', 'dev', 'algo', 'design', 'biz', 'dev', 'algo', 'design', 'dev', 'algo', 'design', 'dev', 'biz']) S.staff.push(makePerson(S, r, 58, { mood: 80 }));
  S.products.push({ id: 9001, track: 'drone', name: '跟拍小蜂', q: 78, fresh: 1, ver: 2, users: 8600, born: 0, hist: [0], cut: 1, size: 300 }, { id: 9002, track: 'ai', name: '随身译员', q: 74, fresh: 1, ver: 1, users: 15400, born: 0, hist: [0], cut: 1, size: 300 });
  S.orders = []; for (let i = 0; i < 4; i++) { const o = spawnOrder(S, { tier: 3 }); for (const r in o.needs) o.needs[r].all *= 3; o.days = 200; const P = signOrder(S, o.id, S.staff.slice(1 + i * 3, 4 + i * 3).map(p => p.id)); if (P) for (const r in P.needs) P.needs[r].done = P.needs[r].all * (0.2 + i * 0.18); }
  sweep(S); S.news = []; S.log = []; return S;
}
export { applyFx, EVENTS };
