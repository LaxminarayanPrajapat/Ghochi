import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceAfterTrick,
  calculateRoundScore,
  createDeck,
  createInitialGameState,
  determineTrickWinner,
  finalizeRound,
  getLegalCards,
  placeBid,
  playCard,
  startNewRound,
} from '../shared/gameEngine.js';
import { Card, PlayedCard } from '../shared/types.js';

const c = (suit: Card['suit'], rank: Card['rank']): Card => ({
  id: `${suit}-${rank}`,
  suit,
  rank,
});

test('createDeck produces 52 unique standard cards', () => {
  const deck = createDeck();
  assert.equal(deck.length, 52);
  const ids = new Set(deck.map((card) => card.id));
  assert.equal(ids.size, 52);
});

test('startNewRound deals 13 unique cards to each of 4 players', () => {
  const base = createInitialGameState({
    mode: 'solo',
    players: [
      { id: '0', name: 'P1', isBot: false },
      { id: '1', name: 'P2', isBot: true },
      { id: '2', name: 'P3', isBot: true },
      { id: '3', name: 'P4', isBot: true },
    ],
  });

  const round1 = startNewRound(base);
  assert.equal(round1.phase, 'bidding');
  assert.equal(round1.roundNumber, 1);

  const allIds = new Set<string>();
  for (const p of round1.players) {
    assert.equal(p.hand.length, 13);
    for (const card of p.hand) {
      allIds.add(card.id);
    }
  }
  assert.equal(allIds.size, 52);
});

test('Rule 1: Bid validation enforces 2..13 and transitions to playing after 4 bids', () => {
  let state = createInitialGameState({
    mode: 'solo',
    players: [
      { id: '0', name: 'P1', isBot: false },
      { id: '1', name: 'P2', isBot: true },
      { id: '2', name: 'P3', isBot: true },
      { id: '3', name: 'P4', isBot: true },
    ],
  });
  state = startNewRound(state);

  assert.throws(() => placeBid(state, state.currentTurn, 1), /between 2 and 13/);
  assert.throws(() => placeBid(state, state.currentTurn, 14), /between 2 and 13/);

  state = placeBid(state, 0, 2);
  state = placeBid(state, 1, 4);
  state = placeBid(state, 2, 5);
  state = placeBid(state, 3, 13);

  assert.equal(state.phase, 'playing');
  assert.equal(state.currentTurn, 0);
});

test('Rule 2: Must play higher card of led suit if available, else any lower card of led suit', () => {
  const hand = [c('hearts', 4), c('hearts', 9), c('hearts', 12), c('spades', 14)];
  const trick: PlayedCard[] = [{ seatIndex: 0, card: c('hearts', 6) }];

  const legal = getLegalCards(hand, trick);
  assert.deepEqual(
    legal.map((x) => x.id),
    ['hearts-9', 'hearts-12'],
  );

  // If highest played heart is King (13), player with 4, 9, Q has no higher heart -> any heart is legal
  const trickWithKing: PlayedCard[] = [
    { seatIndex: 0, card: c('hearts', 6) },
    { seatIndex: 1, card: c('hearts', 13) },
  ];
  const legalLower = getLegalCards(hand, trickWithKing);
  assert.deepEqual(
    legalLower.map((x) => x.id),
    ['hearts-4', 'hearts-9', 'hearts-12'],
  );
});

test('Rule 2 (trumped): Once a Spade trumps a non-Spade trick, any card of led suit is legal', () => {
  const hand = [c('hearts', 3), c('hearts', 10), c('clubs', 14)];
  const trick: PlayedCard[] = [
    { seatIndex: 0, card: c('hearts', 6) },
    { seatIndex: 1, card: c('spades', 5) },
  ];

  const legal = getLegalCards(hand, trick);
  assert.deepEqual(
    legal.map((x) => x.id),
    ['hearts-3', 'hearts-10'],
  );
});

test('Rule 3: Void in led suit forces playing a Spade if available', () => {
  const hand = [c('diamonds', 14), c('clubs', 13), c('spades', 3), c('spades', 8)];
  const trick: PlayedCard[] = [{ seatIndex: 0, card: c('hearts', 6) }];

  const legal = getLegalCards(hand, trick);
  assert.deepEqual(
    legal.map((x) => x.id),
    ['spades-3', 'spades-8'],
  );
});

