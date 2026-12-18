const COLORS = ['red', 'blue', 'green', 'yellow'];
const NUMBER_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const ACTION_VALUES = ['skip', 'reverse', 'draw2'];

const COLOR_LABELS = {
  red: 'Merah',
  blue: 'Biru',
  green: 'Hijau',
  yellow: 'Kuning',
  wild: 'Liar',
};

function createDeck() {
  const deck = [];
  let seq = 1;

  for (const color of COLORS) {
    deck.push({ id: `c_${seq++}`, color, value: '0' });
    for (let i = 1; i < NUMBER_VALUES.length; i += 1) {
      deck.push({ id: `c_${seq++}`, color, value: NUMBER_VALUES[i] });
      deck.push({ id: `c_${seq++}`, color, value: NUMBER_VALUES[i] });
    }
    for (const action of ACTION_VALUES) {
      deck.push({ id: `c_${seq++}`, color, value: action });
      deck.push({ id: `c_${seq++}`, color, value: action });
    }
  }

  for (let i = 0; i < 4; i += 1) {
    deck.push({ id: `c_${seq++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `c_${seq++}`, color: 'wild', value: 'wild4' });
  }

  return deck;
}

function shuffle(items, rng = Math.random) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cardPoints(card) {
  if (card.color === 'wild') return 50;
  if (ACTION_VALUES.includes(card.value)) return 20;
  return Number.parseInt(card.value, 10) || 0;
}

function cardLabel(card) {
  if (card.value === 'wild') return 'Liar (Pilih Warna)';
  if (card.value === 'wild4') return 'Liar +4';
  const colorName = COLOR_LABELS[card.color] || card.color;
  if (card.value === 'skip') return `Lewati ${colorName}`;
  if (card.value === 'reverse') return `Balik Arah ${colorName}`;
  if (card.value === 'draw2') return `+2 ${colorName}`;
  return `${card.value} ${colorName}`;
}

function canPlayCard(card, topCard, activeColor, pendingDraw = 0, stackDraw = false) {
  if (!card || !topCard) return false;

  if (pendingDraw > 0) {
    if (!stackDraw) return false;
    return (topCard.value === 'draw2' && card.value === 'draw2')
      || (topCard.value === 'wild4' && card.value === 'wild4');
  }

  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

function nextIndex(currentIndex, direction, count, steps = 1) {
  return ((currentIndex + direction * steps) % count + count) % count;
}

function drawFromPile(state, count) {
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) break;
      const top = state.discardPile.pop();
      state.drawPile = shuffle(state.discardPile);
      state.discardPile = [top];
    }
    const card = state.drawPile.pop();
    if (card) drawn.push(card);
  }
  return drawn;
}

function startRound(playersInput, options = {}) {
  if (!Array.isArray(playersInput) || playersInput.length < 2) {
    throw new Error('Minimal 2 pemain diperlukan untuk memulai permainan.');
  }

  const stackDraw = Boolean(options.stackDraw);
  const deck = shuffle(createDeck(), options.rng);
  const players = playersInput.map((p) => ({
    id: p.id,
    name: p.name,
    isHost: Boolean(p.isHost),
    isBot: Boolean(p.isBot),
    connected: p.connected !== false,
    score: Number(p.score) || 0,
    hand: [],
    saidUno: false,
  }));

  for (let i = 0; i < 7; i += 1) {
    for (const player of players) {
      player.hand.push(deck.pop());
    }
  }

  // Start with a colored number card so the opening turn has no ambiguous action effect.
  let starterIndex = deck.findIndex(
    (card) => card.color !== 'wild' && NUMBER_VALUES.includes(card.value)
  );
  if (starterIndex === -1) starterIndex = deck.length - 1;
  const [starterCard] = deck.splice(starterIndex, 1);

  return {
    status: 'playing',
    roundNumber: Number(options.roundNumber) || 1,
    stackDraw,
    players,
    drawPile: deck,
    discardPile: [starterCard],
    activeColor: starterCard.color === 'wild' ? 'red' : starterCard.color,
    currentTurnIndex: 0,
    direction: 1,
    pendingDraw: 0,
    turnPhase: 'normal',
    drawnCardId: null,
    unoVulnerablePlayerId: null,
    winnerId: null,
    lastRoundPoints: 0,
    lastAction: `Ronde ${Number(options.roundNumber) || 1} dimulai. Kartu awal: ${cardLabel(starterCard)}.`,
    actionSeq: 1,
  };
}

function getCurrentPlayer(state) {
  return state.players[state.currentTurnIndex];
}

function getTopCard(state) {
  return state.discardPile[state.discardPile.length - 1];
}

function finishRound(state, winner) {
  let points = 0;
  for (const player of state.players) {
    if (player.id === winner.id) continue;
    for (const card of player.hand) {
      points += cardPoints(card);
    }
  }
  winner.score += points;
  state.status = 'finished';
  state.winnerId = winner.id;
  state.lastRoundPoints = points;
  state.pendingDraw = 0;
  state.turnPhase = 'normal';
  state.drawnCardId = null;
  state.unoVulnerablePlayerId = null;
  state.lastAction = `${winner.name} memenangkan ronde ini (+${points} poin).`;
  state.actionSeq += 1;
}

function playCard(state, playerId, cardId, chosenColor) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Permainan sedang tidak berlangsung.' };
  }

  const player = getCurrentPlayer(state);
  if (!player || player.id !== playerId) {
    return { ok: false, error: 'Bukan giliran kamu sekarang.' };
  }

  if (state.turnPhase === 'drew_playable' && state.drawnCardId !== cardId) {
    return { ok: false, error: 'Kamu hanya bisa memainkan kartu yang baru diambil atau lewati giliran.' };
  }

  const cardIndex = player.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return { ok: false, error: 'Kartu tidak ditemukan di tangan kamu.' };
  }

  const card = player.hand[cardIndex];
  const topCard = getTopCard(state);
  if (!canPlayCard(card, topCard, state.activeColor, state.pendingDraw, state.stackDraw)) {
    return { ok: false, error: 'Kartu ini tidak cocok dengan kartu atas atau penalti aktif.' };
  }

  if (card.color === 'wild') {
    if (!COLORS.includes(chosenColor)) {
      return { ok: false, error: 'Pilih warna aktif untuk kartu Liar.' };
    }
  }

  // Previous UNO vulnerability expires as soon as the next play happens.
  state.unoVulnerablePlayerId = null;

  player.hand.splice(cardIndex, 1);
  state.discardPile.push(card);
  state.turnPhase = 'normal';
  state.drawnCardId = null;

  const nextColor = card.color === 'wild' ? chosenColor : card.color;
  state.activeColor = nextColor;

  if (player.hand.length === 0) {
    finishRound(state, player);
    return { ok: true, event: 'round_won', card, winnerId: player.id };
  }

  if (player.hand.length === 1) {
    if (!player.saidUno) {
      state.unoVulnerablePlayerId = player.id;
    }
  } else {
    player.saidUno = false;
  }

  const count = state.players.length;
  let steps = 1;
  let extraNote = '';

  if (card.value === 'skip') {
    steps = 2;
    const skipped = state.players[nextIndex(state.currentTurnIndex, state.direction, count, 1)];
    extraNote = ` ${skipped.name} dilewati.`;
  } else if (card.value === 'reverse') {
    state.direction *= -1;
    if (count === 2) {
      // Official 2-player rule: Reverse acts immediately like Skip.
      steps = 2;
      extraNote = ' Arah dibalik, giliran tetap di kamu.';
    } else {
      extraNote = state.direction === 1 ? ' Arah searah jarum jam.' : ' Arah berlawanan jarum jam.';
    }
  } else if (card.value === 'draw2') {
    if (state.stackDraw) {
      state.pendingDraw += 2;
      extraNote = ` Tumpukan penalti jadi +${state.pendingDraw}.`;
    } else {
      const targetIndex = nextIndex(state.currentTurnIndex, state.direction, count, 1);
      const target = state.players[targetIndex];
      const penaltyCards = drawFromPile(state, 2);
      target.hand.push(...penaltyCards);
      target.saidUno = false;
      steps = 2;
      extraNote = ` ${target.name} ambil ${penaltyCards.length} kartu dan dilewati.`;
    }
  } else if (card.value === 'wild4') {
    if (state.stackDraw) {
      state.pendingDraw += 4;
      extraNote = ` Warna ${COLOR_LABELS[nextColor]}, tumpukan penalti jadi +${state.pendingDraw}.`;
    } else {
      const targetIndex = nextIndex(state.currentTurnIndex, state.direction, count, 1);
      const target = state.players[targetIndex];
      const penaltyCards = drawFromPile(state, 4);
      target.hand.push(...penaltyCards);
      target.saidUno = false;
      steps = 2;
      extraNote = ` Warna ${COLOR_LABELS[nextColor]}. ${target.name} ambil ${penaltyCards.length} kartu dan dilewati.`;
    }
  } else if (card.value === 'wild') {
    extraNote = ` Warna aktif sekarang ${COLOR_LABELS[nextColor]}.`;
  }

  state.currentTurnIndex = nextIndex(state.currentTurnIndex, state.direction, count, steps);
  state.lastAction = `${player.name} memainkan ${cardLabel(card)}.${extraNote}`;
  state.actionSeq += 1;

  return { ok: true, event: 'card_played', card };
}

function drawCard(state, playerId) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Permainan sedang tidak berlangsung.' };
  }

  const player = getCurrentPlayer(state);
  if (!player || player.id !== playerId) {
    return { ok: false, error: 'Bukan giliran kamu sekarang.' };
  }

  if (state.turnPhase === 'drew_playable') {
    return { ok: false, error: 'Kamu sudah mengambil kartu. Mainkan kartu tersebut atau lewati giliran.' };
  }

  state.unoVulnerablePlayerId = null;

  if (state.pendingDraw > 0) {
    const amount = state.pendingDraw;
    const drawn = drawFromPile(state, amount);
    player.hand.push(...drawn);
    player.saidUno = false;
    state.pendingDraw = 0;
    state.currentTurnIndex = nextIndex(state.currentTurnIndex, state.direction, state.players.length, 1);
    state.lastAction = `${player.name} mengambil penalti ${drawn.length} kartu.`;
    state.actionSeq += 1;
    return { ok: true, event: 'penalty_drawn', count: drawn.length };
  }

  const drawn = drawFromPile(state, 1);
  if (drawn.length === 0) {
    state.currentTurnIndex = nextIndex(state.currentTurnIndex, state.direction, state.players.length, 1);
    state.lastAction = `Dek kosong. Giliran ${player.name} dilewati.`;
    state.actionSeq += 1;
    return { ok: true, event: 'turn_passed', count: 0 };
  }

  const card = drawn[0];
  player.hand.push(card);
  player.saidUno = false;

  const topCard = getTopCard(state);
  if (canPlayCard(card, topCard, state.activeColor, 0, state.stackDraw)) {
    state.turnPhase = 'drew_playable';
    state.drawnCardId = card.id;
    state.lastAction = `${player.name} mengambil 1 kartu yang bisa dimainkan.`;
    state.actionSeq += 1;
    return { ok: true, event: 'drew_playable', card };
  }

  state.currentTurnIndex = nextIndex(state.currentTurnIndex, state.direction, state.players.length, 1);
  state.lastAction = `${player.name} mengambil 1 kartu dari dek.`;
  state.actionSeq += 1;
  return { ok: true, event: 'card_drawn', count: 1 };
}

function passTurn(state, playerId) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Permainan sedang tidak berlangsung.' };
  }

  const player = getCurrentPlayer(state);
  if (!player || player.id !== playerId) {
    return { ok: false, error: 'Bukan giliran kamu sekarang.' };
  }

  if (state.turnPhase !== 'drew_playable') {
    return { ok: false, error: 'Kamu hanya bisa melewati giliran setelah mengambil kartu.' };
  }

  state.turnPhase = 'normal';
  state.drawnCardId = null;
  state.currentTurnIndex = nextIndex(state.currentTurnIndex, state.direction, state.players.length, 1);
  state.lastAction = `${player.name} menyimpan kartu dan melewati giliran.`;
  state.actionSeq += 1;
  return { ok: true, event: 'turn_passed' };
}

function callUno(state, playerId) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Permainan sedang tidak berlangsung.' };
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { ok: false, error: 'Pemain tidak ditemukan.' };
  }

  if (player.hand.length !== 1) {
    return { ok: false, error: 'SATU!! hanya bisa ditekan saat kartu tersisa tepat 1.' };
  }

  if (player.saidUno) {
    return { ok: false, error: 'Kamu sudah menekan SATU!!.' };
  }

  player.saidUno = true;
  if (state.unoVulnerablePlayerId === player.id) {
    state.unoVulnerablePlayerId = null;
  }
  state.lastAction = `${player.name} berhasil teriak SATU!!`;
  state.actionSeq += 1;
  return { ok: true, event: 'uno_called' };
}

function catchUno(state, catcherId) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Permainan sedang tidak berlangsung.' };
  }

  if (!state.unoVulnerablePlayerId) {
    return { ok: false, error: 'Tidak ada pemain yang bisa di-steal SATU!!.' };
  }

  if (state.unoVulnerablePlayerId === catcherId) {
    return { ok: false, error: 'Kamu tidak bisa steal SATU!! milik sendiri.' };
  }

  const catcher = state.players.find((p) => p.id === catcherId);
  const target = state.players.find((p) => p.id === state.unoVulnerablePlayerId);
  if (!catcher || !target) {
    return { ok: false, error: 'Pemain tidak valid.' };
  }

  const penalty = drawFromPile(state, 1);
  target.hand.push(...penalty);
  target.saidUno = false;
  state.unoVulnerablePlayerId = null;
  state.lastAction = `${catcher.name} steal SATU!! milik ${target.name} (+${penalty.length} kartu)!`;
  state.actionSeq += 1;
  return { ok: true, event: 'uno_caught', targetId: target.id };
}

function chooseBotMove(state, botId) {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return { action: 'draw' };

  const topCard = getTopCard(state);
  if (state.turnPhase === 'drew_playable' && state.drawnCardId) {
    const drawn = bot.hand.find((c) => c.id === state.drawnCardId);
    if (drawn && canPlayCard(drawn, topCard, state.activeColor, 0, state.stackDraw)) {
      return {
        action: 'play',
        cardId: drawn.id,
        chosenColor: drawn.color === 'wild' ? pickBestColorForBot(bot.hand) : null,
      };
    }
    return { action: 'pass' };
  }

  const playable = bot.hand.filter((c) =>
    canPlayCard(c, topCard, state.activeColor, state.pendingDraw, state.stackDraw)
  );
  if (playable.length === 0) {
    return { action: 'draw' };
  }

  // Prefer non-wild colored cards first to save Wild cards for later turns.
  const nonWild = playable.find((c) => c.color !== 'wild');
  const chosen = nonWild || playable[0];
  return {
    action: 'play',
    cardId: chosen.id,
    chosenColor: chosen.color === 'wild' ? pickBestColorForBot(bot.hand) : null,
  };
}

function pickBestColorForBot(hand) {
  const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
  for (const card of hand) {
    if (counts[card.color] !== undefined) counts[card.color] += 1;
  }
  let best = 'red';
  let max = -1;
  for (const color of COLORS) {
    if (counts[color] > max) {
      max = counts[color];
      best = color;
    }
  }
  return best;
}

function getPublicStateForPlayer(state, viewerId) {
  const viewer = state.players.find((p) => p.id === viewerId);
  const topCard = getTopCard(state);
  const currentPlayer = getCurrentPlayer(state);
  const isViewerTurn = Boolean(state.status === 'playing' && currentPlayer && currentPlayer.id === viewerId);

  const hand = viewer
    ? viewer.hand.map((card) => ({
      ...card,
      playable: isViewerTurn
        && (state.turnPhase !== 'drew_playable' || state.drawnCardId === card.id)
        && canPlayCard(card, topCard, state.activeColor, state.pendingDraw, state.stackDraw),
    }))
    : [];

  return {
    status: state.status,
    roundNumber: state.roundNumber,
    stackDraw: state.stackDraw,
    topCard,
    activeColor: state.activeColor,
    direction: state.direction,
    drawPileCount: state.drawPile.length,
    pendingDraw: state.pendingDraw,
    turnPhase: state.turnPhase,
    drawnCardId: isViewerTurn ? state.drawnCardId : null,
    currentTurnPlayerId: currentPlayer ? currentPlayer.id : null,
    unoVulnerablePlayerId: state.unoVulnerablePlayerId,
    winnerId: state.winnerId,
    lastRoundPoints: state.lastRoundPoints,
    lastAction: state.lastAction,
    actionSeq: state.actionSeq,
    myHand: hand,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      isBot: p.isBot,
      connected: p.connected,
      score: p.score,
      handCount: p.hand.length,
      saidUno: p.saidUno,
    })),
  };
}

module.exports = {
  COLORS,
  COLOR_LABELS,
  createDeck,
  shuffle,
  canPlayCard,
  startRound,
  playCard,
  drawCard,
  passTurn,
  callUno,
  catchUno,
  chooseBotMove,
  getPublicStateForPlayer,
  cardLabel,
};
