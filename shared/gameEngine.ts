import {
  Card,
  ClientGameView,
  GameState,
  PlayedCard,
  PlayerState,
  PublicPlayerState,
  Rank,
  RoundPlayerSummary,
  RoundSummary,
  SeatIndex,
  Suit,
} from './types.js';

export const SUITS: readonly Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'] as const;
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;

export const MIN_BID = 2;
export const MAX_BID = 13;
export const TARGET_SCORE = 360;
export const TRICKS_PER_ROUND = 13;

const SUIT_SORT_ORDER: Record<Suit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3,
};

export function nextSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 1) % 4) as SeatIndex;
}

export function formatRank(rank: Rank): string {
  switch (rank) {
    case 14:
      return 'A';
    case 13:
      return 'K';
    case 12:
      return 'Q';
    case 11:
      return 'J';
    default:
      return String(rank);
  }
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

export function shuffleDeck(cards: Card[], rng: () => number = Math.random): Card[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function sortHand(hand: Card[]): Card[] {
  return [...hand].sort((a, b) => {
    const suitDiff = SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
    if (suitDiff !== 0) return suitDiff;
    return b.rank - a.rank;
  });
}

/**
 * Returns the subset of cards in `hand` that are legal to play given `currentTrick`.
 * Enforces Ghochi Rules 2, 3, and 4 strictly.
 */
export function getLegalCards(hand: Card[], currentTrick: PlayedCard[]): Card[] {
  if (hand.length === 0) return [];
  if (currentTrick.length === 0) {
    return hand;
  }

  const ledSuit = currentTrick[0].card.suit;
  const suitCards = hand.filter((c) => c.suit === ledSuit);

  // Rule 2: if player holds the led suit, must beat highest card of led suit so far if able,
  // unless a Spade has already trumped a non-Spade trick.
  if (suitCards.length > 0) {
    const alreadyTrumped =
      ledSuit !== 'spades' && currentTrick.some((p) => p.card.suit === 'spades');
    if (alreadyTrumped) {
      return suitCards;
    }
    const highestLedRank = Math.max(
      ...currentTrick.filter((p) => p.card.suit === ledSuit).map((p) => p.card.rank),
    );
    const higherSuitCards = suitCards.filter((c) => c.rank > highestLedRank);
    return higherSuitCards.length > 0 ? higherSuitCards : suitCards;
  }

  // Rule 3 & 4: void in led suit -> must play Spade (and beat highest Spade played so far if able).
  if (ledSuit !== 'spades') {
    const spadeCards = hand.filter((c) => c.suit === 'spades');
    if (spadeCards.length > 0) {
      const spadesInTrick = currentTrick.filter((p) => p.card.suit === 'spades');
      if (spadesInTrick.length === 0) {
        return spadeCards;
      }
      const highestSpadeRank = Math.max(...spadesInTrick.map((p) => p.card.rank));
      const higherSpades = spadeCards.filter((c) => c.rank > highestSpadeRank);
      return higherSpades.length > 0 ? higherSpades : spadeCards;
    }
  }

  // Void in both led suit and Spades: any card may be discarded.
  return hand;
}

/**
 * Returns the currently winning PlayedCard in an in-progress or completed trick.
 */
export function getCurrentWinningPlay(trick: PlayedCard[]): PlayedCard | null {
  if (trick.length === 0) return null;

  const spadesPlayed = trick.filter((p) => p.card.suit === 'spades');
  if (spadesPlayed.length > 0) {
    return spadesPlayed.reduce((best, curr) =>
      curr.card.rank > best.card.rank ? curr : best,
    );
  }

  const ledSuit = trick[0].card.suit;
  const ledPlayed = trick.filter((p) => p.card.suit === ledSuit);
  return ledPlayed.reduce((best, curr) =>
    curr.card.rank > best.card.rank ? curr : best,
  );
}

export function determineTrickWinner(trick: PlayedCard[]): SeatIndex {
  if (trick.length !== 4) {
    throw new Error(`Cannot determine trick winner with ${trick.length} cards`);
  }
  const winningPlay = getCurrentWinningPlay(trick);
  if (!winningPlay) {
    throw new Error('Trick is empty');
  }
  return winningPlay.seatIndex;
}

/**
 * Rule 5 scoring:
 * - Exact target: bid * 10
 * - Exceeded target: bid * 10 + (tricksWon - bid)
 * - Missed target: bid * -10
 */
export function calculateRoundScore(
  bid: number,
  tricksWon: number,
): { roundScore: number; status: 'exact' | 'over' | 'failed' } {
  if (tricksWon === bid) {
    return { roundScore: bid * 10, status: 'exact' };
  }
  if (tricksWon > bid) {
    return { roundScore: bid * 10 + (tricksWon - bid), status: 'over' };
  }
  return { roundScore: bid * -10, status: 'failed' };
}

export function createInitialGameState(params: {
  mode: 'solo' | 'online';
  roomCode?: string;
  players: Array<{ id: string; name: string; isBot: boolean; connected?: boolean }>;
  targetScore?: number;
}): GameState {
  if (params.players.length !== 4) {
    throw new Error('Ghochi strictly requires 4 players.');
  }

  const playerStates = [0, 1, 2, 3].map((index) => {
    const p = params.players[index];
    return {
      seatIndex: index as SeatIndex,
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      connected: p.connected ?? true,
      ready: p.isBot,
      hand: [],
      bid: null,
      tricksWon: 0,
      totalScore: 0,
    };
  }) as unknown as [PlayerState, PlayerState, PlayerState, PlayerState];

  return {
    roomCode: params.roomCode,
    mode: params.mode,
    phase: 'lobby',
    roundNumber: 0,
    dealerIndex: 3, // So Round 1 first player ((dealer + 1) % 4) is Seat 0
    currentTurn: 0,
    players: playerStates,
    currentTrick: [],
    trickNumber: 1,
    lastCompletedTrick: null,
    playedCardsThisRound: [],
    roundHistory: [],
    winnerIndices: [],
    targetScore: params.targetScore ?? TARGET_SCORE,
  };
}

export function startNewRound(state: GameState, rng: () => number = Math.random): GameState {
  const nextRoundNumber = state.roundNumber + 1;
  const dealerIndex = nextRoundNumber === 1 ? 3 : nextSeat(state.dealerIndex);
  const firstPlayer = nextSeat(dealerIndex);

  const shuffled = shuffleDeck(createDeck(), rng);
  const updatedPlayers = state.players.map((p, idx) => ({
    ...p,
    hand: sortHand(shuffled.slice(idx * 13, (idx + 1) * 13)),
    bid: null,
    tricksWon: 0,
  })) as [PlayerState, PlayerState, PlayerState, PlayerState];

  return {
    ...state,
    phase: 'bidding',
    roundNumber: nextRoundNumber,
    dealerIndex,
    currentTurn: firstPlayer,
    players: updatedPlayers,
    currentTrick: [],
    trickNumber: 1,
    lastCompletedTrick: null,
    playedCardsThisRound: [],
  };
}

export function placeBid(state: GameState, seatIndex: SeatIndex, bid: number): GameState {
  if (state.phase !== 'bidding') {
    throw new Error('Cannot place bid outside bidding phase');
  }
  if (state.currentTurn !== seatIndex) {
    throw new Error(`Not seat ${seatIndex}'s turn to bid`);
  }
  if (!Number.isInteger(bid) || bid < MIN_BID || bid > MAX_BID) {
    throw new Error(`Bid must be an integer between ${MIN_BID} and ${MAX_BID}`);
  }

  const updatedPlayers = state.players.map((p) =>
    p.seatIndex === seatIndex ? { ...p, bid } : p,
  ) as [PlayerState, PlayerState, PlayerState, PlayerState];

  const allBid = updatedPlayers.every((p) => p.bid !== null);
  const firstLeader = nextSeat(state.dealerIndex);

  return {
    ...state,
    players: updatedPlayers,
    phase: allBid ? 'playing' : 'bidding',
    currentTurn: allBid ? firstLeader : nextSeat(seatIndex),
  };
}

export function playCard(state: GameState, seatIndex: SeatIndex, cardId: string): GameState {
  if (state.phase !== 'playing') {
    throw new Error('Cannot play card outside playing phase');
  }
  if (state.currentTurn !== seatIndex) {
    throw new Error(`Not seat ${seatIndex}'s turn to play`);
  }

  const player = state.players[seatIndex];
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) {
    throw new Error(`Card ${cardId} is not in seat ${seatIndex}'s hand`);
  }

  const legalCards = getLegalCards(player.hand, state.currentTrick);
  if (!legalCards.some((c) => c.id === cardId)) {
    throw new Error(`Card ${cardId} is not a legal play under Ghochi rules`);
  }

  const nextHand = player.hand.filter((c) => c.id !== cardId);
  const updatedPlayers = state.players.map((p) =>
    p.seatIndex === seatIndex ? { ...p, hand: nextHand } : p,
  ) as [PlayerState, PlayerState, PlayerState, PlayerState];

  const nextTrick: PlayedCard[] = [...state.currentTrick, { seatIndex, card }];
  const playedCardsThisRound = [...state.playedCardsThisRound, card];

  if (nextTrick.length < 4) {
    return {
      ...state,
      players: updatedPlayers,
      currentTrick: nextTrick,
      playedCardsThisRound,
      currentTurn: nextSeat(seatIndex),
    };
  }

  // Trick complete (4 cards played): enter 'trick_end' briefly so UI can highlight winner
  const winnerIndex = determineTrickWinner(nextTrick);
  const playersWithTrick = updatedPlayers.map((p) =>
    p.seatIndex === winnerIndex ? { ...p, tricksWon: p.tricksWon + 1 } : p,
  ) as [PlayerState, PlayerState, PlayerState, PlayerState];

  return {
    ...state,
    phase: 'trick_end',
    players: playersWithTrick,
    currentTrick: nextTrick,
    playedCardsThisRound,
    lastCompletedTrick: {
      cards: nextTrick,
      winnerIndex,
      trickNumber: state.trickNumber,
    },
    currentTurn: winnerIndex,
  };
}

/**
 * Transitions from 'trick_end' to the next trick (or 'round_end' / 'game_over' after trick 13).
 */
export function advanceAfterTrick(state: GameState): GameState {
  if (state.phase !== 'trick_end' || !state.lastCompletedTrick) {
    throw new Error('Cannot advance trick when phase is not trick_end');
  }

  const winnerIndex = state.lastCompletedTrick.winnerIndex;

  if (state.trickNumber < TRICKS_PER_ROUND) {
    return {
      ...state,
      phase: 'playing',
      currentTrick: [],
      trickNumber: state.trickNumber + 1,
      currentTurn: winnerIndex,
    };
  }

  // End of 13th trick: score the round (Rule 5) and check 360 win condition (Rule 6)
  return finalizeRound({
    ...state,
    currentTrick: [],
  });
}

export function finalizeRound(state: GameState): GameState {
  const summaries: RoundPlayerSummary[] = [];
  const updatedPlayers = state.players.map((p) => {
    const bid = p.bid ?? MIN_BID;
    const { roundScore, status } = calculateRoundScore(bid, p.tricksWon);
    const totalScore = p.totalScore + roundScore;
    summaries.push({
      seatIndex: p.seatIndex,
      name: p.name,
      bid,
      tricksWon: p.tricksWon,
      roundScore,
      totalScore,
      status,
    });
    return {
      ...p,
      totalScore,
    };
  }) as [PlayerState, PlayerState, PlayerState, PlayerState];

  const roundSummary: RoundSummary = {
    roundNumber: state.roundNumber,
    players: summaries,
  };

  const qualified = updatedPlayers.filter((p) => p.totalScore >= state.targetScore);
  let winnerIndices: SeatIndex[] = [];
  let nextPhase: GameState['phase'] = 'round_end';

  if (qualified.length > 0) {
    const maxScore = Math.max(...qualified.map((p) => p.totalScore));
    const topPlayers = qualified.filter((p) => p.totalScore === maxScore);
    if (topPlayers.length === 1) {
      winnerIndices = [topPlayers[0].seatIndex];
      nextPhase = 'game_over';
    } else {
      // Exact tie at the top >= 360: play another tie-breaker round unless user prefers shared win;
      // keeping round_end lets the tie break cleanly!
      winnerIndices = [];
      nextPhase = 'round_end';
    }
  }

  return {
    ...state,
    phase: nextPhase,
    players: updatedPlayers,
    roundHistory: [...state.roundHistory, roundSummary],
    winnerIndices,
  };
}

export function toClientGameView(
  state: GameState,
  mySeatIndex: SeatIndex,
  hostSeatIndex: SeatIndex = 0,
): ClientGameView {
  const me = state.players[mySeatIndex];
  const legalCards =
    state.phase === 'playing' && state.currentTurn === mySeatIndex
      ? getLegalCards(me.hand, state.currentTrick)
      : [];

  const publicPlayers = state.players.map(
    (p): PublicPlayerState => ({
      seatIndex: p.seatIndex,
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      connected: p.connected,
      ready: p.ready,
      handCount: p.hand.length,
      bid: p.bid,
      tricksWon: p.tricksWon,
      totalScore: p.totalScore,
    }),
  ) as [PublicPlayerState, PublicPlayerState, PublicPlayerState, PublicPlayerState];

  return {
    roomCode: state.roomCode,
    mode: state.mode,
    phase: state.phase,
    roundNumber: state.roundNumber,
    dealerIndex: state.dealerIndex,
    currentTurn: state.currentTurn,
    mySeatIndex,
    myHand: me.hand,
    legalCardIds: legalCards.map((c) => c.id),
    players: publicPlayers,
    currentTrick: state.currentTrick,
    trickNumber: state.trickNumber,
    lastCompletedTrick: state.lastCompletedTrick,
    roundHistory: state.roundHistory,
    winnerIndices: state.winnerIndices,
    targetScore: state.targetScore,
    hostSeatIndex,
  };
}

export function resetForRematch(state: GameState, rng: () => number = Math.random): GameState {
  const resetPlayers = state.players.map((p) => ({
    ...p,
    hand: [],
    bid: null,
    tricksWon: 0,
    totalScore: 0,
  })) as unknown as [PlayerState, PlayerState, PlayerState, PlayerState];

  return startNewRound(
    {
      ...state,
      roundNumber: 0,
      dealerIndex: 3,
      roundHistory: [],
      winnerIndices: [],
      players: resetPlayers,
    },
    rng,
  );
}
