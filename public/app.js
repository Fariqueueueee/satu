(() => {
  const SUIT_META = {
    red: { label: 'Merah', symbol: '●', order: 0 },
    blue: { label: 'Biru', symbol: '◆', order: 1 },
    green: { label: 'Hijau', symbol: '▲', order: 2 },
    yellow: { label: 'Kuning', symbol: '■', order: 3 },
    wild: { label: 'Liar', symbol: '✦', order: 4 },
  };

  const VALUE_ORDER = {
    '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
    skip: 10, reverse: 11, draw2: 12, wild: 13, wild4: 14,
  };

  const state = {
    ws: null,
    connected: false,
    connecting: true,
    sessionToken: sessionStorage.getItem('uno_session_token') || '',
    playerId: null,
    playerName: localStorage.getItem('uno_player_name') || '',
    tunnelUrl: null,
    publicRooms: [],
    room: null,
    pendingWildCardId: null,
    soundEnabled: localStorage.getItem('uno_sound') !== 'off',
    theme: localStorage.getItem('uno_theme') || 'light',
    sortByColor: false,
    unreadChat: 0,
    audioCtx: null,
    discardHistory: [],
    prevHandIds: new Set(),
    prevTopCardId: null,
    prevTurnPlayerId: null,
    lastClickedCardRect: null,
    lastClickedCardData: null,
    splashTimer: null,
  };

  const el = {
    connBadge: document.getElementById('conn-badge'),
    connText: document.getElementById('conn-text'),
    copyTunnelBtn: document.getElementById('copy-tunnel-btn'),
    rulesBtn: document.getElementById('rules-btn'),
    soundToggleBtn: document.getElementById('sound-toggle-btn'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    globalAlert: document.getElementById('global-alert'),
    globalAlertText: document.getElementById('global-alert-text'),
    globalAlertClose: document.getElementById('global-alert-close'),
    footerServerStatus: document.getElementById('footer-server-status'),
    fxLayer: document.getElementById('fx-layer'),

    viewHome: document.getElementById('view-home'),
    viewLobby: document.getElementById('view-lobby'),
    viewGame: document.getElementById('view-game'),

    playerNameInput: document.getElementById('player-name-input'),
    nameError: document.getElementById('name-error'),
    createRoomForm: document.getElementById('create-room-form'),
    createPublicToggle: document.getElementById('create-public-toggle'),
    createStackToggle: document.getElementById('create-stack-toggle'),
    joinRoomForm: document.getElementById('join-room-form'),
    roomCodeInput: document.getElementById('room-code-input'),
    refreshRoomsBtn: document.getElementById('refresh-rooms-btn'),
    reconnectBtn: document.getElementById('reconnect-btn'),
    roomsLoading: document.getElementById('rooms-loading'),
    roomsError: document.getElementById('rooms-error'),
    roomsEmpty: document.getElementById('rooms-empty'),
    publicRoomsList: document.getElementById('public-rooms-list'),

    lobbyRoomCode: document.getElementById('lobby-room-code'),
    copyCodeBtn: document.getElementById('copy-code-btn'),
    copyInviteBtn: document.getElementById('copy-invite-btn'),
    leaveLobbyBtn: document.getElementById('leave-lobby-btn'),
    shareStatus: document.getElementById('share-status'),
    lobbyPlayerCount: document.getElementById('lobby-player-count'),
    addBotBtn: document.getElementById('add-bot-btn'),
    lobbyPlayersList: document.getElementById('lobby-players-list'),
    lobbyStackToggle: document.getElementById('lobby-stack-toggle'),
    lobbyPublicToggle: document.getElementById('lobby-public-toggle'),
    lobbyRuleNote: document.getElementById('lobby-rule-note'),
    startGameBtn: document.getElementById('start-game-btn'),
    startHint: document.getElementById('start-hint'),
    lobbyChatMessages: document.getElementById('lobby-chat-messages'),
    lobbyChatForm: document.getElementById('lobby-chat-form'),
    lobbyChatInput: document.getElementById('lobby-chat-input'),

    gameRoomCode: document.getElementById('game-room-code'),
    gameRoundNum: document.getElementById('game-round-num'),
    gameStackBadge: document.getElementById('game-stack-badge'),
    toggleGameChatBtn: document.getElementById('toggle-game-chat-btn'),
    chatUnreadBadge: document.getElementById('chat-unread-badge'),
    leaveGameBtn: document.getElementById('leave-game-btn'),
    tableStadium: document.getElementById('table-stadium'),
    opponentsStrip: document.getElementById('opponents-strip'),
    orbitRing: document.getElementById('orbit-ring'),
    activeColorPanel: document.getElementById('active-color-panel'),
    activeColorSymbol: document.getElementById('active-color-symbol'),
    activeColorName: document.getElementById('active-color-name'),
    directionLabel: document.getElementById('direction-label'),
    drawPileBtn: document.getElementById('draw-pile-btn'),
    drawPileLabel: document.getElementById('draw-pile-label'),
    drawPileCount: document.getElementById('draw-pile-count'),
    discardPileStack: document.getElementById('discard-pile-stack'),
    discardUnderLayer: document.getElementById('discard-under-layer'),
    topDiscardCard: document.getElementById('top-discard-card'),
    actionSplash: document.getElementById('action-splash'),
    gameLastAction: document.getElementById('game-last-action'),
    turnBanner: document.getElementById('turn-banner'),
    turnPromptText: document.getElementById('turn-prompt-text'),
    passTurnBtn: document.getElementById('pass-turn-btn'),
    callUnoBtn: document.getElementById('call-uno-btn'),
    callUnoMain: document.getElementById('call-uno-main'),
    callUnoSub: document.getElementById('call-uno-sub'),
    myHandCount: document.getElementById('my-hand-count'),
    playableCountNote: document.getElementById('playable-count-note'),
    sortHandBtn: document.getElementById('sort-hand-btn'),
    myHandCards: document.getElementById('my-hand-cards'),
    gameChatDrawer: document.getElementById('game-chat-drawer'),
    closeGameChatBtn: document.getElementById('close-game-chat-btn'),
    gameChatMessages: document.getElementById('game-chat-messages'),
    gameChatForm: document.getElementById('game-chat-form'),
    gameChatInput: document.getElementById('game-chat-input'),

    wildDialog: document.getElementById('wild-dialog'),
    wildCancelBtn: document.getElementById('wild-cancel-btn'),
    winnerDialog: document.getElementById('winner-dialog'),
    winnerDialogTitle: document.getElementById('winner-dialog-title'),
    winnerPointsNote: document.getElementById('winner-points-note'),
    scoreboardBody: document.getElementById('scoreboard-body'),
    rematchBtn: document.getElementById('rematch-btn'),
    returnLobbyBtn: document.getElementById('return-lobby-btn'),
    waitHostRematch: document.getElementById('wait-host-rematch'),
    rulesDialog: document.getElementById('rules-dialog'),
    rulesCloseBtn: document.getElementById('rules-close-btn'),
  };

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function cardRotationSeed(cardId) {
    let hash = 0;
    const str = String(cardId || 'x');
    for (let i = 0; i < str.length; i += 1) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return ((Math.abs(hash) % 13) - 6);
  }

  function playTone(freq, durationMs, type = 'triangle', gainVal = 0.08) {
    if (!state.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      const osc = state.audioCtx.createOscillator();
      const gain = state.audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainVal, state.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, state.audioCtx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(state.audioCtx.destination);
      osc.start();
      osc.stop(state.audioCtx.currentTime + durationMs / 1000);
    } catch {
      // Ignore Web Audio autoplay restrictions before user gesture.
    }
  }

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('uno_theme', state.theme);
    const isDark = state.theme === 'dark';
    el.themeToggleBtn.textContent = isDark ? 'Tema: Gelap' : 'Tema: Terang';
    el.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
  }

  function applySoundPreference(enabled) {
    state.soundEnabled = Boolean(enabled);
    localStorage.setItem('uno_sound', state.soundEnabled ? 'on' : 'off');
    el.soundToggleBtn.textContent = state.soundEnabled ? 'Suara: Aktif' : 'Suara: Mati';
    el.soundToggleBtn.setAttribute('aria-pressed', String(state.soundEnabled));
  }

  function showAlert(message) {
    el.globalAlertText.textContent = message;
    el.globalAlert.classList.remove('hidden');
  }

  function hideAlert() {
    el.globalAlert.classList.add('hidden');
  }

  function setConnectionState(mode) {
    state.connected = mode === 'connected';
    state.connecting = mode === 'connecting';
    el.connBadge.setAttribute('data-state', mode);
    if (mode === 'connected') {
      el.connText.textContent = 'Terhubung';
    } else if (mode === 'connecting') {
      el.connText.textContent = 'Menyambung...';
    } else {
      el.connText.textContent = 'Terputus';
    }
    renderPublicRooms();
  }

  function updateTunnelUI() {
    const shareBase = state.tunnelUrl || window.location.origin;
    if (state.tunnelUrl) {
      el.copyTunnelBtn.classList.remove('hidden');
      el.footerServerStatus.textContent = `Tunnel aktif: ${state.tunnelUrl}`;
    } else {
      el.copyTunnelBtn.classList.add('hidden');
      el.footerServerStatus.textContent = `Aktif di ${shareBase}. Jalankan "npm run online" untuk link tunnel.`;
    }
  }

  async function copyText(text, statusEl, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      if (statusEl) statusEl.textContent = successMsg;
    } catch {
      if (statusEl) statusEl.textContent = `Salin manual: ${text}`;
    }
  }

  function getInviteUrl(roomCode) {
    const base = state.tunnelUrl || window.location.origin;
    return `${base.replace(/\/$/, '')}/?room=${encodeURIComponent(roomCode)}`;
  }

  function wsSend(payload) {
    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
      showAlert('Koneksi ke server belum tersambung. Tunggu sebentar lalu coba lagi.');
      return false;
    }
    state.ws.send(JSON.stringify(payload));
    return true;
  }

  function triggerActionSplash(text, tone = 'accent') {
    if (!el.actionSplash) return;
    if (state.splashTimer) clearTimeout(state.splashTimer);
    el.actionSplash.textContent = text;
    el.actionSplash.setAttribute('data-tone', tone);
    el.actionSplash.classList.remove('hidden', 'splash-animate');
    void el.actionSplash.offsetWidth;
    el.actionSplash.classList.add('splash-animate');
    state.splashTimer = setTimeout(() => {
      el.actionSplash.classList.add('hidden');
      el.actionSplash.classList.remove('splash-animate');
    }, 1360);
  }

  function createCardBackNode() {
    const wrapper = document.createElement('div');
    wrapper.className = 'uno-card';
    wrapper.innerHTML = '<div class="deck-inner-face"><span class="deck-oval"><span class="deck-logo">SATU!!</span></span></div>';
    return wrapper;
  }

  function animateFlyingCard(cardOrBack, fromRect, toRect, options = {}) {
    if (prefersReducedMotion() || !el.fxLayer || !fromRect || !toRect) return;
    const node = cardOrBack === 'back'
      ? createCardBackNode()
      : createCardElement(cardOrBack, false);

    node.classList.add('flying-card');
    node.style.left = `${fromRect.left}px`;
    node.style.top = `${fromRect.top}px`;
    node.style.width = `${fromRect.width || 104}px`;
    node.style.height = `${fromRect.height || 152}px`;
    el.fxLayer.appendChild(node);

    const dx = (toRect.left + toRect.width / 2) - (fromRect.left + (fromRect.width || 104) / 2);
    const dy = (toRect.top + toRect.height / 2) - (fromRect.top + (fromRect.height || 152) / 2);
    const startRot = options.startRot || 0;
    const endRot = options.endRot || 0;
    const delay = options.delay || 0;
    const duration = options.duration || 560;

    const anim = node.animate(
      [
        { transform: `translate3d(0, 0, 0) rotate(${startRot}deg) scale(1)`, opacity: 1 },
        { transform: `translate3d(${dx * 0.52}px, ${dy * 0.52 - 18}px, 0) rotate(${(startRot + endRot) / 2}deg) scale(1.04)`, opacity: 1, offset: 0.55 },
        { transform: `translate3d(${dx}px, ${dy}px, 0) rotate(${endRot}deg) scale(1)`, opacity: 0.96 },
      ],
      {
        duration,
        delay,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    );

    anim.onfinish = () => node.remove();
  }

  function findOpponentRect(playerId) {
    const tile = el.opponentsStrip.querySelector(`[data-player-id="${CSS.escape(playerId)}"]`);
    return tile ? tile.getBoundingClientRect() : null;
  }

  function runChoreography(prevRoom, nextRoom, gameEvent) {
    if (!nextRoom || !nextRoom.game) return;
    const nextGame = nextRoom.game;
    const prevGame = prevRoom ? prevRoom.game : null;

    if (gameEvent && gameEvent.type === 'game_started') {
      state.discardHistory = nextGame.topCard ? [nextGame.topCard] : [];
      state.prevHandIds = new Set();
      state.prevTopCardId = nextGame.topCard ? nextGame.topCard.id : null;
      state.prevTurnPlayerId = nextGame.currentTurnPlayerId;
      for (let i = 0; i < 4; i += 1) {
        setTimeout(() => playTone(340 + i * 35, 55, 'triangle', 0.05), i * 65);
      }
      return;
    }

    const discardRect = el.discardPileStack.getBoundingClientRect();
    const deckRect = el.drawPileBtn.getBoundingClientRect();
    const handRect = el.myHandCards.getBoundingClientRect();

    // Card played onto discard pile.
    if (nextGame.topCard && nextGame.topCard.id !== state.prevTopCardId) {
      if (state.discardHistory.length === 0 || state.discardHistory[state.discardHistory.length - 1].id !== nextGame.topCard.id) {
        state.discardHistory.push(nextGame.topCard);
        if (state.discardHistory.length > 4) state.discardHistory.shift();
      }

      const actorId = prevGame ? prevGame.currentTurnPlayerId : null;
      if (actorId === state.playerId && state.lastClickedCardRect) {
        animateFlyingCard(nextGame.topCard, state.lastClickedCardRect, discardRect, {
          startRot: -4,
          endRot: cardRotationSeed(nextGame.topCard.id),
          duration: 560,
        });
      } else if (actorId && actorId !== state.playerId) {
        const oppRect = findOpponentRect(actorId);
        if (oppRect) {
          animateFlyingCard(nextGame.topCard, {
            left: oppRect.left + oppRect.width / 2 - 42,
            top: oppRect.top + 8,
            width: 84,
            height: 124,
          }, discardRect, {
            startRot: 8,
            endRot: cardRotationSeed(nextGame.topCard.id),
            duration: 620,
          });
        }
      }

      state.lastClickedCardRect = null;
      state.lastClickedCardData = null;

      const val = nextGame.topCard.value;
      if (val === 'skip') triggerActionSplash('LEWATI!', 'accent');
      else if (val === 'reverse') triggerActionSplash('BALIK ARAH!', 'accent');
      else if (val === 'draw2') triggerActionSplash('+2 KARTU!', 'danger');
      else if (val === 'wild4') triggerActionSplash('LIAR +4!', 'danger');
      else if (val === 'wild') triggerActionSplash(`WARNA ${(SUIT_META[nextGame.activeColor]?.label || '').toUpperCase()}!`, 'accent');
    }

    // Cards drawn from deck (for player or opponents).
    if (prevGame) {
      const prevMeCount = prevGame.myHand ? prevGame.myHand.length : 0;
      const nextMeCount = nextGame.myHand ? nextGame.myHand.length : 0;
      if (nextMeCount > prevMeCount) {
        const diff = Math.min(nextMeCount - prevMeCount, 4);
        for (let i = 0; i < diff; i += 1) {
          animateFlyingCard('back', deckRect, {
            left: handRect.left + handRect.width / 2 - 42,
            top: handRect.top + 12,
            width: 84,
            height: 124,
          }, {
            delay: i * 130,
            duration: 540,
            startRot: -5,
            endRot: 3,
          });
        }
      }

      for (const np of nextGame.players) {
        if (np.id === state.playerId) continue;
        const pp = prevGame.players.find((p) => p.id === np.id);
        if (pp && np.handCount > pp.handCount) {
          const diff = Math.min(np.handCount - pp.handCount, 4);
          const oppRect = findOpponentRect(np.id);
          if (oppRect) {
            for (let i = 0; i < diff; i += 1) {
              animateFlyingCard('back', deckRect, {
                left: oppRect.left + oppRect.width / 2 - 32,
                top: oppRect.top + 6,
                width: 64,
                height: 94,
              }, {
                delay: i * 130,
                duration: 540,
                startRot: 5,
                endRot: -4,
              });
            }
          }
        }
      }
    }

    if (gameEvent && gameEvent.type === 'uno_called') {
      triggerActionSplash('SATU!!', 'accent');
    } else if (gameEvent && gameEvent.type === 'uno_caught') {
      triggerActionSplash('STEAL SATU!! +1', 'danger');
    }

    state.prevTopCardId = nextGame.topCard ? nextGame.topCard.id : null;
    state.prevTurnPlayerId = nextGame.currentTurnPlayerId;
  }

  function connectWebSocket() {
    if (state.ws && (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    setConnectionState('connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    state.ws = ws;

    ws.addEventListener('open', () => {
      setConnectionState('connected');
      hideAlert();
      wsSend({
        type: 'hello',
        sessionToken: state.sessionToken || undefined,
      });
    });

    ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'welcome') {
        state.sessionToken = msg.sessionToken;
        state.playerId = msg.playerId;
        sessionStorage.setItem('uno_session_token', msg.sessionToken);
        if (msg.playerName && !el.playerNameInput.value) {
          el.playerNameInput.value = msg.playerName;
        }
        state.tunnelUrl = msg.tunnelUrl || null;
        state.publicRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        state.room = msg.room || null;
        if (state.room && state.room.game && state.room.game.topCard) {
          state.discardHistory = [state.room.game.topCard];
          state.prevTopCardId = state.room.game.topCard.id;
        }
        updateTunnelUI();
        renderAll();
        return;
      }

      if (msg.type === 'rooms_list') {
        state.publicRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        if (msg.tunnelUrl !== undefined) {
          state.tunnelUrl = msg.tunnelUrl;
          updateTunnelUI();
        }
        renderPublicRooms();
        return;
      }

      if (msg.type === 'room_state') {
        const prevRoom = state.room;
        state.room = msg.room;
        handleRoomEventAudio(msg.event);
        const topChanged = Boolean(
          state.room.game
          && state.room.game.topCard
          && state.room.game.topCard.id !== state.prevTopCardId
        );
        runChoreography(prevRoom, state.room, msg.event);
        renderAll({ topChanged, gameStarted: msg.event && msg.event.type === 'game_started' });
        return;
      }

      if (msg.type === 'left_room') {
        state.room = null;
        state.unreadChat = 0;
        state.discardHistory = [];
        state.prevHandIds = new Set();
        state.prevTopCardId = null;
        if (el.winnerDialog.open) el.winnerDialog.close();
        if (el.wildDialog.open) el.wildDialog.close();
        if (Array.isArray(msg.rooms)) state.publicRooms = msg.rooms;
        if (msg.reason) showAlert(msg.reason);
        renderAll();
        return;
      }

      if (msg.type === 'error_msg') {
        showAlert(msg.message || 'Terjadi kesalahan.');
      }
    });

    ws.addEventListener('close', () => {
      setConnectionState('disconnected');
      state.ws = null;
      setTimeout(() => {
        if (!state.connected) connectWebSocket();
      }, 2500);
    });
  }

  function handleRoomEventAudio(gameEvent) {
    if (!gameEvent) return;
    if (gameEvent.type === 'card_played') playTone(460, 85, 'triangle');
    if (gameEvent.type === 'card_drawn' || gameEvent.type === 'drew_playable') playTone(320, 95, 'sine');
    if (gameEvent.type === 'penalty_drawn') playTone(210, 180, 'sawtooth', 0.06);
    if (gameEvent.type === 'uno_called') playTone(740, 210, 'square', 0.06);
    if (gameEvent.type === 'uno_caught') playTone(180, 260, 'sawtooth', 0.07);
    if (gameEvent.type === 'round_won') {
      playTone(523, 120, 'triangle');
      setTimeout(() => playTone(659, 140, 'triangle'), 110);
      setTimeout(() => playTone(784, 220, 'triangle'), 230);
    }

    if (
      gameEvent.type === 'chat'
      && state.room
      && state.room.status === 'playing'
      && el.gameChatDrawer.classList.contains('hidden')
      && gameEvent.message
      && gameEvent.message.senderId !== state.playerId
    ) {
      state.unreadChat += 1;
    }
  }

  function getValidatedPlayerName() {
    const name = el.playerNameInput.value.trim();
    if (name.length < 2) {
      el.nameError.textContent = 'Isi nama panggilan minimal 2 karakter dulu.';
      el.playerNameInput.focus();
      return null;
    }
    el.nameError.textContent = '';
    state.playerName = name;
    localStorage.setItem('uno_player_name', name);
    return name;
  }

  function renderAll(flags = {}) {
    const room = state.room;
    if (!room) {
      el.viewHome.classList.remove('hidden');
      el.viewLobby.classList.add('hidden');
      el.viewGame.classList.add('hidden');
      renderPublicRooms();
      return;
    }

    if (room.status === 'waiting') {
      el.viewHome.classList.add('hidden');
      el.viewLobby.classList.remove('hidden');
      el.viewGame.classList.add('hidden');
      if (el.winnerDialog.open) el.winnerDialog.close();
      renderLobby(room);
      return;
    }

    el.viewHome.classList.add('hidden');
    el.viewLobby.classList.add('hidden');
    el.viewGame.classList.remove('hidden');
    renderGame(room, flags);
  }

  function renderPublicRooms() {
    el.roomsLoading.classList.add('hidden');
    el.roomsError.classList.add('hidden');
    el.roomsEmpty.classList.add('hidden');
    el.publicRoomsList.classList.add('hidden');

    if (state.connecting) {
      el.roomsLoading.classList.remove('hidden');
      return;
    }

    if (!state.connected) {
      el.roomsError.classList.remove('hidden');
      return;
    }

    if (!state.publicRooms.length) {
      el.roomsEmpty.classList.remove('hidden');
      return;
    }

    el.publicRoomsList.innerHTML = '';
    for (const r of state.publicRooms) {
      const li = document.createElement('li');
      li.className = 'room-row';

      const info = document.createElement('div');
      info.className = 'room-row-info';

      const codeSpan = document.createElement('span');
      codeSpan.className = 'room-row-code';
      codeSpan.textContent = r.code;

      const metaSpan = document.createElement('span');
      metaSpan.className = 'room-row-meta';
      const ruleText = r.stackDraw ? 'Tumpuk +2/+4' : 'Aturan Resmi';
      metaSpan.textContent = `Host: ${r.hostName} | ${r.playerCount}/${r.maxPlayers} pemain | ${ruleText}`;

      info.appendChild(codeSpan);
      info.appendChild(metaSpan);

      const joinBtn = document.createElement('button');
      joinBtn.type = 'button';
      joinBtn.className = 'btn btn-primary btn-compact';
      joinBtn.textContent = 'Gabung';
      joinBtn.addEventListener('click', () => {
        const name = getValidatedPlayerName();
        if (!name) return;
        hideAlert();
        wsSend({ type: 'join_room', roomCode: r.code, playerName: name });
      });

      li.appendChild(info);
      li.appendChild(joinBtn);
      el.publicRoomsList.appendChild(li);
    }

    el.publicRoomsList.classList.remove('hidden');
  }

  function renderLobby(room) {
    const me = room.players.find((p) => p.id === state.playerId);
    const isHost = Boolean(me && me.isHost);

    el.lobbyRoomCode.textContent = room.code;
    el.lobbyPlayerCount.textContent = String(room.players.length);

    el.lobbyStackToggle.checked = Boolean(room.settings.stackDraw);
    el.lobbyStackToggle.disabled = !isHost;
    el.lobbyPublicToggle.checked = Boolean(room.isPublic);
    el.lobbyPublicToggle.disabled = !isHost;

    el.addBotBtn.classList.toggle('hidden', !isHost || room.players.length >= 8);
    el.startGameBtn.classList.toggle('hidden', !isHost);
    el.startGameBtn.disabled = room.players.length < 2;

    if (isHost) {
      el.lobbyRuleNote.textContent = 'Kamu adalah host meja ini. Ubah aturan di atas atau tambahkan Bot CPU.';
      el.startHint.textContent = room.players.length < 2
        ? 'Butuh minimal 2 pemain. Undang teman lewat link atau tambahkan Bot CPU.'
        : 'Semua siap. Tekan Mulai Permainan untuk membagikan kartu.';
    } else {
      el.lobbyRuleNote.textContent = 'Hanya host yang dapat mengubah aturan meja.';
      el.startHint.textContent = 'Menunggu host memulai permainan...';
    }

    el.lobbyPlayersList.innerHTML = '';
    for (const p of room.players) {
      const li = document.createElement('li');
      li.className = 'roster-item';

      const left = document.createElement('div');
      left.className = 'roster-left';

      const avatar = document.createElement('span');
      avatar.className = 'avatar-initial';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = p.name.slice(0, 2).toUpperCase();

      const nameWrap = document.createElement('div');
      const nameSpan = document.createElement('div');
      nameSpan.className = 'roster-name';
      nameSpan.textContent = p.id === state.playerId ? `${p.name} (Kamu)` : p.name;

      const subSpan = document.createElement('div');
      subSpan.className = 'room-row-meta';
      subSpan.textContent = p.connected ? `${p.score} poin` : 'Terputus';

      nameWrap.appendChild(nameSpan);
      nameWrap.appendChild(subSpan);
      left.appendChild(avatar);
      left.appendChild(nameWrap);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '6px';

      if (p.isHost) {
        const hostTag = document.createElement('span');
        hostTag.className = 'tag-chip tag-chip-accent';
        hostTag.textContent = 'Host';
        right.appendChild(hostTag);
      } else if (p.isBot) {
        const botTag = document.createElement('span');
        botTag.className = 'tag-chip';
        botTag.textContent = 'Bot';
        right.appendChild(botTag);
      }

      if (isHost && p.id !== state.playerId) {
        const kickBtn = document.createElement('button');
        kickBtn.type = 'button';
        kickBtn.className = 'btn btn-secondary btn-compact';
        kickBtn.textContent = 'Hapus';
        kickBtn.setAttribute('aria-label', `Keluarkan ${p.name}`);
        kickBtn.addEventListener('click', () => {
          wsSend({ type: 'remove_player', targetId: p.id });
        });
        right.appendChild(kickBtn);
      }

      li.appendChild(left);
      li.appendChild(right);
      el.lobbyPlayersList.appendChild(li);
    }

    renderChatFeed(el.lobbyChatMessages, room.chat);
  }

  function cardCornerText(card) {
    if (card.value === 'skip') return 'Ø';
    if (card.value === 'reverse') return '⇄';
    if (card.value === 'draw2') return '+2';
    if (card.value === 'wild') return 'W';
    if (card.value === 'wild4') return '+4';
    return card.value;
  }

  function cardCenterMarkup(card) {
    if (card.value === 'skip') {
      return '<svg class="card-svg-art" viewBox="0 0 64 64" width="44" height="44" aria-hidden="true"><circle cx="32" cy="32" r="21" fill="none" stroke="currentColor" stroke-width="7"/><line x1="17" y1="47" x2="47" y2="17" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>';
    }
    if (card.value === 'reverse') {
      return '<svg class="card-svg-art" viewBox="0 0 64 64" width="44" height="44" aria-hidden="true"><path d="M16 25h24l-7-7 5-5 15 15-15 15-5-5 7-7H16z" fill="currentColor"/><path d="M48 39H24l7 7-5 5-15-15 15-15 5 5-7 7h24z" fill="currentColor" opacity="0.92"/></svg>';
    }
    if (card.value === 'draw2') {
      return '<svg class="card-svg-art" viewBox="0 0 64 64" width="46" height="46" aria-hidden="true"><rect x="14" y="20" width="22" height="32" rx="4" fill="currentColor" opacity="0.45" stroke="currentColor" stroke-width="3"/><rect x="26" y="12" width="22" height="32" rx="4" fill="currentColor" stroke="#121210" stroke-width="2.5"/></svg>';
    }
    if (card.value === 'wild') {
      return '<svg class="card-svg-art" viewBox="0 0 64 64" width="48" height="48" aria-hidden="true"><path d="M32 32 L32 8 A24 24 0 0 1 56 32 Z" fill="#D41920"/><path d="M32 32 L56 32 A24 24 0 0 1 32 56 Z" fill="#0A58CA"/><path d="M32 32 L32 56 A24 24 0 0 1 8 32 Z" fill="#F6B800"/><path d="M32 32 L8 32 A24 24 0 0 1 32 8 Z" fill="#15803D"/><circle cx="32" cy="32" r="24" fill="none" stroke="#FFFFFF" stroke-width="3"/></svg>';
    }
    if (card.value === 'wild4') {
      return '<svg class="card-svg-art" viewBox="0 0 64 64" width="48" height="48" aria-hidden="true"><rect x="8" y="20" width="18" height="26" rx="3" fill="#D41920" stroke="#FFFFFF" stroke-width="2.2" transform="rotate(-14 17 33)"/><rect x="19" y="14" width="18" height="26" rx="3" fill="#0A58CA" stroke="#FFFFFF" stroke-width="2.2" transform="rotate(-4 28 27)"/><rect x="30" y="16" width="18" height="26" rx="3" fill="#15803D" stroke="#FFFFFF" stroke-width="2.2" transform="rotate(6 39 29)"/><rect x="38" y="22" width="18" height="26" rx="3" fill="#F6B800" stroke="#121210" stroke-width="2.2" transform="rotate(15 47 35)"/></svg>';
    }
    const underlined = card.value === '6' || card.value === '9' ? ' is-underlined' : '';
    return `<span class="card-center-num${underlined}">${card.value}</span>`;
  }

  function cardAccessibleName(card) {
    const suit = SUIT_META[card.color] || SUIT_META.wild;
    if (card.value === 'wild') return 'Kartu Liar pilih warna';
    if (card.value === 'wild4') return 'Kartu Liar tambah 4';
    if (card.value === 'skip') return `Kartu Lewati ${suit.label}`;
    if (card.value === 'reverse') return `Kartu Balik Arah ${suit.label}`;
    if (card.value === 'draw2') return `Kartu Tambah 2 ${suit.label}`;
    return `Kartu ${card.value} ${suit.label}`;
  }

  function createCardElement(card, interactive) {
    const suit = SUIT_META[card.color] || SUIT_META.wild;
    const corner = cardCornerText(card);
    const node = document.createElement(interactive ? 'button' : 'div');
    if (interactive) {
      node.type = 'button';
      node.className = `uno-card-btn${card.playable ? ' is-playable' : ''}`;
      node.disabled = !card.playable;
      node.setAttribute('aria-label', cardAccessibleName(card));
      node.setAttribute('data-card-id', card.id);
    } else {
      node.className = 'uno-card';
    }
    node.setAttribute('data-color', card.color);

    node.innerHTML = `
      <span class="card-face">
        <span class="card-corner card-corner-top"><span aria-hidden="true">${suit.symbol}</span><span>${corner}</span></span>
        <span class="card-oval">${cardCenterMarkup(card)}</span>
        <span class="card-corner card-corner-bottom" aria-hidden="true"><span>${suit.symbol}</span><span>${corner}</span></span>
      </span>
    `;
    return node;
  }

  function getDisplayHand(hand) {
    if (!state.sortByColor) return hand;
    return hand.slice().sort((a, b) => {
      const ca = SUIT_META[a.color] ? SUIT_META[a.color].order : 9;
      const cb = SUIT_META[b.color] ? SUIT_META[b.color].order : 9;
      if (ca !== cb) return ca - cb;
      return (VALUE_ORDER[a.value] ?? 99) - (VALUE_ORDER[b.value] ?? 99);
    });
  }

  function renderGame(room, flags = {}) {
    const game = room.game;
    if (!game) return;

    const me = game.players.find((p) => p.id === state.playerId);
    const isMyTurn = game.status === 'playing' && game.currentTurnPlayerId === state.playerId;

    el.gameRoomCode.textContent = room.code;
    el.gameRoundNum.textContent = String(game.roundNumber);
    el.gameStackBadge.textContent = game.stackDraw ? 'Tumpuk +2/+4 Aktif' : 'Aturan Resmi';

    if (state.unreadChat > 0) {
      el.chatUnreadBadge.textContent = String(state.unreadChat);
      el.chatUnreadBadge.classList.remove('hidden');
    } else {
      el.chatUnreadBadge.classList.add('hidden');
    }

    // Arrange opponents clockwise around the upper arc of the round table relative to the player.
    el.opponentsStrip.innerHTML = '';
    const myIdx = game.players.findIndex((p) => p.id === state.playerId);
    const orderedOpponents = [];
    if (myIdx !== -1) {
      for (let offset = 1; offset < game.players.length; offset += 1) {
        orderedOpponents.push(game.players[(myIdx + offset) % game.players.length]);
      }
    } else {
      orderedOpponents.push(...game.players.filter((p) => p.id !== state.playerId));
    }

    const oppCount = orderedOpponents.length;
    el.opponentsStrip.setAttribute('data-opp-count', String(oppCount));

    orderedOpponents.forEach((p, idx) => {
      const seat = document.createElement('div');
      seat.className = `opponent-seat${game.currentTurnPlayerId === p.id ? ' is-turn' : ''}`;
      seat.setAttribute('data-player-id', p.id);

      const startAngle = oppCount >= 5 ? 175 : 190;
      const endAngle = oppCount >= 5 ? 365 : 350;
      const angleDeg = oppCount === 1
        ? 270
        : startAngle + (idx / (oppCount - 1)) * (endAngle - startAngle);
      const rad = (angleDeg * Math.PI) / 180;
      const radius = 44;
      const xPct = 50 + radius * Math.cos(rad);
      const yPct = 50 + radius * Math.sin(rad);
      seat.style.setProperty('--seat-x', `${xPct.toFixed(1)}%`);
      seat.style.setProperty('--seat-y', `${yPct.toFixed(1)}%`);

      const avatar = document.createElement('div');
      avatar.className = 'seat-avatar';
      avatar.textContent = p.name.slice(0, 2).toUpperCase();

      const countBadge = document.createElement('span');
      countBadge.className = 'seat-count';
      countBadge.textContent = String(p.handCount);
      countBadge.setAttribute('aria-label', `${p.handCount} kartu`);
      avatar.appendChild(countBadge);

      const name = document.createElement('span');
      name.className = 'seat-name';
      name.textContent = p.name;

      seat.appendChild(avatar);
      seat.appendChild(name);

      if (p.handCount === 1 && p.saidUno) {
        const unoTag = document.createElement('span');
        unoTag.className = 'seat-tag seat-tag-uno';
        unoTag.textContent = 'SATU!!';
        seat.appendChild(unoTag);
      } else if (game.currentTurnPlayerId === p.id) {
        const turnTag = document.createElement('span');
        turnTag.className = 'seat-tag';
        turnTag.textContent = 'Giliran';
        seat.appendChild(turnTag);
      } else if (!p.connected) {
        const offTag = document.createElement('span');
        offTag.className = 'seat-tag seat-tag-off';
        offTag.textContent = 'Off';
        seat.appendChild(offTag);
      }

      el.opponentsStrip.appendChild(seat);
    });

    const activeSuit = SUIT_META[game.activeColor] || SUIT_META.red;
    el.activeColorPanel.setAttribute('data-color', game.activeColor);
    el.activeColorSymbol.textContent = activeSuit.symbol;
    el.activeColorName.textContent = activeSuit.label;

    el.orbitRing.setAttribute('data-direction', String(game.direction));
    el.directionLabel.textContent = game.direction === 1
      ? 'Arah: Searah Jarum Jam'
      : 'Arah: Berlawanan Jarum Jam';

    el.drawPileCount.textContent = `${game.drawPileCount} kartu`;
    el.drawPileBtn.disabled = !isMyTurn || game.turnPhase === 'drew_playable';
    el.drawPileBtn.classList.toggle('is-active-draw', isMyTurn && game.turnPhase !== 'drew_playable');
    el.drawPileLabel.textContent = game.pendingDraw > 0
      ? `Penalti +${game.pendingDraw}`
      : 'Ambil Kartu';

    // Render layered discard stack (up to 3 previous cards under the top card).
    if (state.discardHistory.length === 0 && game.topCard) {
      state.discardHistory = [game.topCard];
    }
    el.discardUnderLayer.innerHTML = '';
    const underCards = state.discardHistory.slice(0, -1);
    for (const uc of underCards) {
      const underNode = createCardElement(uc, false);
      const rot = cardRotationSeed(uc.id) * 1.6;
      underNode.style.transform = `rotate(${rot}deg) translate(${rot * 0.6}px, ${Math.abs(rot) * 0.4}px)`;
      el.discardUnderLayer.appendChild(underNode);
    }

    el.topDiscardCard.innerHTML = '';
    if (game.topCard) {
      const topNode = createCardElement(game.topCard, false);
      const landRot = cardRotationSeed(game.topCard.id);
      topNode.style.setProperty('--land-rot', `${landRot}deg`);
      topNode.style.transform = `rotate(${landRot}deg)`;
      if (flags.topChanged) {
        topNode.classList.add('discard-land-pop');
      }
      el.topDiscardCard.appendChild(topNode);
    }

    el.gameLastAction.textContent = game.lastAction || '';

    el.turnBanner.classList.toggle('is-my-turn', isMyTurn);
    if (isMyTurn) {
      if (game.pendingDraw > 0) {
        el.turnPromptText.textContent = `Penalti +${game.pendingDraw} aktif: tumpuk kartu yang sama atau ambil dari dek.`;
      } else if (game.turnPhase === 'drew_playable') {
        el.turnPromptText.textContent = 'Kartu yang diambil cocok. Mainkan sekarang atau tekan Lewati Giliran.';
      } else {
        el.turnPromptText.textContent = 'Giliran kamu: pilih kartu yang cocok atau ambil 1 kartu dari dek.';
      }
    } else {
      const current = game.players.find((p) => p.id === game.currentTurnPlayerId);
      el.turnPromptText.textContent = current
        ? `Menunggu giliran ${current.name}...`
        : 'Menunggu ronde berikutnya...';
    }

    el.passTurnBtn.classList.toggle('hidden', !(isMyTurn && game.turnPhase === 'drew_playable'));

    const canCallOwnUno = Boolean(game.status === 'playing' && me && me.handCount === 1 && !me.saidUno);
    const stealTarget = game.status === 'playing' && game.unoVulnerablePlayerId && game.unoVulnerablePlayerId !== state.playerId
      ? game.players.find((p) => p.id === game.unoVulnerablePlayerId)
      : null;

    el.callUnoBtn.classList.remove('is-ready', 'is-steal');
    if (canCallOwnUno) {
      el.callUnoBtn.disabled = false;
      el.callUnoBtn.classList.add('is-ready');
      el.callUnoBtn.dataset.unoMode = 'call';
      el.callUnoMain.textContent = 'SATU!!';
      el.callUnoSub.textContent = 'TEKAN!';
    } else if (stealTarget) {
      el.callUnoBtn.disabled = false;
      el.callUnoBtn.classList.add('is-steal');
      el.callUnoBtn.dataset.unoMode = 'steal';
      el.callUnoMain.textContent = 'STEAL SATU!!';
      el.callUnoSub.textContent = `+1 ${stealTarget.name.slice(0, 10)}`;
    } else if (me && me.handCount === 1 && me.saidUno) {
      el.callUnoBtn.disabled = true;
      el.callUnoBtn.dataset.unoMode = 'none';
      el.callUnoMain.textContent = 'SATU!!';
      el.callUnoSub.textContent = 'Aman';
    } else {
      el.callUnoBtn.disabled = true;
      el.callUnoBtn.dataset.unoMode = 'none';
      el.callUnoMain.textContent = 'SATU!!';
      el.callUnoSub.textContent = 'Sisa 1';
    }

    const displayHand = getDisplayHand(game.myHand);
    el.myHandCount.textContent = String(displayHand.length);
    const playableCount = displayHand.filter((c) => c.playable).length;
    el.playableCountNote.textContent = isMyTurn
      ? (playableCount > 0 ? `${playableCount} kartu bisa dimainkan` : 'Ambil kartu dari dek')
      : 'Menunggu giliran';

    el.sortHandBtn.textContent = state.sortByColor ? 'Urutkan: Warna' : 'Urutkan: Asli';
    el.sortHandBtn.setAttribute('aria-pressed', String(state.sortByColor));

    // Auto-overlap and wrap cards so all cards stay visible without horizontal scrolling.
    const total = displayHand.length;
    const isSingleRowFan = total <= 9;
    const maxSpread = isSingleRowFan ? Math.min(total * 2.2, 14) : 0;
    const mxPx = total <= 4 ? 2 : total <= 6 ? -6 : total <= 8 ? -10 : -11;

    el.myHandCards.innerHTML = '';
    const nextHandIds = new Set();

    displayHand.forEach((card, idx) => {
      nextHandIds.add(card.id);
      const cardBtn = createCardElement(card, true);
      const norm = total <= 1 ? 0 : ((idx / (total - 1)) * 2 - 1);
      const angle = isSingleRowFan ? norm * maxSpread : 0;
      const liftY = isSingleRowFan ? Math.abs(norm) * Math.abs(norm) * 8 : 0;

      cardBtn.style.setProperty('--card-angle', `${angle.toFixed(1)}deg`);
      cardBtn.style.setProperty('--card-y', `${liftY.toFixed(1)}px`);
      cardBtn.style.setProperty('--card-mx', `${mxPx}px`);
      cardBtn.style.setProperty('--card-z', String(idx + 1));

      const isNewCard = !state.prevHandIds.has(card.id);
      if (isNewCard) {
        cardBtn.classList.add('card-deal-in');
        const delayMs = flags.gameStarted ? idx * 55 : 0;
        cardBtn.style.setProperty('--deal-delay', `${delayMs}ms`);
      }

      cardBtn.addEventListener('click', () => {
        if (!card.playable) return;
        state.lastClickedCardRect = cardBtn.getBoundingClientRect();
        state.lastClickedCardData = card;
        if (card.color === 'wild') {
          state.pendingWildCardId = card.id;
          el.wildDialog.showModal();
          return;
        }
        wsSend({ type: 'play_card', cardId: card.id });
      });

      el.myHandCards.appendChild(cardBtn);
    });

    state.prevHandIds = nextHandIds;
    renderChatFeed(el.gameChatMessages, room.chat);

    if (game.status === 'finished') {
      renderWinnerDialog(room, game);
    } else if (el.winnerDialog.open) {
      el.winnerDialog.close();
    }
  }

  function renderWinnerDialog(room, game) {
    const winner = game.players.find((p) => p.id === game.winnerId);
    const me = room.players.find((p) => p.id === state.playerId);
    const isHost = Boolean(me && me.isHost);

    el.winnerDialogTitle.textContent = winner
      ? `${winner.name} Menang Ronde ${game.roundNumber}!`
      : 'Ronde Selesai';
    el.winnerPointsNote.textContent = `Tambahan poin ronde ini: +${game.lastRoundPoints} poin dari sisa kartu lawan.`;

    const sorted = game.players.slice().sort((a, b) => b.score - a.score);
    el.scoreboardBody.innerHTML = '';
    for (const p of sorted) {
      const tr = document.createElement('tr');
      const tdName = document.createElement('td');
      tdName.textContent = p.id === state.playerId ? `${p.name} (Kamu)` : p.name;
      const tdCards = document.createElement('td');
      tdCards.textContent = `${p.handCount} kartu`;
      const tdScore = document.createElement('td');
      tdScore.className = 'mono-code';
      tdScore.textContent = `${p.score}`;
      tr.appendChild(tdName);
      tr.appendChild(tdCards);
      tr.appendChild(tdScore);
      el.scoreboardBody.appendChild(tr);
    }

    el.rematchBtn.classList.toggle('hidden', !isHost);
    el.returnLobbyBtn.classList.toggle('hidden', !isHost);
    el.waitHostRematch.classList.toggle('hidden', isHost);

    if (!el.winnerDialog.open) {
      el.winnerDialog.showModal();
    }
  }

  function renderChatFeed(container, messages) {
    container.innerHTML = '';
    if (!messages || !messages.length) {
      const empty = document.createElement('p');
      empty.className = 'muted-note';
      empty.textContent = 'Belum ada pesan di meja ini.';
      container.appendChild(empty);
      return;
    }

    for (const m of messages) {
      const row = document.createElement('div');
      row.className = `chat-item${m.system ? ' chat-item-system' : ''}`;

      const time = document.createElement('span');
      time.className = 'chat-time';
      time.textContent = m.time || '';

      row.appendChild(time);
      if (!m.system) {
        const sender = document.createElement('span');
        sender.className = 'chat-sender';
        sender.textContent = `${m.senderName}:`;
        row.appendChild(sender);
      }

      row.appendChild(document.createTextNode(m.text));
      container.appendChild(row);
    }
    container.scrollTop = container.scrollHeight;
  }

  function bindEvents() {
    el.globalAlertClose.addEventListener('click', hideAlert);

    el.themeToggleBtn.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    el.soundToggleBtn.addEventListener('click', () => {
      applySoundPreference(!state.soundEnabled);
      if (state.soundEnabled) playTone(520, 80, 'triangle');
    });

    el.rulesBtn.addEventListener('click', () => {
      el.rulesDialog.showModal();
    });

    el.rulesCloseBtn.addEventListener('click', () => {
      el.rulesDialog.close();
    });

    el.copyTunnelBtn.addEventListener('click', () => {
      if (!state.tunnelUrl) return;
      copyText(state.tunnelUrl, el.footerServerStatus, `Link tunnel disalin: ${state.tunnelUrl}`);
    });

    el.createRoomForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = getValidatedPlayerName();
      if (!name) return;
      hideAlert();
      wsSend({
        type: 'create_room',
        playerName: name,
        isPublic: el.createPublicToggle.checked,
        stackDraw: el.createStackToggle.checked,
      });
    });

    el.joinRoomForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = getValidatedPlayerName();
      if (!name) return;
      const code = el.roomCodeInput.value.trim().toUpperCase();
      if (code.length < 4) {
        showAlert('Masukkan kode meja 6 karakter yang valid.');
        el.roomCodeInput.focus();
        return;
      }
      hideAlert();
      wsSend({ type: 'join_room', roomCode: code, playerName: name });
    });

    el.refreshRoomsBtn.addEventListener('click', () => {
      wsSend({ type: 'list_rooms' });
    });

    el.reconnectBtn.addEventListener('click', () => {
      connectWebSocket();
    });

    el.copyCodeBtn.addEventListener('click', () => {
      if (!state.room) return;
      copyText(state.room.code, el.shareStatus, `Kode meja ${state.room.code} berhasil disalin.`);
    });

    el.copyInviteBtn.addEventListener('click', () => {
      if (!state.room) return;
      const url = getInviteUrl(state.room.code);
      copyText(url, el.shareStatus, `Link undangan disalin: ${url}`);
    });

    el.leaveLobbyBtn.addEventListener('click', () => {
      wsSend({ type: 'leave_room' });
    });

    el.leaveGameBtn.addEventListener('click', () => {
      wsSend({ type: 'leave_room' });
    });

    el.addBotBtn.addEventListener('click', () => {
      wsSend({ type: 'add_bot' });
    });

    el.lobbyStackToggle.addEventListener('change', () => {
      wsSend({ type: 'update_settings', settings: { stackDraw: el.lobbyStackToggle.checked } });
    });

    el.lobbyPublicToggle.addEventListener('change', () => {
      wsSend({ type: 'update_settings', settings: { isPublic: el.lobbyPublicToggle.checked } });
    });

    el.startGameBtn.addEventListener('click', () => {
      wsSend({ type: 'start_game' });
    });

    el.sortHandBtn.addEventListener('click', () => {
      state.sortByColor = !state.sortByColor;
      if (state.room && state.room.game) renderGame(state.room);
    });

    el.lobbyChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = el.lobbyChatInput.value.trim();
      if (!text) return;
      wsSend({ type: 'send_chat', text });
      el.lobbyChatInput.value = '';
    });

    el.gameChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = el.gameChatInput.value.trim();
      if (!text) return;
      wsSend({ type: 'send_chat', text });
      el.gameChatInput.value = '';
    });

    el.toggleGameChatBtn.addEventListener('click', () => {
      const opening = el.gameChatDrawer.classList.contains('hidden');
      el.gameChatDrawer.classList.toggle('hidden');
      el.toggleGameChatBtn.setAttribute('aria-expanded', String(opening));
      if (opening) {
        state.unreadChat = 0;
        el.chatUnreadBadge.classList.add('hidden');
        el.gameChatInput.focus();
      }
    });

    el.closeGameChatBtn.addEventListener('click', () => {
      el.gameChatDrawer.classList.add('hidden');
      el.toggleGameChatBtn.setAttribute('aria-expanded', 'false');
    });

    el.drawPileBtn.addEventListener('click', () => {
      wsSend({ type: 'draw_card' });
    });

    el.passTurnBtn.addEventListener('click', () => {
      wsSend({ type: 'pass_turn' });
    });

    el.callUnoBtn.addEventListener('click', () => {
      const mode = el.callUnoBtn.dataset.unoMode;
      if (mode === 'steal') {
        wsSend({ type: 'catch_uno' });
      } else if (mode === 'call') {
        wsSend({ type: 'call_uno' });
      }
    });

    document.querySelectorAll('[data-choose-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosenColor = btn.getAttribute('data-choose-color');
        const cardId = state.pendingWildCardId;
        state.pendingWildCardId = null;
        el.wildDialog.close();
        if (cardId && chosenColor) {
          wsSend({ type: 'play_card', cardId, chosenColor });
        }
      });
    });

    el.wildCancelBtn.addEventListener('click', () => {
      state.pendingWildCardId = null;
      state.lastClickedCardRect = null;
      el.wildDialog.close();
    });

    el.wildDialog.addEventListener('cancel', () => {
      state.pendingWildCardId = null;
      state.lastClickedCardRect = null;
    });

    el.rematchBtn.addEventListener('click', () => {
      wsSend({ type: 'rematch' });
    });

    el.returnLobbyBtn.addEventListener('click', () => {
      wsSend({ type: 'return_lobby' });
    });
  }

  function init() {
    applyTheme(state.theme);
    applySoundPreference(state.soundEnabled);
    if (state.playerName) {
      el.playerNameInput.value = state.playerName;
    }

    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room');
    if (inviteRoom) {
      el.roomCodeInput.value = inviteRoom.toUpperCase().slice(0, 6);
    }

    bindEvents();
    connectWebSocket();
  }

  init();
})();
