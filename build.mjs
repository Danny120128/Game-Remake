// 把 games/<名字> 各自打成一个不依赖外网的 index.html，放进 dist/<名字>/。
// 新增一款游戏：在 games/ 下建目录（index.html、src/main.jsx、src/style.css），再跑 npm run build。
import { build } from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const root = path.dirname(new URL(import.meta.url).pathname), games = fs.readdirSync(path.join(root, 'games')).filter(d => fs.existsSync(path.join(root, 'games', d, 'index.html')));
const b64 = f => fs.readFileSync(f).toString('base64');
for (const g of games) {
  const dir = path.join(root, 'games', g), out = path.join(root, 'dist', g); fs.mkdirSync(out, { recursive: true });
  const js = (await build({ entryPoints: [path.join(dir, 'src/main.jsx')], bundle: true, minify: !process.env.DEV, write: false, format: 'iife', target: ['es2021', 'safari15'], jsx: 'automatic', jsxImportSource: 'preact', legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' } })).outputFiles[0].text;
  execFileSync('python3', [path.join(root, 'tools/font.py'), dir], { stdio: 'inherit' });
  const N = path.join(root, 'node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-');
  const fonts = `@font-face{font-family:"Smiley Sans";src:url(data:font/woff2;base64,${b64(path.join(dir, 'assets/head.woff2'))}) format("woff2");font-display:swap}` + [600, 700].map(w => `@font-face{font-family:"Barlow Semi Condensed";font-weight:${w};src:url(data:font/woff2;base64,${b64(`${N}${w}-normal.woff2`)}) format("woff2");font-display:swap}`).join('');
  // 设计规范（src/design.js）里的颜色注入成 CSS 变量，界面和 3D 用同一份
  const tokens = fs.existsSync(path.join(dir, 'src/design.js')) ? (await import(path.join(dir, 'src/design.js'))).cssVars() : '';
  const css = tokens + (await build({ entryPoints: [path.join(dir, 'src/style.css')], minify: true, write: false, target: ['safari15'] })).outputFiles[0].text;
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').replace('<!--CSS-->', () => `<style>${fonts}${css}</style>`).replace('<!--JS-->', () => `<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`);
  fs.writeFileSync(path.join(out, 'index.html'), html); console.log(g, (html.length / 1024).toFixed(0) + ' KB');
}
// 只有一款游戏时，根地址直接进游戏；以后有第二款再换成目录页
if (games.length === 1) fs.writeFileSync(path.join(root, 'dist/index.html'), `<!DOCTYPE html><meta charset="utf-8"><title>游戏</title><meta http-equiv="refresh" content="0;url=./${games[0]}/"><a href="./${games[0]}/">进入游戏</a>`);
