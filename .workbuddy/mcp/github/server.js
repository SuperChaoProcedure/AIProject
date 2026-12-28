#!/usr/bin/env node
/**
 * github-local-mcp — 项目级轻量 GitHub MCP 服务器（零依赖，stdio）
 *
 * 能力：把当前本地仓库的文件提交并推送到 GitHub，以及创建/列出远端仓库。
 * 认证：环境变量 GITHUB_TOKEN / GH_TOKEN，或同目录 credentials.json（已 gitignore）。
 * 协议：MCP stdio，按行分隔的 JSON-RPC 2.0。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const SERVER_NAME = 'github-local';
const SERVER_VERSION = '1.0.0';
const SERVER_DIR = __dirname;
const REPO_ROOT = (() => {
  if (process.env.GITHUB_MCP_REPO_ROOT) return path.resolve(process.env.GITHUB_MCP_REPO_ROOT);
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(SERVER_DIR, 'config.json'), 'utf8'));
    if (cfg.repoRoot) return path.resolve(cfg.repoRoot);
  } catch { /* 没有 config.json 时用默认值 */ }
  return path.resolve(SERVER_DIR, '..', '..', '..');
})();
const CRED_FILE = path.join(SERVER_DIR, 'credentials.json');

// ---------- 基础工具 ----------

function log(...args) {
  process.stderr.write(`[${SERVER_NAME}] ${args.join(' ')}\n`);
}

function resolveToken() {
  if (process.env.GITHUB_TOKEN) return { token: process.env.GITHUB_TOKEN.trim(), source: 'env:GITHUB_TOKEN' };
  if (process.env.GH_TOKEN) return { token: process.env.GH_TOKEN.trim(), source: 'env:GH_TOKEN' };
  try {
    const cred = JSON.parse(fs.readFileSync(CRED_FILE, 'utf8'));
    if (cred.token) return { token: String(cred.token).trim(), source: 'credentials.json' };
  } catch { /* 未配置 */ }
  return null;
}

function requireToken() {
  const t = resolveToken();
  if (!t) throw new Error('尚未配置 GitHub Token。请先调用 github_save_token 保存 PAT，或设置环境变量 GITHUB_TOKEN。');
  return t.token;
}

