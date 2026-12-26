'use strict';
/* ============================================================
   kardsAI 训练场 · 后端 1:1 复刻
   - MQTT over WebSocket 信令/中继服务器（默认 ws://0.0.0.0:8084/mqtt）
     与原站一致：匿名连接、主题自由发布订阅、保留消息（retain）
     * kards3/lobby            大厅广播
     * kards2/<房间码>         联机 P2P 信令中继
     * kards3/share/<码>/<i>   回放分片分享（rpshare）
     * kards3/tlm/<id>/...     对局遥测回传
     * kards3/fb/...           玩家反馈回传
     * kards3/msg/...          作者定向/全体消息
     * kards3/replay/<id>      回放
   - 采集器：把遥测/反馈/消息/回放按原后端落盘到 data/*.jsonl
   - 保留消息快照持久化到 data/retained.json（关机期间仍保留）
   - 同时可静态托管上级目录的 index.html / usage.html，便于本地一键运行
   ============================================================ */
const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const websocketStream = require('websocket-stream');
const Aedes = require('aedes');

const PORT = +(process.env.PORT || 8084);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const COLLECTORS = {
  'kards3/tlm/': 'telemetry.jsonl',
  'kards3/fb': 'feedback.jsonl',
  'kards3/msg/': 'messages.jsonl',
  'kards3/replay/': 'replays.jsonl',
  'kards3/lobby': 'lobby.jsonl'
};

function collectorFile(topic) {
  for (const prefix of Object.keys(COLLECTORS)) {
    if (topic === prefix || topic.startsWith(prefix)) return path.join(DATA_DIR, COLLECTORS[prefix]);
  }
  if (/^kards3\/msg(\/|$)/.test(topic)) return path.join(DATA_DIR, 'messages.jsonl');
  return null;
}

function appendLog(topic, payload, meta) {
  try {
    const file = collectorFile(topic);
    if (!file) return;
    let text = payload == null ? '' : payload.toString('utf8');
    let body;
    try { body = JSON.parse(text); } catch (_) { body = text; }
    const rec = Object.assign({
      ts: Date.now(),
      topic,
      payload: body
    }, meta || {});
    fs.appendFileSync(file, JSON.stringify(rec) + '\n');
  } catch (e) {
    console.error('[collector]', e.message);
  }
}

/* ---------- 保留消息持久化（retain snapshots） ---------- */
const RETAIN_FILE = path.join(DATA_DIR, 'retained.json');
let retained = {};
try {
  if (fs.existsSync(RETAIN_FILE)) retained = JSON.parse(fs.readFileSync(RETAIN_FILE, 'utf8')) || {};
} catch (_) { retained = {}; }
let saveTimer = null;
function saveRetainedSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.writeFileSync(RETAIN_FILE, JSON.stringify(retained));
    } catch (e) {
      console.error('[retained] save failed:', e.message);
    }
  }, 300);
}

/* ---------- Aedes MQTT Broker ---------- */
const broker = Aedes({
  id: 'kards-ai-backend',
  heartbeatInterval: 30000,
  connectTimeout: 30000,
  authenticate: (client, username, password, cb) => cb(null, true),
  authorizePublish: (client, packet, cb) => cb(null),
  authorizeSubscribe: (client, sub, cb) => cb(null, sub)
});

broker.on('clientReady', client => {
  console.log('[mqtt] client connected:', client.id);
});
broker.on('clientDisconnect', client => {
  console.log('[mqtt] client disconnected:', client.id);
});
broker.on('subscribe', (subs, client) => {
  console.log('[mqtt] ' + client.id + ' subscribed:', subs.map(s => s.topic).join(', '));
});
broker.on('publish', (packet, client) => {
  // 内部保留消息回放/client 为 null 时不重复落盘
  if (!client) return;
  const topic = packet.topic;
  const buf = packet.payload || Buffer.alloc(0);
  if (packet.retain) {
    if (buf.length) retained[topic] = buf.toString('base64');
    else delete retained[topic];
    saveRetainedSoon();
  }
  appendLog(topic, buf, { retain: !!packet.retain, clientId: client && client.id });
});
broker.on('clientError', (client, err) => {
  console.error('[mqtt] client error:', client && client.id, err.message);
});
broker.on('connectionError', (client, err) => {
  console.error('[mqtt] connection error:', err.message);
});

