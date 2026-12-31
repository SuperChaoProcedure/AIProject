# 项目约定

## 【必读】所有智能体：每天清理昨天的 `.miora` 文件

**每个智能体在开始任何任务前，必须先读本节并照做。这是强制规则，不可跳过。**

背景：Miora 每次保存都会把 `.miora` 工程文件写到工作区根目录，旧版本会日积月累。规则如下：

1. **每天清理一次「昨天」的 `.miora`。** 以文件修改日期为准：修改日期是昨天（今天往前一天）的 `.miora` 文件，一律清理。
2. **清理范围仅限工作区根目录**（`D:\AIProject\`）下的 `.miora`。已经归档进 `ai-projects/<项目名>/design/.../` 或 `ai-output/.../` 的 `.miora` 属正式留存，**不得删除**。
3. **「今天」的 `.miora` 不清理**——可能是正在编辑的当前版本，留到明天再清。
4. **只能可恢复地清理**：用 `host_safe_delete` 把文件移入回收站，**禁止** `rm`、`del`、`Remove-Item`、`rmdir` 等任何永久删除方式。
5. 拿不准某个 `.miora` 是否仍被使用/归属何处时，先向用户确认，不要误删。

> 检查方法：先确认今天是几号，列出根目录 `.miora` 的修改日期（如 `ls -l --time-style=+%Y-%m-%d *.miora`），把日期等于「昨天」的挑出来清理。

## 生成资源的存放

所有对话生成的资源统一放在 `ai-output/` 下，对话里单独立项的代码项目放在 `ai-projects/` 下，都不放在项目根目录，也不放在 `.workbuddy/` 下。目录名用英文，但刻意避开 `assets`、`code`、`image` 这类工程常用名，一眼能看出它装的不是项目源码。

**第一性原则：相关性优先。** 一个产物属于哪个项目，就绑到那个项目里去，而不是按文件类型丢进 `ai-output/`。判断顺序是：先看它是不是某个已立项项目（`ai-projects/<project-name>/`）的一部分——是，就放进该项目目录（可按任务建 `design/<主题>/` 等子目录，设计图、`.miora`、预览 harness 等同一任务的素材聚在一处）；只有确实独立于任何项目的日常产出，才进 `ai-output/`。例如给推箱子游戏做箱子纹理，图片和设计文件应放 `ai-projects/sokoban-mini-game/design/crate-texture/`，而不是 `ai-output/images/`。

**非项目级产出（`ai-output/` 下）统一多套一层子文件夹**：在对应类型目录下，按 `主题-YYYYMMDD`（名字在前、日期在后）新建子文件夹，产物放进这个子文件夹里，方便按任务查找。例如一张对话生成的图放 `ai-output/images/可爱小绵羊-20261228/可爱小绵羊.png`。同一天同名任务再次生成时，子文件夹追加 `-2`、`-3`，不覆盖已有内容。

**项目级产出（`ai-projects/` 下）不套日期子文件夹**：作为专项任务立项的代码项目，其图片、资源直接归入 `ai-projects/<project-name>/` 目录（可按需在该目录内建 `images/` 等类型子目录），随项目一起长期保留。

**任何生成/工具产物都不得留在项目根目录**：设计工程文件（如 Miora 的 `.miora`）、导出的配置、临时下载、缓存等，一律按相关性归位——属于某项目的放该项目目录，独立于任何项目的放对应 `ai-output/<类型>/<主题>-<YYYYMMDD>/` 子文件夹；若它和某批素材属于同一任务，就放到那些素材所在的同一目录里，不要单独散落在根目录。表中没有的新类型，在对应位置新建英文类型名目录（如 `ai-output/design/`），并同步更新本文件与技能。

| 产物 | 目录 |
| --- | --- |
| 视频 | `ai-output/videos/<主题>-<YYYYMMDD>/` |
| 文稿（md / docx / pdf / pptx / xlsx 等） | `ai-output/documents/<主题>-<YYYYMMDD>/` |
| 独立脚本、代码片段、demo | `ai-output/scripts/<主题>-<YYYYMMDD>/` |
| 图片、音频 | `ai-output/images/<主题>-<YYYYMMDD>/`、`ai-output/audio/<主题>-<YYYYMMDD>/`（按需创建） |
| 设计/工具工程文件（`.miora` 等，随所属素材存放） | 同任务的 `ai-output/images/<主题>-<YYYYMMDD>/`，或新建 `ai-output/design/<主题>-<YYYYMMDD>/` |
| 作为专项任务立项的完整代码项目 | `ai-projects/<project-name>/`，一个项目一个子目录，项目内资源直接放该目录下（不套日期子文件夹） |

区分三类代码：

- 本仓库自身的工程代码（`apps/`、`packages/` 等）属于工程结构，放在它该在的位置。
- 对话里作为专项任务开发的完整代码项目，有自己的依赖和构建，放 `ai-projects/<project-name>/`。
- `ai-output/scripts/` 只放一次性的脚本、片段和 demo。

文件命名、子目录组织和完整规则见项目级技能 `.workbuddy/skills/asset-routing/SKILL.md`。目录有变动时，同步更新该技能和本文件。

## 项目 README 同步（`ai-projects/` 下有新项目时必做）

`ai-projects/` 下每出现一个新项目（新建项目目录，或首次把已做好的项目落进 `ai-projects/`），必须在同一次任务里把 README 补齐，不能只丢代码不写文档，也不能留空壳/模板。规则：

1. **项目自己的 `ai-projects/<project-name>/README.md`**：新建或更新为当前真实状态。至少写清：
   - 一句话定位 + 技术栈（用了什么框架/引擎/关键依赖）；
   - 怎么跑起来、怎么构建、怎么测试（真实的 `npm run xxx` 命令，不写没验证过的命令）；
   - 目录结构（`src/`、`web/`、`test/`、`design/` 等分别装什么）；
   - 关键配置与约定（如小游戏 AppID、端口、入口文件、改了源码要重新 build 之类）；
   - 有截图的话放 `design/screenshots/` 并在 README 里引用。
2. **同步 `ai-projects/README.md` 的项目清单**：在清单表格里为这个新项目加一行（项目目录、一句话简介、README 链接）。
3. **后续改动也要同步**：项目新增/修改了命令、目录结构、依赖栈、入口或配置（如 AppID）时，顺手更新该项目的 README 和项目清单，别让文档停在旧版本。
4. **删除项目也要同步**：删掉 `ai-projects/<project-name>/` 整个目录后，立即从 `ai-projects/README.md` 的项目清单里删掉对应行，并检查其他 README/文档里有没有指向该项目的失效链接；只清掉清单行、留着死目录，或删了目录却留着一行指向不存在项目的条目，都算没同步。
5. 交付前自检：README 里写的命令确实能跑、路径确实存在、项目清单里能找到这个项目（且清单里没有指向已删项目的条目）。

## 项目级技能

清单、用法和升级方式见 `.workbuddy/skills/README.md`。项目级技能装在 `.workbuddy/skills/`，随仓库提交，不装用户级。

## 项目级 GitHub MCP（github-local，已建好，禁止重复搭建）

本仓库已内置项目级 GitHub MCP **`github-local`**，位于 `.workbuddy/mcp/github/`（`server.js` 零依赖 Node stdio 服务器，附 `mcp.json`、`README.md`、屏蔽 `credentials.json` 的 `.gitignore`）。

**所有智能体注意：** 需要提交/推送本地文件到 GitHub、建仓库、查仓库时，**直接使用已有的 `github-local` 工具，不要重新编写 MCP 服务器或一次性脚本，不要另行注册新的 MCP，也不要改动 `.workbuddy/mcp/github/` 的结构**（除非用户明确要求修改该 MCP 本身）。

- 可用工具：`github_status`、`git_status`、`git_commit`、`git_push`、`github_publish`（提交+推送一步完成）、`github_create_repo`、`github_list_repos`、`github_save_token`。
- 若当前会话的工具列表里没有 `github-local` 的工具：说明该会话没有挂载它。告知用户到「千问办公 → 设置 → 连接器 → 自定义 MCP」确认 `github-local` 已启用，**不要**重建服务器、不要改用临时脚本替代。
- 远端仓库：https://github.com/SuperChaoProcedure/AIProject.git （GitHub 账号 SuperChaoProcedure，默认分支 `main`），本地 `origin` 已配置。
- 认证：PAT 保存在 `.workbuddy/mcp/github/credentials.json`（已 gitignore，**绝不提交、不回显**），也支持环境变量 `GITHUB_TOKEN` / `GH_TOKEN`。Fine-grained PAT 需 `Contents: Read and write`（建仓库另需 `Administration: Read and write`）。
- 典型用法：提交并推送 → `github_publish`（`message` + 可选 `paths` 只提交指定文件）；先看状态 → `github_status` / `git_status`；新建远端仓库 → `github_create_repo`（默认私有，自动设为 origin）。
- 修改服务器代码后用 `node .workbuddy/mcp/github/server.js --self-test` 自检；完整说明见 `.workbuddy/mcp/github/README.md`。本 MCP 有变更时同步更新本节。
