// SSE 流式演示服务 — 零依赖 Node.js
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 5500;

const ARTICLE = [
  'SSE(Server-Sent Events)是一种基于 HTTP 的服务器推送技术。',
  '客户端通过 EventSource 建立一条长连接,服务器便能持续不断地把数据"流"过来——这正是 AI 打字机效果背后的传输方式。\n\n',
  '它的协议极其朴素:响应头写上 Content-Type: text/event-stream,随后每一帧只是几行纯文本。',
  'id: 标记事件编号,event: 指定事件类型,data: 携带载荷,空行表示一帧结束。\n\n',
  '与 WebSocket 相比,SSE 是单向的、纯 HTTP 的,天然穿透代理与防火墙;',
  '连接断开时,浏览器会带着 Last-Event-ID 自动重连,从断点继续,不需要你写一行重试逻辑。\n\n',
  '右侧的检查器展示的就是此刻线路上真实流动的事件帧。',
  '试着调快流速,或者中途停止再重新开始,观察连接状态与帧序号的变化。',
  '当你读到这行字的时候,这条流刚好抵达终点——event: done,连接由服务器优雅关闭。',
];

function sseFrame(res, { id, event, data }) {
  let frame = '';
  if (id !== undefined) frame += `id: ${id}\n`;
  if (event) frame += `event: ${event}\n`;
  frame += `data: ${JSON.stringify(data)}\n\n`;
  res.write(frame);
}

function handleStream(req, res) {
  const url = new URL(req.url, 'http://localhost');
  
  const delay = Math.min(300, Math.max(10, parseInt(url.searchParams.get('delay') || '60', 10)));

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n'); // 告诉浏览器重连间隔

  let id = 0;
  let cancelled = false;
  req.on('close', () => { cancelled = true; });

  sseFrame(res, { id: ++id, event: 'meta', data: { delay, chars: ARTICLE.join('').length, startedAt: Date.now() } });

  // 把文章切成 1~3 字的小块,模拟 LLM token 流
  const chunks = [];
  for (const para of ARTICLE) {
    let i = 0;
    while (i < para.length) {
      const n = 1 + Math.floor(Math.random() * 3);
      chunks.push(para.slice(i, i + n));
      i += n;
    }
  }

  let idx = 0;
  const timer = setInterval(() => {
    if (cancelled) { clearInterval(timer); return; }
    if (idx >= chunks.length) {
      clearInterval(timer);
      sseFrame(res, { id: ++id, event: 'done', data: { total: id, finishedAt: Date.now() } });
      res.end();
      return;
    }
    sseFrame(res, { id: ++id, event: 'chunk', data: { text: chunks[idx++] } });
  }, delay);
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/stream')) return handleStream(req, res);
  const file = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(buf);
  });
});

server.listen(PORT, () => console.log(`SSE demo on http://localhost:${PORT}`));