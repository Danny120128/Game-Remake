// 截图工具：node shot.mjs <输出目录>
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const { chromium } = createRequire('/')('playwright');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const url = 'file://' + path.resolve(new URL('../../../dist/before-the-bell/index.html', import.meta.url).pathname);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const run = async (name, vp, touch) => {
  const c = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }); const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => { window.__TEST__ = 1; }); await p.goto(url); await p.waitForTimeout(2500);
  const s = async n => p.screenshot({ path: `${out}/${name}-${n}.png` });
  await s('0title'); await p.click('#new'); await p.waitForTimeout(400); await s('1setup'); await p.click('#start'); await p.waitForTimeout(1200); await s('2guide'); await p.click('#guide-ok'); await p.waitForTimeout(1800); await s('3garage');
  await p.click('#tab-orders'); await p.waitForTimeout(900); await s('4orders'); await p.click('.order'); await p.waitForTimeout(900); await s('5staff'); await p.click('#confirm-team'); await p.waitForTimeout(2500); await s('6work');
  console.log(name, errs.length ? errs.slice(0, 5) : '无报错', await p.evaluate(() => Math.round(__game.G.scene?.ms || 0) + 'ms/帧')); await c.close();
};
await Promise.all([run('pc', { width: 1280, height: 800 }, false), run('phone', { width: 390, height: 844 }, true)]);
await b.close();
