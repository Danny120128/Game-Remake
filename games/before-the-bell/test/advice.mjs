// 建议说得准不准：游戏说「加上他约 N 天」「等 N 天就能接」「快清算了」，就真的走到那天看是不是。用法 node advice.mjs [招人|等人|快进|没活]
import * as C from '../src/sim/core.js'; import * as A from '../src/sim/advice.js'; import * as K from '../src/sim/skip.js'; import { choose } from '../src/sim/director.js'; import { until } from './pilot.mjs'; import { save8 } from './browser.mjs';
const only = process.argv.slice(2), J = o => JSON.parse(JSON.stringify(o)), SAVES = ['01', '02', '03', '04', '05', '06', '07', '08'], FOUNDERS = ['dev', 'design', 'biz']; let bad = 0;
const ok = (what, cond, more = '') => { if (!cond) bad++; console.log(`${cond ? '  好' : '✗ 坏'} ${what}${more !== '' ? '：' + more : ''}`); };
const calm = S => { S.event = null; S.auto = false; S.dir.last = 1e9; C.sweep(S); return S; }; // 不让随机事件和自动接单搅进来，只看建议本身

const jobs = {
  /** 带着一张做不完的单去招人，招到后回来：推荐阵容能按期的，默认就得按期 */
  招人() {
    for (const f of FOUNDERS) {
      let n = 0, can = 0, late = 0, off = 0, old = 0, real = 0;
      for (let i = 0; n < 60 && i < 260; i++) {
        const S = C.newGame({ seed: 31 + i * 17, founder: f });
        for (; S.day < 160; C.tick(S, 0.1)) {
          if (S.event) choose(S, 0); if (Math.floor(S.day * 10) % 20) continue; C.sweep(S);
          if (i % 2 && !S.projects.length && S.day > 12) { const o = C.openOrders(S).find(o => C.fitOf(S, o).ok); if (o) C.signOrder(S, o.id, C.fitOf(S, o).ids); } // 一半的局手上有活，一半没有
          if (C.seatsFree(S) <= 0 || S.day < 5 + i % 40) continue; const x = C.openOrders(S).filter(o => !C.fitOf(S, o).ok).map(o => ({ o, w: C.whyOf(S, o) })).find(x => x.w.role && !x.w.big); if (!x) continue;
          const T = J(S), knew = T.staff.map(p => p.id); T.cash += 2e5; let c = C.openCands(T).filter(c => c.role === x.w.role).sort((a, b) => b.skill - a.skill)[0]; if (!c) { C.hunt(T, x.w.role); c = C.openCands(T)[0]; } C.hire(T, c.id);
          const o = T.orders.find(o => o.id === x.o.id), r = C.comeBack(T, o, { knew }), rec = C.recommend(T, o), fresh = T.staff.filter(p => !knew.includes(p.id)).map(p => p.id); n++;
          if (C.forecast(T, o, fresh).days > o.days) old++; if (rec.ok) { can++; if (!(r.days <= o.days)) late++; }
          if (x.w.who && !x.w.wait) { real++; if (Math.abs(r.days - x.w.days) > 1) off++; }
          const own = [T.staff[0].id], m = C.comeBack(T, o, { knew, picked: own }); if (m.mine && (!m.ids.includes(own[0]) || (m.days > o.days && rec.ok && !(m.better && m.better.days <= o.days)))) late++; // 自己选过的人要保留；还是做不完时要给出能按期的那条路
          break;
        }
      }
      ok(`${f} 开局，招到人回来 ${n} 次`, n >= 50 && !late && can > 0, `推荐能按期的 ${can} 次，默认全部按期；照旧做法（只勾新人）会迟到 ${old} 次`);
      ok(`${f} 「招来某某，约 N 天」和真招来以后一致`, real > 0 && !off, `按真人算的 ${real} 次，对不上 ${off} 次`);
    }
  },
  /** 说「约 N 天后就能接这张」的，走到那天真的能接 */
  等人() {
    let n = 0, lost = 0, far = 0, gone = 0, wrong = 0, all = 0; const err = [];
    const look = (S0, tag) => {
      const S = calm(J(S0));
      for (const o of C.openOrders(S)) {
        if (C.fitOf(S, o).ok && S.projects.length < C.parallel(S)) continue; const w = C.whyNot(S, o); if (w.kind === 'hire') { all++; continue; }
        const T = J(S); let at = null, off = Infinity; while (T.day < S.day + 45 && at == null) { C.tick(T, 0.1); T.event = null; const q = T.orders.find(x => x.id === o.id); if (!q || q.gone) { off = T.day - S.day; break; } if (Math.floor(T.day * 10) % 5 === 0 && T.projects.length < C.parallel(T) && C.recommend(T, q).ok) at = T.day - S.day; }
        if (w.kind === 'wait') { n++; if (at == null) { lost++; console.log(`    ${tag}「${o.title}」说等 ${w.days} 天，结果落空`); } else { err.push(at - w.days); if (Math.abs(at - w.days) > 2) { far++; console.log(`    ${tag}「${o.title}」说等 ${w.days} 天，其实 ${at.toFixed(1)} 天`); } } }
        else { gone++; if (at != null && at + 1.5 < w.left) wrong++; }
      }
    };
    for (const k of SAVES) look(C.migrate(save8(k)), `存档 ${k}`);
    let seed = 100; for (const style of ['steady', 'bold', 'novice', 'hint']) for (const day of [40, 90, 160, 260, 380, 520]) for (const founder of FOUNDERS) { const S = until(S => S.day > day && C.freeStaff(S).length < S.staff.length, { seed: seed += 7, style, founder }); if (S.stage < 4 && !S.over) look(S, `${style} 第 ${day} 天`); }
    ok('说等得到的，走到那天都能接', n > 100 && !lost, `${n} 张，落空 ${lost} 张`); ok('天数误差不超过 2 天', !far, `最多早 ${Math.max(0, -Math.min(...err)).toFixed(1)} 天、晚 ${Math.max(0, ...err).toFixed(1)} 天`);
    ok('说等不到的，也没有冤枉', wrong <= gone * 0.03, `${gone} 张，其中 ${wrong} 张其实等得到；另有 ${all} 张全公司一起也做不完`);
    { const S = calm(C.migrate(save8('07'))), W = C.openOrders(S).map(o => C.whyNot(S, o)); ok('07 四张单：快撤掉的两张不再叫人等', W.filter(w => w.kind === 'gone').length === 2, W.map(w => w.kind === 'wait' ? `等 ${w.days} 天` : w.kind).join('、')); }
    { const S = calm(C.migrate(save8('02'))), o = C.openOrders(S).find(o => o.title === '换电站调度系统'), w = C.whyNot(S, o); ok('02「换电站调度系统」等不到就说等不到', w.kind === 'gone', `${Math.ceil(w.left)} 天后撤单`); }
  },
  /** 离清算不到 3 天，快进一定停；看过警告还要走的，不再反复拦 */
  快进() {
    let n = 0, miss = 0, again = 0, over = 0, blank = 0, block = 0;
    for (let i = 0; i < 120; i++) {
      const S = until(S => S.day > 60 + i * 5 && S.projects.length > 0 && !S.event, { seed: 7000 + i, style: ['steady', 'novice', 'bold'][i % 3], founder: FOUNDERS[i % 3] }); if (!S.projects.length || S.stage > 3) continue; calm(S);
      S.cash = -3e6; S.redSince = S.day - 45 + 1 + i % 24; const P = S.projects.map(P => ({ P, d: C.forecast(S, P, P.team, P.sprint).days })).filter(x => Number.isFinite(x.d)).sort((a, b) => b.d - a.d)[0]; if (!P) continue;
      const c = K.check(S, P.P), dead = C.redLeft(S) < P.d; if (dead !== !!c.cash) block++; if (dead) { if (K.begin(S, P.P.id)) block++; S.cash = 1e6; S.redSince = null; }
      const R = K.begin(S, P.P.id); if (!R) { block++; continue; } if (dead) { S.cash = -3e6; S.redSince = S.day - 45 + 1 + i % 24; R.neg = true; } n++;
      while (R.state === 'run') { K.go(S, R, 1); if (R.state === 'run' && S.cash < 0 && S.redSince != null && C.redLeft(S) <= K.WARN) { miss++; break; } } if (R.why !== 'doom') { if (S.over) miss++; continue; }
      if (!K.resume(S, R)) { miss++; continue; } const id = R.pid; while (R.state === 'run') { K.go(S, R, 1); if (R.why === 'doom') again++; } if (S.over) { over++; if (R.why !== 'over') blank++; } else if (S.projects.some(p => p.id !== id)) { const r2 = K.begin(S, S.projects[0].id); if (r2) { K.go(S, r2, 5); if (r2.why === 'doom') again++; } }
    }
    ok('离清算不到 3 天，快进都停下来', n >= 60 && !miss, `${n} 次`); ok('会先清算的，开始前就写「先处理现金」', !block); ok('看过警告选继续，同一次变负不再拦', !again); ok('真清算了，写明原因', over > 0 && !blank, `${over} 次走到清算`);
    { const S = calm(C.migrate(save8('08'))), o = C.openOrders(S)[2]; C.signOrder(S, o.id, [C.freeStaff(S)[0].id]); const c = K.check(S, S.projects[0]); ok('08 签一张做不及的单，按钮改成「先处理现金」', c.label === '先处理现金' && !K.begin(S, S.projects[0].id), `清算 ${C.redLeft(S).toFixed(1)} 天，做完 ${C.forecast(S, S.projects[0], S.projects[0].team).days} 天`); }
    { const S = C.newGame({ seed: 5 }); calm(S); const o = C.openOrders(S)[0]; C.signOrder(S, o.id, [S.staff[0].id]); ok('现金充足时，快进照常', K.check(S, S.projects[0]).ok); }
  },
  /** 没活干的提示一直在；点了关闭安静 10 天；别的建议现实里至少看得到 20 秒 */
  没活() {
    let games = 0, days = 0, gap = 0, shut = 0;
    for (const f of FOUNDERS) for (let i = 0; i < 6; i++) {
      const S = C.newGame({ seed: 40 + i, founder: f }); S.dir.last = 1e9; const o = C.openOrders(S).find(o => C.fitOf(S, o).ok); C.signOrder(S, o.id, C.fitOf(S, o).ids); while (S.projects.length) C.tick(S, 0.1); games++; const d0 = S.day; let ms = 0;
      while (S.day < d0 + 60) { C.tick(S, 0.1); ms += 50; if (Math.floor(S.day * 10) % 5) continue; if (!A.doableNow(S).length || A.danger(S)) continue; days += 0.5; const n = A.pace(S, A.nextStep(S), ms); if (!n || n.id !== 'allidle') gap++; }
      A.snooze(S, 'allidle'); const d1 = S.day; while (S.day < d1 + 13) { C.tick(S, 0.1); ms += 50; if (Math.floor(S.day * 10) % 5 || !A.doableNow(S).length || A.danger(S)) continue; const n = A.pace(S, A.nextStep(S), ms), on = !!n && n.id === 'allidle'; if (on !== S.day > d1 + 10) shut++; }
    }
    ok('第一单做完后 60 天不操作，提示一直都在', !gap && days > 600, `${games} 局，一共 ${days} 天，缺了 ${gap} 次`); ok('点了关闭，安静 10 天后再出现', !shut);
    for (const [speed, per] of [['1 倍速', 200], ['4 倍速', 50]]) { const S = C.newGame({ seed: 3 }), n = { id: 'old', tone: 'tip' }; let ms = 0; const d0 = S.day; while (S.day < d0 + 90 && A.pace(S, n, ms)) { S.day += 0.1; ms += per; } ok(`${speed}下，别的建议至少留 20 秒、两周`, ms >= 20000 && ms < 40000 && S.day - d0 >= A.STAY, `${(ms / 1000).toFixed(1)} 秒，${(S.day - d0).toFixed(0)} 天`); }
    { const S = C.newGame({ seed: 3 }), n = { id: 'old', tone: 'tip' }; A.pace(S, n, 0); S.day += 5; A.pace(S, n, 5000); A.hide(); S.day += 30; ok('被面板或快进挡住的时间不算', !!A.pace(S, n, 90000)); }
  },
};
for (const [k, f] of Object.entries(jobs)) if (!only.length || only.includes(k)) { console.log(k); f(); }
console.log(bad ? `\n${bad} 项没过` : '\n全部通过'); process.exitCode = bad ? 1 : 0;
