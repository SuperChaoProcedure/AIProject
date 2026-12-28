# ai-output/

AI 对话生成的资源统一存放在这里。路径相对项目根目录。

目录名用英文，但刻意避开 `assets`、`code`、`image` 这类工程常用名：这里装的是对话产出，不是项目源码。

| 目录 | 存放 |
| --- | --- |
| `videos/` | 视频（mp4 / webm / mov）和同名的提示词记录 |
| `documents/` | 文稿（md / docx / pdf / html / pptx / xlsx / csv） |
| `scripts/` | 独立脚本、代码片段、demo（项目源码不放这里） |
| `images/`、`audio/` | 图片、音频，需要时创建 |

完整的代码项目不放在这里，放同级目录 `ai-projects/<project-name>/`。

规则全文见 `AGENTS.md` 和 `.workbuddy/skills/asset-routing/SKILL.md`。