/* ---------- HTTP + WebSocket ---------- */
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = decodeURIComponent(url.pathname);
  if (p === '/health' || p === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      service: 'kards-ai-backend',
      version: '1.0.0',
      broker: 'ws://' + (req.headers.host || 'localhost') + '/mqtt',
      clients: broker.connectedClients,
      topics: Object.keys(broker.topics || {}).length,
      retained: Object.keys(retained).length,
      dataDir: DATA_DIR
    }));
    return;
  }
  // 静态托管：/ -> index.html, /usage.html, /art/* 素材（带强缓存）
  let rel = null;
  if (p === '/' || p === '/index.html') rel = 'index.html';
  else if (p === '/usage.html') rel = 'usage.html';
  else if (p === '/app.css') rel = 'app.css';
  else if (p.startsWith('/art/')) {
    const safe = path.normalize(p).replace(/^(\.\.[/\\])+/, '');
    const af = path.join(ROOT, safe);
    if (af.startsWith(path.join(ROOT, 'art')) && fs.existsSync(af) && fs.statSync(af).isFile()) {
      const ext = path.extname(af).toLowerCase();
      const mime = { '.avif': 'image/avif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': fs.statSync(af).size, 'Cache-Control': 'public, max-age=31536000, immutable' });
      fs.createReadStream(af).pipe(res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  if (rel) {
    const file = path.join(ROOT, rel);
    if (fs.existsSync(file)) {
      const mime = rel.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8';
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': fs.statSync(file).size });
      fs.createReadStream(file).pipe(res);
      return;
    }
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

const wss = new WebSocket.Server({ noServer: true, maxPayload: 8 * 1024 * 1024 });
wss.on('connection', ws => {
  const stream = websocketStream(ws);
  broker.handle(stream);
});
wss.on('error', err => console.error('[ws]', err.message));
server.on('upgrade', (req, socket, head) => {
  // 与原站一致：任意路径均可作为 MQTT over WebSocket 接入（/mqtt 亦可）
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});

/* ---------- 启动：回放保留消息 ---------- */
function restoreRetained(cb) {
  const keys = Object.keys(retained);
  if (!keys.length) return cb();
  let left = keys.length;
  keys.forEach(topic => {
    let payload;
    try { payload = Buffer.from(retained[topic], 'base64'); } catch (_) { payload = Buffer.alloc(0); }
    broker.publish({ topic, payload, qos: 0, retain: true }, () => {
      try { appendLog(topic, payload, { retain: true, restored: true, clientId: 'retained' }); } catch (_) {}
      if (--left === 0) cb();
    });
  });
}

server.listen(PORT, HOST, () => {
  console.log('kardsAI backend listening:');
  console.log('  MQTT-WS : ws://' + HOST + ':' + PORT + '/mqtt');
  console.log('  HTTP    : http://' + HOST + ':' + PORT + '/');
  console.log('  Health  : http://' + HOST + ':' + PORT + '/health');
  console.log('  Data    : ' + DATA_DIR);
  restoreRetained(() => console.log('[mqtt] retained restored:', Object.keys(retained).length));
});

function shutdown() {
  try {
    if (saveTimer) clearTimeout(saveTimer);
    fs.writeFileSync(RETAIN_FILE, JSON.stringify(retained));
  } catch (_) {}
  try { wss.close(); } catch (_) {}
  try { broker.close(() => process.exit(0)); } catch (_) { process.exit(0); }
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
