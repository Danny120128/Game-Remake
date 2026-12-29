// 经营内核：纯逻辑，不碰界面。界面、3D 场景和测试机器人都只通过这里读写状态。
import * as D from './data.js';
import { maybeEvent, applyFx, wan } from './director.js';

export const VERSION = 1;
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

/* ---------- 开局 ---------- */
export function newGame({ company = '新芽科技', founder = 'dev', me = '你', seed = Date.now() | 0 } = {}) {
  const f = D.FOUNDERS.find(x => x.id === founder) || D.FOUNDERS[0];
  const S = {
    v: VERSION, gid: `${seed}`, seed, uid: 0, nameI: 0, company, founder: f.id, day: 0, stage: 0, equity: 1,
    cash: 200000 + (f.cash || 0), rep: 4 + (f.rep || 0), research: 0, patents: 0,
    office: 0, perk: 0, gear: { pc: 0, server: 0, lounge: 0, meet: 0 },
    staff: [], candidates: [], orders: [], projects: [], products: [], receivables: [],
    tracks: {}, log: [], event: null, over: null, ipo: null,
    lastOrder: -9, lastHire: 0, lastParty: -99, partyUntil: -1, redSince: null, auto: false,
    dir: { last: 0, lastBad: -60, cd: {} }, months: [], cur: blankMonth(0), rev90: Array(90).fill(0), cost90: Array(90).fill(0),
    stat: { delivered: 0, onTime: 0, late: 0, hired: 0, left: 0, best: 0, raised: 0, milestones: [] }, news: [], nid: 0, trail: [],
  };
  S.nameI = Math.floor(rnd(S) * D.NAME_SPACE);
  D.TRACK_KEYS.forEach((k, i) => { S.tracks[k] = { heat: 1, goal: range(S, 0.8, 1.25), exp: 0, hist: Array(8).fill(1), next: 20 + i * 18 }; });
  S.staff.push(makePerson(S, f.role, f.skill, { name: me, founder: true, pay: 0, mood: 80, look: f.look }));
  refreshCandidates(S);
  spawnOrder(S, { easy: true });
  spawnOrder(S, { easy: true });
  mile(S, `${company}在车库里开张`);
  return S;
}
function blankMonth(i) { return { i, project: 0, product: 0, funding: 0, other: 0, pay: 0, rent: 0, gear: 0, perk: 0, invest: 0, cash: 0, users: 0, mood: 0, heads: 0 }; }
function mile(S, text) { S.stat.milestones.push({ day: S.day, text }); }

export function makePerson(S, role, skill, more = {}) {
  let name;
  const used = new Set([...S.staff, ...S.candidates].map(p => p.name));
  do { name = D.nameAt(S.nameI++ % D.NAME_SPACE); } while (used.has(name));
  skill = clamp(skill, 12, 96);
  const pay = D.marketPay(skill);
  return {
    id: uid(S), name, role, skill, mood: 66, energy: 92, pay, look: Math.floor(rnd(S) * 1e6), boost: 0,
    rest: false, away: 0, awayWhy: '', idle: 0, low: 0, done: 0, joined: S.day, founder: false, ...more,
  };
}

/* ---------- 钱：唯一的进出口，保证每一分都进报表 ---------- */
export function money(S, amount, cat) {
  S.cash += amount;
  S.cur[cat] += Math.abs(amount);
  if (cat === 'project' || cat === 'product') S.rev90[89] += amount;
  else if (amount < 0 && cat !== 'funding') S.cost90[89] += -amount;
}
export const sum = a => a.reduce((x, y) => x + y, 0);
export const rev90 = S => sum(S.rev90);
export const cost90 = S => sum(S.cost90);
export function monthly(S) {
  const pay = sum(S.staff.map(p => p.pay));
  const rent = D.OFFICES[S.office].rent;
  const gear = sum(D.GEAR_KEYS.map(k => D.GEAR[k].levels[S.gear[k]].keep));
  const perk = D.PERKS[S.perk].cost * S.staff.length;
  const product = sum(S.products.map(p => productIncome(S, p)));
  const fixed = pay + rent + gear + perk;
  return { pay, rent, gear, perk, fixed, product, net: product - fixed };
}
/** 不再接任何新单，现金还能撑几个月。固定收入已经覆盖开支时返回 Infinity。 */
export function runway(S) { const m = monthly(S); return m.net >= 0 ? Infinity : Math.max(0, S.cash) / -m.net; }

