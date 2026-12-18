const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { WebSocketServer } = require('ws');
const { RoomManager } = require('./roomManager');

const PORT = Number(process.env.PORT) || 3000;
const TUNNEL_FILE = path.join(__dirname, '..', '.tunnel-url');

const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const socketsByPlayerId = new Map();

function readTunnelUrl() {
  if (process.env.TUNNEL_URL) return process.env.TUNNEL_URL;
  try {
    if (fs.existsSync(TUNNEL_FILE)) {
      const value = fs.readFileSync(TUNNEL_FILE, 'utf8').trim();
      return value || null;
    }
  } catch {
    return null;
  }
  return null;
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

const roomManager = new RoomManager(
  (room, gameEvent) => {
    for (const player of room.players) {
      if (player.isBot) continue;
      const ws = socketsByPlayerId.get(player.id);
      if (!ws) continue;
      sendJson(ws, {
        type: 'room_state',
        room: roomManager.buildRoomPayloadForPlayer(room, player.id),
        event: gameEvent || null,
      });
    }
  },
  () => {
    const rooms = roomManager.listPublicRooms();
    for (const ws of wss.clients) {
      if (ws.readyState === ws.OPEN) {
        sendJson(ws, { type: 'rooms_list', rooms });
      }
    }
  }
);

app.get('/api/info', (_req, res) => {
  res.json({
    ok: true,
    tunnelUrl: readTunnelUrl(),
    activeRoomsCount: roomManager.rooms.size,
    connectedPlayersCount: wss.clients.size,
  });
});

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.session = null;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      sendJson(ws, { type: 'error_msg', message: 'Format pesan tidak valid.' });
      return;
    }

    if (msg.type === 'hello') {
      const session = roomManager.createSession(msg.sessionToken);
      ws.session = session;
      socketsByPlayerId.set(session.playerId, ws);

      const reconnectedRoom = roomManager.markReconnected(session);
      sendJson(ws, {
        type: 'welcome',
        sessionToken: session.token,
        playerId: session.playerId,
        playerName: session.name,
        tunnelUrl: readTunnelUrl(),
        rooms: roomManager.listPublicRooms(),
        room: reconnectedRoom
          ? roomManager.buildRoomPayloadForPlayer(reconnectedRoom, session.playerId)
          : null,
      });
      return;
    }

    if (!ws.session) {
      sendJson(ws, { type: 'error_msg', message: 'Sesi belum terinisialisasi. Muat ulang halaman.' });
      return;
    }

    const session = ws.session;

    if (msg.type === 'list_rooms') {
      sendJson(ws, {
        type: 'rooms_list',
        rooms: roomManager.listPublicRooms(),
        tunnelUrl: readTunnelUrl(),
      });
      return;
    }

    if (msg.type === 'create_room') {
      const res = roomManager.createRoom(session, msg.playerName, {
        isPublic: msg.isPublic,
        stackDraw: msg.stackDraw,
      });
      if (!res.ok) {
        sendJson(ws, { type: 'error_msg', message: res.error });
        return;
      }
      sendJson(ws, {
        type: 'room_state',
        room: roomManager.buildRoomPayloadForPlayer(res.room, session.playerId),
      });
      return;
    }

    if (msg.type === 'join_room') {
      const res = roomManager.joinRoom(session, msg.roomCode, msg.playerName);
      if (!res.ok) {
        sendJson(ws, { type: 'error_msg', message: res.error });
        return;
      }
      sendJson(ws, {
        type: 'room_state',
        room: roomManager.buildRoomPayloadForPlayer(res.room, session.playerId),
      });
      return;
    }

    if (msg.type === 'leave_room') {
      roomManager.leaveRoom(session);
      sendJson(ws, {
        type: 'left_room',
        rooms: roomManager.listPublicRooms(),
      });
      return;
    }

    if (msg.type === 'update_settings') {
      const res = roomManager.updateSettings(session, msg.settings || {});
      if (!res.ok) sendJson(ws, { type: 'error_msg', message: res.error });
      return;
    }

    if (msg.type === 'add_bot') {
      const res = roomManager.addBot(session);
      if (!res.ok) sendJson(ws, { type: 'error_msg', message: res.error });
      return;
    }

    if (msg.type === 'remove_player') {
      const res = roomManager.removePlayer(session, msg.targetId);
      if (!res.ok) {
        sendJson(ws, { type: 'error_msg', message: res.error });
        return;
      }
      const kickedWs = socketsByPlayerId.get(res.removedId);
      if (kickedWs) {
        sendJson(kickedWs, {
          type: 'left_room',
          reason: 'Kamu dikeluarkan dari meja oleh host.',
          rooms: roomManager.listPublicRooms(),
        });
      }
      return;
    }

    if (msg.type === 'start_game' || msg.type === 'rematch') {
      const res = roomManager.startGame(session);
      if (!res.ok) sendJson(ws, { type: 'error_msg', message: res.error });
      return;
    }

    if (msg.type === 'return_lobby') {
      const res = roomManager.returnToLobby(session);
      if (!res.ok) sendJson(ws, { type: 'error_msg', message: res.error });
      return;
    }

    if (
      msg.type === 'play_card'
      || msg.type === 'draw_card'
      || msg.type === 'pass_turn'
      || msg.type === 'call_uno'
      || msg.type === 'catch_uno'
    ) {
      const res = roomManager.handleGameAction(session, msg.type, msg);
      if (!res.ok) sendJson(ws, { type: 'error_msg', message: res.error });
      return;
    }

    if (msg.type === 'send_chat') {
      const res = roomManager.addChat(session, msg.text);
      if (!res.ok) sendJson(ws, { type: 'error_msg', message: res.error });
      return;
    }

    sendJson(ws, { type: 'error_msg', message: 'Perintah tidak dikenali oleh server.' });
  });

  ws.on('close', () => {
    if (ws.session) {
      if (socketsByPlayerId.get(ws.session.playerId) === ws) {
        socketsByPlayerId.delete(ws.session.playerId);
      }
      roomManager.markDisconnected(ws.session);
    }
  });
});

// Keep WebSocket connections alive behind Cloudflare Tunnel idle timeouts.
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25000);

wss.on('close', () => {
  clearInterval(heartbeat);
});

server.listen(PORT, () => {
  console.log(`UNO MEJA server berjalan di http://localhost:${PORT}`);
});
