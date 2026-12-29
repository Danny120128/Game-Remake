# Game-Remake

每款游戏是 `games/` 下的一个目录，打包后是一个独立的 `index.html`：不请求任何外部网址，放到哪个静态空间都能开。

```
games/before-the-bell/   《敲钟之前》公司经营
  src/sim/               经营规则。不碰画面，可以单独跑
    data.js              所有数值（岗位、赛道、订单、办公室、投资人）
    core.js              时间推进、预测、订单、产品、融资、下一步提示
    director.js          事件：触发条件、选项、后果
  src/scene/             3D 办公室
  src/ui/                面板、派人、弹窗
  test/                  机器人试玩和浏览器复检
shared/                  几款游戏共用：存档、音效
tools/font.py            从得意黑里抽出用到的字
build.mjs                打包，输出到 dist/
wrangler.jsonc           Cloudflare 配置
```

## 命令

| 做什么 | 命令 |
| --- | --- |
| 安装 | `npm install`，再 `pip install fonttools brotli` |
| 打包 | `npm run build` |
| 机器人试玩，看平衡 | `npm run test:sim` |
| 浏览器复检 | `npm run test:ui` |

浏览器复检用到 Playwright 和 Chromium，需要另外装好。`dist/` 和字体子集都是打包生成的，不进仓库。

`games/before-the-bell/test/` 里还有几个单独跑的脚本：`forecast.mjs` 查工期预测准不准，`broke.mjs` 看破产前的提醒，`touch.mjs` 用触摸从头玩一段，`sandbox.mjs` 查内存和沙盒环境，`look.mjs`、`scenes.mjs`、`shot.mjs` 截图。

## 加一款新游戏

在 `games/` 下建目录，放 `index.html`（带 `<!--CSS-->` 和 `<!--JS-->` 两个占位）、`src/main.jsx`、`src/style.css`，再打包。

## 字体

标题用得意黑，数字用 Barlow Semi Condensed，都是 SIL Open Font License。