/* ---------- 人 ---------- */
export const person = (S, id) => S.staff.find(p => p.id === id);
export const projectOf = (S, id) => S.projects.find(p => p.team.includes(id));
export const seatsFree = S => D.OFFICES[S.office].seats - S.staff.length;
export const avgMood = S => sum(S.staff.map(p => p.mood)) / S.staff.length;
export const fair = p => p.founder ? 1 : p.pay / D.marketPay(p.skill);
export const seniors = S => S.staff.filter(p => D.levelOf(p.skill) >= 4).length;
/** 一个人现在在干什么。界面文字和 3D 动作都用这一个判断，避免画面和逻辑对不上。 */
export function doing(S, p) {
  if (p.away > 0) return 'away';
  if (S.day < S.partyUntil) return 'party';
  if (p.rest) return 'rest';
  if (projectOf(S, p.id)) return 'work';
  return p.role === 'biz' ? 'sell' : 'idle';
}
/** 心情由哪些原因组成。心情每天向这个目标靠近，所以每一项都能被玩家改变。 */
export function moodParts(S, p) {
  const out = [{ k: '基础', v: 48 }];
  const f = fair(p);
  if (p.founder) out.push({ k: '自己的公司', v: 18 });
  else out.push({ k: f >= 1.02 ? '薪水高于市场' : f < 0.97 ? '薪水低于市场' : '薪水公道', v: Math.round(clamp((f - 1) * 90, -28, 14)) + (f >= 0.97 ? 5 : 0) });
  out.push({ k: D.OFFICES[S.office].name, v: D.OFFICES[S.office].comfort });
  out.push({ k: D.GEAR.lounge.levels[S.gear.lounge].name, v: D.GEAR.lounge.levels[S.gear.lounge].mood });
  out.push({ k: D.PERKS[S.perk].name, v: D.PERKS[S.perk].mood });
  if (p.energy < 40) out.push({ k: '太累了', v: -Math.round((40 - p.energy) * 0.5) });
  const pr = projectOf(S, p.id);
  if (pr && pr.sprint) out.push({ k: '正在冲刺', v: -12 });
  if (p.idle > 20 && p.role !== 'biz' && !p.founder) out.push({ k: '太久没活干', v: -8 });
  if (Math.abs(p.boost) >= 1) out.push({ k: p.boost > 0 ? '最近的好事' : '最近的糟心事', v: Math.round(p.boost) });
  return out.filter(x => x.v !== 0 || x.k === '薪水公道');
}
export const moodGoal = (S, p) => clamp(sum(moodParts(S, p).map(x => x.v)), 0, 100);

