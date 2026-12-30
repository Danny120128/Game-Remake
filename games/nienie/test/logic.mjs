// 规则核对（不开浏览器）：壳怎么裂、软芯留不留凹痕、分享链接和存档。用法 node games/nienie/test/logic.mjs
import { makeCore, makeShell, rng } from '../src/geom.js';
import { Fracture, force } from '../src/shell.js';
import { Core } from '../src/core.js';
import { resolve, PRESETS } from '../src/styles.js';

// 存档用的 localStorage：Node 里没有，先放一个假的
const LS = new Map(); globalThis.localStorage = { getItem: k => LS.has(k) ? LS.get(k) : null, setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k) };
globalThis.location = { href: 'https://games.danny120.net/nienie/' };
const R = await import('../src/recipe.js');

let bad = 0; const ok = (what, cond, extra = '') => { if (!cond) bad++; console.log(`${cond ? '  好' : '✗ 坏'} ${what}${extra !== '' ? '：' + extra : ''}`); };
const DT = 1 / 60, ext = m => Math.max(m.hi[0] - m.lo[0], m.hi[2] - m.lo[2]) / 2, d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** 和场景里一样：在 c 处按住 sec 秒，再放手等 after 秒 */
function hold(fr, c, rf, sec, after = 1) { for (let t = 0; t < sec; t += DT) { fr.load(c, force(t), rf * 1.05, DT); fr.update(DT); } for (let t = 0; t < after; t += DT) fr.update(DT); return fr.take(); }

for (const p of PRESETS) {
  const P = resolve({ id: p.id }), m = makeCore(P.shape), sh = makeShell(m, P.shell, 11), e = ext(m), rf = 0.2 * e, np = sh.pieces.length;
  // 结构：片数、邻接对称、每片连在一起
  const sym = sh.pieces.every(a => a.nb.every(j => sh.pieces[j].nb.includes(a.id)));
  ok(`${p.name} 壳切成 ${np} 片，邻居关系对称`, np >= 40 && np <= 100 && sym);
  // 正面朝上、离中心最近的一片当作按的位置
  const front = sh.pieces.filter(a => a.normal[1] > 0.3).sort((a, b) => Math.hypot(a.center[0], a.center[2]) - Math.hypot(b.center[0], b.center[2]))[0], c = front.center;
  // 轻点：0.2 秒以内松手，不碎，也不出裂纹
  let fr = new Fracture(sh, P.shell, rng(3), m.P); for (let k = 0; k < 8; k++) hold(fr, c, rf, 0.2, 0.3);
  ok(`${p.name} 连点 8 下不会碎，也没有裂纹`, fr.broken === 0 && Math.max(...fr.D) < 0.18, `最大损伤 ${Math.max(...fr.D).toFixed(2)}`);
  // 按住：一定会裂，第一片就是按的那片
  fr = new Fracture(sh, P.shell, rng(5), m.P); const ev = hold(fr, c, rf, 2.5, 1.2), first = ev.find(x => x.type === 'break');
  ok(`${p.name} 按住 2.5 秒一定裂，从按的位置开始`, !!first && d3(sh.pieces[first.i].center, c) < rf * 0.8, first ? `第一片离指尖 ${(d3(sh.pieces[first.i].center, c) / e).toFixed(2)}` : '没裂');
  let t1 = 0; { const f2 = new Fracture(sh, P.shell, rng(5), m.P); for (let t = 0; t < 4 && !f2.broken; t += DT) { f2.load(c, force(t), rf * 1.05, DT); f2.update(DT); t1 = t; } }
  ok(`${p.name} 裂开要按 ${t1.toFixed(2)} 秒`, t1 > 0.25 && t1 < (P.shell.layers_n > 2 ? 2.2 : 1.3));
  // 裂纹只传给相邻的壳片
  const spread = ev.filter(x => x.type === 'spread' || (x.type === 'break' && x.from >= 0)), adj = spread.every(x => sh.pieces[x.from].nb.includes(x.i));
  ok(`${p.name} 裂纹只传给相邻的壳片（${spread.length} 次传递）`, spread.length > 0 && adj);
  ok(`${p.name} 不是一下子全碎`, fr.broken < np * 0.5, `${fr.broken}/${np}`);
}

