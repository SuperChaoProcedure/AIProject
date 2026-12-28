# 项目级 Skills

随仓库一起提交、随项目演进的技能。用户级（`~/.workbuddy/skills/`）不装。

## 已安装（2026-12-25）

| 目录 | 用途 | 上游 | 固定 commit | 许可 |
| --- | --- | --- | --- | --- |
| `caveman/` | 省积分：压缩回复话术，技术内容原样保留 | https://github.com/JuliusBrussee/caveman (`skills/caveman/`) | `95227c7` | Apache-2.0 |
| `unslop-ui/` | 前端去 AI 味：Build 前置决策 + Audit 扫描器 | https://github.com/randommonicle/claude-skills (`unslop-ui/`) | `ba5e725` | MIT |
| `humanize/` | 文本去 AI 味：改写 / 撰写 / 审查，事实不动 | https://github.com/nudarofficial/humanize (`skills/humanize/`) | `bdb1935` | 指令与参考 CC-BY-SA-4.0；脚本 MIT |
| `asset-routing/` | 生成资源存放规则：视频、文稿、脚本等进 `ai-output/` 对应目录，立项的代码项目进 `ai-projects/` | 本项目自建 | — | — |

## 用法

- asset-routing：生成任何文件前自动生效，决定产物进 `ai-output/videos`、`ai-output/documents`、`ai-output/scripts` 等哪个目录，立项的代码项目进 `ai-projects/<project-name>`；目录有变动时同步改 `SKILL.md` 和根目录 `AGENTS.md`。

- caveman：对话里说「caveman mode / be brief」，或 `/caveman`；说「stop caveman」退出。`ultra`、`wenyan` 是兄弟技能（`ultracave` / `megacave`），未装；需要时从同一仓库 `skills/` 下补。
- unslop-ui：写界面前先定参考站、品牌色、字体、布局意图；审已有代码跑
  `python .workbuddy/skills/unslop-ui/scripts/devibe_scan.py <path>`（`--severity high` 只看强信号，退出码 = 高危条数，可进 CI）。刻意保留的值在行内加 `unslop-ignore` 注释。
- humanize：说「去 AI 味 / 改得像人写的 / 检查这段是不是 AI 写的」；附中文模式 `references/patterns-zh.md`；检查脚本
  `python .workbuddy/skills/humanize/scripts/check_patterns.py <file>`。

两个检查脚本只依赖 Python 3 标准库，无网络调用。

## 升级

1. `git clone --depth 1 <上游>` 到临时目录，确认对应目录的 `SKILL.md` frontmatter 仍有 `name` / `description`。
2. 用新文件覆盖 `.workbuddy/skills/<目录>/` 下同名内容，不带走测试、打包件、CHANGELOG。
3. 更新上表 commit；在提交信息里写清改了哪个 skill。

## 新增技能的约定

- 一次只加解决已出现问题的那一个；装之前先确认它比现有三个多做了什么。
- 目录名 = frontmatter 的 `name`；保留上游 `LICENSE`。
- 项目特有的决定（品牌色、字体、参考站、禁用词）写进项目自身的 `DESIGN.md` / 写作样例，而不是改上游的 `SKILL.md`，这样升级时不会冲突。
