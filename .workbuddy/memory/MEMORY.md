# 项目长期记忆

- 项目级技能装在 `.workbuddy/skills/`，随仓库提交，清单见 `.workbuddy/skills/README.md`。用户明确不装用户级 skills。
- 已装：`caveman`（省积分/压缩输出）、`unslop-ui`（前端去 AI 味）、`humanize`（文本去 AI 味）。升级时固定 commit，覆盖同目录。
- 生成资源统一进 `ai-output/`（2026-12-25 由 `assets/` 改名，用户嫌它像项目里的目录；目录名用英文，刻意避开工程常用名，用户不要中文目录名）：视频 `videos`、文稿 `documents`、独立脚本 `scripts`（图片 `images`、音频 `audio` 按需建）；项目源码不进 `ai-output/scripts`。对话里作为专项任务立项的完整代码项目进顶层 `ai-projects/<project-name>/`（2026-12-25 新增，一个项目一个子目录，英文 kebab-case 目录名；单文件脚本和 demo 仍进 `ai-output/scripts`）。规则在技能 `asset-routing` 和根目录 `AGENTS.md`，两处需同步。
- 用户偏好：省积分、前端与文字产出都要去 AI 味；从零建项目，技能与约定应跟着仓库走。
- 微信小游戏项目放 `ai-projects/`，根目录即小游戏项目目录（`game.js`、`game.json`、`project.config.json` 在根）：`zombie-lanes/`（三路突围）、`sokoban-mini-game/`（推箱子 30 关）。两个都是原生 JS/TS + Canvas，不用引擎。推箱子 AppID wxc1b60701b99e1f39（2026-12-28 改）；微信开发者工具装在 `D:\Tencent\微信web开发者工具`，其命令行被安全中心黑名单拦截，只能手动导入。推箱子：改关卡后跑 `npm run verify`（求解器校验）和 `npm test`。
