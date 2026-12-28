# github-local：项目级 GitHub MCP

把 `D:\AIProject` 的本地文件提交并推送到 GitHub 的轻量 MCP 服务器。零依赖（只用 Node 内置模块 + `git` 命令），stdio 协议。

## 文件

| 文件 | 说明 |
| --- | --- |
| `server.js` | MCP 服务器本体（8 个工具） |
| `mcp.json` | 可移植的项目级 MCP 清单（`mcpServers` 格式） |
| `config.json`（可选） | `{ "repoRoot": "D:\\..." }`，覆盖默认仓库根（默认取 `.workbuddy/mcp/github` 往上三级，即 `D:\AIProject`） |
| `credentials.json` | 本机保存的 PAT，已写入 `.gitignore`，不会提交 |

## 工具

| 工具 | 作用 |
| --- | --- |
| `github_status` | 仓库路径、Token 状态、GitHub 登录名、remote、分支与改动概览 |
| `github_save_token` | 校验并保存 PAT 到 `credentials.json`（也支持环境变量 `GITHUB_TOKEN` / `GH_TOKEN`） |
| `github_list_repos` | 列出 Token 可访问的仓库 |
| `github_create_repo` | 创建 GitHub 仓库（默认私有、空仓库），自动设为 `origin` |
| `git_status` | 改动明细 + 最近提交 |
| `git_commit` | 暂存并提交（`paths` 省略=全部改动），拦截 Token/私钥内容与 `.env` 等敏感文件 |
| `git_push` | 推送当前分支到 `origin`，Token 通过临时 git extraheader 注入，不写入 remote URL |
| `github_publish` | `git_commit` + `git_push` 一步到位 |

## 认证

1. GitHub 创建 PAT：classic 勾 `repo`；fine-grained 对目标仓库给 `Contents: Read and write`（建仓库还需 `Administration: Read and write`，或选 All repositories）。
2. 在对话里让我调用 `github_save_token` 保存；或自行设置环境变量 `GITHUB_TOKEN`。
3. 验证：调用 `github_status`，应显示 GitHub 用户名。

## 注册方式

- QwenWork：已作为自定义 MCP `github-local` 注册（设置 → 连接器 → 自定义 MCP）。
- 手动/其他客户端：参考 `mcp.json`：

```json
{
  "mcpServers": {
    "github-local": {
      "command": "node",
      "args": ["D:\\AIProject\\.workbuddy\\mcp\\github\\server.js"],
      "env": {}
    }
  }
}
```

## 自检

```bash
node .workbuddy/mcp/github/server.js --self-test
```

## 安全约定

- `credentials.json` 只存本机，`.gitignore` 忽略；提交前 `git_commit` 还会二次拦截 `.env`、`credentials.json`、`*.pem`、`id_rsa` 及暂存 diff 中的 `ghp_`/`github_pat_`/私钥串。
- 推送只走 HTTPS + 临时认证头，不把 Token 写进 `.git/config`。
- 所有路径参数必须落在仓库根目录内。
