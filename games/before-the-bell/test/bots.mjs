// 自动试玩：五种会玩的打法，加「看提示和目标」「新手」，各跑一批局，检查平衡和不变量。用法 node bots.mjs [局数=20] [打法] [v 详细] [md 输出表格]
import * as C from '../src/sim/core.js';
import * as D from '../src/sim/data.js';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { act, decide, STYLES } from './pilot.mjs';
const ALL = Object.keys(STYLES), NAME = { steady: '稳健', bold: '激进', safe: '保守', lazy: '懒散', reckless: '莽撞', hint: '看提示和目标', novice: '新手' };
const args = process.argv.slice(2), only = args.find(a => ALL.includes(a)), N = +args.find(a => /^\d+$/.test(a)) || 20, verbose = args.includes('v'), part = args.find(a => a.startsWith('p=')), json = args.includes('json');
if (!only) { // 每种打法拆成两个进程同时跑，再合起来统计
  const run = (s, p) => new Promise(r => { const c = spawn(process.execPath, [fileURLToPath(import.meta.url), String(N), s, 'json', `p=${p}`], { stdio: ['ignore', 'pipe', 'inherit'] }); let o = ''; c.stdout.on('data', d => o += d); c.on('close', () => r(JSON.parse(o))); });
  const queue = ALL.flatMap(s => [0, 1].map(p => [s, p])), res = {}; await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const [s, p] = queue.shift(); (res[s] ||= []).push(await run(s, p)); } }));
  let bad = 0; for (const s of ALL) { const rows = res[s].flatMap(r => r.rows), pr = res[s].flatMap(r => r.problems); print(s, rows); if (pr.length) { bad = 1; console.log('  不变量问题：\n   ' + pr.slice(0, 8).join('\n   ')); } }
  process.exit(bad);
}
function print(s, rows) {
  const med = a => a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : NaN, f = (a, k = 1, d = 1) => a.length ? `${(med(a) * k).toFixed(d)}（${(Math.min(...a) * k).toFixed(d)}～${(Math.max(...a) * k).toFixed(d)}）` : '—', M = 1 / 30;
  const g = i => rows.map(r => r.t[i]).filter(Boolean), seg = (a, b) => rows.filter(r => r.t[a] && r.t[b]).map(r => r.t[b] - r.t[a]);
  if (args.includes('md')) { console.log(`| ${NAME[s]} | ${f(g(1), M)} | ${f(seg(1, 2), M)} | ${f(seg(2, 3), M)} | ${f(seg(3, 4), M)} | ${f(g(4), 1 / 360, 2)} | ${rows.filter(r => r.t[4]).length}/${rows.length} | ${Math.round(med(rows.map(r => r.stall)))} / ${Math.round(Math.max(...rows.map(r => r.stall)))} 天 |`); return; }
  const w = k => Math.round(100 * med(rows.map(r => r.share[k]).filter(x => x != null)));
  console.log(`${NAME[s]} 上市 ${rows.filter(r => r.t[4]).length}/${rows.length} 破产 ${rows.filter(r => r.over).length} | 天使 ${f(g(1), M)} A ${f(seg(1, 2), M)} B ${f(seg(2, 3), M)} 敲钟 ${f(seg(3, 4), M)} 月，全程 ${f(g(4), 1 / 360, 2)} 年`);
  console.log(`   停滞中位/最长 ${Math.round(med(rows.map(r => r.stall)))}/${Math.round(Math.max(...rows.map(r => r.stall)))} 天  产品占比 A→B ${w(2)}%  B→敲钟 ${w(3)}%  敲钟前 ${w('end')}%  没单做 ${Math.round(med(rows.map(r => r.idle * 100)))}%  晚交 ${med(rows.map(r => r.late))}/${med(rows.map(r => r.done))}  事件 ${med(rows.map(r => r.ev))}  离职 ${med(rows.map(r => r.left))}  签单 ${med(rows.map(r => r.sign))}  评级 ${rows.map(r => r.rank || '-').join('')}  身价 ${Math.round(med(rows.map(r => r.mine || 0)) / 1e4)} 万  三关 ${f(rows.map(r => r.g1).filter(Boolean), M)} ${f(rows.map(r => r.g2).filter(Boolean), M)}`);
}
const seen = {}, problems = [];
function check(S, tag) {
  const bad = m => { if (problems.length < 20) problems.push(`${tag} 第${S.day.toFixed(1)}天 ${m}`); };
  if (!Number.isFinite(S.cash)) bad('现金不是数字');
  if (S.staff.length > D.OFFICES[S.office].seats) bad(`人数 ${S.staff.length} 超过工位`);
  if (new Set(S.staff.map(p => p.name)).size !== S.staff.length) bad('重名');
  const seenT = new Set();
  for (const P of S.projects) for (const i of P.team) { if (seenT.has(i)) bad('一个人同时在两个项目'); seenT.add(i); if (!C.person(S, i)) bad('项目里有不存在的人'); }
  for (const p of S.staff) if (!(p.mood >= 0 && p.mood <= 100 && p.energy >= 0 && p.energy <= 100)) bad('心情或精力越界');
  for (const p of S.products) if (!(p.users > 0) || p.users > C.serverCap(S) * 1.6 + 5000) bad(`用户数异常 ${p.users}`);
  if (S.projects.length > C.parallel(S)) bad('项目位超限');
  const books = C.sum(S.books.map(b => b.amount)) + C.sum(S.prod90); if (Math.abs(books - C.rev90(S)) > 200) bad(`营收对不上 ${Math.round(books)} / ${Math.round(C.rev90(S))}`);
}
function play(style, seed) {
  const S = C.newGame({ seed, founder: ['dev', 'design', 'biz'][seed % 3] }), st = { t: {}, sign: 0, ev: 0 }, share = {}, cds = {};
  let promised = {}, idle = 0, pd = 0, stall = 0, best = 0, bestAt = 0, last = 0, step = 0; const g = {};
  while (!S.over && S.stage < 4 && S.day < 2600) {
    if (S.event) { const e = S.event.id; if (cds[e] != null && S.day - cds[e] < 179.9) problems.push(`${style}#${seed} 事件 ${e} 隔 ${Math.round(S.day - cds[e])} 天又来`); cds[e] = S.day; const id = decide(S, STYLES[style].lazy); seen[id] = (seen[id] || 0) + 1; st.ev++; }
    C.tick(S, 0.1);
    if (Math.floor(S.day * 10) % 20 === 0 && !S.event) {
      act(S, style, 0, promised, st); check(S, `${style}#${seed}`);
      pd += S.staff.length; idle += C.freeStaff(S).filter(p => !p.rest && p.role !== 'biz').length;
      if (S.stage >= 1 && S.stage < 4) { const k = S.stage; share[k] ||= [0, 0]; share[k][0] += C.sum(S.prod90); share[k][1] += C.rev90(S); share.end = C.share90(S); }
    }
    if (S.stage !== last || S.step !== step) { if (S.stage !== last) st.t[S.stage] = S.day; else g[S.step] = S.day - st.t[3]; last = S.stage; step = S.step; best = 0; bestAt = S.day; }
    const v = C.goalScore(S); if (v > best + 0.001) { best = v; bestAt = S.day; } if (S.stage < 4) stall = Math.max(stall, S.day - bestAt);
  }
  return { S, r: { t: st.t, stall, share: { 2: share[2] && share[2][0] / share[2][1], 3: share[3] && share[3][0] / share[3][1], end: share.end }, idle: idle / pd, over: !!S.over, ev: st.ev, sign: st.sign, late: S.stat.late, done: S.stat.delivered, left: S.stat.left, rank: S.ipo && S.ipo.rank, mine: S.ipo && S.ipo.mine, g1: g[1], g2: g[2] } };
}
const ids = Array.from({ length: N }, (_, i) => i).filter(i => !part || i % 2 === +part.slice(2)), out = ids.map(i => play(only, 1000 + i * 77));
if (json) { console.log(JSON.stringify({ rows: out.map(o => o.r), problems, seen })); process.exit(); }
print(only, out.map(o => o.r));
if (verbose) { for (const { S, r } of out.slice(0, 4)) console.log('   ', JSON.stringify(Object.fromEntries(Object.entries(r.t).map(([k, v]) => [k, Math.round(v)]))), '现金', Math.round(S.cash / 1e4), '人', S.staff.length, '季收', Math.round(C.rev90(S) / 1e4), '季支', Math.round(C.cost90(S) / 1e4), '用户', Math.round(C.users(S)), '心情', Math.round(C.avgMood(S)), '口碑', Math.round(S.rep), '专利', S.patents, 'L4+', C.seniors(S), C.goals(S).filter(g => !g.ok).map(g => g.k + ':' + Math.round(g.now) + '/' + g.need).join(' ')); console.log('    事件', JSON.stringify(seen)); }
if (problems.length) console.log('不变量问题：\n' + problems.join('\n'));
process.exitCode = problems.length ? 1 : 0;
