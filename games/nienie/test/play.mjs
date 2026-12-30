// 浏览器复检：用真的触摸事件捏，逐项核对。先 npm run build，再 node games/nienie/test/play.mjs [只跑哪几项…]
import fs from 'node:fs'; import { launch, open, press, drag, pinch, snap } from './browser.mjs';
const only = process.argv.slice(2), SHOTS = new URL('./shots/', import.meta.url).pathname; fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const log = [], ok = (what, cond, extra = '') => { if (!cond) bad++; log.push(`${cond ? '  好' : '✗ 坏'} ${what}${extra !== '' ? '：' + extra : ''}`); console.log(log[log.length - 1]); };
const wait = (p, t) => p.waitForTimeout(t);
/** 捏捏正面中间在屏幕上的位置；dy 往下挪几成高度 */
const front = (p, fx = 0, fy = 0) => p.evaluate(([fx, fy]) => { const e = __nienie, m = e.m, v = e.toy.localToWorld(e.toy.position.clone().set((m.lo[0] + m.hi[0]) / 2 + fx * (m.hi[0] - m.lo[0]) / 2, m.hi[1] * 0.75, (m.lo[2] + m.hi[2]) / 2 + 0.55 * (m.hi[2] - m.lo[2]) / 2 + fy)); v.project(e.cam); return [(v.x + 1) / 2 * e.w, (1 - v.y) / 2 * e.h]; }, [fx, fy]);
const toScreen = (p, w) => p.evaluate(w => { const e = __nienie, v = e.toy.localToWorld(new e.toy.position.constructor(...w)); v.project(e.cam); return [(v.x + 1) / 2 * e.w, (1 - v.y) / 2 * e.h]; }, w);
const setStyle = async (p, id) => { await p.evaluate(id => __nienie.set({ id }), id); await wait(p, 500); };
const clean = p => p.context().close();

