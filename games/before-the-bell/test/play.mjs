// 真实浏览器复检：node test/play.mjs [only…]，各项并行跑
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { until } from './pilot.mjs'; import * as C from '../src/sim/core.js';
const { chromium } = createRequire('/')('playwright');
const args = process.argv.slice(2), out = (args.find(a => a.startsWith('out=')) || 'out=/tmp/bell-shots').slice(4), only = args.filter(a => !a.includes('=')); fs.mkdirSync(out, { recursive: true });
const url = 'file://' + path.resolve(new URL('../../../dist/before-the-bell/index.html', import.meta.url).pathname);
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], NOGL = ['--disable-gpu', '--disable-3d-apis'];
const J = o => JSON.parse(JSON.stringify(o)), report = []; let bad = 0;
const ok = (name, cond, extra = '') => { if (!cond) bad++; report.push(`${cond ? '  好' : '✗ 坏'} ${name}${extra !== '' ? '：' + extra : ''}`); };
async function page(b, vp, touch, name) { const c = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.stack.slice(0, 300))); p.on('console', m => m.type() === 'error' && !/WebGL/.test(m.text()) && p.errs.push(m.text())); p.setDefaultTimeout(6000); await p.addInitScript(() => { window.__TEST__ = 1; }); await p.goto(url); await p.waitForSelector('#new'); p.name = name; return p; }
const load = (p, S) => p.evaluate(s => { __game.api.load(s); __game.set({ speed: 0 }); }, J(S));

