// ScreenStudio meeting signaling server.
// The browser client in room.js uses HTTP + Server-Sent Events (SSE), not WebSockets.
// Media travels peer-to-peer with WebRTC; this server relays signaling, captions and chat.
const http = require('http');
const { URL } = require('url');

const PORT = Number(process.env.PORT || 8080);
const rooms = new Map();

function sendEvent(peer, event, data) {
  if (!peer || peer.res.destroyed || peer.res.writableEnded) return;
  peer.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function getRoom(roomId) {
  let room = rooms.get(roomId);
  if (!room) {
    room = new Map();
    rooms.set(roomId, room);
  }
  return room;
}

function removePeer(peer) {
  if (!peer || !peer.room) return;
  const room = rooms.get(peer.room);
  if (!room || room.get(peer.id) !== peer) return;
  room.delete(peer.id);
  for (const other of room.values()) sendEvent(other, 'peer-left', { id: peer.id });
  if (room.size === 0) rooms.delete(peer.room);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (req.method === 'GET' && url.pathname === '/') {
    return json(res, 200, { ok: true, service: 'screenstudio-meeting-signaling', health: '/api/health' });
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return json(res, 200, { ok: true, service: 'screenstudio-meeting-signaling' });
  }

  if (req.method === 'GET' && url.pathname === '/api/config') {
    return json(res, 200, {
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/events') {
    const roomId = (url.searchParams.get('room') || '').trim();
    const peerId = (url.searchParams.get('peer') || '').trim();
    const name = (url.searchParams.get('name') || 'Guest').trim().slice(0, 40) || 'Guest';
    if (!roomId || !peerId) return json(res, 400, { error: 'room and peer are required' });

    const room = getRoom(roomId);
    const previous = room.get(peerId);
    if (previous) {
      room.delete(peerId);
      try { previous.res.end(); } catch (_) {}
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*',
    });
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const peer = { id: peerId, name, room: roomId, res };
    const existingPeers = [...room.values()].map((p) => ({ id: p.id, name: p.name }));
    room.set(peerId, peer);
    sendEvent(peer, 'welcome', { peers: existingPeers });
    for (const other of existingPeers) {
      const connected = room.get(other.id);
      if (connected) sendEvent(connected, 'peer-joined', { id: peerId, name });
    }

    const heartbeat = setInterval(() => {
      if (!res.destroyed && !res.writableEnded) res.write(': keep-alive\n\n');
    }, 20000);
    const cleanup = () => {
      clearInterval(heartbeat);
      removePeer(peer);
    };
    // The incoming GET request is complete as soon as headers arrive; use the
    // response socket's close event to detect when the long-lived SSE client leaves.
    res.on('close', cleanup);
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/send') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      let message;
      try { message = JSON.parse(body); } catch (_) {
        return json(res, 400, { error: 'Invalid JSON body' });
      }
      const room = rooms.get(String(message.room || ''));
      const from = String(message.from || '');
      if (!room || !room.has(from)) return json(res, 404, { error: 'Meeting participant not found' });

      const outgoing = {
        from,
        type: String(message.type || ''),
        payload: message.payload == null ? {} : message.payload,
      };
      const targetId = message.to == null ? '' : String(message.to);
      if (targetId) {
        const target = room.get(targetId);
        if (target) sendEvent(target, 'msg', outgoing);
      } else {
        for (const peer of room.values()) {
          if (peer.id !== from) sendEvent(peer, 'msg', outgoing);
        }
      }
      return json(res, 200, { ok: true });
    });
    return;
  }

  return json(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ScreenStudio meeting signaling server listening on port ${PORT}`);
});