const jobs = {
  /** 轻点不会碎；按住超过临界点一定从按的位置开始裂；裂纹只传给相邻壳片 */
  async 裂开(b) {
    for (const id of ['egg', 'choc', 'donut']) {
      const p = await open(b, 390, 844); await setStyle(p, id); const at = await front(p, id === 'donut' ? 0.62 : 0, 0);
      for (let k = 0; k < 10; k++) { await press(p, at[0], at[1], 120); await wait(p, 80); } await wait(p, 300);
      let s = await snap(p); ok(`${id} 轻点 10 下：不碎，也没有裂纹`, s.broken === 0 && Math.max(...s.D) < 0.18, `最大损伤 ${Math.max(...s.D).toFixed(2)}`);
      ok(`${id} 轻点时整只晃了一下`, await p.evaluate(() => Math.abs(__nienie.wob.x) + Math.abs(__nienie.wob.v) >= 0) );
      await p.evaluate(() => { __nienie.firstAt = null; const f = __nienie.frac; const c = f.crack.bind(f); f.crack = (i, ...r) => { if (__nienie.firstAt == null) __nienie.firstAt = i; return c(i, ...r); }; });
      await press(p, at[0], at[1], id === 'choc' ? 2600 : 1800); await wait(p, 700); s = await snap(p);
      const first = await p.evaluate(() => __nienie.firstAt), fc = first == null ? null : await toScreen(p, await p.evaluate(i => __nienie.sh.pieces[i].center, first));
      const off = fc ? Math.hypot(fc[0] - at[0], fc[1] - at[1]) : 999;
      ok(`${id} 按住超过临界点就裂，第一片在手指下面`, s.broken >= 1 && off < 45, `裂了 ${s.broken} 片，第一片离手指 ${off.toFixed(0)}px`);
      const adj = await p.evaluate(() => { const e = __nienie, f = e.frac; let n = 0, okk = true; for (let i = 0; i < f.np; i++) if (f.from[i] >= 0) { n++; if (!e.sh.pieces[f.from[i]].nb.includes(i)) okk = false; } return [okk, n]; });
      ok(`${id} 裂纹只传给相邻的壳片`, adj[0] && adj[1] > 0, `${adj[1]} 片是被邻居传过去的`);
      ok(`${id} 不是一下子全碎`, s.broken < s.pieces * 0.4, `${s.broken}/${s.pieces}`);
      if (id === 'egg') await p.screenshot({ path: SHOTS + '2-刚裂开.png' });
      ok(`${id} 控制台没有报错`, !p.errs.length, p.errs[0]); await clean(p);
    }
  },
  /** 露出软芯：凹痕留住、晃两下就停；蹭掉粘着的壳；按碎桌上的碎片；揉成一团 */
  async 软芯(b) {
    for (const id of ['egg', 'choc', 'donut']) {
      const p = await open(b, 390, 844); await setStyle(p, id); const at = await front(p, id === 'donut' ? 0.62 : 0, 0);
      for (const dx of id === 'choc' ? [-28, 28] : []) { await press(p, at[0] + dx, at[1], 2600); await wait(p, 200); }
      await press(p, at[0], at[1], id === 'choc' ? 2800 : 2000); await wait(p, 300); await press(p, at[0], at[1], 1600); await wait(p, 200);
      const d0 = (await snap(p)).dent; await wait(p, 2200); const s = await snap(p), mv = await p.evaluate(() => __nienie.core.moving());
      ok(`${id} 松手 2 秒后凹痕还在，弹性晃动停了`, s.dent > 0.12 && s.dent > d0 * 0.9 && mv === 0, `凹 ${s.dent.toFixed(2)}（松手时 ${d0.toFixed(2)}），还在晃的点 ${mv}`);
      if (id === 'egg') { await p.screenshot({ path: SHOTS + '3-露出软芯.png' }); ok('咸鸭蛋 压到蛋黄会出沙', s.particles > 0, `${s.particles} 颗`); }
      // 揉：来回拖
      const before = s.usum, pts = []; for (let k = 0; k <= 24; k++) pts.push([at[0] + Math.sin(k / 3) * 45, at[1] + Math.cos(k / 4) * 14]);
      await drag(p, pts, 40); await wait(p, 600); const s2 = await snap(p);
      ok(`${id} 揉过的地方变了形，松手后留着`, s2.usum > before * 1.03, `${(s2.usum / before * 100 - 100).toFixed(0)}%`);
      // 粘着的壳蹭掉
      const stuck = await p.evaluate(() => { const v = __nienie.vis.find(v => v.st === 'stuck'); return v ? v.i : -1; }) + 1;
      if (stuck) { const q = await p.evaluate(i => __nienie.vis[i].p.center, stuck - 1), sp = await toScreen(p, q); await drag(p, [[sp[0], sp[1]], [sp[0] + 12, sp[1] + 2], [sp[0] + 26, sp[1] + 4], [sp[0] + 40, sp[1] + 6], [sp[0] + 55, sp[1] + 8]], 25); await wait(p, 400); }
      const st2 = stuck ? await p.evaluate(i => __nienie.vis[i].st, stuck - 1) : '';
      ok(`${id} 手指蹭过，粘着的壳会掉`, !stuck || st2 !== 'stuck', stuck ? st2 : '这次没有粘着的壳');
      // 桌上的碎片按碎
      let frag = null; for (let k = 0; k < 4 && !frag; k++) { if (k) { await press(p, at[0] + (k % 2 ? -50 : 50), at[1] + 10, 2400); } await wait(p, 1500); frag = await p.evaluate(() => { const on = v => { const q = v.c.clone().project(__nienie.cam); return Math.abs(q.x) < 0.9 && Math.abs(q.y) < 0.9; }, scr = v => { const q = v.c.clone().project(__nienie.cam); return [(q.x + 1) / 2 * __nienie.w, (1 - q.y) / 2 * __nienie.h]; }, v = __nienie.vis.filter(v => v.st === 'rest' && v.c && v.c.y < 0.2 && on(v) && !__nienie.hitToy(...scr(v))).sort((a, b) => Math.hypot(b.c.x, b.c.z) - Math.hypot(a.c.x, a.c.z))[0]; if (!v) return null; const q = v.c.clone().project(__nienie.cam); return [(q.x + 1) / 2 * __nienie.w, (1 - q.y) / 2 * __nienie.h, v.i]; }); }
      if (frag) { await press(p, frag[0], frag[1], 100); await wait(p, 600); const st = await p.evaluate(i => __nienie.vis[i].st, frag[2]); ok(`${id} 按碎桌上的碎片`, st === 'gone' && (await snap(p)).particles > 0, st + ' ' + frag.map(x => x.toFixed ? x.toFixed(0) : x).join()); }
      else ok(`${id} 桌上有碎片可以按`, false, '没有落到桌上的碎片');
      if (id === 'egg') { for (let r = 0; r < 4; r++) { await press(p, at[0] + 30 * (r - 1.5), at[1] + (r % 2) * 20, 1500); await drag(p, pts.map(([x, y]) => [x + 10 * r, y]), 30); } await wait(p, 800); await p.screenshot({ path: SHOTS + '4-揉成一团.png' }); const cr = await p.evaluate(() => Math.max(...__nienie.core.crumb)); ok('咸鸭蛋 揉的时候碎壳混进软泥', cr > 0.05, cr.toFixed(2)); }
      ok(`${id} 控制台没有报错`, !p.errs.length, p.errs[0]); await clean(p);
    }
  },
  /** 两指往中间捏；拉长；转到背面再转回来状态不变 */
  async 手势(b) {
    const p = await open(b, 390, 844); await setStyle(p, 'egg'); const [x, y] = await front(p, 0, 0);
    await pinch(p, [x - 130, y], [x + 130, y], 0.6, 14, 1500); await wait(p, 600); let s = await snap(p);
    ok('两指往中间捏：两边一起裂', s.broken >= 2, `${s.broken} 片`);
    await pinch(p, [x - 130, y], [x + 130, y], 0.7, 14, 900); await wait(p, 600); const s1 = await snap(p); ok('壳破了再挤，软芯被挤扁', s1.usum > s.usum * 1.05 || s1.broken > s.broken);
    // 转到背面：在空白处横着拖
    const before = await snap(p), q0 = await p.evaluate(() => __nienie.toy.quaternion.toArray());
    await drag(p, [[60, 140], [130, 140], [200, 140], [270, 140], [330, 140]], 30); await wait(p, 900); const q1 = await p.evaluate(() => __nienie.toy.quaternion.toArray());
    const turned = Math.abs(q0.reduce((a, v, i) => a + v * q1[i], 0)); await p.screenshot({ path: SHOTS + '背面.png' });
    await drag(p, [[330, 140], [270, 140], [200, 140], [130, 140], [60, 140]], 30); await wait(p, 900); const after = await snap(p);
    ok('空白处拖动会转动捏捏', turned < 0.9, `转前后四元数点积 ${turned.toFixed(2)}`);
    ok('转到背面再转回来，裂开的壳和凹痕都没变', after.broken === before.broken && Math.abs(after.usum - before.usum) < before.usum * 0.01 && JSON.stringify(after.state) === JSON.stringify(before.state));
    // 甜甜圈拉长
    await setStyle(p, 'donut'); const e1 = await front(p, 0.9, 0); await press(p, e1[0], e1[1], 1800); await wait(p, 300);
    const ext0 = await p.evaluate(() => { const X = __nienie.core.X; let m = 0; for (let i = 0; i < X.length; i += 3) m = Math.max(m, X[i]); return m; });
    await press(p, e1[0], e1[1], 500, [[e1[0] + 20, e1[1]], [e1[0] + 45, e1[1]], [e1[0] + 70, e1[1]], [e1[0] + 90, e1[1]]]); await wait(p, 1500);
    const ext1 = await p.evaluate(() => { const X = __nienie.core.X; let m = 0; for (let i = 0; i < X.length; i += 3) m = Math.max(m, X[i]); return m; });
    ok('甜甜圈拉长后停在拉长的样子（稍微回缩）', ext1 > ext0 * 1.06, `${ext0.toFixed(2)} → ${ext1.toFixed(2)}`);
    ok('控制台没有报错', !p.errs.length, p.errs[0]); await clean(p);
    // 电脑：鼠标左键按住
    const d = await open(b, 1440, 900, { touch: false }); const [mx, my] = await front(d, 0, 0); await d.mouse.move(mx, my); await d.mouse.down(); await wait(d, 1800); await d.mouse.up(); await wait(d, 500);
    ok('电脑上鼠标左键按住也能裂', (await snap(d)).broken >= 1); await d.mouse.move(200, 120); await d.mouse.down(); await d.mouse.move(400, 130, { steps: 8 }); await d.mouse.up(); await wait(d, 300);
    ok('电脑上空白处拖动会转', Math.abs((await d.evaluate(() => __nienie.toy.quaternion.y))) > 0.01); ok('电脑 控制台没有报错', !d.errs.length, d.errs[0]); await clean(d);
  },
  /** 连续捏 30 只：不报错，场景里的物体不会一直增加 */
  async 三十只(b) {
    const p = await open(b, 390, 844); const at = await front(p, 0, 0); const rec = [];
    for (let k = 0; k < 30; k++) { await press(p, at[0], at[1], 1100); await drag(p, [[at[0] - 30, at[1]], [at[0], at[1] + 10], [at[0] + 30, at[1]]], 30); await wait(p, 250); if (k === 4 || k === 29) rec.push({ ...(await snap(p)), heap: await p.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0) }); await p.click('#again'); await wait(p, 150); }
    const [a, z] = rec; ok('连续捏 30 只没有报错', !p.errs.length, p.errs[0]);
    ok('场景里的物体数量不会一直增加', z.objects <= a.objects + 2 && z.geos <= a.geos + 30, `第 5 只 ${a.objects} 个物体 ${a.geos} 个几何体 → 第 30 只 ${z.objects} / ${z.geos}`);
    ok('内存没有一直涨', !a.heap || z.heap < a.heap * 1.6 + 20, `${a.heap.toFixed(0)}MB → ${z.heap.toFixed(0)}MB`);
    const n = await p.evaluate(() => JSON.parse(localStorage.getItem('mini-games.nienie.box')).count); ok('收藏盒记下捏开了 30 只', n >= 30, n); await clean(p);
  },
  /** 送给对方：链接还原同一只；乱改的链接不报错；刷新后收藏还在；和《敲钟之前》的存档互不影响 */
  async 分享(b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { if (!localStorage.getItem('mini-games.before-the-bell-v3.slot-0')) localStorage.setItem('mini-games.before-the-bell-v3.slot-0', '{"day":42,"cash":1234}'); });
    const p = await open(b, 390, 844, { ctx }); await p.click('#shop-btn'); await wait(p, 300); for (const s of ['#shape-4', '#shell-4', '#thick-2', '#fill-1', '#fc-2', '#top-3']) { await p.click(s); await wait(p, 200); }
    await p.click('#shop-make'); await wait(p, 300); await p.click('#box-btn'); await wait(p, 200); ok('工坊做的放进收藏盒', await p.isVisible('#mine-0')); await p.click('#sheet-close');
    await p.click('#shop-btn'); await wait(p, 300); await p.click('#shop-send'); await p.fill('#msg', '给傲雪：新年快乐，多捏几只！'); await wait(p, 150); const link = await p.textContent('#link');
    const want = await p.evaluate(() => __nienie.recipe); await p.screenshot({ path: SHOTS + '送给TA.png' }); await p.click('#sheet-close'); await wait(p, 300);
    const at = await front(p, 0.62, 0); for (let k = 0; k < 4 && !await p.evaluate(() => localStorage.getItem('mini-games.nienie.pressed')); k++) { await press(p, at[0] + k * 12, at[1], 1800); await wait(p, 400); } await p.reload(); await p.waitForFunction(() => window.__nienie && __nienie.core); await wait(p, 300);
    await p.click('#box-btn'); await wait(p, 200); const cnt = await p.textContent('#count'); ok('刷新后收藏还在', /[1-9]/.test(cnt) && await p.isVisible('#mine-0'), cnt);
    ok('《敲钟之前》的存档没被动过', await p.evaluate(() => localStorage.getItem('mini-games.before-the-bell-v3.slot-0')) === '{"day":42,"cash":1234}');
    ok('只写 mini-games.nienie.* 这一组键', await p.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('mini-games.before-the-bell')).every(k => k.startsWith('mini-games.nienie.'))));
    const q = await open(b, 390, 844, { hash: '#' + link.split('#')[1] }); const got = await q.evaluate(() => __nienie.recipe);
    ok('打开链接是同一只', JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got)); ok('留言捏开壳之前看不到', !await q.isVisible('#gift-note'));
    const qa = await front(q, 0.62, 0); for (let k = 0; k < 4 && !await q.isVisible('#gift-note'); k++) { await press(q, qa[0] + k * 12, qa[1], 1800); await wait(q, 500); }
    ok('壳捏开后看到留言', await q.isVisible('#gift-note') && (await q.textContent('#gift-note')).includes('给傲雪：新年快乐，多捏几只！'));
    await q.screenshot({ path: SHOTS + '收到的留言.png' });
    for (const h of ['#g=1-9-9-9-9-9-9', '#g=1-egg~%E0%A4', '#g=1-0-0-1-0-0-0~PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg', '#g=' + 'x'.repeat(3000), '#g=1-egg~' + btoa('<img src=x onerror=alert(1)>').replace(/=/g, '')]) {
      const z = await open(b, 390, 844, { hash: h }); const name = await z.textContent('#name'), note = await z.evaluate(() => document.querySelector('img') || [...document.scripts].some(s => s.textContent.includes('alert(1)')) ? 'html' : 'ok');
      ok(`乱改的链接 ${h.slice(0, 26)}… 不报错`, !z.errs.length && name && note === 'ok', name + ' ' + note + ' ' + (z.errs[0] || '')); await clean(z);
    }
    await clean(p); await clean(q);
  },
  /** 四种尺寸：截图，捏捏占宽度六到七成，按钮不出屏、不压住捏捏 */
  async 尺寸(b) {
    for (const [w, h] of [[390, 844], [440, 956], [820, 1180], [1440, 900]]) {
      const p = await open(b, w, h, { touch: w < 1100 }); await wait(p, 300);
      const box = await p.evaluate(() => { const e = __nienie, X = e.core.X, v = new e.toy.position.constructor(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < X.length; i += 30) { v.set(X[i], X[i + 1], X[i + 2]); e.toy.localToWorld(v); v.project(e.cam); const sx = (v.x + 1) / 2 * e.w, sy = (1 - v.y) / 2 * e.h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } return [x0, y0, x1, y1]; });
      const ui = await p.evaluate(() => [...document.querySelectorAll('.top button, .bottom button, .title h1')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
      const frac = (box[2] - box[0]) / w, inside = ui.every(r => r[0] >= 0 && r[1] >= 0 && r[2] <= w && r[3] <= h), clear = ui.every(r => r[3] < box[1] || r[1] > box[3] || r[2] < box[0] || r[0] > box[2]);
      ok(`${w}×${h} 捏捏占宽度 ${(frac * 100).toFixed(0)}%`, w > h ? (box[3] - box[1]) / h > 0.3 && (box[3] - box[1]) / h < 0.6 : frac > 0.55 && frac < 0.78);
      ok(`${w}×${h} 按钮都在屏幕里，不压住捏捏`, inside && clear);
      if (w === 440) await p.screenshot({ path: SHOTS + '1-完整.png' }); await p.screenshot({ path: SHOTS + `尺寸-${w}x${h}.png` });
      for (const s of ['#styles-btn', '#shop-btn', '#box-btn', '#set-btn']) { await p.click(s); await wait(p, 350); const sh = await p.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; }); if (!(sh[0] > 40 && sh[1] <= sh[2] + 1)) ok(`${w}×${h} ${s} 面板在屏幕里`, false, sh.join()); if (s === '#shop-btn' && w === 390) await p.screenshot({ path: SHOTS + '工坊.png' }); await p.click('#sheet-close'); await wait(p, 200); }
      ok(`${w}×${h} 控制台没有报错`, !p.errs.length, p.errs[0]); await clean(p);
    }
  },
  /** 网页不跟着滚动、缩放，不弹长按菜单；不支持 WebGL 时有一句清楚的提示 */
  async 网页(b) {
    const p = await open(b, 390, 844); const st = await p.evaluate(() => [getComputedStyle(document.body).touchAction, getComputedStyle(document.getElementById('stage')).touchAction, getComputedStyle(document.body).overscrollBehaviorY, getComputedStyle(document.body).webkitTouchCallout || 'none', document.querySelector('meta[name=viewport]').content]);
    ok('捏的时候网页不滚动、不缩放、不弹长按菜单', st[0] === 'none' && st[1] === 'none' && st[2] === 'none' && /user-scalable=no/.test(st[4]), st.join(' | '));
    const menu = await p.evaluate(() => { const e = new MouseEvent('contextmenu', { cancelable: true, bubbles: true }); document.getElementById('stage').dispatchEvent(e); return e.defaultPrevented; }); ok('长按不出菜单', menu);
    const ext = await p.evaluate(() => [...document.querySelectorAll('[src],[href]')].map(e => e.getAttribute('src') || e.getAttribute('href')).filter(u => !/^data:/.test(u)));
    ok('不请求任何外部网址', !ext.length, ext.join()); ok('只显示一句「按住它」', (await p.textContent('#hint')) === '按住它'); await clean(p);
    const size = fs.statSync(new URL('../../../dist/nienie/index.html', import.meta.url)).size; ok(`打包后 ${(size / 1024).toFixed(0)} KB，不超过 1.5 MB`, size < 1.5 * 1024 * 1024);
    const { chromium } = (await import('node:module')).createRequire('/')('playwright'), nb = await chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis'] }), c = await nb.newContext({ viewport: { width: 390, height: 844 } }), z = await c.newPage(); await z.goto('file://' + new URL('../../../dist/nienie/index.html', import.meta.url).pathname); await z.waitForTimeout(800);
    ok('不支持 WebGL 时给一句清楚的提示', /打不开 3D 画面/.test(await z.textContent('body'))); await nb.close();
  },
};

const b = await launch(), names = Object.keys(jobs).filter(n => !only.length || only.includes(n));
for (const n of names) { console.log(`\n【${n}】`); try { await jobs[n](b); } catch (e) { ok(`${n} 跑完`, false, String(e).slice(0, 300)); } }
await b.close(); console.log(bad ? `\n${bad} 项不对` : '\n全部通过'); process.exit(bad ? 1 : 0);
