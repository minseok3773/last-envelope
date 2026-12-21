// Tiny static file server for local play: node serve.js  ->  http://localhost:5173
// Admin mode (admin.bat -> http://localhost:5173/admin/) can also save small edits
// back into src/*.js. Saving only works from this computer, never from the published site.
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const port = Number(process.env.PORT) || 5173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

/* ---------- admin saving ---------- */
const STORY_FILES = ['src/story.js', 'src/part2.js', 'src/part3.js'].map((f) => path.join(root, f));
const isLocal = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

// A JS string as it is written in the story files: '...' with \n and \' escapes.
function lit(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n') + "'";
}
function count(hay, needle) { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; } return n; }

// Where scene `id` starts and ends in its file.
function sceneBlock(src, id) {
  const m = new RegExp(`^( *)${id}: \\{\\s*$`, 'm').exec(src);
  if (!m) return null;
  const indent = m[1];
  const rest = src.slice(m.index + m[0].length);
  const next = new RegExp(`^${indent}(?:[a-z0-9_]+: \\{\\s*$|\\})`, 'm').exec(rest);
  return { start: m.index, end: next ? m.index + m[0].length + next.index : src.length };
}

const admin = {
  // { id, label, rect: [x, y, w, h] }
  hotspot({ id, label, rect }) {
    if (!/^[a-z0-9_]+$/i.test(id) || !Array.isArray(rect) || rect.length !== 4) throw new Error('잘못된 요청');
    const r = rect.map((v) => Math.max(0, Math.round(Number(v))));
    const re = new RegExp(`\\{ id: '${id}', label: ('(?:[^'\\\\]|\\\\.)*'), rect: \\[[^\\]]*\\]`);
    for (const file of STORY_FILES) {
      const src = fs.readFileSync(file, 'utf8');
      if (!re.test(src)) continue;
      fs.writeFileSync(file, src.replace(re, () => `{ id: '${id}', label: ${lit(label)}, rect: [${r.join(', ')}]`));
      return { file: path.basename(file) };
    }
    throw new Error(`조사 위치 ${id}를 찾지 못했어요`);
  },
  // { scene, old, new }: replace one piece of text inside that scene
  text({ scene, old, new: next }) {
    if (!/^[a-z0-9_]+$/i.test(scene) || typeof old !== 'string' || typeof next !== 'string') throw new Error('잘못된 요청');
    const from = lit(old), to = lit(next);
    for (const file of STORY_FILES) {
      const src = fs.readFileSync(file, 'utf8');
      const b = sceneBlock(src, scene);
      if (!b) continue;
      const block = src.slice(b.start, b.end);
      const n = count(block, from);
      if (!n) throw new Error('파일에서 이 문장을 찾지 못했어요 (따옴표 모양이 다를 수 있어요)');
      fs.writeFileSync(file, src.slice(0, b.start) + block.split(from).join(to) + src.slice(b.end));
      return { file: path.basename(file), replaced: n };
    }
    throw new Error(`장면 ${scene}을 찾지 못했어요`);
  },
};

function handleAdmin(req, res, name) {
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
  if (!isLocal(req)) return send(403, { error: '이 컴퓨터에서만 저장할 수 있어요' });
  if (req.method !== 'POST' || !admin[name]) return send(404, { error: 'not found' });
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
  req.on('end', () => {
    try { send(200, { ok: true, ...admin[name](JSON.parse(body)) }); }
    catch (e) { send(400, { error: e.message }); }
  });
}

/* ---------- static files ---------- */
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (p.startsWith('/__admin/')) return handleAdmin(req, res, p.slice(9));
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    const type = types[path.extname(file)] || 'application/octet-stream';
    // byte ranges, so audio can seek like it does on the real site
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      const size = data.length;
      let a = m[1] ? +m[1] : size - +m[2], b = m[1] && m[2] ? +m[2] : size - 1;
      if (a >= size || a > b) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return; }
      b = Math.min(b, size - 1);
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1, 'Cache-Control': 'no-store' });
      res.end(data.subarray(a, b + 1));
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, () => console.log(`마지막 봉투: http://localhost:${port}  ·  관리자: http://localhost:${port}/admin/`));