test('Rule 4: Void in led suit when Spade already played forces higher Spade if available, else pass with any card', () => {
  const hand = [c('diamonds', 14), c('spades', 4), c('spades', 10), c('spades', 12)];
  const trick: PlayedCard[] = [
    { seatIndex: 0, card: c('hearts', 6) },
    { seatIndex: 1, card: c('spades', 7) },
  ];

  const legalHigher = getLegalCards(hand, trick);
  assert.deepEqual(
    legalHigher.map((x) => x.id),
    ['spades-10', 'spades-12'],
  );

  // When Ace of spades already played, player has no higher spade -> can pass with any card in hand
  const trickAceSpade: PlayedCard[] = [
    { seatIndex: 0, card: c('hearts', 6) },
    { seatIndex: 1, card: c('spades', 14) },
  ];
  const legalPass = getLegalCards(hand, trickAceSpade);
  assert.deepEqual(
    legalPass.map((x) => x.id),
    ['diamonds-14', 'spades-4', 'spades-10', 'spades-12'],
  );
});

test('Void in both led suit and Spades allows playing any card', () => {
  const hand = [c('diamonds', 2), c('clubs', 14)];
  const trick: PlayedCard[] = [{ seatIndex: 0, card: c('hearts', 6) }];

  const legal = getLegalCards(hand, trick);
  assert.equal(legal.length, 2);
});

test('determineTrickWinner gives trick to highest Spade if played, else highest of led suit', () => {
  const trickNoSpade: PlayedCard[] = [
    { seatIndex: 0, card: c('hearts', 6) },
    { seatIndex: 1, card: c('hearts', 14) },
    { seatIndex: 2, card: c('diamonds', 14) },
    { seatIndex: 3, card: c('hearts', 10) },
  ];
  assert.equal(determineTrickWinner(trickNoSpade), 1);

  const trickWithSpade: PlayedCard[] = [
    { seatIndex: 0, card: c('hearts', 14) },
    { seatIndex: 1, card: c('spades', 2) },
    { seatIndex: 2, card: c('spades', 9) },
    { seatIndex: 3, card: c('hearts', 13) },
  ];
  assert.equal(determineTrickWinner(trickWithSpade), 2);
});

test('Rule 5: Scoring handles exact, over, and failed bids accurately', () => {
  assert.deepEqual(calculateRoundScore(5, 5), { roundScore: 50, status: 'exact' });
  assert.deepEqual(calculateRoundScore(4, 6), { roundScore: 42, status: 'over' });
  assert.deepEqual(calculateRoundScore(5, 3), { roundScore: -50, status: 'failed' });
});

test('Rule 6: Game ends when a player reaches >= 360', () => {
  let state = createInitialGameState({
    mode: 'solo',
    players: [
      { id: '0', name: 'P1', isBot: false },
      { id: '1', name: 'P2', isBot: true },
      { id: '2', name: 'P3', isBot: true },
      { id: '3', name: 'P4', isBot: true },
    ],
  });
  state = {
    ...state,
    roundNumber: 5,
    players: [
      { ...state.players[0], bid: 5, tricksWon: 5, totalScore: 310 },
      { ...state.players[1], bid: 3, tricksWon: 3, totalScore: 280 },
      { ...state.players[2], bid: 3, tricksWon: 2, totalScore: 150 },
      { ...state.players[3], bid: 2, tricksWon: 3, totalScore: 200 },
    ],
  };

  const finished = finalizeRound(state);
  assert.equal(finished.phase, 'game_over');
  assert.deepEqual(finished.winnerIndices, [0]);
  assert.equal(finished.players[0].totalScore, 360);
});

test('Full 13-trick round simulation completes cleanly', () => {
  let state = createInitialGameState({
    mode: 'solo',
    players: [
      { id: '0', name: 'P1', isBot: true },
      { id: '1', name: 'P2', isBot: true },
      { id: '2', name: 'P3', isBot: true },
      { id: '3', name: 'P4', isBot: true },
    ],
  });
  state = startNewRound(state);

  for (let i = 0; i < 4; i++) {
    state = placeBid(state, state.currentTurn, 3);
  }

  for (let trick = 1; trick <= 13; trick++) {
    for (let turn = 0; turn < 4; turn++) {
      const seat = state.currentTurn;
      const legal = getLegalCards(state.players[seat].hand, state.currentTrick);
      state = playCard(state, seat, legal[0].id);
    }
    assert.equal(state.phase, 'trick_end');
    state = advanceAfterTrick(state);
  }

  assert.ok(state.phase === 'round_end' || state.phase === 'game_over');
  const totalTricks = state.players.reduce((s, p) => s + p.tricksWon, 0);
  assert.equal(totalTricks, 13);
});
