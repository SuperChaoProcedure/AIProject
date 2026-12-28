# 推箱子 · 微信小游戏

经典推箱子的 30 个关卡，用 TypeScript 和 Canvas 2D 直接绘制，不依赖游戏引擎。同一份源码打出两个产物：

| 文件 | 用途 |
| --- | --- |
| `game.js` + `game.json` | 微信小游戏入口，微信开发者工具直接「导入」本项目目录 |
| `web/index.html` | 浏览器预览页，双击就能打开 |

## 常用命令

```bash
npm install          # 装开发依赖（只有 typescript 和 esbuild）
npm run build        # 重新打包 game.js 和 web/preview.js
npm run typecheck    # 类型检查
npm run verify       # 校验 30 关全部可解，并重算每关的最少推动次数
npm test             # 规则自测：每关乱走 3000 步，检查状态自洽
```

改了 `src/` 下任何文件都要重新 `npm run build`，微信开发者工具里才会看到新内容。

## 在手机上看

1. 打开微信开发者工具，选择「导入项目」，目录指向本文件夹。
2. 没有正式 AppID 时选「测试号」即可先跑起来。
3. 点「预览」生成二维码，用微信扫码。

浏览器预览时，`web/index.html?level=12` 可以直接打开第 12 关；键盘方向键或 WASD 移动，Z 撤销，R 重开。

## 目录

```
game.json            小游戏配置（竖屏）
game.js              打包产物，不要手改
src/
  main.ts            入口
  app.ts             画布、背景、场景切换、主循环
  platform.ts        微信与浏览器的差异都收在这里
  core/
    level.ts         解析关卡字符画
    board.ts         走步、推箱、撤销、死局判断
    progress.ts      本地存档与星级
  data/
    levels.json      30 关的字符画，改关卡改这里
    level-meta.json  由 npm run verify 生成，不要手改
  render/            配色、离屏图元、角色、按钮图标
  scenes/            选关页、游戏页
tools/
  verify-levels.mjs  关卡求解器
  test-board.mjs     规则自测
  snap.mjs           开发时用无头 Edge 截图检查画面
web/                 浏览器预览页
```

源码、工具和依赖都不需要打进小游戏包，`project.config.json` 的 `packOptions.ignore` 里已经把它们排除。

## 关卡格式

每个字符代表一格：`#` 墙，空格 地板，`.` 目标点，`$` 箱子，`*` 已归位的箱子，`@` 玩家，`+` 站在目标点上的玩家。箱子数量和目标点数量必须相等，改完运行 `npm run verify` 确认可解。

前几关和部分中期关卡改编自 David W. Skinner 的 Microban 关卡集，该关卡集允许自由使用。
