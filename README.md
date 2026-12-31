# AIProject

和 AI 对话协作的工作区，也是一份随对话持续演进的仓库：对话里立项的代码项目、生成的图片/音频/视频/文稿，以及协作约定、项目级技能和 GitHub 工具都收在这里。

## 目录

| 路径 | 存放 |
| --- | --- |
| `ai-projects/` | 对话里单独立项的完整代码项目，一个项目一个子目录，带自己的依赖和构建 |
| `ai-output/` | 对话产出的图片、音频、视频、文稿和一次性脚本，按类型分目录，再套 `主题-YYYYMMDD` 子文件夹 |
| `.workbuddy/skills/` | 项目级技能（资源存放规则、去 AI 味等），随仓库提交 |
| `.workbuddy/mcp/github/` | 项目级 GitHub MCP `github-local`，负责提交、推送和建仓库 |
| `.workbuddy/memory/`、`.workbuddy-ai/memory/` | 工作日志与长期笔记 |
| `AGENTS.md` | 所有智能体开工前必读的协作约定 |

## 已立项项目

| 项目 | 说明 | 入口 |
| --- | --- | --- |
| `ai-projects/sokoban-mini-game/` | 推箱子 · 微信小游戏：30 关，TypeScript + Canvas 2D 直接绘制，不依赖游戏引擎；同一份源码打出微信小游戏包和浏览器预览页 | [README](ai-projects/sokoban-mini-game/README.md) |
| `ai-projects/zombie-lanes/` | 三路突围：三车道自动射击打僵尸微信小游戏，已发布为应用「三路突围」 | `ai-projects/zombie-lanes/` |
| `ai-projects/virtual-fitting-room/` | MIRRA 3D 虚拟试衣间 MVP：React 19 + TS + Vite + Three.js / R3F，GLB 3D 模特与 3D 服装、骨骼绑定、Verlet 布料近似与椭圆碰撞、3D 射线拖拽与穿衣动画、真人照片 3D 立牌 + 试穿结果、前后对比、灵感册 | [README](ai-projects/virtual-fitting-room/README.md) |

常用命令（在各自项目目录里执行）：

```bash
# 推箱子
npm install
npm run build        # 重打 game.js 和 web/preview.js
npm run typecheck    # 类型检查
npm run verify       # 校验 30 关可解并重算最少推动次数
npm test             # 规则自测

# 三路突围
npm run build
npm test

# 虚拟试衣间（开发端口 5273）
npm run dev
npm test           # vitest：状态机 / 上传流程 / 几何 / 检测 / 3D 动画 / 布局 / GLB 资产 / 布料（45 项）
npm run assets:generate    # 重新生成 3D 模特与服装 GLB
node tools/verify-ui.mjs   # 需先 dev；Edge + playwright-core 端到端 79 项
```

## 产物存放约定

所有生成物先进对应目录，不留在仓库根目录：

- 属于某个已立项项目的，直接放进 `ai-projects/<project-name>/`（可按任务建 `design/<主题>/`）。
- 独立于任何项目的，放 `ai-output/<类型>/<主题>-YYYYMMDD>/`。
- 设计工程文件（`.miora`）随所属素材存放；`*.miora` 已加入 `.gitignore`，不入库。

细则见 `AGENTS.md`、`.workbuddy/skills/asset-routing/SKILL.md`，以及各目录下的 `README.md`。

## 协作与维护

- 开工前先读 `AGENTS.md`：里面写了每天清理根目录昨天 `.miora` 的规则、资源存放规则和 GitHub MCP 的用法。
- 提交、推送、建仓库用项目级 `github-local` MCP；会话里没有挂载时，在「设置 → 连接器 → 自定义 MCP」启用后再用。
- 远端仓库：<https://github.com/SuperChaoProcedure/AIProject>（默认分支 `main`）。
- 每日工作记录写在 `.workbuddy-ai/memory/YYYY-MM-DD.md`，长期约定写在 `MEMORY.md`。