// 软芯：松手 2 秒后凹痕还在，弹性部分停下来
{
  const P = resolve({ id: 'egg' }), m = makeCore('egg'), e = ext(m), core = new Core(m, { ...P.core, give: P.core.give * e, flow: P.core.flow * e });
  const v = [...Array(m.n).keys()].filter(i => m.N[i * 3 + 1] > 0.6).sort((a, b) => Math.hypot(m.P[a * 3], m.P[a * 3 + 2]) - Math.hypot(m.P[b * 3], m.P[b * 3 + 2]))[0], c = [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]], d = [0, -1, 0];
  let depth = 0; for (let t = 0; t < 1.5; t += DT) { depth += Math.min(0.03 * e + force(t) * 0.42 * e - depth, P.core.flow * e * 0.35 * DT); core.press(c, d, depth, 0.2 * e, DT); core.step(DT); core.sync(); }
  core.release(); const dentAt = () => -(core.U[v * 3] * m.N[v * 3] + core.U[v * 3 + 1] * m.N[v * 3 + 1] + core.U[v * 3 + 2] * m.N[v * 3 + 2]) / e, d0 = dentAt();
  let wob = 0; for (let t = 0; t < 2; t += DT) { core.step(DT); core.sync(); if (t < 0.6) wob = Math.max(wob, Math.abs(core.E[v * 3 + 1])); }
  ok('松手 2 秒后凹痕还在', dentAt() > 0.15 && dentAt() > d0 * 0.95, `${dentAt().toFixed(2)}（松手时 ${d0.toFixed(2)}）`);
  ok('松手后只晃一会儿就停', wob > 0 && core.moving() === 0);
  // 旁边鼓起来：大致保持体积
  let up = 0; for (let i = 0; i < m.n; i++) { const o = (core.U[i * 3] * m.N[i * 3] + core.U[i * 3 + 1] * m.N[i * 3 + 1] + core.U[i * 3 + 2] * m.N[i * 3 + 2]) * m.area[i]; if (o > 0) up += o; }
  let down = 0; for (let i = 0; i < m.n; i++) { const o = (core.U[i * 3] * m.N[i * 3] + core.U[i * 3 + 1] * m.N[i * 3 + 1] + core.U[i * 3 + 2] * m.N[i * 3 + 2]) * m.area[i]; if (o < 0) down -= o; }
  ok('压下去的体积大部分推到旁边鼓起来', up > down * 0.45 && up < down * 1.3, `鼓 ${(up / down * 100).toFixed(0)}%`);
  // 被完整的壳盖住的地方只能微微凹
  const c2 = new Core(m, { ...P.core, give: P.core.give * e, flow: P.core.flow * e }); for (let i = 0; i < m.n; i++) c2.setLim(i, 0.032 * e);
  for (let t = 0; t < 1; t += DT) { c2.press(c, d, 0.3 * e, 0.2 * e, DT); c2.step(DT); } c2.sync(); let mx = 0; for (let i = 0; i < m.n; i++) mx = Math.max(mx, Math.hypot(c2.U[i * 3] + c2.E[i * 3], c2.U[i * 3 + 1] + c2.E[i * 3 + 1], c2.U[i * 3 + 2] + c2.E[i * 3 + 2]));
  ok('壳没裂时只微微凹下去', mx <= 0.033 * e && mx > 0.005 * e, (mx / e).toFixed(3));
}

// 分享链接
{
  const all = [{ id: 'egg' }, { id: 'paw' }, { s: 7, c: 2, t: 3, f: 2, fc: 1, p: 4 }, { s: 0, c: 0, t: 1, f: 0, fc: 0, p: 0 }];
  ok('配方和留言能原样还原', all.every(r => { const x = R.decode(R.encode(r, '傲雪，新年快乐！')); return x && R.sameRecipe(x.recipe, r) && x.msg === '傲雪，新年快乐！'; }));
  const long = R.decode(R.encode({ id: 'egg' }, '一二三四五六七八九十一二三四五六七八九十多出来的字')); ok('留言最多 20 个字', long && [...long.msg].length === 20);
  const evil = R.decode(R.encode({ id: 'egg' }, '<img src=x onerror=alert(1)>\u202E\u0000')); ok('留言只当普通文字，控制字符被去掉', evil && !/[\u0000\u202E]/.test(evil.msg) && evil.msg.length <= 20);
  const junk = ['', '1-', '1-9-9-9-9-9-9', '1-0-0-0-0-0-0~!!!', '2-egg', '1-egg~' + 'A'.repeat(500), '%E0%A4%A', '1-0-0-4-0-0-0', '1-hack', '1-0-0-1-0-0-0~////', '<script>', null, 42];
  let threw = 0, wrong = 0; for (const j of junk) { try { const x = R.decode(j); if (x && !R.valid(x.recipe)) wrong++; } catch { threw++; } }
  const g = rng(9); for (let k = 0; k < 3000; k++) { let s = '1-'; const n = Math.floor(g() * 30); for (let i = 0; i < n; i++) s += '0123456789-~abcdefg_ABC%'[Math.floor(g() * 24)]; try { const x = R.decode(s); if (x && !R.valid(x.recipe)) wrong++; } catch { threw++; } }
  ok('乱改的链接不会报错，也不会得到非法配方（3000 条随机）', !threw && !wrong, `报错 ${threw}，非法 ${wrong}`);
  ok('网址里的链接能读出来', R.giftFromHash('#g=' + R.encode({ id: 'donut' }, '你好'))?.msg === '你好');
}

// 收藏盒和《敲钟之前》的存档互不影响
{
  LS.set('mini-games.before-the-bell-v3.slot-0', '{"day":12}'); LS.set('mini-games.before-the-bell-v3.seen', '9');
  const b = R.loadBox(); b.count = 3; b.kinds.egg = 2; b.mine.push({ s: 1, c: 2, t: 2, f: 1, fc: 3, p: 1 }); R.saveBox(b);
  const back = R.loadBox(); ok('收藏盒存进去再读出来一样', back.count === 3 && back.kinds.egg === 2 && back.mine.length === 1);
  ok('只写 mini-games.nienie.* 这一组键', [...LS.keys()].filter(k => !k.startsWith('mini-games.before-the-bell')).every(k => k.startsWith('mini-games.nienie.')));
  ok('《敲钟之前》的存档没被动过', LS.get('mini-games.before-the-bell-v3.slot-0') === '{"day":12}' && LS.get('mini-games.before-the-bell-v3.seen') === '9');
  LS.set('mini-games.nienie.box', '{"count":-5,"kinds":{"egg":"x"},"mine":[{"s":99},"bad"]}'); const z = R.loadBox(); ok('坏掉的收藏盒数据读出来是空的，不报错', z.count === 0 && !z.kinds.egg && !z.mine.length);
}
console.log(bad ? `\n${bad} 项不对` : '\n全部通过'); process.exit(bad ? 1 : 0);
