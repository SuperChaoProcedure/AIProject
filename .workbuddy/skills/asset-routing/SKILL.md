---
name: asset-routing
description: 本项目生成资源的存放规则。在生成或保存视频、图片、音频、文稿（md/docx/pdf/pptx/xlsx）、设计/工具工程文件（如 Miora .miora）、独立脚本或代码片段、以及开始一个代码项目之前使用，把产物放进 ai-output/ 或 ai-projects/ 下正确的目录，绝不留任何生成文件在项目根目录。触发场景：文生视频、图生视频、生成图片、写报告或文档、导出表格、生成 demo 或工具脚本、保存设计工程文件，立项开发一个代码项目，以及任何需要决定「文件存到哪」的时刻。
agent_created: true
---

# 资源存放规则

在调用任何生成工具或写文件之前，先按下面的表确定目录。路径相对项目根目录。

## 第一性原则：相关性优先

一个产物属于哪个项目，就绑到那个项目里去，而不是按文件类型丢进 `ai-output/`。判断顺序：

1. 它是不是某个已立项项目（`ai-projects/<project-name>/`）的一部分？是 → 放进该项目目录（可按任务建 `design/<主题>/` 等子目录，把设计图、`.miora`、预览 harness 等同一任务的素材聚在一处）。
2. 确实独立于任何项目的日常产出 → 才进 `ai-output/<类型>/<主题>-<YYYYMMDD>/`。

例：给推箱子游戏做箱子纹理，图片和 `.miora` 应放 `ai-projects/sokoban-mini-game/design/crate-texture/`，而不是 `ai-output/images/`。

## 目录对照

| 产物 | 目录 |
| --- | --- |
| 视频（mp4 / webm / mov）及其提示词记录 | `ai-output/videos/<主题>-<YYYYMMDD>/` |
| 文稿（md / txt / docx / pdf / html 报告 / pptx / xlsx / csv） | `ai-output/documents/<主题>-<YYYYMMDD>/` |
| 独立脚本、代码片段、demo（不属于项目源码） | `ai-output/scripts/<主题>-<YYYYMMDD>/` |
| 图片（png / jpg / webp / svg） | `ai-output/images/<主题>-<YYYYMMDD>/`（按需创建） |
| 音频（mp3 / wav） | `ai-output/audio/<主题>-<YYYYMMDD>/`（按需创建） |
| 设计/工具工程文件（Miora `.miora`、导出的配置、临时下载等） | 属于某项目 → 放该项目 `ai-projects/<project-name>/design/<主题>/`（与同任务素材放一起）；独立于项目 → 同素材的 `ai-output/images/<主题>-<YYYYMMDD>/`，无对应素材时新建 `ai-output/design/<主题>-<YYYYMMDD>/` |
| 作为专项任务立项的完整代码项目 | `ai-projects/<project-name>/`（项目内资源直接放该目录下，可按任务建子目录，不套日期子文件夹） |

`ai-output/` 下的非项目级产出一律多套一层 `主题-YYYYMMDD` 子文件夹（名字在前、日期在后），产物放在子文件夹内；`ai-projects/` 下的项目级资源不套日期子文件夹，直接归入项目目录。

目录名用英文，但刻意不用 `assets`、`code`、`image` 这类工程常用名：这里装的是对话产出，不是项目文件，名字上要先分清。目录名也不要用中文。

区分三类代码：

- 本仓库自身的工程代码（`apps/`、`packages/` 等）属于工程结构，放在它该在的位置。
- 对话里作为专项任务开发的完整代码项目，有自己的依赖和构建，放 `ai-projects/<project-name>/`，一个项目一个子目录，目录名用小写加连字符（kebab-case）。
- `ai-output/scripts/` 只放一次性的脚本、片段和 demo。

判断不准时看规模：单文件或几个文件、不需要安装依赖的，进 `ai-output/scripts/`；要初始化项目、装依赖、带构建的，进 `ai-projects/`。

## 执行步骤