async function githubApi(method, apiPath, body) {
  const token = requireToken();
  const res = await fetch(`https://api.github.com${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': `${SERVER_NAME}/${SERVER_VERSION}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
  if (!res.ok) {
    const msg = data && data.message ? data.message : `HTTP ${res.status}`;
    const err = new Error(`GitHub API ${method} ${apiPath} 失败（${res.status}）：${msg}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function git(args, opts = {}) {
  const { allowFail = false, withAuth = false } = opts;
  const env = {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
  };
  if (withAuth) {
    const token = requireToken();
    const basic = Buffer.from(`x-access-token:${token}`).toString('base64');
    env.GIT_CONFIG_COUNT = '1';
    env.GIT_CONFIG_KEY_0 = 'http.https://github.com/.extraheader';
    env.GIT_CONFIG_VALUE_0 = `AUTHORIZATION: basic ${basic}`;
  }
  const fullArgs = ['-c', `safe.directory=${REPO_ROOT}`, ...args];
  try {
    const out = execFileSync('git', fullArgs, {
      cwd: REPO_ROOT,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 32 * 1024 * 1024,
    });
    return { ok: true, stdout: (out || '').trim(), stderr: '' };
  } catch (err) {
    const stdout = String(err.stdout || '').trim();
    const stderr = String(err.stderr || '').trim();
    if (allowFail) return { ok: false, stdout, stderr };
    throw new Error(`git ${args.join(' ')} 失败${stderr ? `：${stderr}` : ''}${stdout ? `\n${stdout}` : ''}`);
  }
}

function currentBranch() {
  const r = git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true });
  if (!r.ok) return null;
  return r.stdout || null;
}

function hasCommits() {
  return git(['rev-parse', '--verify', 'HEAD'], { allowFail: true }).ok;
}

function remoteUrl(remote = 'origin') {
  const r = git(['remote', 'get-url', remote], { allowFail: true });
  return r.ok ? r.stdout : null;
}

function assertInsideRepo(p) {
  const abs = path.resolve(REPO_ROOT, p);
  const rel = path.relative(REPO_ROOT, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`路径超出仓库范围：${p}`);
  }
  return abs;
}

const SENSITIVE_NAME = /(^|\/)(\.env(\.[^/]+)?|credentials\.json|id_rsa|id_ed25519|\.npmrc|\.netrc|.*\.p12|.*\.pfx|.*\.pem)$/i;
const SENSITIVE_CONTENT = [
  /gh[pousr]_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{25,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

function stagedFiles() {
  const r = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']);
  return r.stdout ? r.stdout.split(/\r?\n/).filter(Boolean) : [];
}

function guardStagedChanges(confirmSensitive) {
  const files = stagedFiles();
  const bad = files.filter((f) => SENSITIVE_NAME.test(f));
  if (bad.length && !confirmSensitive) {
    throw new Error(`检测到疑似敏感文件已暂存：${bad.join(', ')}。请取消暂存，或确认无害后传 confirm_sensitive=true。`);
  }
  if (files.length) {
    const diff = git(['diff', '--cached', '-U0', '--no-color', '--', ...files]).stdout;
    for (const re of SENSITIVE_CONTENT) {
      if (re.test(diff)) {
        throw new Error('暂存内容中检测到疑似 Token / 私钥。已拒绝提交，请先移除敏感信息。');
      }
    }
  }
  return files;
}

// ---------- 工具实现 ----------

const tools = [];

function tool(name, description, inputSchema, handler) {
  tools.push({ name, description, inputSchema, handler });
}

tool(
  'github_status',
  '查看当前项目仓库状态：仓库路径、Token 是否已配置（不显示明文）、GitHub 登录名、remote、分支与未提交改动概览。',
  { type: 'object', properties: {}, additionalProperties: false },
  async () => {
    const lines = [];
    lines.push(`仓库路径：${REPO_ROOT}`);
    lines.push(`当前分支：${currentBranch() || '（尚未创建提交）'}`);
    const remote = remoteUrl('origin');
    lines.push(`origin：${remote || '（未配置）'}`);
    const st = git(['status', '--porcelain=v1', '-b'], { allowFail: true });
    lines.push(`状态：\n${st.stdout || '（无法读取）'}`);
    const tok = resolveToken();
    if (!tok) {
      lines.push('Token：未配置');
    } else {
      lines.push(`Token：已配置（来源 ${tok.source}）`);
      try {
        const me = await githubApi('GET', '/user');
        lines.push(`GitHub 用户：${me.login}`);
      } catch (e) {
        lines.push(`Token 校验失败：${e.message}`);
      }
    }
    return lines.join('\n');
  }
);

tool(
  'github_save_token',
  '保存 GitHub Personal Access Token 到本机 .workbuddy/mcp/github/credentials.json（已 gitignore，不会提交）。保存前会校验有效性。',
  {
    type: 'object',
    properties: {
      token: { type: 'string', description: 'GitHub PAT（classic 需 repo 权限；fine-grained 需目标仓库 Contents: Read and write）' },
    },
    required: ['token'],
    additionalProperties: false,
  },
  async ({ token }) => {
    const t = String(token || '').trim();
    if (!t) throw new Error('token 不能为空');
    const res = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${t}`, Accept: 'application/vnd.github+json', 'User-Agent': SERVER_NAME },
    });
    if (!res.ok) throw new Error(`Token 无效（HTTP ${res.status}）`);
    const me = await res.json();
    fs.writeFileSync(CRED_FILE, JSON.stringify({ token: t, login: me.login, savedAt: new Date().toISOString() }, null, 2), { mode: 0o600 });
    return `Token 已保存并通过校验，GitHub 用户：${me.login}`;
  }
);

tool(
  'github_list_repos',
  '列出当前 Token 可访问的 GitHub 仓库（按最近更新排序）。',
  {
    type: 'object',
    properties: {
      limit: { type: 'integer', description: '返回数量，默认 20，最大 100', minimum: 1, maximum: 100 },
      visibility: { type: 'string', enum: ['all', 'private', 'public'], description: '可见性过滤，默认 all' },
    },
    additionalProperties: false,
  },
  async ({ limit = 20, visibility = 'all' }) => {
    const repos = await githubApi('GET', `/user/repos?per_page=${limit}&sort=updated&visibility=${visibility}`);
    if (!repos.length) return '没有可访问的仓库。';
    return repos.map((r) => `${r.full_name}  ${r.private ? '[private]' : '[public]'}  ${r.default_branch}  ${r.html_url}`).join('\n');
  }
);

