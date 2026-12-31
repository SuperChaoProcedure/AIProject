# 三路突围 · zombie-lanes

三车道自动射击打僵尸的微信小游戏：主角在三条车道间左右换位，武器自动开火，僵尸从上方压下来，撑过一波波进攻刷高分。纯 JavaScript（CommonJS 模块）+ Canvas 2D 直接绘制，不依赖任何第三方包，也没有游戏引擎。

| 文件 | 用途 |
| --- | --- |
| `game.js` + `game.json` | 微信小游戏入口（`require('./src/main.js').boot()`），微信开发者工具「导入」本项目目录 |
| `web/index.html` + `web/bundle.js` | 浏览器预览页，`npm run build` 生成 `web/bundle.js`，用本地静态服务器打开 `web/index.html` |

## 常用命令

```bash
npm run build   # 把 src/ 下 5 个模块拼成 web/bundle.js（无第三方依赖）
npm test        # 无头模拟：机器人连续跑 20 局，检查状态自洽、不打飞
```

`test/shot.mjs` 是开发用的无头浏览器截图脚本（需本机 Chrome/Chromium 路径），不参与构建。

## 目录结构

```
game.js              微信小游戏入口，只负责启动
game.json            小游戏配置（竖屏、隐藏状态栏）
project.config.json  微信开发者工具工程配置（projectname: zombie-lanes，appid 为空）
build.mjs            打包脚本，零依赖，按顺序拼接 src/ 模块
src/config.js        全部数值配置：武器、道具、僵尸、车道等
src/game.js          游戏逻辑：状态机（title / playing / over）、波次、碰撞、计分
src/render.js        Canvas 2D 渲染
src/platform.js      平台适配（canvas、尺寸、触摸/按键输入）
src/main.js          启动引导：自适应缩放、输入绑定、主循环
web/                 浏览器预览页（index.html 引用打包后的 bundle.js）
test/sim.js          逻辑自测脚本；test/shot.mjs 开发用截图脚本
```

## 关键约定

- 所有数值按 375 宽的设计坐标写在 `src/config.js`，由 `main.js` 按屏幕宽度整体缩放。
- 源码是 CommonJS（`require` / `module.exports`），浏览器端由 `build.mjs` 打包成单文件 IIFE，不引入打包器。
- 改了 `src/` 下任何文件，浏览器预览要重新 `npm run build`；微信小游戏直接加载 `src/`，不走 bundle。
- `project.config.json` 里 `appid` 目前为空，导入微信开发者工具时需填自己的小游戏 AppID（或用测试号）。
- `web/`、`test/`、`build.mjs`、`package.json` 已在 `project.config.json` 的 `packOptions.ignore` 中排除，不会被打进小游戏包。
