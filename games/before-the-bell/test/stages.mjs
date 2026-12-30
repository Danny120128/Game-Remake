// 每一关走了多久、过关时门槛放宽了多少、最后卡在哪一条。用法 node stages.mjs [每组局数=8] [打法…]
// 三种开局各跑一组。这张表用来判断后期是不是在干等：放宽幅度大，说明门槛定高了。
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import * as C from '../src/sim/core.js'; import { act, decide, STYLES } from './pilot.mjs';
const args = process.argv.slice(2), N = +args.find(a => /^\d+$/.test(a)) || 8, WHO = { dev: '工程师', design: '设计师', biz: '销售' }, NAMES = ['车库', '天使', 'A 轮', '规模关', '质量关', '盈利关'];
if (args[0] === 'w') {
  const [, style, founder, n] = args, out = [];
  for (let i = 0; i < +n; i++) {
    const S = C.newGame({ seed: 5000 + i * 131, founder }), st = { sign: 0 }, g = []; let last = 0, step = 0, day0 = 0, miss = '', first = 0;
    while (!S.over && S.stage < 4 && S.day < 2600) {
      if (S.event) decide(S, STYLES[style].lazy); C.tick(S, 0.1); const m = C.goals(S).filter(x => !x.ok).map(x => x.k).join('+'); if (m) miss = m; if (!first && S.stat.delivered) first = S.day;
      if (Math.floor(S.day * 10) % 20 === 0 && !S.event) { const e = S.ease || 0; act(S, style, 0.55, {}, st); if (S.stage !== last || S.step !== step) { g.push({ d: S.day - day0, ease: e, miss }); day0 = S.day; last = S.stage; step = S.step; miss = ''; } }
    }
    out.push({ g, over: !!S.over, day: S.day, first, now: miss, days: S.day - day0 });
  }
  console.log(JSON.stringify(out)); process.exit();
}
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], top = a => { const c = {}; for (const x of a) for (const k of x.split('+')) c[k] = (c[k] || 0) + 1; return Object.entries(c).sort((p, q) => q[1] - p[1]).slice(0, 2).map(x => x[0]).join('、'); };
const styles = args.filter(a => STYLES[a]), q = (styles.length ? styles : ['steady', 'hint', 'novice']).flatMap(s => Object.keys(WHO).map(f => [s, f])), jobs = [...q], res = {};
const run = (s, f) => new Promise(r => { const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), "w", s, f, String(N)]); let o = ''; c.stdout.on('data', d => o += d); c.stderr.pipe(process.stderr); c.on('close', () => r(JSON.parse(o))); });
await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const j = q.shift(); res[j] = await run(...j); } }));
for (const j of jobs) {
  const r = res[j]; console.log(`${j[0]} ${WHO[j[1]]}：上市 ${r.filter(x => x.g.length > 5).length}/${r.length}，破产 ${r.filter(x => x.over).length}，首单第 ${Math.round(med(r.map(x => x.first)))} 天（最慢 ${Math.round(Math.max(...r.map(x => x.first)))}）`);
  console.log('   ' + NAMES.map((n, i) => { const a = r.map(x => x.g[i]).filter(Boolean); return a.length ? `${n} ${(med(a.map(x => x.d)) / 30).toFixed(1)}/${(Math.max(...a.map(x => x.d)) / 30).toFixed(1)} 月 放宽 ${Math.round(med(a.map(x => x.ease)) * 100)}%/${Math.round(Math.max(...a.map(x => x.ease)) * 100)}% 卡 ${top(a.map(x => x.miss))}` : `${n} —`; }).join('\n   '));
  const s = r.filter(x => x.g.length < 6 && !x.over); if (s.length) console.log(`   没走完的停在：${s.map(x => `${NAMES[x.g.length]}（${Math.round(x.days / 30)} 月，差 ${x.now}）`).join('；')}`);
}