export function refreshCandidates(S, role = null) {
  const mean = [27, 37, 49, 61, 68][S.stage];
  const roles = role ? [role, role, role] : shuffle(S, D.ROLE_KEYS.slice());
  S.candidates = roles.map(r => {
    const c = makePerson(S, r, mean + gauss(S) * 9 + (role ? 3 : 0));
    const off = pick(S, [0.94, 1, 1, 1.06]);
    c.pay = Math.round(D.marketPay(c.skill) * off / 100) * 100;
    return c;
  });
  S.lastHire = S.day;
}
function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- 干活：预测和实际用同一套公式，所以预计天数是可信的 ---------- */
export const crowd = (tier, n) => { const free = tier * 2 + 1; return n <= free ? 1 : Math.max(0.5, 1 - (n - free) * 0.07); };
const moodRate = m => 0.7 + 0.45 * m / 100;
export function outputOf(S, p, sprint = false) {
  return p.skill / 10 * moodRate(p.mood) * (1 + D.GEAR.pc.levels[S.gear.pc].v) * (sprint ? 1.35 : 1);
}
function tireStep(p, working, sprint, recover, dt) {
  if (p.rest) { p.energy = Math.min(100, p.energy + recover * dt); if (p.energy >= 78) p.rest = false; }
  else if (working) { p.energy = Math.max(0, p.energy - (sprint ? 3.1 : 1.5) * dt); if (p.energy < 20) p.rest = true; }
  else p.energy = Math.min(100, p.energy + recover * 0.5 * dt);
}
/** 推进一个项目 dt 天；needs: {role:{all,done}}；返回这段时间算法贡献的点数。 */
function workStep(S, needs, tier, team, sprint, dt) {
  const act = team.filter(p => !p.rest && !(p.away > 0));
  const k = crowd(tier, team.length);
  let algo = 0;
  for (const p of act) {
    let left = outputOf(S, p, sprint) * k * dt;
    const own = needs[p.role];
    if (own && own.done < own.all) { const g = Math.min(left, own.all - own.done); own.done += g; left -= g; if (p.role === 'algo') algo += g; }
    if (left > 1e-6) {
      // 本职做完就去帮别人，效率打折；创始人是多面手
      let t = null; for (const r in needs) if (needs[r].done < needs[r].all && (!t || needs[r].all - needs[r].done > needs[t].all - needs[t].done)) t = r;
      if (t) needs[t].done = Math.min(needs[t].all, needs[t].done + left * (p.founder ? 0.75 : 0.35));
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

/** 预测：这几个人做这件事要多久。 */
export function forecast(S, job, ids, sprint = false) {
  const team = ids.map(id => person(S, id)).filter(Boolean).map(p => ({ ...p }));
  if (!team.length) return { days: Infinity, q: 0, team: 0, crowd: 1 };
  const needs = {}; for (const r in job.needs) needs[r] = { ...job.needs[r] };
  const rec = D.GEAR.lounge.levels[S.gear.lounge].v, dt = 0.5;
  let d = 0;
  while (!finished(needs) && d < 240) {
    workStep(S, needs, job.tier, team, sprint, dt);
    for (const p of team) { if (p.away > 0) p.away -= dt; else tireStep(p, true, sprint, rec, dt); }
    d += dt;
  }
  return { days: d >= 240 ? Infinity : d, q: qualityOf(S, job.tier, ids.map(id => person(S, id)).filter(Boolean), sprint), crowd: crowd(job.tier, team.length) };
}
/** 推荐阵容：先补最大的缺口，够用就停，不会把全公司都塞进一个小单。 */
export function recommend(S, job, { pool = null, limit = null } = {}) {
  const free = (pool || S.staff.filter(p => !projectOf(S, p.id) && !(p.away > 0))).slice();
  const target = limit || (job.days ? job.days * 0.8 : 45);
  let ids = [], best = { days: Infinity, q: 0 };
  while (free.length && ids.length < 14) {
    let top = null;
    for (const p of free) {
      const f = forecast(S, job, [...ids, p.id]);
      const score = Math.min(f.days, 239) - f.q * 0.06 + (job.needs[p.role] ? 0 : 1.5);
      if (!top || score < top.score) top = { p, f, score };
    }
    if (ids.length && top.f.days > best.days - 0.6) break;
    ids.push(top.p.id); free.splice(free.indexOf(top.p), 1); best = top.f;
    if (best.days <= target) break;
  }
  return { ids, ...best };
}

/* ---------- 订单 ---------- */
export const trackLevel = (S, k) => { const e = S.tracks[k].exp; let l = 0; D.TRACK_EXP.forEach((x, i) => { if (e >= x) l = i; }); return l; };
export const maxTier = S => { let t = 1; for (let i = 1; i < D.TIERS.length; i++) if (S.rep >= D.TIERS[i].rep) t = i; return t; };
export const parallel = S => D.GEAR.meet.levels[S.gear.meet].cap;
export const boardSize = S => 3 + Math.min(2, S.stage);
const freeSlot = S => { let i = 0; while (S.projects.some(p => p.slot === i)) i++; return i; };
export const teamPower = S => sum(S.staff.map(p => outputOf(S, p)));

export function spawnOrder(S, { easy = false, tier = null, bonus = 1, from = '' } = {}) {
  const power = teamPower(S), cap = maxTier(S);
  let fit = 1; for (let i = 1; i <= cap; i++) if (power >= D.TIERS[i].pace * 0.62) fit = i;
  const t = tier || (easy ? fit : clamp(fit + pick(S, [-1, 0, 0, 0, 1]), 1, cap));
  const T = D.TIERS[t];
  const w = D.TRACK_KEYS.map(k => S.tracks[k].heat * (S.orders.some(o => o.track === k) ? 0.35 : 1));
  let x = rnd(S) * sum(w), track = D.TRACK_KEYS[0];
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) { track = D.TRACK_KEYS[i]; break; } }
  const K = D.TRACKS[track];
  const size = Math.round(range(S, ...T.size));
  // 需求配比：小单只要一两种人，而且优先贴合现有团队，避免「接不了的单」占满列表
  let mix = Object.entries(K.needs).map(([r, v]) => [r, v * range(S, 0.75, 1.25)]);
  const have = new Set(S.staff.map(p => p.role));
  if (t === 1) mix = mix.sort((a, b) => (have.has(b[0]) - have.has(a[0])) || b[1] - a[1]).slice(0, easy && S.staff.length === 1 ? 1 : 2);
  if (t >= 3) mix.push(['biz', 0.16]);
  if (easy && t <= 2) mix.forEach(m => { if (!have.has(m[0])) m[1] *= 0.35; });
  const tot = sum(mix.map(m => m[1]));
  const needs = {}; mix.forEach(([r, v]) => { needs[r] = { all: Math.max(6, Math.round(size * v / tot)), done: 0 }; });
  const all = sum(Object.values(needs).map(n => n.all));
  const heat = S.tracks[track].heat;
  const pay = Math.round(all * T.rate * (0.55 + 0.45 * heat) * (1 + 0.04 * trackLevel(S, track)) * range(S, 0.93, 1.08) * bonus / 100) * 100;
  const pace = Math.max(T.pace * 0.72, Math.min(T.pace * 1.15, power * 0.7));
  const o = {
    id: uid(S), track, tier: t, title: pick(S, K.jobs[t <= 1 ? 0 : t <= 3 ? 1 : 2]), client: from || pick(S, K.clients),
    needs, pay, days: Math.max(12, Math.round(all / pace * 1.45)), born: S.day, ttl: Math.round(range(S, 24, 34)), bonus: bonus > 1,
  };
  S.orders.push(o); S.lastOrder = S.day;
  return o;
}
export function orderDoable(S, o) { const r = recommend(S, o); return r.days <= o.days; }

export function signOrder(S, orderId, ids, sprint = false) {
  const o = S.orders.find(x => x.id === orderId);
  if (!o || !ids.length || S.projects.length >= parallel(S)) return null;
  S.orders = S.orders.filter(x => x !== o);
  const deposit = Math.round(o.pay * 0.3 / 100) * 100;
  const P = { ...o, kind: 'order', start: S.day, due: S.day + o.days, team: ids.slice(), sprint, paid: deposit, sprintDays: 0, slot: freeSlot(S) };
  S.projects.push(P); money(S, deposit, 'project');
  note(S, 'money', `签下「${o.title}」，先收三成定金`, { project: P.id, amount: deposit });
  return P;
}
export function setTeam(S, pid, ids) {
  const p = S.projects.find(x => x.id === pid); if (!p) return;
  for (const o of S.projects) if (o !== p) o.team = o.team.filter(i => !ids.includes(i));
  p.team = ids.slice();
}
export function lateMul(S, p, at = S.day) { return p.due ? 1 - clamp(Math.floor(at - p.due) * 0.02, 0, 0.45) : 1; }

function deliver(S, P) {
  const team = P.team.map(id => person(S, id)).filter(Boolean);
  const q = qualityOf(S, P.tier, team, P.sprintDays > 6);
  S.projects = S.projects.filter(x => x !== P);
  const T = S.tracks[P.track], size = sum(Object.values(P.needs).map(n => n.all));
  const lv = trackLevel(S, P.track);
  T.exp += size; S.stat.delivered++;
  if (trackLevel(S, P.track) > lv) note(S, 'good', `${D.TRACKS[P.track].name}经验升到 ${trackLevel(S, P.track)} 级，这类单报价 +4%`, { tab: 'orders' });
  for (const p of team) { p.boost = clamp(p.boost + 5, -20, 16); p.done++; }
  if (P.kind === 'order') {
    const late = lateMul(S, P), total = Math.round(P.pay * payMul(q) * late / 100) * 100, rest = Math.max(0, total - P.paid);
    money(S, rest, 'project');
    const onTime = S.day < P.due + 1; // 和扣款规则一致：晚满一天才算迟
    S.stat[onTime ? 'onTime' : 'late']++; S.stat.best = Math.max(S.stat.best, total);
    S.rep = Math.max(0, S.rep + D.TIERS[P.tier].repGain * (onTime ? 0.6 + q / 125 : -0.4));
    S.lastDone = { title: P.title, q, client: P.client, track: P.track, tier: P.tier, day: S.day, onTime };
    note(S, onTime ? 'cash' : 'bad', onTime ? `「${P.title}」交付，品质 ${q}，尾款到账` : `「${P.title}」晚交了，尾款被扣`, { amount: rest, fx: 'deliver', slot: P.slot, team: P.team });
  } else if (P.kind === 'product') {
    const n = S.products.filter(x => x.track === P.track).length;
    const pd = { id: uid(S), track: P.track, name: P.title, q, fresh: 1, ver: 1, users: 120 + S.rep * 4, born: S.day, hist: [0], cut: 1, size, n };
    S.products.push(pd);
    mile(S, `「${pd.name}」上线`);
    note(S, 'good', `「${pd.name}」上线了，品质 ${q}`, { tab: 'products', fx: 'launch', slot: P.slot, team: P.team });
  } else {
    const pd = S.products.find(x => x.id === P.product);
    if (pd) { pd.ver++; pd.fresh = 1; pd.q = Math.max(Math.round(pd.q * 0.35 + q * 0.65), Math.min(100, pd.q + 2)); }
    note(S, 'good', `「${pd ? pd.name : P.title}」更新到第 ${pd ? pd.ver : 2} 版`, { tab: 'products', fx: 'launch', slot: P.slot, team: P.team });
  }
}

/* ---------- 自家产品 ---------- */
export const productSlots = S => Math.min(3, S.stage);
export const serverCap = S => D.GEAR.server.levels[S.gear.server].v;
export const users = S => sum(S.products.map(p => p.users));
export const arpu = (S, p) => D.TRACKS[p.track].arpu * p.cut * (1 + Math.min(0.3, S.patents * 0.02));
export const productIncome = (S, p) => p.users * arpu(S, p);
/** 市场愿意给这个产品的用户上限：赛道大小 × 品质 × 新鲜度 × 赛道热度。 */
export function demand(S, p) {
  const T = D.TRACKS[p.track];
  return T.market * Math.pow(p.q / 60, 1.5) * (0.35 + 0.65 * p.fresh) * (0.6 + 0.4 * S.tracks[p.track].heat) * (1 + 0.12 * trackLevel(S, p.track)) * (1 + 0.15 * Math.min(4, p.ver - 1));
}
export function growth(S) { return 0.02 + 0.0007 * sum(S.staff.filter(p => doing(S, p) === 'sell').map(p => p.skill * moodRate(p.mood))) / Math.max(1, S.products.length); }
export function productJob(S, track, product = null) {
  const K = D.TRACKS[track], size = product ? 190 + product.size * 0.35 * Math.sqrt(product.ver) : 260 * (1 + 0.75 * S.products.length);
  const needs = {}; for (const r in K.needs) needs[r] = { all: Math.round(size * K.needs[r]), done: 0 };
  const taken = new Set([...S.products.map(p => p.name), ...S.projects.map(p => p.title)]);
  return {
    track, tier: [2, 2, 3, 4, 4][S.stage], needs, days: 0, kind: product ? 'update' : 'product', product: product ? product.id : null,
    title: product ? product.name : K.products.find(n => !taken.has(n)) || K.products[0] + ' Pro',
  };
}
export const productCost = (S, job) => Math.round(sum(Object.values(job.needs).map(n => n.all)) * 55 / 100) * 100;
export function startProduct(S, job, ids, sprint = false) {
  const cost = productCost(S, job);
  if (!ids.length || S.cash < cost || S.projects.length >= parallel(S)) return null;
  if (job.kind === 'product' && S.products.length + S.projects.filter(p => p.kind === 'product').length >= productSlots(S)) return null;
  money(S, -cost, 'invest');
  const P = { ...job, id: uid(S), start: S.day, due: 0, team: ids.slice(), sprint, paid: 0, pay: 0, sprintDays: 0, client: S.company, slot: freeSlot(S) };
  S.projects.push(P);
  return P;
}
export function closeProduct(S, id) { S.products = S.products.filter(p => p.id !== id); S.projects = S.projects.filter(p => p.product !== id); }

/* ---------- 玩家动作 ---------- */
export function hire(S, id) {
  const c = S.candidates.find(x => x.id === id), fee = c ? c.pay : 0;
  if (!c || seatsFree(S) <= 0 || S.cash < fee) return false;
  S.candidates = S.candidates.filter(x => x !== c);
  c.joined = S.day; c.mood = 68; money(S, -fee, 'invest'); S.staff.push(c); S.stat.hired++;
  note(S, 'people', `${c.name}入职，${D.ROLES[c.role].name}`, { person: c.id });
  return true;
}
export const huntCost = S => [6000, 12000, 25000, 45000, 45000][S.stage];
export function hunt(S, role) { const c = huntCost(S); if (S.cash < c) return false; money(S, -c, 'invest'); refreshCandidates(S, role); return true; }
export function fire(S, id) { const p = person(S, id); if (!p || p.founder) return false; money(S, -p.pay, 'pay'); removePerson(S, id); for (const x of S.staff) if (!x.founder) x.boost = clamp(x.boost - 4, -20, 16); return true; }
export function removePerson(S, id) { S.staff = S.staff.filter(p => p.id !== id); for (const o of S.projects) o.team = o.team.filter(i => i !== id); }
export function raise(S, id) { const p = person(S, id); if (!p || p.founder) return; const m = D.marketPay(p.skill); const up = p.pay < m * 0.99; p.pay = up ? m : Math.round(p.pay * 1.08 / 100) * 100; p.boost = clamp(p.boost + 7, -20, 16); }
export const underpaid = S => S.staff.filter(p => !p.founder && fair(p) < 0.93);
export function raiseAll(S) { for (const p of underpaid(S)) raise(S, p.id); }
export const trainCost = p => Math.round((4000 + p.skill * 180) / 100) * 100;
export const trainGain = p => Math.max(1, Math.round((100 - p.skill) * 0.13));
export function train(S, id) { const p = person(S, id); if (!p || p.away > 0 || S.cash < trainCost(p)) return false; money(S, -trainCost(p), 'invest'); p.away = 14; p.awayWhy = 'study'; p.gain = trainGain(p); return true; }
export function giveBreak(S, id) { const p = person(S, id); if (!p || p.away > 0) return false; p.away = 5; p.awayWhy = 'break'; return true; }
export function gearLimit(S) { return Math.min(3, S.office + 1); }
export function upgradeGear(S, k) { const l = S.gear[k] + 1, L = D.GEAR[k].levels[l]; if (!L || l > gearLimit(S) || S.cash < L.up) return false; money(S, -L.up, 'invest'); S.gear[k] = l; note(S, 'good', `${D.GEAR[k].name}换成${L.name}`, { fx: 'gear', gear: k }); return true; }
export function moveOffice(S) { const o = D.OFFICES[S.office + 1]; if (!o || S.stage < o.stage || S.cash < o.move) return false; money(S, -o.move, 'invest'); S.office++; for (const p of S.staff) p.boost = clamp(p.boost + 6, -20, 16); mile(S, `搬进${o.name}`); note(S, 'good', `搬进${o.name}，现在有 ${o.seats} 个工位`, { fx: 'move' }); return true; }
export function setPerk(S, i) { S.perk = i; }
export const partyCost = S => 1500 * S.staff.length;
export const partyReady = S => Math.max(0, Math.ceil(S.lastParty + 60 - S.day));
export function party(S) { if (partyReady(S) > 0 || S.cash < partyCost(S)) return false; money(S, -partyCost(S), 'invest'); S.lastParty = S.day; S.partyUntil = S.day + 2; for (const p of S.staff) { p.boost = clamp(p.boost + 9, -20, 18); p.energy = Math.min(100, p.energy + 12); } note(S, 'people', '全员团建，大家心情变好了', { fx: 'party' }); return true; }

/* ---------- 融资与上市 ---------- */
const goal = (k, name, now, need, go, fmt = 'n') => ({ k, name, now, need, go, fmt, ok: now >= need });
export function goals(S) {
  switch (S.stage) {
    case 0: return [goal('done', '交付项目', S.stat.delivered, 4, 'orders'), goal('rep', '口碑', Math.floor(S.rep), 16, 'orders')];
    case 1: return [goal('heads', '团队人数', S.staff.length, 6, 'team'), goal('rev', '近 90 天营收', rev90(S), 420000, 'orders', 'm'), goal('prod', '上线自家产品', S.products.length, 1, 'products')];
    case 2: return [goal('heads', '团队人数', S.staff.length, 12, 'team'), goal('rev', '近 90 天营收', rev90(S), 1500000, 'orders', 'm'), goal('users', '产品用户', Math.floor(users(S)), 8000, 'products'), goal('mood', '平均心情', Math.round(avgMood(S)), 60, 'team')];
    case 3: return [goal('rev', '近 90 天营收', rev90(S), 4500000, 'orders', 'm'), goal('profit', '近 90 天赚的钱', rev90(S) - cost90(S), 1200000, 'company', 'm'), goal('users', '产品用户', Math.floor(users(S)), 50000, 'products'), goal('senior', '骨干（L4 以上）', seniors(S), 10, 'team'), goal('patent', '专利', S.patents, 6, 'orders'), goal('mood', '平均心情', Math.round(avgMood(S)), 68, 'team')];
    default: return [];
  }
}
export const stageReady = S => S.stage < 4 && goals(S).every(g => g.ok);
/** choice: 0/1 选投资人，-1 不融资 */
export function advance(S, choice) {
  if (!stageReady(S) || S.stage >= 3) return false;
  const inv = choice >= 0 ? D.INVESTORS[S.stage][choice] : null;
  if (inv) { S.equity *= 1 - inv.eq; money(S, inv.cash, 'funding'); S.stat.raised += inv.cash; }
  S.stage++;
  mile(S, inv ? `${D.STAGES[S.stage].name}，${inv.who}投资` : `进入${D.STAGES[S.stage].name}阶段，没有出让股份`);
  S.rep += [0, 6, 20, 40][S.stage];
  note(S, 'good', `公司进入${D.STAGES[S.stage].name}`, { fx: 'stage' });
  refreshCandidates(S);
  return true;
}
export function valuation(S) {
  const heat = sum(D.TRACK_KEYS.map(k => S.tracks[k].heat)) / 4;
  const prod = S.cur ? monthly(S).product * 12 : 0, proj = Math.max(0, rev90(S) * 4 - prod);
  return Math.round((prod * 9 + proj * 2.2) * (0.7 + avgMood(S) / 230) * (0.75 + heat * 0.25) * (1 + Math.min(0.3, S.patents * 0.012)) + Math.max(0, S.cash));
}
export function goPublic(S) {
  if (S.stage !== 3 || !stageReady(S)) return false;
  const val = valuation(S), years = S.day / D.YEAR, mine = Math.round(val * S.equity);
  S.stage = 4; mile(S, '敲钟上市');
  const score = mine / 1e6 * (years < 2 ? 1.25 : years < 3 ? 1 : 0.85);
  const rank = score > 200 ? ['S', '时代公司'] : score > 115 ? ['A', '行业头部'] : score > 60 ? ['B', '稳稳当当'] : ['C', '有惊无险'];
  S.ipo = { day: S.day, val, mine, equity: S.equity, rank: rank[0], title: rank[1] };
  return true;
}

/* ---------- 消息：同类合并，分轻重。真正要玩家拍板的才走 S.event ---------- */
export function note(S, type, text, extra = {}) {
  const n = { id: ++S.nid, day: S.day, type, text, ...extra };
  S.news.push(n); if (S.news.length > 30) S.news.shift();
  S.log.unshift({ day: S.day, type, text, amount: extra.amount }); if (S.log.length > 80) S.log.pop();
}

/* ---------- 时间 ---------- */
export function tick(S, dt) {
  if (S.over || S.event) return;
  const before = Math.floor(S.day); S.day += dt;
  const m = monthly(S), d = dt / D.MONTH;
  money(S, -m.pay * d, 'pay'); money(S, -m.rent * d, 'rent'); if (m.gear) money(S, -m.gear * d, 'gear'); if (m.perk) money(S, -m.perk * d, 'perk'); if (m.product) money(S, m.product * d, 'product');

  // 项目
  for (const P of S.projects.slice()) {
    const team = P.team.map(id => person(S, id)).filter(Boolean);
    if (P.sprint) P.sprintDays += dt;
    if (S.day >= S.partyUntil) S.research += workStep(S, P.needs, P.tier, team, P.sprint, dt);
    if (finished(P.needs)) deliver(S, P);
  }
  const need = 220 * Math.pow(1.11, S.patents);
  if (S.research >= need) { S.research -= need; S.patents++; note(S, 'good', `拿到第 ${S.patents} 项专利，产品单价 +2%`, { fx: 'patent' }); }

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
    const P = projectOf(S, p.id), selling = !P && p.role === 'biz';
    if (S.day >= S.partyUntil) tireStep(p, !!P, P && P.sprint, rec, dt);
    if (P || selling) p.idle = 0; else p.idle += dt;
    const lv = D.levelOf(p.skill);
    p.skill = Math.min(96, p.skill + (P ? 0.042 : selling ? 0.026 : 0.012) * (1 - p.skill / 104) * dt);
    if (D.levelOf(p.skill) > lv) note(S, 'people', p.founder ? `你升到 L${lv + 1} 了` : `${p.name}升到 L${lv + 1}，市场价也涨了`, { person: p.id });
    p.boost *= Math.pow(0.975, dt);
    p.mood += (moodGoal(S, p) - p.mood) * Math.min(1, 0.05 * dt);
    p.low = p.mood < 26 && !p.founder ? p.low + dt : 0;
  }

  // 产品
  if (S.products.length) {
    const g = growth(S), total = users(S), cap = serverCap(S);
    for (const p of S.products) {
      p.fresh = Math.max(0.25, p.fresh - 0.0024 * dt);
      const room = Math.min(demand(S, p), Math.max(50, cap - (total - p.users)));
      const du = p.users < room ? p.users * g * (1 - p.users / room) : -(p.users - room) * 0.03;
      p.users = Math.max(20, p.users + du * dt);
    }
  }

  if (Math.floor(S.day) > before) daily(S);
}

