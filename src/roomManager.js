const crypto = require('node:crypto');
const engine = require('./unoEngine');

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 8;
const MAX_CHAT_HISTORY = 50;
const BOT_NAMES = ['Bot Arka', 'Bot Bima', 'Bot Candra', 'Bot Dara', 'Bot Eka', 'Bot Fajar', 'Bot Gita'];

function sanitizeName(raw) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  return cleaned.slice(0, 18);
}

function sanitizeChat(raw) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  return cleaned.slice(0, 140);
}

class RoomManager {
  constructor(onBroadcastRoom, onBroadcastLobby) {
    this.rooms = new Map();
    this.sessions = new Map();
    this.onBroadcastRoom = onBroadcastRoom;
    this.onBroadcastLobby = onBroadcastLobby;
  }

  generateRoomCode() {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      let code = '';
      for (let i = 0; i < 6; i += 1) {
        const idx = crypto.randomInt(0, ROOM_ALPHABET.length);
        code += ROOM_ALPHABET[idx];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `U${Date.now().toString(36).slice(-5).toUpperCase()}`;
  }

  createSession(existingToken) {
    if (existingToken && this.sessions.has(existingToken)) {
      return this.sessions.get(existingToken);
    }
    const token = crypto.randomBytes(16).toString('hex');
    const session = {
      token,
      playerId: `p_${crypto.randomBytes(6).toString('hex')}`,
      roomCode: null,
      name: '',
    };
    this.sessions.set(token, session);
    return session;
  }

  getRoom(code) {
    if (!code) return null;
    return this.rooms.get(String(code).trim().toUpperCase()) || null;
  }

  listPublicRooms() {
    const list = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic) continue;
      if (room.status !== 'waiting') continue;
      const host = room.players.find((p) => p.isHost) || room.players[0];
      list.push({
        code: room.code,
        hostName: host ? host.name : 'Host',
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS,
        stackDraw: room.settings.stackDraw,
      });
    }
    return list;
  }

  createRoom(session, playerName, options = {}) {
    const name = sanitizeName(playerName);
    if (name.length < 2) {
      return { ok: false, error: 'Nama panggilan minimal 2 karakter.' };
    }

    if (session.roomCode) {
      this.leaveRoom(session);
    }

    const code = this.generateRoomCode();
    session.name = name;
    session.roomCode = code;

    const room = {
      code,
      status: 'waiting',
      isPublic: options.isPublic !== false,
      roundNumber: 0,
      settings: {
        stackDraw: Boolean(options.stackDraw),
      },
      players: [
        {
          id: session.playerId,
          name,
          isHost: true,
          isBot: false,
          connected: true,
          score: 0,
        },
      ],
      game: null,
      chat: [],
      botTimer: null,
      botUnoTimer: null,
      createdAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.onBroadcastLobby();
    return { ok: true, room };
  }

  joinRoom(session, roomCode, playerName) {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Meja dengan kode ${code || '(kosong)'} tidak ditemukan.` };
    }

    const existing = room.players.find((p) => p.id === session.playerId);
    if (existing) {
      existing.connected = true;
      session.roomCode = room.code;
      if (room.game) {
        const gp = room.game.players.find((p) => p.id === session.playerId);
        if (gp) gp.connected = true;
      }
      this.onBroadcastRoom(room);
      return { ok: true, room };
    }

    const name = sanitizeName(playerName);
    if (name.length < 2) {
      return { ok: false, error: 'Nama panggilan minimal 2 karakter.' };
    }

    if (room.status !== 'waiting') {
      return { ok: false, error: 'Permainan di meja ini sudah dimulai.' };
    }

    if (room.players.length >= MAX_PLAYERS) {
      return { ok: false, error: `Meja sudah penuh (maksimal ${MAX_PLAYERS} pemain).` };
    }

    if (session.roomCode && session.roomCode !== room.code) {
      this.leaveRoom(session);
    }

    session.name = name;
    session.roomCode = room.code;
    room.players.push({
      id: session.playerId,
      name,
      isHost: false,
      isBot: false,
      connected: true,
      score: 0,
    });

    this.pushSystemChat(room, `${name} bergabung ke meja.`);
    this.onBroadcastRoom(room);
    this.onBroadcastLobby();
    return { ok: true, room };
  }

  markDisconnected(session) {
    if (!session || !session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const player = room.players.find((p) => p.id === session.playerId);
    if (player) player.connected = false;
    if (room.game) {
      const gp = room.game.players.find((p) => p.id === session.playerId);
      if (gp) gp.connected = false;
    }

    const anyHumanOnline = room.players.some((p) => !p.isBot && p.connected);
    if (!anyHumanOnline) {
      this.clearBotTimer(room);
      this.rooms.delete(room.code);
      this.onBroadcastLobby();
      return;
    }

    this.onBroadcastRoom(room);
  }

  markReconnected(session) {
    if (!session || !session.roomCode) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room) {
      session.roomCode = null;
      return null;
    }
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) {
      session.roomCode = null;
      return null;
    }
    player.connected = true;
    if (room.game) {
      const gp = room.game.players.find((p) => p.id === session.playerId);
      if (gp) gp.connected = true;
    }
    this.onBroadcastRoom(room);
    return room;
  }

  leaveRoom(session) {
    if (!session || !session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    session.roomCode = null;
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === session.playerId);
    if (idx === -1) return;

    const [removed] = room.players.splice(idx, 1);

    const humansLeft = room.players.filter((p) => !p.isBot);
    if (humansLeft.length === 0) {
      this.clearBotTimer(room);
      this.rooms.delete(room.code);
      this.onBroadcastLobby();
      return;
    }

    if (removed.isHost) {
      humansLeft[0].isHost = true;
      if (room.game) {
        const gp = room.game.players.find((p) => p.id === humansLeft[0].id);
        if (gp) gp.isHost = true;
      }
    }

    if (room.status === 'playing' && room.game) {
      // Return to waiting lobby cleanly if active player count drops below 2.
      if (room.players.length < 2) {
        this.clearBotTimer(room);
        room.status = 'waiting';
        room.game = null;
        this.pushSystemChat(room, `${removed.name} keluar. Permainan kembali ke ruang tunggu.`);
      } else {
        const gIdx = room.game.players.findIndex((p) => p.id === removed.id);
        if (gIdx !== -1) {
          const wasTurn = room.game.currentTurnIndex === gIdx;
          room.game.players.splice(gIdx, 1);
          if (room.game.currentTurnIndex >= room.game.players.length) {
            room.game.currentTurnIndex = 0;
          } else if (gIdx < room.game.currentTurnIndex) {
            room.game.currentTurnIndex -= 1;
          }
          if (wasTurn) {
            room.game.turnPhase = 'normal';
            room.game.drawnCardId = null;
          }
          room.game.lastAction = `${removed.name} keluar dari meja.`;
          room.game.actionSeq += 1;
        }
        this.scheduleBotIfNeeded(room);
      }
    } else {
      this.pushSystemChat(room, `${removed.name} keluar dari meja.`);
    }

    this.onBroadcastRoom(room);
    this.onBroadcastLobby();
  }

  updateSettings(session, settings) {
    const room = this.getRoom(session.roomCode);
    if (!room) return { ok: false, error: 'Kamu tidak sedang berada di meja.' };
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player || !player.isHost) {
      return { ok: false, error: 'Hanya host yang bisa mengubah aturan meja.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, error: 'Aturan hanya bisa diubah saat di ruang tunggu.' };
    }

    if (typeof settings.stackDraw === 'boolean') {
      room.settings.stackDraw = settings.stackDraw;
    }
    if (typeof settings.isPublic === 'boolean') {
      room.isPublic = settings.isPublic;
    }

    this.onBroadcastRoom(room);
    this.onBroadcastLobby();
    return { ok: true, room };
  }

  addBot(session) {
    const room = this.getRoom(session.roomCode);
    if (!room) return { ok: false, error: 'Kamu tidak sedang berada di meja.' };
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player || !player.isHost) {
      return { ok: false, error: 'Hanya host yang bisa menambah Bot CPU.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, error: 'Bot hanya bisa ditambah sebelum permainan dimulai.' };
    }
    if (room.players.length >= MAX_PLAYERS) {
      return { ok: false, error: `Meja sudah penuh (maksimal ${MAX_PLAYERS} pemain).` };
    }

    const usedNames = new Set(room.players.map((p) => p.name));
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${room.players.length + 1}`;
    room.players.push({
      id: `bot_${crypto.randomBytes(4).toString('hex')}`,
      name: botName,
      isHost: false,
      isBot: true,
      connected: true,
      score: 0,
    });

    this.pushSystemChat(room, `${botName} ditambahkan ke meja.`);
    this.onBroadcastRoom(room);
    this.onBroadcastLobby();
    return { ok: true, room };
  }

  removePlayer(session, targetId) {
    const room = this.getRoom(session.roomCode);
    if (!room) return { ok: false, error: 'Kamu tidak sedang berada di meja.' };
    const host = room.players.find((p) => p.id === session.playerId);
    if (!host || !host.isHost) {
      return { ok: false, error: 'Hanya host yang bisa mengeluarkan pemain atau bot.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, error: 'Pemain hanya bisa dikeluarkan saat di ruang tunggu.' };
    }
    if (targetId === host.id) {
      return { ok: false, error: 'Gunakan tombol Keluar Meja untuk keluar sendiri.' };
    }

    const idx = room.players.findIndex((p) => p.id === targetId);
    if (idx === -1) return { ok: false, error: 'Pemain tidak ditemukan.' };
    const [removed] = room.players.splice(idx, 1);

    for (const s of this.sessions.values()) {
      if (s.playerId === removed.id) {
        s.roomCode = null;
      }
    }

    this.pushSystemChat(room, `${removed.name} dikeluarkan dari meja.`);
    this.onBroadcastRoom(room);
    this.onBroadcastLobby();
    return { ok: true, removedId: removed.id };
  }

  startGame(session) {
    const room = this.getRoom(session.roomCode);
    if (!room) return { ok: false, error: 'Kamu tidak sedang berada di meja.' };
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player || !player.isHost) {
      return { ok: false, error: 'Hanya host yang bisa memulai permainan.' };
    }
    if (room.players.length < 2) {
      return { ok: false, error: 'Minimal 2 pemain diperlukan untuk memulai permainan.' };
    }

    room.roundNumber += 1;
    room.status = 'playing';
    room.game = engine.startRound(room.players, {
      stackDraw: room.settings.stackDraw,
      roundNumber: room.roundNumber,
    });

    this.onBroadcastRoom(room, { type: 'game_started' });
    this.onBroadcastLobby();
    this.scheduleBotIfNeeded(room);
    return { ok: true, room };
  }

  returnToLobby(session) {
    const room = this.getRoom(session.roomCode);
    if (!room) return { ok: false, error: 'Kamu tidak sedang berada di meja.' };
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player || !player.isHost) {
      return { ok: false, error: 'Hanya host yang bisa kembali ke ruang tunggu.' };
    }

    this.clearBotTimer(room);
    this.syncScoresFromGame(room);
    room.status = 'waiting';
    room.game = null;
    this.onBroadcastRoom(room);
    this.onBroadcastLobby();
    return { ok: true, room };
  }

  handleGameAction(session, action, payload = {}) {
    const room = this.getRoom(session.roomCode);
    if (!room || !room.game) {
      return { ok: false, error: 'Permainan belum dimulai.' };
    }

    let result;
    if (action === 'play_card') {
      result = engine.playCard(room.game, session.playerId, payload.cardId, payload.chosenColor);
    } else if (action === 'draw_card') {
      result = engine.drawCard(room.game, session.playerId);
    } else if (action === 'pass_turn') {
      result = engine.passTurn(room.game, session.playerId);
    } else if (action === 'call_uno') {
      result = engine.callUno(room.game, session.playerId);
    } else if (action === 'catch_uno') {
      result = engine.catchUno(room.game, session.playerId);
    } else {
      return { ok: false, error: 'Aksi permainan tidak dikenal.' };
    }

    if (!result.ok) return result;

    if (room.game.status === 'finished') {
      this.clearBotTimer(room);
      this.syncScoresFromGame(room);
      room.status = 'finished';
    } else {
      this.scheduleBotIfNeeded(room);
    }

    this.onBroadcastRoom(room, { type: result.event });
    return { ok: true, room };
  }

  addChat(session, rawText) {
    const room = this.getRoom(session.roomCode);
    if (!room) return { ok: false, error: 'Kamu tidak sedang berada di meja.' };
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) return { ok: false, error: 'Pemain tidak ditemukan.' };

    const text = sanitizeChat(rawText);
    if (!text) return { ok: false, error: 'Pesan tidak boleh kosong.' };

    const msg = {
      id: `m_${crypto.randomBytes(4).toString('hex')}`,
      senderId: player.id,
      senderName: player.name,
      text,
      system: false,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };
    room.chat.push(msg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.shift();
    }

    this.onBroadcastRoom(room, { type: 'chat', message: msg });
    return { ok: true, message: msg };
  }

  pushSystemChat(room, text) {
    room.chat.push({
      id: `m_${crypto.randomBytes(4).toString('hex')}`,
      senderId: 'system',
      senderName: 'Meja',
      text,
      system: true,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    });
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.shift();
    }
  }

  syncScoresFromGame(room) {
    if (!room.game) return;
    for (const gp of room.game.players) {
      const rp = room.players.find((p) => p.id === gp.id);
      if (rp) rp.score = gp.score;
    }
  }

  clearBotTimer(room) {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (room.botUnoTimer) {
      clearTimeout(room.botUnoTimer);
      room.botUnoTimer = null;
    }
  }

  scheduleBotIfNeeded(room) {
    this.clearBotTimer(room);
    if (!room.game || room.game.status !== 'playing') return;

    const current = room.game.players[room.game.currentTurnIndex];
    if (!current || !current.isBot) return;

    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (!room.game || room.game.status !== 'playing') return;
      const active = room.game.players[room.game.currentTurnIndex];
      if (!active || !active.isBot) return;

      const move = engine.chooseBotMove(room.game, active.id);
      let res;
      if (move.action === 'play') {
        res = engine.playCard(room.game, active.id, move.cardId, move.chosenColor);
      } else if (move.action === 'pass') {
        res = engine.passTurn(room.game, active.id);
      } else {
        res = engine.drawCard(room.game, active.id);
      }

      if (room.game.status === 'finished') {
        this.syncScoresFromGame(room);
        room.status = 'finished';
      } else {
        this.scheduleBotIfNeeded(room);
      }

      this.onBroadcastRoom(room, { type: res && res.event ? res.event : 'bot_move' });

      // Give human players a 1.8s window to steal a Bot's 1-card UNO before the Bot calls it.
      if (room.game && room.game.status === 'playing' && room.game.unoVulnerablePlayerId === active.id) {
        room.botUnoTimer = setTimeout(() => {
          room.botUnoTimer = null;
          if (!room.game || room.game.status !== 'playing') return;
          if (room.game.unoVulnerablePlayerId !== active.id) return;
          const unoRes = engine.callUno(room.game, active.id);
          if (unoRes.ok) {
            this.onBroadcastRoom(room, { type: 'uno_called' });
          }
        }, 1800);
      }
    }, 1500);
  }

  buildRoomPayloadForPlayer(room, playerId) {
    return {
      code: room.code,
      status: room.status,
      isPublic: room.isPublic,
      roundNumber: room.roundNumber,
      settings: room.settings,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        isBot: p.isBot,
        connected: p.connected,
        score: p.score,
      })),
      chat: room.chat,
      game: room.game ? engine.getPublicStateForPlayer(room.game, playerId) : null,
    };
  }
}

module.exports = { RoomManager };
