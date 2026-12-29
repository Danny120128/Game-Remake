// 把不同阶段的局面装进真实页面截图：node scenes.mjs <目录> [pc|phone|pad ...]
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { until } from './pilot.mjs'; import * as C from '../src/sim/core.js';
const { chromium } = createRequire('/')('playwright'); const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const want = process.argv.slice(3), url = 'file://' + path.resolve(new URL('../../../dist/before-the-bell/index.html', import.meta.url).pathname);
const quiet = S => { S.event = null; return S; };
const st = { s1: quiet(until(S => S.stage === 1 && S.projects.length > 1 && S.staff.length >= 6)), s2: quiet(until(S => S.stage === 2 && S.products.length && S.projects.length > 2 && S.staff.length >= 11)), s3: quiet(until(S => S.stage === 3 && S.staff.length >= 16 && S.day % 30 > 12)), ev: until(S => S.stage >= 1 && S.event && S.event.who), fund: quiet(until(S => C.stageReady(S) && S.stage === 1)) };
for (const k in st) console.log(k, '阶段', st[k].stage, '第', Math.floor(st[k].day), '天', st[k].staff.length, '人');
const VP = { pc: [{ width: 1280, height: 800 }, false], phone: [{ width: 390, height: 844 }, true], pad: [{ width: 834, height: 1112 }, true] };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const run = async name => {
  const [vp, touch] = VP[name], c = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); await p.addInitScript(() => { window.__TEST__ = 1; }); await p.goto(url); await p.waitForTimeout(800);
  const load = async (S, ms = 1500) => { await p.evaluate(s => { __game.G.scene.instant = true; __game.api.load(s); __game.set({ speed: 0 }); }, JSON.parse(JSON.stringify(S))); await p.waitForTimeout(ms); };
  const s = async n => p.screenshot({ path: `${out}/${name}-${n}.png` }), tab = async (t, n) => { await p.evaluate(t => __game.set({ tab: t, page: null, staff: null }), t); await p.waitForTimeout(700); await s(n || t); };
  await load(st.s1); await s('a1'); await tab('orders'); await tab('products', 'products1'); await load(st.s3); await tab('products'); await load(st.s2); await s('a2'); await tab('team'); await p.evaluate(() => __game.set({ page: { person: __game.G.S.staff[3].id } })); await p.waitForTimeout(900); await s('person'); await tab('office');
  await load(st.s3); await s('a3'); await tab('company'); await p.evaluate(() => { __game.set({ tab: 'team', page: { hire: true } }); }); await p.waitForTimeout(500); await s('hire'); await load(st.ev, 900); await s('event');
  await p.evaluate(s => { __game.api.load(s); __game.set({ modal: 'fund' }); }, JSON.parse(JSON.stringify(st.fund))); await p.waitForTimeout(700); await s('fund');
  console.log(name, errs.length ? errs : '无报错'); await c.close();
};
await Promise.all((want.length ? want : ['pc', 'phone']).map(run)); await b.close();
