// 浏览器测试的公共部分：开页面、装载局面、收集控制台报错
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const { chromium } = createRequire('/')('playwright');
export const FILE = path.resolve(new URL('../../../dist/before-the-bell/index.html', import.meta.url).pathname), J = o => JSON.parse(JSON.stringify(o));
/** 软件渲染（截图、点 3D 用）；不开 3D（只测界面和规则，快很多） */
export const launch = gl => chromium.launch({ args: gl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-gpu', '--disable-3d-apis'] });
export async function open(b, w, h, { touch = w < 1100, dpr = 1 } = {}) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: dpr })).newPage(); p.errs = []; p.setDefaultTimeout(7000);
  p.on('pageerror', e => p.errs.push(e.stack.slice(0, 300))); p.on('console', m => m.type() === 'error' && !/WebGL/.test(m.text()) && p.errs.push(m.text().slice(0, 300)));
  await p.addInitScript(() => { window.__TEST__ = 1; }); await p.goto('file://' + FILE); await p.waitForSelector('#new, #continue-0'); return p;
}
/** 直接进入某个局面，时间停着，不出引导 */
export const enter = (p, S, speed = 0) => p.evaluate(([s, v]) => { const g = __game; g.disk.set('seen', 9); if (!g.G.S) g.api.start({}); g.api.take(s, true); g.set({ speed: v, last: v || 1, coach: 0, modal: null }); }, [J(S), speed]);
export const shots = dir => { fs.mkdirSync(dir, { recursive: true }); return dir; };
/** 复测包里的 8 份 v2 存档，编号 '01'～'08' */
export const save8 = k => { const d = new URL('./saves/', import.meta.url), f = fs.readdirSync(d).find(x => x.startsWith(k)); return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(fs.readFileSync(new URL(f, d), 'utf8').replace(/\s+/g, '')), c => c.charCodeAt(0)))); };
/** 点「去做」按钮会走的同一条路 */
export const goto = (p, where, extra) => p.evaluate(([w, x]) => { __game.UI.go(w, x); return new Promise(r => setTimeout(r, 60)); }, [where, extra]);
/** 现在正式网址上的版本（v3）真实跑出来的存档：garage angel b ipo */
export const saveV3 = k => JSON.parse(fs.readFileSync(new URL(`./saves-v3/${k}.json`, import.meta.url), 'utf8'));
