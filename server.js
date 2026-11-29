'use strict';

// HTTP static-file server + WebSocket signaling for ScreenStudio meetings.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';
const ROOT = __dirname;
const MAX_ROOM_SIZE = 8;
const MAX_MESSAGE_BYTES = 256 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;

  if (pathname === '/api/health') {
    const body = JSON.stringify({
      ok: true,
      service: 'screenstudio-meeting',
      uptime: Math.round(process.uptime()),
      rooms: rooms.size,
      timestamp: new Date().toISOString(),
    });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    return res.end(body);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end('Method Not Allowed');
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  const route = decoded.replace(/\/+$/, '') || '/';
  const relative = route === '/' || route === '/recorder' ? 'index.html' : route.replace(/^\/+/, '');
  const filePath = path.resolve(ROOT, relative);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }

    const headers = {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': path.extname(filePath) === '.html' ? 'no-cache' : 'public, max-age=3600',
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath)
      .on('error', () => {
        if (!res.headersSent) res.writeHead(500);
        res.end('Internal Server Error');
      })
      .pipe(res);
  });
});

const wss = new WebSocketServer({
  server,
  maxPayload: MAX_MESSAGE_BYTES,
  perMessageDeflate: false,
});
const rooms = new Map();

function send(ws, message) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

function leave(ws) {
  if (!ws.room || !ws.id) return;
  const room = rooms.get(ws.room);
  if (!room) return;
  if (room.get(ws.id) === ws) room.delete(ws.id);
  room.forEach((peer) => send(peer, { type: 'left', id: ws.id }));
  if (room.size === 0) rooms.delete(ws.room);
  ws.room = null;
  ws.id = null;
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return send(ws, { type: 'error', message: 'Invalid JSON message.' });
    }

    if (!message || typeof message.type !== 'string') return;

    if (message.type === 'join') {
      const roomId = String(message.room || '').trim().slice(0, 80);
      const clientId = String(message.id || '').trim().slice(0, 80);
      const name = String(message.name || 'Guest').trim().slice(0, 40) || 'Guest';
      if (!roomId || !clientId) {
        return send(ws, { type: 'error', message: 'A room and participant ID are required.' });
      }

      leave(ws);
      let room = rooms.get(roomId);
      if (!room) {
        room = new Map();
        rooms.set(roomId, room);
      }
      if (room.size >= MAX_ROOM_SIZE && !room.has(clientId)) {
        if (room.size === 0) rooms.delete(roomId);
        return send(ws, { type: 'error', message: 'This meeting is full (maximum 8 participants).' });
      }

      const previous = room.get(clientId);
      if (previous && previous !== ws) {
        previous.room = null;
        previous.id = null;
        previous.close(4001, 'Participant reconnected');
      }

      ws.id = clientId;
      ws.room = roomId;
      ws.name = name;
      room.set(clientId, ws);

      const peers = [...room.values()]
        .filter((peer) => peer !== ws)
        .map((peer) => ({ id: peer.id, name: peer.name }));
      send(ws, { type: 'peers', peers });
      room.forEach((peer) => {
        if (peer !== ws) send(peer, { type: 'joined', id: ws.id, name: ws.name });
      });
      return;
    }

    const room = ws.room && rooms.get(ws.room);
    if (!room || !ws.id) {
      return send(ws, { type: 'error', message: 'Join a meeting before sending messages.' });
    }

    const allowed = new Set(['offer', 'answer', 'ice', 'chat', 'status']);
    if (!allowed.has(message.type)) return;

    const outgoing = {
      ...message,
      from: ws.id,
      name: ws.name,
    };
    if (message.type === 'chat') {
      outgoing.text = String(message.text || '').slice(0, 4000);
    }

    const payload = JSON.stringify(outgoing);
    if (message.to) {
      const peer = room.get(String(message.to));
      if (peer && peer !== ws && peer.readyState === WebSocket.OPEN) peer.send(payload);
    } else {
      room.forEach((peer) => {
        if (peer !== ws && peer.readyState === WebSocket.OPEN) peer.send(payload);
      });
    }
  });

  ws.on('close', () => leave(ws));
  ws.on('error', (error) => console.error('WebSocket client error:', error.message));
});

const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      ws.terminate();
      return;
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);
heartbeat.unref();

server.listen(PORT, HOST, () => {
  console.log(`ScreenStudio server listening on ${HOST}:${PORT}`);
});

function shutdown() {
  clearInterval(heartbeat);
  wss.clients.forEach((ws) => ws.close(1001, 'Server shutting down'));
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
