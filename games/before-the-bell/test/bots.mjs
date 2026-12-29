// 自动试玩：三种风格的机器人各跑一批局，检查平衡和不变量。用法 node bots.mjs [局数]
import * as C from '../src/sim/core.js';
import * as D from '../src/sim/data.js';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { act, decide } from './pilot.mjs';
const ALL = ['steady', 'bold', 'safe', 'lazy', 'reckless'];
const only = process.argv.find(a => ALL.includes(a)), N = +process.argv[2] || 6, verbose = process.argv.includes('v');
if (!only) { // 各风格分开进程同时跑
  const codes = await Promise.all(ALL.map(s => new Promise(r => { const c = spawn(process.execPath, [fileURLToPath(import.meta.url), N, s, verbose ? 'v' : ''], { stdio: ['ignore', 'pipe', 'inherit'] }); let o = ''; c.stdout.on('data', d => o += d); c.on('close', x => { process.stdout.write(o); r(x); }); })));
  process.exit(codes.some(Boolean) ? 1 : 0);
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
}
function play(style, seed) {
  const S = C.newGame({ seed, founder: ['dev', 'design', 'biz'][seed % 3] });
  const st = { t: {}, minCash: 1e9, idle: 0, pd: 0, ev: 0, err: [] };
  const spend = style === 'bold' ? 0.75 : style === 'safe' ? 0.35 : 0.55;
  let promised = {};
  while (!S.over && S.stage < 4 && S.day < 1800) {
    if (S.event) { const id = decide(S, style === 'lazy'); seen[id] = (seen[id] || 0) + 1; st.ev++; }
    C.tick(S, 0.1);
    if (Math.floor(S.day * 10) % 20 === 0) {
      act(S, style, spend, promised, st); check(S, `${style}#${seed}`);
      st.minCash = Math.min(st.minCash, S.cash);
      st.pd += S.staff.length; st.idle += S.staff.filter(p => C.doing(S, p) === 'idle').length;
    }
    if (S.stage !== st.last) { st.t[S.stage] = Math.round(S.day); st.last = S.stage; }
  }
  return { S, st };
}
const styles = [only];
for (const s of styles) {
  const out = []; for (let i = 0; i < N; i++) out.push(play(s, 1000 + i * 77));
  const win = out.filter(o => o.S.stage === 4), med = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const tt = k => { const a = out.map(o => o.st.t[k]).filter(Boolean); return a.length ? med(a) : '-'; };
  console.log(`${s.padEnd(7)} 上市 ${win.length}/${N}  破产 ${out.filter(o => o.S.over).length}  天使/A/B/上市 ${tt(1)}/${tt(2)}/${tt(3)}/${tt(4)}  最低现金中位 ${Math.round(med(out.map(o => o.st.minCash)) / 1e4)}万  闲置率 ${Math.round(100 * out.reduce((a, o) => a + o.st.idle / o.st.pd, 0) / N)}%  晚交 ${(out.reduce((a, o) => a + o.S.stat.late, 0) / N).toFixed(1)}/${(out.reduce((a, o) => a + o.S.stat.delivered, 0) / N).toFixed(0)}  事件 ${(out.reduce((a, o) => a + o.st.ev, 0) / N).toFixed(0)}  离职 ${(out.reduce((a, o) => a + o.S.stat.left, 0) / N).toFixed(1)}  评级 ${win.map(o => o.S.ipo.rank).join('')}  身价中位 ${win.length ? Math.round(med(win.map(o => o.S.ipo.mine)) / 1e4) : 0}万`);
  if (verbose) for (const { S, st } of out.slice(0, 3)) console.log('   ', JSON.stringify(st.t), '现金', Math.round(S.cash / 1e4), '人', S.staff.length, '季收', Math.round(C.rev90(S) / 1e4), '季支', Math.round(C.cost90(S) / 1e4), '用户', Math.round(C.users(S)), '心情', Math.round(C.avgMood(S)), '口碑', Math.round(S.rep), '专利', S.patents, 'L4+', C.seniors(S), C.goals(S).filter(g => !g.ok).map(g => g.k + ':' + Math.round(g.now) + '/' + g.need).join(' '));
}
if (verbose) console.log('    事件', JSON.stringify(seen));
if (problems.length) console.log('不变量问题：\n' + problems.join('\n'));
process.exitCode = problems.length ? 1 : 0;