function daily(S) {
  const d = Math.floor(S.day);
  S.rev90.push(0); S.rev90.shift(); S.cost90.push(0); S.cost90.shift();
  for (const k of D.TRACK_KEYS) {
    const T = S.tracks[k];
    T.heat += (T.goal - T.heat) * 0.03;
    if (S.day >= T.next) { T.next = S.day + range(S, 80, 130); const was = T.goal; T.goal = clamp(range(S, 0.6, 1.5), 0.6, 1.5); if (S.day > 60 && Math.abs(T.goal - was) > 0.35) note(S, 'market', `${D.TRACKS[k].name}${T.goal > was ? '正在升温，报价会涨' : '开始降温，报价会跌'}`, { tab: 'orders' }); }
    if (d % 15 === 0) { T.hist.push(T.heat); if (T.hist.length > 16) T.hist.shift(); }
  }
  if (d % 3 === 0) for (const p of S.products) { p.hist.push(Math.round(p.users)); if (p.hist.length > 80) p.hist.shift(); }

  // 收款
  for (const r of S.receivables.slice()) if (S.day >= r.day) { S.receivables.splice(S.receivables.indexOf(r), 1); money(S, r.amount, 'project'); note(S, 'cash', `${r.from}的欠款到账`, { amount: r.amount }); }

  // 订单推送：过期自动撤下；只要没有一张「现有团队按期做得完」的单，就优先补一张做得了的
  S.orders = S.orders.filter(o => S.day - o.born < o.ttl);
  const sellers = sum(S.staff.filter(p => doing(S, p) === 'sell').map(p => p.skill));
  const gap = 7.5 / (1 + S.rep / 260 + sellers / 130);
  if (S.orders.length < boardSize(S)) {
    const since = S.day - S.lastOrder;
    const free = S.staff.some(p => doing(S, p) === 'idle' || (p.founder && doing(S, p) === 'sell'));
    if (since >= 2 && free && !S.orders.some(o => orderDoable(S, o))) spawnOrder(S, { easy: true });
    else if (since >= gap) spawnOrder(S);
  }
  if (d % 5 === 0) { S.trail.push([d, Math.round(S.cash)]); if (S.trail.length > 146) S.trail.shift(); }
  if (S.day - S.lastHire >= 30) refreshCandidates(S);
  if (S.auto) autopilot(S);

  // 现金红线
  if (S.cash < 0) {
    if (S.redSince == null) { S.redSince = S.day; note(S, 'bad', '账户见底了，45 天内转正，否则清算', { tab: 'company' }); }
    if (S.day - S.redSince >= 45) { S.over = { why: 'cash', day: S.day }; return; }
  } else S.redSince = null;

  // 离职预警有 12 天缓冲，不会突然走人
  const q = S.staff.find(p => p.low > 12);
  if (q) S.event = { id: 'quit', who: q.id };
  else if (d % D.MONTH !== 0) maybeEvent(S);

  if (d % D.MONTH === 0) {
    Object.assign(S.cur, { cash: Math.round(S.cash), users: Math.round(users(S)), mood: Math.round(avgMood(S)), heads: S.staff.length });
    S.months.push(S.cur); if (S.months.length > 120) S.months.shift();
    S.cur = blankMonth(d / D.MONTH);
  }
}

