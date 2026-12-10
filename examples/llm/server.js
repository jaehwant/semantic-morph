// 로컬 개발 서버: 저장소의 정적 파일을 내주고, POST /api/agent 로 Claude에게 다음 화면을 받아 온다.
// API 키는 이 서버 프로세스에만 있고 브라우저로 나가지 않는다. 내 컴퓨터(127.0.0.1)에서만 접속된다.
// 실행: 저장소 루트에서  npm run dev:llm   →  http://127.0.0.1:5174/examples/vanilla/?agent=llm
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateScreen, callModel, explainError, MODEL, EFFORT } from './generate.js';
import * as workspace from '../workspace/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = +(process.env.PORT || 5174);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

const json = (res, status, body) => { res.writeHead(status, { 'content-type': MIME['.json'] }); res.end(JSON.stringify(body)); };

async function readBody(req, limit = 200_000) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error('요청이 너무 큼');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

async function agent(req, res) {
  try {
    const { text, current, brief } = await readBody(req);
    if (typeof text !== 'string' || !text.trim()) return json(res, 400, { error: 'text가 필요합니다.' });
    const t0 = Date.now();
    const { spec, usage, model } = await generateScreen({ text: text.slice(0, 500), current: current ?? null, brief });
    console.log(`[agent] ${Date.now() - t0}ms  in=${usage.input_tokens} cache_read=${usage.cache_read_input_tokens ?? 0} out=${usage.output_tokens}  ${model}  "${text.slice(0, 40)}" → ${spec.id}`);
    json(res, 200, { spec });
  } catch (error) {
    const { status, message } = explainError(error);
    console.error('[agent] 실패:', message);
    json(res, status, { error: message });
  }
}

// 업무 홈 샘플: 브라우저가 보낸 상황(접속자, 메뉴, 문서, 방금 한 말)으로 모델이 화면을 짠다.
async function composeWorkspace(req, res) {
  try {
    const body = await readBody(req);
    if (typeof body.event !== 'string' || !Array.isArray(body.menus)) return json(res, 400, { error: 'event와 menus가 필요합니다.' });
    const t0 = Date.now();
    const { raw, usage, model } = await callModel({ system: workspace.SYSTEM, schema: workspace.SCHEMA, user: workspace.userMessage(body) });
    const spec = workspace.sanitize(raw, { notice: typeof body.notice === 'string' ? body.notice : '' });
    console.log(`[workspace] ${Date.now() - t0}ms  in=${usage.input_tokens} cache_read=${usage.cache_read_input_tokens ?? 0} out=${usage.output_tokens}  ${model}  "${body.event.slice(0, 60)}" → ${spec.id} (${spec.blocks.map((b) => b.type).join(' ')})`);
    json(res, 200, { spec });
  } catch (error) {
    const { status, message } = explainError(error);
    console.error('[workspace] 실패:', message);
    json(res, status, { error: message });
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let file = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; } // 저장소 밖 경로 차단
  if (path.basename(file).startsWith('.') || file.includes(`${path.sep}node_modules${path.sep}`)) { res.writeHead(404).end(); return; }
  try {
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) { res.writeHead(301, { location: url.pathname + '/' + url.search }).end(); return; }
      file = path.join(file, 'index.html');
    }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/agent') return agent(req, res);
  if (req.method === 'POST' && req.url === '/api/workspace') return composeWorkspace(req, res);
  if (req.method === 'GET') return serveStatic(req, res);
  res.writeHead(405).end();
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Semantic Morph (LLM) → http://127.0.0.1:${PORT}/examples/vanilla/?agent=llm`);
  console.log(`업무 홈 (LLM)        → http://127.0.0.1:${PORT}/examples/workspace/?agent=llm&lang=ko`);
  console.log(`model=${MODEL} effort=${EFFORT}. 화면 하나를 만들 때마다 API 요금이 듭니다.`);
});
