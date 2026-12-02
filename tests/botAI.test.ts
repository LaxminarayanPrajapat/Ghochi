import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBotBid, chooseBotCard } from '../shared/botAI.js';
import {
  advanceAfterTrick,
  createInitialGameState,
  getLegalCards,
  MAX_BID,
  MIN_BID,
  placeBid,
  playCard,
  startNewRound,
} from '../shared/gameEngine.js';

test('Bot bids are always within 2..13', () => {
  const state = startNewRound(
    createInitialGameState({
      mode: 'solo',
      players: [
        { id: '0', name: 'B1', isBot: true },
        { id: '1', name: 'B2', isBot: true },
        { id: '2', name: 'B3', isBot: true },
        { id: '3', name: 'B4', isBot: true },
      ],
    }),
  );

  for (const p of state.players) {
    const bid = chooseBotBid(p.hand);
    assert.ok(bid >= MIN_BID && bid <= MAX_BID, `Bid ${bid} out of range`);
  }
});

test('Four bots play an entire game to 360 cleanly using legal moves only', () => {
  let state = createInitialGameState({
    mode: 'solo',
    players: [
      { id: '0', name: 'B1', isBot: true },
      { id: '1', name: 'B2', isBot: true },
      { id: '2', name: 'B3', isBot: true },
      { id: '3', name: 'B4', isBot: true },
    ],
  });

  let safetyRounds = 0;
  while (state.phase !== 'game_over' && safetyRounds < 30) {
    safetyRounds++;
    state = startNewRound(state);
    while (state.phase === 'bidding') {
      const seat = state.currentTurn;
      const bid = chooseBotBid(
        state.players[seat].hand,
        state.players.map((p) => p.bid),
      );
      state = placeBid(state, seat, bid);
    }
    while (state.phase === 'playing' || state.phase === 'trick_end') {
      if (state.phase === 'trick_end') {
        state = advanceAfterTrick(state);
        continue;
      }
      const seat = state.currentTurn;
      const legal = getLegalCards(state.players[seat].hand, state.currentTrick);
      const chosen = chooseBotCard(state, seat);
      assert.ok(
        legal.some((c) => c.id === chosen.id),
        `Bot chose illegal card ${chosen.id}`,
      );
      state = playCard(state, seat, chosen.id);
    }
  }

  assert.equal(state.phase, 'game_over');
  assert.ok(state.winnerIndices.length === 1);
  assert.ok(state.players[state.winnerIndices[0]].totalScore >= 360);
});