1. 生成前先按**相关性**判断归属：这个产物是不是某个已立项项目（`ai-projects/<project-name>/`）的一部分？是 → 直接放进该项目目录（按任务建 `design/<主题>/` 等子目录，同任务素材聚一起）；否则再判断是项目级新任务还是日常问答产出 → 项目级走 `ai-projects/`，日常产出走 `ai-output/`。
2. 非项目级产物：确定类型目录后，在其下按 `主题-YYYYMMDD` 建子文件夹，确认存在（不存在就创建），产物放进这个子文件夹。项目级产物：直接用 `ai-projects/<project-name>/`，不套日期子文件夹。
3. 工具有输出目录参数时直接传入目标子目录。视频生成工具把 `output_dir` 设为 `ai-output/videos/<主题>-<YYYYMMDD>`；图片、文稿等同理。立项代码项目时把工作目录设为 `ai-projects/<project-name>`。
4. 工具没有输出目录参数时，生成后把文件移动到目标子目录。
5. 用户明确指定了路径时，以用户指定的路径为准。

## 命名与组织

- **非项目级（`ai-output/`）**：每个任务建一个 `主题-YYYYMMDD` 子文件夹（名字在前、日期在后，如 `可爱小绵羊-20261228`），产物都放进去；同一天同名任务再次生成时子文件夹追加 `-2`、`-3`，不覆盖已有内容。子文件夹内的文件名可保留语义名，不必再加日期前缀。
- **项目级（`ai-projects/`）**：目录用项目名（kebab-case），资源直接放项目目录下，不用日期命名，可按需建 `images/` 等类型子目录。
- **项目级必须带 README**：`ai-projects/` 下出现新项目时，同一次任务内写好 `ai-projects/<project-name>/README.md`（定位、技术栈、构建/运行/测试命令、目录结构、关键配置），并在 `ai-projects/README.md` 的项目清单里加一行；项目后续改命令/目录/依赖/配置时同步更新；**删除项目时也从 `ai-projects/README.md` 项目清单删掉对应行并清理指向它的失效链接**。详见 `AGENTS.md`「项目 README 同步」。
- 视频的提示词、模型和参数记录成与视频同名的 `.md`，放在同一子文件夹。

## 禁止

- 不把生成资源放在项目根目录——**包括设计/工具工程文件（`.miora` 等）、导出的配置、临时下载、缓存**，任何工具产出一律进 `ai-output/` 或 `ai-projects/` 的对应子文件夹。
- 与某批图片/文稿属于同一任务的 `.miora` 等工程文件，放到那些素材所在的同一 `主题-YYYYMMDD` 子文件夹里，不要单独散落。
- 不把生成资源放在 `.workbuddy/` 下（`memory/` 的工作日志除外）。
- 不使用工具的默认输出目录（如 `generated-videos`）。
- 不把完整代码项目放进 `ai-output/`。

## 其他类型

遇到表中没有的产物类型时，在 `ai-output/` 下新建以英文类型名命名的目录，并同步更新本文件和项目根目录的 `AGENTS.md`。

## 工具注意事项（Miora `.miora`）

- **每日必做**：按 `AGENTS.md` 顶部【必读】规则，每天清理工作区根目录下修改日期为「昨天」的 `.miora` 文件（`host_safe_delete` 移入回收站）；已归档进项目/ai-output 的 `.miora` 与今天的 `.miora` 不动。

- Miora 默认把 `.miora` 保存到**工作区根目录**，并在每次保存时重写；把它移进项目后，下次保存又会在根目录出现新版。要根治需在 Miora 里改保存位置，否则只能事后搬运（用最新版覆盖项目内旧版，勿丢新版）。
- `.miora` 里的图片链接是**相对工作区根目录**写死的（如 `ai-output/images/<主题>-<YYYYMMDD>/xxx.png`），不是相对 `.miora` 自身。所以把 `.miora` 放进项目时，它引用的 PNG 必须留在它期望的那个 `ai-output/...` 路径，链接才不断；若要图片也进项目，需在 Miora 里重新导入以刷新链接。
- 结论：Miora 设计文件可绑进项目 `design/<主题>/`，但被它引用的图片保持在原 `ai-output` 路径，直到在工具内重链为止。