/** 运营总监：A 轮后可开，把闲着的人派到按期做得完的单上。 */
export function autopilot(S) {
  if (S.stage < 2 || S.projects.length >= parallel(S)) return;
  const free = S.staff.filter(p => !projectOf(S, p.id) && !(p.away > 0) && !p.rest && p.energy > 45);
  if (free.length < 2) return;
  let best = null;
  for (const o of S.orders) { const r = recommend(S, o, { pool: free }); if (r.days <= o.days * 0.95 && r.q >= 45) { const v = o.pay * payMul(r.q) / r.days; if (!best || v > best.v) best = { o, r, v }; } }
  if (best) signOrder(S, best.o.id, best.r.ids);
}

/* ---------- 下一步建议：只推一条，按紧急程度排，点了就能直接去做 ---------- */
const freeIds = S => S.staff.filter(p => !projectOf(S, p.id) && !(p.away > 0));
/** 团队里最缺哪种人：看板上的需求占比，对比现有人手的能力总和 */
export function shortRole(S) {
  const base = { dev: 0.42, algo: 0.25, design: 0.22, biz: 0.11 }, tot = {}; let all = 0;
  for (const o of S.orders) for (const r in o.needs) { tot[r] = (tot[r] || 0) + o.needs[r].all; all += o.needs[r].all; }
  const load = r => sum(S.staff.filter(p => p.role === r).map(p => p.skill)) / (base[r] * 0.7 + (all ? (tot[r] || 0) / all : base[r]) * 0.3);
  return D.ROLE_KEYS.slice().sort((a, b) => load(a) - load(b))[0];
}
/** 谁最需要照顾、该做什么：薪水低就调薪，累了就放假 */
export const bestFix = (S, p) => (!p.founder && fair(p) < 0.97 ? 'raise' : p.energy < 45 && !(p.away > 0) ? 'break' : p.founder ? 'break' : 'raise');
/** 现在空着的人接得下、来得及的订单。算起来不便宜，局面没变就用上次的结果。 */
let fitKey = '', fitList = [];
export function doableNow(S) {
  const k = [S.gid, Math.floor(S.day / 2), S.orders.map(o => o.id), freeIds(S).map(p => p.id), S.gear.pc].join('|');
  if (k !== fitKey) { fitKey = k; fitList = S.orders.filter(o => recommend(S, o).days <= o.days).map(o => o.id); }
  return fitList;
}
export const snooze = (S, id) => { (S.snooze ||= {})[id] = S.day + 45; };
/** 下一步该做什么。规则：只推现在就能做成的事；一次一件；按紧急程度排；玩家收起的，45 天内不再推。 */
export function nextStep(S) {
  const say = (id, tone, text, act, more) => ((tone === 'tip' && S.snooze && S.snooze[id] > S.day) ? null : { id, tone, text, act, ...more });
  for (const x of steps(S, say)) if (x) return x;
  return null;
}
function* steps(S, say) {
  const fixed = monthly(S).fixed, idle = S.staff.filter(p => doing(S, p) === 'idle' || (p.founder && doing(S, p) === 'sell')), slot = S.projects.length < parallel(S);
  const can = () => idle.length && slot && doableNow(S).length;
  if (S.stage < 4 && stageReady(S)) yield S.stage === 3 ? say('ipo', 'go', '条件齐了，去敲钟', 'ipo') : say('fund', 'go', `可以进入${D.STAGES[S.stage + 1].full}了`, 'fund');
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
  if (slot && idle.length >= 2 && S.products.length + making < productSlots(S) && S.cash > fixed * 2.2) yield say('product', 'tip', S.products.length ? '还能再做一款产品' : '做一款自家产品，每月都有收入', 'products');
  const old = slot && idle.length >= 2 && S.cash > fixed && S.products.find(p => p.fresh < 0.62 && !S.projects.some(x => x.product === p.id));
  if (old) yield say('old', 'tip', `「${old.name}」该更新了`, 'products');
  if (can()) yield say('idle', 'tip', idle.length === 1 ? `${idle[0].founder ? '你' : idle[0].name}闲着，接一单` : `${idle.length} 个人闲着，接一单`, 'orders');
  if (underpaid(S).length) { const low = underpaid(S); yield say('pay', 'tip', `${low.length === 1 ? low[0].name : low.length + ' 个人'}的薪水低于市场`, 'team'); }
  const lim = gearLimit(S), rich = v => S.cash > v / 0.55 + fixed;
  const up = k => { const L = D.GEAR[k].levels[S.gear[k] + 1]; return L && S.gear[k] < lim && rich(L.up); };
  if (S.products.length && users(S) > serverCap(S) * 0.88 && up('server')) yield say('cap', 'tip', '服务器快满了，扩容', 'gear', { gear: 'server' });
  if (!slot && idle.length >= 2 && up('meet')) yield say('meet', 'tip', '项目位满了，升级协作区', 'gear', { gear: 'meet' });
  if (avgMood(S) < 62 && S.staff.length > 1 && !partyReady(S) && S.cash > partyCost(S) + fixed) yield say('party', 'tip', '大家心情一般，团建一次', 'gear', { gear: 'party' });
  if (S.stage >= 1 && S.perk < Math.min(3, S.stage) && S.cash > fixed * 2 && runway(S) > 3) yield say('perk', 'tip', `福利可以升到「${D.PERKS[S.perk + 1].name}」`, 'gear', { gear: 'perk' });
  const nx = D.OFFICES[S.office + 1]; if (seatsFree(S) === 0 && nx && S.stage >= nx.stage && S.cash * 0.55 > nx.move + fixed * 0.5) yield say('move', 'tip', `坐满了，搬去${nx.name}`, 'gear', { gear: 'move' });
  if (seatsFree(S) > 0 && idle.length <= 1 && S.cash > fixed * 3.2 + 40000) { const r = shortRole(S); yield say('hire', 'tip', `缺${D.ROLES[r].name}，招一个`, 'hire'); }
  const g = D.GEAR_KEYS.find(up); if (g) yield say('up-' + g, 'tip', `可以升级${D.GEAR[g].name}了`, 'gear', { gear: g });
  const left = goals(S).filter(x => !x.ok), sen = left.find(x => x.k === 'senior');
  if (sen && S.cash > fixed * 2) { const p = S.staff.filter(p => D.levelOf(p.skill) < 4 && !(p.away > 0) && !projectOf(S, p.id)).sort((a, b) => b.skill - a.skill)[0]; if (p) yield say('study', 'tip', `送${p.founder ? '自己' : p.name}去进修，离骨干更近`, 'person', { person: p.id, want: 'train' }); }
  if (left.length) { const x = left.sort((a, b) => a.now / a.need - b.now / b.need)[0], f = v => x.fmt === 'm' ? wan(v) : Math.round(v); yield say('goal', 'calm', `目标：${x.name} ${f(Math.max(0, x.now))} / ${f(x.need)}`, 'company'); }
}
/** 现金预测：按现有团队把手上的项目做完，未来 90 天的账户曲线。 */
export function outlook(S, span = 90) {
  const m = monthly(S), daily = m.net / D.MONTH, drops = [];
  for (const P of S.projects) if (P.kind === 'order' && P.team.length) { const f = forecast(S, P, P.team, P.sprint); if (f.days <= span) { const at = S.day + f.days, total = P.pay * payMul(f.q) * lateMul(S, P, at); drops.push({ day: f.days, amount: Math.max(0, total - P.paid), title: P.title }); } }
  for (const r of S.receivables) if (r.day - S.day <= span) drops.push({ day: r.day - S.day, amount: r.amount, title: '欠款到账' });
  drops.sort((a, b) => a.day - b.day);
  const pts = [[0, S.cash]]; let c = S.cash, d = 0;
  for (const x of drops) { c += daily * (x.day - d); pts.push([x.day, c]); c += x.amount; pts.push([x.day, c]); d = x.day; }
  pts.push([span, c + daily * (span - d)]);
  return { pts, drops, low: Math.min(...pts.map(p => p[1])) };
}
/** 标题页背后的样板公司 */
export function showcase() {
  const S = newGame({ seed: 20261, company: '样板间', founder: 'dev' }); S.stage = 2; S.office = 2; S.gear = { pc: 2, server: 2, lounge: 2, meet: 2 }; S.rep = 90; S.cash = 9e6; S.patents = 5; S.perk = 2;
  const roles = ['dev', 'dev', 'algo', 'design', 'biz', 'dev', 'algo', 'design', 'dev', 'algo', 'design', 'dev', 'biz'];
  for (const r of roles) S.staff.push(makePerson(S, r, 58, { mood: 80 }));
  S.products.push({ id: 9001, track: 'drone', name: '跟拍小蜂', q: 78, fresh: 1, ver: 2, users: 8600, born: 0, hist: [0], cut: 1, size: 300 }, { id: 9002, track: 'ai', name: '随身译员', q: 74, fresh: 1, ver: 1, users: 15400, born: 0, hist: [0], cut: 1, size: 300 });
  S.orders = []; for (let i = 0; i < 4; i++) { const o = spawnOrder(S, { tier: 3 }); for (const r in o.needs) o.needs[r].all *= 3; o.days = 200; const P = signOrder(S, o.id, S.staff.slice(1 + i * 3, 4 + i * 3).map(p => p.id)); if (P) for (const r in P.needs) P.needs[r].done = P.needs[r].all * (0.2 + i * 0.18); }
  S.news = []; S.log = []; return S;
}
export { applyFx };
