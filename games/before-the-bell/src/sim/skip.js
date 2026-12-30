// 快进到某个项目完成。只省现实里的等待：用同一个 tick、同样大小的步子把全公司往前推，
// 工资、租金、休息、别的项目、自动接单、随机事件、清算都照常发生。不改日期、不填进度。
// 需要玩家做决定就停下来，处理完可以从停下的地方接着走。
import * as C from './core.js';

export const STEP = 0.1, LIMIT = 400; // 每步几天；一次最多跑多少天，防止永远做不完
export const WARN = 3; // 离清算不到几天就先停下来
/** 能不能快进；不能的话按钮上写什么。会先被清算的（cash），除非玩家已经看过警告、说了继续 */
export function check(S, P) {
  if (!P || S.over) return { ok: false, label: '' };
  if (!P.team.length) return { ok: false, label: '先派人' };
  const { days } = C.forecast(S, P, P.team, P.sprint); if (!Number.isFinite(days)) return { ok: false, label: '先加人' };
  if (!told(S) && C.doomIn(S, days) < days) return { ok: false, cash: true, label: '先处理现金' };
  return { ok: true, label: '快进到完成' };
}
const told = S => S.redSince != null && S.redOk === S.redSince;
export function begin(S, pid) {
  const P = S.projects.find(p => p.id === pid); if (!check(S, P).ok || S.event) return null;
  return { gid: S.gid, pid, title: P.title, kind: P.kind, day0: S.day, cash0: S.cash, day: S.day, cash: S.cash, neg: S.cash < 0, last: S.receipts[0] ? S.receipts[0].id : 0, nid: S.nid, done: [], signed: 0, state: 'run', why: '' };
}
const stop = (run, state, why) => { run.state = state; run.why = why; return true; };
/** 走一步。返回 true 表示停下来了，原因在 run.state / run.why 里 */
function one(S, run) {
  const auto = S.autoLog[0]; C.tick(S, STEP); run.day = S.day; run.cash = S.cash;
  if (S.autoLog[0] && S.autoLog[0] !== auto) run.signed++;
  for (const r of S.receipts) { if (r.id === run.last) break; run.done.push(r); } if (S.receipts[0]) run.last = S.receipts[0].id;
  const P = S.projects.find(p => p.id === run.pid);
  if (S.over) return stop(run, 'end', 'over');
  if (!P) return stop(run, 'end', run.done.some(r => r.id === run.pid) ? 'done' : 'gone');
  if (S.event) return stop(run, 'held', 'event');
  if (S.cash < 0 && !run.neg) { run.neg = true; return stop(run, 'held', 'red'); }
  if (S.cash >= 0) run.neg = false; else if (!told(S) && S.redSince != null && C.redLeft(S) <= WARN) return stop(run, 'held', 'doom');
  if (!P.team.length) return stop(run, 'held', 'empty');
  if (S.day - run.day0 > LIMIT) return stop(run, 'held', 'long');
  return false;
}
/** 连着走，最多 n 步；budget 毫秒内没走完就先还给界面 */
export function go(S, run, n = 6, budget = 0) {
  if (run.state !== 'run' || run.gid !== S.gid) return run;
  const t = budget ? performance.now() : 0;
  for (let i = 0; i < n; i++) if (one(S, run) || (budget && performance.now() - t > budget)) break;
  return run;
}
/** 停在事件、缺钱、没人时，处理完接着走 */
export function resume(S, run) {
  if (!run || run.state !== 'held' || run.gid !== S.gid || S.event || S.over) return false;
  const P = S.projects.find(p => p.id === run.pid); if (!P) { stop(run, 'end', C.receiptOf(S, run.pid) ? 'done' : 'gone'); return false; }
  const c = check(S, P); if (!c.ok && !c.cash) { run.why = 'empty'; return false; }
  if (run.why === 'doom') S.redOk = S.redSince; // 看过警告还要继续：这一次变负就不再拦
  run.day0 = run.why === 'long' ? S.day : run.day0; run.neg = S.cash < 0; run.state = 'run'; run.why = ''; return true;
}
export function halt(run) { if (run.state === 'run') stop(run, 'held', 'hand'); }
/** 汇总：过了几天、交付了什么、到账多少、现金一共变了多少 */
export const report = run => ({ days: Math.max(1, Math.round(run.day - run.day0)), got: C.sum(run.done.map(r => r.rest || 0)), net: Math.round(run.cash - run.cash0), done: run.done, signed: run.signed });