const jobs = {
  // 只跟着黄色提示点，能不能玩到上市
  async follow(gl, no) {
    await Promise.all([['dev', 11], ['design', 22], ['biz', 33]].map(async ([f, seed]) => {
      const p = await page(no, { width: 390, height: 844 }, true); await p.click('#new'); await p.click(`#f-${f}`); await p.click('#start'); await p.click('#guide-ok');
      const r = await p.evaluate(async seed => {
        const g = __game, { C } = g, wait = () => new Promise(r => setTimeout(r, 0)), q = s => [...document.querySelectorAll(s)].filter(e => !e.disabled), stuck = {}, seen = {}, when = [0]; g.G.S.seed = seed; g.set({ speed: 0 }); const t0 = performance.now();
        const click = async e => { if (!e) return false; e.click(); await wait(); await wait(); return true; };
        while (g.G.S.day < 2200 && !g.G.S.over && g.G.S.stage < 4 && performance.now() - t0 < 52000) {
          const S = g.G.S; for (let i = 0; i < 15 && !S.event && !S.over; i++) C.tick(S, 0.1); S.news.length = 0; g.set({}); await wait(); await wait();
          if (S.event) { const id = S.event.id; seen[id] = (seen[id] || 0) + 1; await click(q('.opts button')[0]); if (S.event) return { fail: '事件点不掉 ' + id }; continue; }
          const n = C.nextStep(S); if (!n) { stuck['(无提示)'] = (stuck['(无提示)'] || 0) + 1; continue; }
          const before = JSON.stringify([S.cash, S.projects.map(x => x.team), S.staff.length, S.stage, S.gear, S.office, S.perk, S.candidates.map(x => x.id), S.staff.map(x => [x.pay, x.away, x.rest])]);
         
          g.set({ tab: null, page: null, staff: null, modal: null }); await wait(); if (n.act === 'person') { g.set({ tab: 'team', page: { person: n.person, want: n.want } }); } else if (n.act === 'fund' || n.act === 'ipo') g.set({ modal: n.act }); else if (n.act === 'gear') g.set({ tab: 'office', page: { gear: n.gear } }); else if (n.act === 'hire') g.set({ tab: 'team', page: { hire: true } }); else if (n.act === 'project') { await click(document.querySelector('#next')); } else g.set({ tab: n.act }); await wait(); await wait();
          const pick = { fund: () => q('#inv-0')[0], ipo: () => q('#go-ipo')[0], orders: () => q('.order').find(e => e.querySelector('.fit.ok')), products: () => q('.panel .btn.main').find(e => e.textContent === '做新版本') || q('.newp').find(e => e.textContent.includes('投入')) || q('.panel .btn').find(e => e.textContent === '做新版本'), hire: () => q('.cand.lack .btn.main')[0] || q('.pickrole.lack')[0], calm: () => null, team: () => q('.note .btn')[0], gear: () => n.gear === 'perk' ? q('#gear-perk [aria-checked=true] + button')[0] : n.gear === 'party' ? q('#gear-party')[0] : q(`#gear-${n.gear} .btn.main`)[0], person: () => q('.acts .btn.main')[0], project: () => q('#rec-team')[0], company: () => null }[n.act]();
          await click(pick); if (['orders', 'products', 'project'].includes(n.act)) await click(q('#confirm-team')[0]);
          const after = JSON.stringify([S.cash, S.projects.map(x => x.team), S.staff.length, S.stage, S.gear, S.office, S.perk, S.candidates.map(x => x.id), S.staff.map(x => [x.pay, x.away, x.rest])]); if (before === after && n.id !== 'goal' && n.id !== 'party') { const k = n.text.replace(/「.*?」|[\u4e00-\u9fa5]{2,3}(?=闲着|的薪水|快待)/g, '*').replace(/\d+/g, 'N'); stuck[k] = (stuck[k] || 0) + 1; }
          if (S.stage >= when.length) when.push(Math.floor(S.day));
        }
        const S = g.G.S; return { stage: S.stage, day: Math.floor(S.day), over: S.over, when, stuck, seen, staff: S.staff.length, goals: C.goals(S).filter(x => !x.ok).map(x => `${x.name} ${Math.round(x.now)}/${x.need}`), rank: S.ipo && S.ipo.rank, late: S.stat.late, done: S.stat.delivered };
      }, seed);
      ok(`跟着提示玩 ${f}`, r.stage === 4, `第 ${r.when} 天 评级 ${r.rank}，交付 ${r.done}（晚 ${r.late}），${r.fail || ''} 卡住 ${JSON.stringify(r.stuck)}${r.stage < 4 ? ' 未达 ' + r.goals + ' 破产 ' + JSON.stringify(r.over) : ''}`); ok(`  ${f} 控制台`, !p.errs.length, p.errs.slice(0, 2).join('\n')); await p.context().close();
    }));
  },
  // 每一种事件、每一个选项都点一遍
  async events(gl, no) {
    const p = await page(no, { width: 390, height: 844 }, true); const base = until(S => S.stage === 2 && S.projects.some(x => x.kind === 'order' && C.progress(x.needs) > 0.2) && S.products.length && S.lastDone && S.patents > 0); base.event = null; ok('事件测试的底局', base.stage === 2 && !base.over, `第 ${Math.floor(base.day)} 天`); await load(p, base);
    const r = await p.evaluate(async s => {
      const g = __game, { C, EVENTS } = g, res = [], wait = () => new Promise(r => setTimeout(r, 0));
      for (const id in EVENTS) { let n = 1; for (let i = 0; i < n; i++) {
        const S = JSON.parse(JSON.stringify(s)); g.api.load(S); const L = g.G.S, E = EVENTS[id]; g.set({ speed: 0 }); if (id === 'open') L.patents = Math.max(2, L.patents); if (id === 'burnout') { const P = L.projects.find(x => x.team.length); P.sprint = true; P.sprintDays = 14; }
        try { L.event = { id }; if (id === 'poach') { const q = L.staff.find(q => !q.founder); q.skill = 55; q.pay = 9000; } if (E.who) L.event.who = E.who(L); if (id === 'poach') { const q = L.staff.find(q => !q.founder); q.skill = 55; q.pay = 9000; } if (id === 'quit') L.event.who = L.staff.find(q => !q.founder).id; if (E.ref) L.event.ref = E.ref(L); if (E.data) L.event.data = E.data(L); g.set({}); await wait(); await wait(); const b = [...document.querySelectorAll('.opts button')]; n = b.length; const t = document.querySelector('.event').innerText; if (/undefined|NaN|\[object/.test(t)) res.push(`${id} 文案坏：${t}`); if (!b[i].disabled) { b[i].click(); await wait(); if (L.event && L.event.id === id) res.push(`${id}#${i} 点了没反应`); } for (let k = 0; k < 300 && !L.event; k++) C.tick(L, 0.1); if (![L.cash, L.rep].every(Number.isFinite) || L.staff.some(q => !(q.mood >= 0 && q.mood <= 100))) res.push(`${id}#${i} 数值坏了`); } catch (e) { res.push(`${id}#${i} 报错 ${e.message}`); }
      } } return { res, n: Object.keys(EVENTS).length };
    }, J(base));
    ok(`${r.n} 种事件全部选项`, !r.res.length, r.res.join('；')); ok('  事件 控制台', !p.errs.length, p.errs.slice(0, 2).join('\n')); await p.context().close();
  },
  // 上市仪式、成绩页、继续经营、再开
  async bell(gl) {
    const p = await page(gl, { width: 1180, height: 820 }, true); const S = until(S => S.stage === 3 && C.stageReady(S)); S.event = null; await load(p, S); await p.waitForTimeout(700);
    await p.evaluate(() => __game.set({ modal: 'ipo' })); await p.click('#go-ipo'); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/bell-1.png` }); for (let i = 0; i < 3; i++) { await p.click('#strike'); await p.waitForTimeout(500); } await p.waitForTimeout(900); await p.screenshot({ path: `${out}/bell-2.png` }); await p.click('#see'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/bell-3.png` });
    const t = await p.innerText('.result'); ok('上市成绩页', /[SABC]/.test(t) && !/NaN|undefined/.test(t)); await p.click('text=继续经营'); await p.waitForTimeout(600); ok('上市后能继续', await p.isVisible('.dock')); await p.screenshot({ path: `${out}/bell-4.png` });
    await p.click('#speed-2'); await p.waitForTimeout(1500); ok('  仪式 控制台', !p.errs.length, p.errs.slice(0, 2).join('\n')); await p.context().close();
  },
  // 破产、回档、存档码、刷新恢复
  async saves(gl, no) {
    const p = await page(no, { width: 390, height: 844 }, true); await p.click('#new'); await p.click('#start'); await p.click('#guide-ok'); await p.click('#speed-2'); const S = until(S => S.day > 200 && S.stage === 1, { seed: 5 }); S.event = null;
    await load(p, S); await p.evaluate(() => { const { G } = __game; const a = JSON.parse(JSON.stringify(G.S)); localStorage.setItem('mini-games.before-the-bell.ck', JSON.stringify([a])); G.S.cash = -5e6; G.S.redSince = G.S.day + 60 - 44.9; G.S.day += 60; __game.set({ speed: 1 }); });
    await p.waitForSelector('.over', { timeout: 9000 }); await p.screenshot({ path: `${out}/over.png` }); await p.click('text=重来'); await p.waitForTimeout(300); const c1 = await p.evaluate(() => [__game.G.S.cash > 0, !__game.G.S.over, !document.querySelector('#next')?.innerText.includes('账户是负的')]); ok('破产后回档', c1.every(Boolean), c1.join());
    await p.evaluate(() => __game.set({ speed: 0, modal: 'settings' })); await p.click('text=生成存档码'); await p.waitForTimeout(150); const code = await p.inputValue('#save-code'), day = await p.evaluate(() => __game.G.S.day); ok('存档码', code.length > 500, `${(code.length / 1024).toFixed(1)} KB`); await p.screenshot({ path: `${out}/settings.png` });
    await p.fill('#save-code', '乱写的'); await p.click('text=载入存档码'); ok('坏存档码有提示', await p.isVisible('text=读不出来')); await p.fill('#save-code', code); await p.click('text=载入存档码'); await p.waitForTimeout(200); ok('存档码能载回', Math.abs(await p.evaluate(() => __game.G.S.day) - day) < 1);
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await p.reload(); await p.waitForSelector('#continue'); await p.screenshot({ path: `${out}/continue.png` }); await p.click('#continue'); await p.waitForTimeout(200); ok('刷新后接着玩', Math.abs(await p.evaluate(() => __game.G.S.day) - day) < 3); ok('  存档 控制台', !p.errs.length, p.errs.slice(0, 2).join('\n')); await p.context().close();
  },
  // 真点 3D 画面、拖面板、键盘
  async touch(gl) {
    const p = await page(gl, { width: 1024, height: 768 }, false); const S = until(S => S.stage === 1 && S.projects.length >= 1 && S.staff.length >= 5 && S.day > 120, { seed: 9 }); S.event = null; await load(p, S); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/touch-1.png` });
    const who = S.staff[2], at = await p.evaluate(id => __game.G.scene.project(id), who.id); await p.mouse.move(at.x, at.y + 8); await p.waitForTimeout(400); ok('悬停提示', await p.isVisible('.tip')); await p.mouse.click(at.x, at.y + 8); await p.waitForTimeout(500); const txt = await p.innerText('.panel').catch(() => ''); ok('点人打开这个人', S.staff.some(q => txt.includes(q.name)), txt.split('\n')[1] || '没开');
    await p.keyboard.press('Escape'); await p.waitForTimeout(700); ok('Esc 收起', !(await p.isVisible('.panel'))); await p.keyboard.press('1'); const d0 = await p.evaluate(() => __game.G.S.day); await p.waitForTimeout(1200); const d1 = await p.evaluate(() => __game.G.S.day); ok('时间在走', d1 > d0, (d1 - d0).toFixed(2) + ' 天/1.2 秒'); await p.keyboard.press('Space'); ok('空格暂停', await p.evaluate(() => __game.ui.speed === 0));
    await p.evaluate(() => { const S = __game.G.S; S.dir.last = S.day + 500; __game.set({ speed: 1 }); __game.C.snooze(S, __game.C.nextStep(S).id); }); await p.waitForTimeout(2200); const pill = await p.evaluate(() => [document.querySelector('#next')?.innerText.trim(), __game.C.nextStep(__game.G.S)?.text]); ok('时间走着，提示条会换', pill[0] === pill[1], pill.join(' / ')); await p.evaluate(() => __game.set({ speed: 0 }));
    const cam = () => p.evaluate(() => { const c = __game.G.scene.cam; return [c.position.x, c.position.y, c.position.z, c.zoom].map(v => +v.toFixed(2)).join(); }); const c0 = await cam(); await p.mouse.move(500, 400); await p.mouse.down(); await p.mouse.move(640, 420, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); const c1 = await cam(); ok('拖动转视角', c0 !== c1); await p.mouse.wheel(0, -400); await p.waitForTimeout(500); ok('滚轮缩放', c1 !== await cam()); await p.screenshot({ path: `${out}/touch-2.png` });
    await p.evaluate(() => { const S = __game.G.S; S.projects[0].sprint = true; __game.set({ speed: 1 }); }); await p.waitForTimeout(2600); await p.screenshot({ path: `${out}/night.png` }); ok('  点选 控制台', !p.errs.length, p.errs.slice(0, 2).join('\n')); await p.context().close();
  },
  // 各尺寸：横向溢出、出界、太小的按钮、被挡住的按钮、被截断的字
  async layout(gl, no) {
    const states = { early: until(S => S.day > 30 && S.stage === 0, { seed: 3 }), mid: until(S => S.stage === 1 && S.staff.length >= 5), late: until(S => S.stage === 3 && S.day > 600) }; for (const k in states) states[k].event = null; states.ev = until(S => S.stage >= 1 && S.event && S.event.who); states.fund = until(S => S.stage === 1 && C.stageReady(S)); states.fund.event = null;
    const sizes = [[320, 568], [360, 740], [390, 844], [844, 390], [768, 1024], [1024, 768], [1440, 900]];
    await Promise.all(sizes.map(async ([w, h]) => {
      const p = await page(no, { width: w, height: h }, w < 1100), issues = new Set();
      const check = async tag => { await p.waitForTimeout(330); for (const x of await p.evaluate(() => {
        const r = [], W = innerWidth, H = innerHeight, vis = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; }; if (document.documentElement.scrollWidth > W + 1) r.push('整页横向溢出');
        for (const s of document.querySelectorAll('.scrolly,.dialog')) if (s.scrollWidth > s.clientWidth + 1) r.push(`${s.className} 内部横向溢出 ${s.scrollWidth - s.clientWidth}px`);
        const top = document.querySelector('.veil,.setup') ; for (const e of document.querySelectorAll('button,label.switch,input:not([type=checkbox]),textarea')) { if (!vis(e) || (top && !top.contains(e))) continue; const b = e.getBoundingClientRect(), t = (e.innerText || e.getAttribute('aria-label') || e.id || '').replace(/\n/g, ' ').slice(0, 14); if (Math.min(b.width, b.height) < 40 && !e.closest('.speed')) r.push(`按钮太小「${t}」${Math.round(b.width)}×${Math.round(b.height)}`); if (b.left < -1 || b.right > W + 1) r.push(`出界「${t}」`); const sc = e.closest('.scrolly,.dialog'); if (!sc && (b.top < -1 || b.bottom > H + 1)) r.push(`上下出界「${t}」`); const cx = b.left + b.width / 2, cy = b.top + b.height / 2, box = sc && sc.getBoundingClientRect(); if (!box || (cy > box.top + 2 && cy < box.bottom - 2)) { const hit = document.elementFromPoint(cx, cy); if (hit && hit !== e && !e.contains(hit) && !hit.contains(e)) r.push(`被挡住「${t}」← ${hit.className || hit.tagName}`); } }
        for (const e of document.querySelectorAll('h2,h3,h4,p,b,strong,small,span,em,time')) { if (!vis(e) || e.children.length || (top && !top.contains(e))) continue; const cs = getComputedStyle(e); if (parseFloat(cs.fontSize) < 13) r.push(`字太小「${e.textContent.slice(0, 10)}」${cs.fontSize}`); if (cs.overflow === 'hidden' && cs.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2) r.push(`字被截「${e.textContent.slice(0, 12)}」`); const b = e.getBoundingClientRect(); if (b.right > W + 1 || b.left < -1) r.push(`字出界「${e.textContent.slice(0, 12)}」`); }
        return r; })) issues.add(`${tag} ${x}`); };
      await check('标题'); if (await p.isVisible('#new')) await p.click('#new'); await check('创建');
      for (const k of ['early', 'mid', 'late']) { await load(p, states[k]); await check(k); for (const t of ['orders', 'team', 'products', 'office', 'company']) { await p.evaluate(t => __game.set({ tab: t, page: null, staff: null }), t); await check(`${k}/${t}`); } await p.evaluate(() => __game.set({ tab: 'team', page: { hire: true } })); await check(`${k}/hire`); await p.evaluate(() => __game.set({ page: { person: __game.G.S.staff[1 % __game.G.S.staff.length].id } })); await check(`${k}/person`); const o = states[k].orders[0]; if (o) { await p.evaluate(id => { const { C, G } = __game; __game.set({ tab: 'orders', page: null, staff: { kind: 'order', id, ids: C.recommend(G.S, G.S.orders.find(x => x.id === id)).ids, sprint: false } }); }, o.id); await check(`${k}/staff`); } }
      await load(p, states.ev); await check('事件'); await load(p, states.fund); await p.evaluate(() => __game.set({ modal: 'fund' })); await check('融资'); for (const m of ['settings', 'guide']) { await p.evaluate(m => __game.set({ modal: m }), m); await check(m); }
      ok(`${w}×${h}`, !issues.size, [...issues].slice(0, 14).join('\n      ')); if (p.errs.length) ok(`  ${w} 控制台`, false, p.errs[0]); await p.context().close();
    }));
  },
};
const need = only.length ? only : Object.keys(jobs), [gl, no] = await Promise.all([chromium.launch({ args: GL }), chromium.launch({ args: NOGL })]);
await Promise.all(need.map(k => jobs[k](gl, no).catch(e => ok(k + ' 中断', false, e.message.slice(0, 400))))); await Promise.all([gl.close(), no.close()]);
console.log(report.join('\n')); console.log(bad ? `有 ${bad} 项没过` : '全部通过'); process.exit(bad ? 1 : 0);
