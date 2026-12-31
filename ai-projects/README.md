# ai-projects/

对话里单独立项的代码项目放在这里，一个项目一个子目录。

| 目录 | 存放 |
| --- | --- |
| `<project-name>/` | 一个完整的代码项目，有自己的依赖、构建和源码 |

## 项目清单

| 项目 | 简介 | 文档 |
| --- | --- | --- |
| `sokoban-mini-game/` | 推箱子：30 关，TypeScript + Canvas 2D，微信小游戏 + 浏览器预览双产物 | [README](sokoban-mini-game/README.md) |
| `virtual-fitting-room/` | MIRRA 3D 虚拟试衣间 MVP：React 19 + Three.js，拖拽穿衣、真人照片 3D 立牌 | [README](virtual-fitting-room/README.md) |
| `zombie-lanes/` | 三路突围：三车道自动射击打僵尸微信小游戏 | [README](zombie-lanes/README.md) |

## 约定

- **每个项目必须有自己的 `README.md`**：新项目落地时同一次任务里写好，写清定位、技术栈、构建/运行/测试命令、目录结构和关键配置；后续改动同步更新。新增项目时在「项目清单」里加一行；项目改名、合并或删除时同步改清单（删除项目要去掉对应行，不留失效链接）。详见 `AGENTS.md`「项目 README 同步」。
- 目录名用英文，小写加连字符（kebab-case），例如 `sokoban-mini-game/`。
- 一个项目一个子目录，项目自己的依赖和构建文件都留在它的目录里。
- 只写一次就能丢的脚本、代码片段和 demo 不放这里，放 `ai-output/scripts/`。
- 这里放的是对话产出的独立项目，不是本仓库自身的工程代码（`apps/`、`packages/` 等）。

规则全文见 `AGENTS.md` 和 `.workbuddy/skills/asset-routing/SKILL.md`。
