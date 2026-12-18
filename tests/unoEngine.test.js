const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createDeck,
  startRound,
  playCard,
  drawCard,
  passTurn,
  callUno,
  catchUno,
  getPublicStateForPlayer,
} = require('../src/unoEngine');

function makePlayers(count) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Pemain ${idx + 1}`,
    isHost: idx === 0,
    isBot: false,
    connected: true,
    score: 0,
  }));
}

test('standard UNO deck has exactly 108 unique cards', () => {
  const deck = createDeck();
  assert.equal(deck.length, 108);
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 108);

  const wilds = deck.filter((c) => c.value === 'wild');
  const wild4s = deck.filter((c) => c.value === 'wild4');
  assert.equal(wilds.length, 4);
  assert.equal(wild4s.length, 4);
});

test('startRound deals 7 cards per player and starts on a colored number card', () => {
  const state = startRound(makePlayers(3));
  assert.equal(state.players.length, 3);
  for (const p of state.players) {
    assert.equal(p.hand.length, 7);
  }
  const top = state.discardPile[state.discardPile.length - 1];
  assert.notEqual(top.color, 'wild');
  assert.equal(state.activeColor, top.color);
  assert.equal(state.drawPile.length, 108 - 21 - 1);
});

test('2-player Reverse acts like Skip and keeps turn on current player', () => {
  const state = startRound(makePlayers(2));
  state.discardPile = [{ id: 'top_1', color: 'red', value: '5' }];
  state.activeColor = 'red';
  state.players[0].hand = [
    { id: 'rev_1', color: 'red', value: 'reverse' },
    { id: 'num_1', color: 'blue', value: '2' },
  ];

  const res = playCard(state, 'p1', 'rev_1');
  assert.equal(res.ok, true);
  assert.equal(state.currentTurnIndex, 0);
  assert.equal(state.direction, -1);
});

test('3-player Reverse flips direction and advances to previous player', () => {
  const state = startRound(makePlayers(3));
  state.discardPile = [{ id: 'top_1', color: 'green', value: '3' }];
  state.activeColor = 'green';
  state.players[0].hand = [
    { id: 'rev_g', color: 'green', value: 'reverse' },
    { id: 'num_g', color: 'green', value: '7' },
  ];

  const res = playCard(state, 'p1', 'rev_g');
  assert.equal(res.ok, true);
  assert.equal(state.direction, -1);
  assert.equal(state.currentTurnIndex, 2);
});

test('Skip skips the next player', () => {
  const state = startRound(makePlayers(3));
  state.discardPile = [{ id: 'top_1', color: 'blue', value: '9' }];
  state.activeColor = 'blue';
  state.players[0].hand = [
    { id: 'skip_b', color: 'blue', value: 'skip' },
    { id: 'keep_b', color: 'blue', value: '1' },
  ];

  const res = playCard(state, 'p1', 'skip_b');
  assert.equal(res.ok, true);
  assert.equal(state.currentTurnIndex, 2);
});

test('Draw2 without stacking deals 2 cards to next player and skips them', () => {
  const state = startRound(makePlayers(3), { stackDraw: false });
  state.discardPile = [{ id: 'top_1', color: 'yellow', value: '4' }];
  state.activeColor = 'yellow';
  state.players[0].hand = [
    { id: 'd2_y', color: 'yellow', value: 'draw2' },
    { id: 'y1', color: 'yellow', value: '1' },
  ];
  const p2Before = state.players[1].hand.length;

  const res = playCard(state, 'p1', 'd2_y');
  assert.equal(res.ok, true);
  assert.equal(state.players[1].hand.length, p2Before + 2);
  assert.equal(state.currentTurnIndex, 2);
});

test('Draw2 with stacking accumulates pendingDraw and lets next player stack or draw', () => {
  const state = startRound(makePlayers(3), { stackDraw: true });
  state.discardPile = [{ id: 'top_1', color: 'red', value: '4' }];
  state.activeColor = 'red';
  state.players[0].hand = [
    { id: 'd2_r', color: 'red', value: 'draw2' },
    { id: 'r1', color: 'red', value: '1' },
  ];
  state.players[1].hand = [
    { id: 'd2_b', color: 'blue', value: 'draw2' },
    { id: 'b1', color: 'blue', value: '1' },
  ];

  assert.equal(playCard(state, 'p1', 'd2_r').ok, true);
  assert.equal(state.pendingDraw, 2);
  assert.equal(state.currentTurnIndex, 1);

  assert.equal(playCard(state, 'p2', 'd2_b').ok, true);
  assert.equal(state.pendingDraw, 4);
  assert.equal(state.currentTurnIndex, 2);

  const p3Before = state.players[2].hand.length;
  const drawRes = drawCard(state, 'p3');
  assert.equal(drawRes.ok, true);
  assert.equal(state.players[2].hand.length, p3Before + 4);
  assert.equal(state.pendingDraw, 0);
  assert.equal(state.currentTurnIndex, 0);
});

test('Wild requires valid chosenColor and changes activeColor', () => {
  const state = startRound(makePlayers(2));
  state.players[0].hand = [
    { id: 'w1', color: 'wild', value: 'wild' },
    { id: 'r2', color: 'red', value: '2' },
  ];

  assert.equal(playCard(state, 'p1', 'w1').ok, false);
  const res = playCard(state, 'p1', 'w1', 'green');
  assert.equal(res.ok, true);
  assert.equal(state.activeColor, 'green');
});

test('Drawing a playable card enters drew_playable phase and allows pass', () => {
  const state = startRound(makePlayers(2));
  state.discardPile = [{ id: 'top_1', color: 'red', value: '6' }];
  state.activeColor = 'red';
  state.drawPile.push({ id: 'drawn_red', color: 'red', value: '8' });

  const drawRes = drawCard(state, 'p1');
  assert.equal(drawRes.ok, true);
  assert.equal(drawRes.event, 'drew_playable');
  assert.equal(state.turnPhase, 'drew_playable');
  assert.equal(state.currentTurnIndex, 0);

  const passRes = passTurn(state, 'p1');
  assert.equal(passRes.ok, true);
  assert.equal(state.turnPhase, 'normal');
  assert.equal(state.currentTurnIndex, 1);
});

test('UNO can only be pressed at 1 card and opponent can steal UNO for +1 penalty', () => {
  const state = startRound(makePlayers(2));
  state.discardPile = [{ id: 'top_1', color: 'blue', value: '2' }];
  state.activeColor = 'blue';
  state.players[0].hand = [
    { id: 'b2', color: 'blue', value: '5' },
    { id: 'b9', color: 'blue', value: '9' },
  ];

  assert.equal(callUno(state, 'p1').ok, false);
  assert.equal(playCard(state, 'p1', 'b2').ok, true);
  assert.equal(state.unoVulnerablePlayerId, 'p1');

  const stealRes = catchUno(state, 'p2');
  assert.equal(stealRes.ok, true);
  assert.equal(state.players[0].hand.length, 2);
  assert.equal(state.unoVulnerablePlayerId, null);

  state.currentTurnIndex = 0;
  state.players[0].hand = [
    { id: 'b5', color: 'blue', value: '5' },
    { id: 'b8', color: 'blue', value: '8' },
  ];
  assert.equal(playCard(state, 'p1', 'b5').ok, true);
  assert.equal(state.unoVulnerablePlayerId, 'p1');
  assert.equal(callUno(state, 'p1').ok, true);
  assert.equal(state.unoVulnerablePlayerId, null);
  assert.equal(catchUno(state, 'p2').ok, false);
});

test('Playing last card finishes round and tallies opponent points', () => {
  const state = startRound(makePlayers(2));
  state.discardPile = [{ id: 'top_1', color: 'red', value: '3' }];
  state.activeColor = 'red';
  state.players[0].hand = [{ id: 'last_r', color: 'red', value: '7' }];
  state.players[1].hand = [
    { id: 'o1', color: 'blue', value: '9' },
    { id: 'o2', color: 'green', value: 'skip' },
    { id: 'o3', color: 'wild', value: 'wild4' },
  ];

  const res = playCard(state, 'p1', 'last_r');
  assert.equal(res.ok, true);
  assert.equal(state.status, 'finished');
  assert.equal(state.winnerId, 'p1');
  assert.equal(state.lastRoundPoints, 9 + 20 + 50);
  assert.equal(state.players[0].score, 79);
});

test('getPublicStateForPlayer hides opponent cards and draw pile', () => {
  const state = startRound(makePlayers(2));
  const view = getPublicStateForPlayer(state, 'p1');
  assert.equal(view.myHand.length, 7);
  assert.equal(view.players[1].hand, undefined);
  assert.equal(view.players[1].handCount, 7);
  assert.equal(view.drawPile, undefined);
});