tool(
  'github_create_repo',
  '在 GitHub 创建新仓库（默认私有、空仓库），并把它配置为本地 origin remote。不会自动推送。',
  {
    type: 'object',
    properties: {
      name: { type: 'string', description: '仓库名' },
      private: { type: 'boolean', description: '是否私有，默认 true' },
      description: { type: 'string', description: '仓库描述（可选）' },
      set_origin: { type: 'boolean', description: '是否自动设为 origin，默认 true' },
    },
    required: ['name'],
    additionalProperties: false,
  },
  async ({ name, private: isPrivate = true, description = '', set_origin = true }) => {
    const repo = await githubApi('POST', '/user/repos', {
      name,
      private: isPrivate,
      description,
      auto_init: false,
    });
    let extra = '';
    if (set_origin) {
      const exists = remoteUrl('origin');
      if (exists) git(['remote', 'set-url', 'origin', repo.clone_url]);
      else git(['remote', 'add', 'origin', repo.clone_url]);
      extra = `\n已设置 origin → ${repo.clone_url}`;
    }
    return `仓库已创建：${repo.full_name}（${repo.private ? 'private' : 'public'}）\n${repo.html_url}${extra}`;
  }
);

tool(
  'git_status',
  '查看工作区改动详情（git status --porcelain 含未跟踪文件）以及最近提交。',
  {
    type: 'object',
    properties: {
      log_limit: { type: 'integer', description: '显示最近几条提交，默认 5', minimum: 0, maximum: 20 },
    },
    additionalProperties: false,
  },
  async ({ log_limit = 5 }) => {
    const st = git(['status', '--porcelain=v1', '-b']);
    const parts = [st.stdout || '（工作区干净）'];
    if (log_limit > 0 && hasCommits()) {
      parts.push('', '最近提交：', git(['log', `-${log_limit}`, '--oneline', '--decorate']).stdout);
    }
    return parts.join('\n');
  }
);

tool(
  'git_commit',
  '暂存并提交本地文件到当前仓库（不推送）。paths 省略时提交全部改动（遵循 .gitignore）。会拦截疑似 Token / 私钥内容。',
  {
    type: 'object',
    properties: {
      message: { type: 'string', description: '提交说明' },
      paths: { type: 'array', items: { type: 'string' }, description: '要提交的仓库相对路径列表；省略则提交全部改动' },
      confirm_sensitive: { type: 'boolean', description: '确认提交名称可疑但无害的文件（如 .env.example），默认 false' },
    },
    required: ['message'],
    additionalProperties: false,
  },
  async ({ message, paths, confirm_sensitive = false }) => {
    if (!String(message || '').trim()) throw new Error('提交说明不能为空');
    if (Array.isArray(paths) && paths.length) {
      for (const p of paths) assertInsideRepo(p);
      git(['add', '--', ...paths]);
    } else {
      git(['add', '-A']);
    }
    const files = guardStagedChanges(!!confirm_sensitive);
    if (!files.length) return '没有可提交的改动（暂存区为空）。';
    git(['commit', '-m', message]);
    const hash = git(['rev-parse', '--short', 'HEAD']).stdout;
    return `已提交 ${hash}，包含 ${files.length} 个文件：\n${files.map((f) => `  - ${f}`).join('\n')}`;
  }
);

tool(
  'git_push',
  '把当前分支推送到 GitHub 的 origin（使用已保存的 Token 进行 HTTPS 认证，token 不会写入 remote URL）。',
  {
    type: 'object',
    properties: {
      remote: { type: 'string', description: '远端名，默认 origin' },
      branch: { type: 'string', description: '分支名，默认当前分支' },
      set_upstream: { type: 'boolean', description: '是否设置上游跟踪，默认 true' },
    },
    additionalProperties: false,
  },
  async ({ remote = 'origin', branch, set_upstream = true }) => {
    const url = remoteUrl(remote);
    if (!url) throw new Error(`未配置 remote「${remote}」。先用 github_create_repo 建仓，或手动 git remote add。`);
    if (!hasCommits()) throw new Error('当前仓库还没有任何提交，请先调用 git_commit 或 github_publish。');
    const br = branch || currentBranch();
    if (!br) throw new Error('无法确定当前分支');
    const args = ['push'];
    if (set_upstream) args.push('-u');
    args.push(remote, `HEAD:refs/heads/${br}`);
    const r = git(args, { withAuth: true });
    const output = [r.stdout, r.stderr].filter(Boolean).join('\n');
    return `已推送分支 ${br} → ${remote}\n${output}`;
  }
);

