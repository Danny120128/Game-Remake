// 浏览器测试的公共部分：开页面、用真的触摸事件（CDP）按、拖、两指捏，收集控制台报错
import { createRequire } from 'node:module'; import path from 'node:path'; import http from 'node:http'; import fs from 'node:fs';
const { chromium } = createRequire('/')('playwright');
export const FILE = path.resolve(new URL('../../../dist/nienie/index.html', import.meta.url).pathname);
/** 用本地 http 打开（file:// 下刷新后 localStorage 不保留，测不了存档） */
const DIST = path.resolve(path.dirname(FILE), '..'); let base = null;
export function serve() {
  if (base) return base;
  base = new Promise(ok => { const s = http.createServer((q, r) => { const f = path.join(DIST, decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); s.listen(0, '127.0.0.1', () => { s.unref(); ok(`http://127.0.0.1:${s.address().port}`); }); });
  return base;
}
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
export async function open(b, w, h, { touch = w < 1100, hash = '', ctx = null, url = null } = {}) {
  const c = ctx || await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const p = await c.newPage(); p.errs = []; p.setDefaultTimeout(15000);
  p.on('pageerror', e => p.errs.push(String(e.stack || e).slice(0, 300))); p.on('console', m => m.type() === 'error' && p.errs.push(m.text().slice(0, 300)));
  await p.addInitScript(() => { window.__TEST__ = 1; });
  await p.goto(url || (await serve()) + '/nienie/index.html' + hash); await p.waitForFunction(() => window.__nienie && window.__nienie.core, null, { timeout: 30000 }); await p.waitForTimeout(300);
  p.cdp = await c.newCDPSession(p); return p;
}
const T = (p, type, pts) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i, radiusX: 6, radiusY: 6, force: 1 })) });
/** 按住 (x,y) ms 毫秒；moves 是之后拖过的点 */
export async function press(p, x, y, ms, moves = []) {
  if (ms < 200 && !moves.length) { await Promise.all([T(p, 'touchStart', [[x, y]]), p.waitForTimeout(ms).then(() => T(p, 'touchEnd', []))]); return; } // 轻点：不等画面
  await T(p, 'touchStart', [[x, y]]); const step = 50; for (let t = 0; t < ms; t += step) { await p.waitForTimeout(step); if (t % 200 === 0) await T(p, 'touchMove', [[x, y + 0.01]]); }
  for (const m of moves) { await T(p, 'touchMove', [m]); await p.waitForTimeout(30); }
  await T(p, 'touchEnd', []);
}
export async function drag(p, pts, gap = 30) { await T(p, 'touchStart', [pts[0]]); for (const q of pts.slice(1)) { await T(p, 'touchMove', [q]); await p.waitForTimeout(gap); } await T(p, 'touchEnd', []); }
/** 两指从 a、b 往中间挤 */
export async function pinch(p, a, b, k = 0.5, steps = 12, hold = 400) {
  await T(p, 'touchStart', [a, b]); for (let i = 1; i <= steps; i++) { const f = i / steps * k, q = [a[0] + (b[0] - a[0]) * f / 2, a[1] + (b[1] - a[1]) * f / 2], r = [b[0] - (b[0] - a[0]) * f / 2, b[1] - (b[1] - a[1]) * f / 2]; await T(p, 'touchMove', [q, r]); await p.waitForTimeout(40); }
  await p.waitForTimeout(hold); await T(p, 'touchEnd', []);
}
export const snap = p => p.evaluate(() => window.__nienie.snapshot());
/** 捏捏在屏幕上的位置：本体中心投到屏幕 */
export const center = p => p.evaluate(() => { const e = window.__nienie, v = e.toy.position.clone(); v.y += (e.m.hi[1] - e.m.lo[1]) * 0.45; v.project(e.cam); return [(v.x + 1) / 2 * e.w, (1 - v.y) / 2 * e.h]; });