tool(
  'github_publish',
  '一步完成：提交本地改动并推送到 GitHub。适合「把这些文件提交到仓库」的请求。',
  {
    type: 'object',
    properties: {
      message: { type: 'string', description: '提交说明' },
      paths: { type: 'array', items: { type: 'string' }, description: '要提交的仓库相对路径列表；省略则提交全部改动' },
      branch: { type: 'string', description: '目标分支，默认当前分支' },
      confirm_sensitive: { type: 'boolean', description: '确认提交名称可疑但无害的文件，默认 false' },
    },
    required: ['message'],
    additionalProperties: false,
  },
  async ({ message, paths, branch, confirm_sensitive = false }) => {
    if (!remoteUrl('origin')) throw new Error('尚未配置 origin。请先调用 github_create_repo，或手动设置 remote。');
    const commitRes = await tools.find((t) => t.name === 'git_commit').handler({ message, paths, confirm_sensitive });
    const pushRes = await tools.find((t) => t.name === 'git_push').handler({ branch });
    return `${commitRes}\n\n${pushRes}`;
  }
);

// ---------- MCP stdio 协议 ----------

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function ok(id, result) { send({ jsonrpc: '2.0', id, result }); }
function fail(id, code, message) { send({ jsonrpc: '2.0', id, error: { code, message } }); }

async function handleMessage(msg) {
  const { id, method, params } = msg;
  // 通知（无 id）不需要响应
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return;
  if (method === 'initialize') {
    return ok(id, {
      protocolVersion: params && params.protocolVersion ? params.protocolVersion : '2024-11-05',
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
    });
  }
  if (method === 'ping') return ok(id, {});
  if (method === 'tools/list') {
    return ok(id, {
      tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
    });
  }
  if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    const t = tools.find((x) => x.name === name);
    if (!t) return fail(id, -32602, `未知工具：${name}`);
    try {
      const text = await t.handler(args);
      return ok(id, { content: [{ type: 'text', text: String(text) }] });
    } catch (err) {
      return ok(id, { content: [{ type: 'text', text: `错误：${err.message || err}` }], isError: true });
    }
  }
  if (id !== undefined) fail(id, -32601, `未支持的方法：${method}`);
}

function main() {
  const saveIdx = process.argv.indexOf('--save-token');
  if (saveIdx >= 0) {
    const tok = String(process.argv[saveIdx + 1] || '').trim();
    if (!tok) { console.error('用法: node server.js --save-token <PAT>'); process.exit(1); }
    tools.find((t) => t.name === 'github_save_token').handler({ token: tok })
      .then((msg) => { console.log(msg); process.exit(0); })
      .catch((e) => { console.error(e.message); process.exit(1); });
    return;
  }
  if (process.argv.includes('--self-test')) {
    // 本地自检：打印工具清单后退出
    console.log(JSON.stringify({ server: SERVER_NAME, version: SERVER_VERSION, repoRoot: REPO_ROOT, tools: tools.map((t) => t.name) }, null, 2));
    return;
  }
  log(`started, repoRoot=${REPO_ROOT}`);
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).replace(/\r$/, '').trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch (e) { log('invalid json:', line.slice(0, 120)); continue; }
      Promise.resolve(handleMessage(msg)).catch((e) => {
        log('handler error:', e && e.stack ? e.stack : String(e));
        if (msg && msg.id !== undefined) fail(msg.id, -32603, String(e && e.message ? e.message : e));
      });
    }
  });
  process.stdin.on('end', () => process.exit(0));
  process.stdin.on('error', (e) => { log('stdin error:', String(e)); process.exit(1); });
}

main();
