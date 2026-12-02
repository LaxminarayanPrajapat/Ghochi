export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; // 11=J, 12=Q, 13=K, 14=A

export interface Card {
  id: string; // e.g., "spades-14"
  suit: Suit;
  rank: Rank;
}

export type GamePhase =
  | 'lobby'
  | 'bidding'
  | 'playing'
  | 'trick_end'
  | 'round_end'
  | 'game_over';

export type SeatIndex = 0 | 1 | 2 | 3;

export interface PlayedCard {
  seatIndex: SeatIndex;
  card: Card;
}

export interface RoundPlayerSummary {
  seatIndex: SeatIndex;
  name: string;
  bid: number;
  tricksWon: number;
  roundScore: number;
  totalScore: number;
  status: 'exact' | 'over' | 'failed';
}

export interface RoundSummary {
  roundNumber: number;
  players: RoundPlayerSummary[];
}

export interface PlayerState {
  seatIndex: SeatIndex;
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  ready: boolean;
  hand: Card[];
  bid: number | null;
  tricksWon: number;
  totalScore: number;
}

export interface PublicPlayerState {
  seatIndex: SeatIndex;
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  ready: boolean;
  handCount: number;
  bid: number | null;
  tricksWon: number;
  totalScore: number;
}

export interface GameState {
  roomCode?: string;
  mode: 'solo' | 'online';
  phase: GamePhase;
  roundNumber: number;
  dealerIndex: SeatIndex;
  currentTurn: SeatIndex;
  players: [PlayerState, PlayerState, PlayerState, PlayerState];
  currentTrick: PlayedCard[];
  trickNumber: number; // 1..13
  lastCompletedTrick: {
    cards: PlayedCard[];
    winnerIndex: SeatIndex;
    trickNumber: number;
  } | null;
  playedCardsThisRound: Card[];
  roundHistory: RoundSummary[];
  winnerIndices: SeatIndex[];
  targetScore: number; // 360
}

export interface ClientGameView {
  roomCode?: string;
  mode: 'solo' | 'online';
  phase: GamePhase;
  roundNumber: number;
  dealerIndex: SeatIndex;
  currentTurn: SeatIndex;
  mySeatIndex: SeatIndex;
  myHand: Card[];
  legalCardIds: string[];
  players: [PublicPlayerState, PublicPlayerState, PublicPlayerState, PublicPlayerState];
  currentTrick: PlayedCard[];
  trickNumber: number;
  lastCompletedTrick: {
    cards: PlayedCard[];
    winnerIndex: SeatIndex;
    trickNumber: number;
  } | null;
  roundHistory: RoundSummary[];
  winnerIndices: SeatIndex[];
  targetScore: number;
  hostSeatIndex: SeatIndex;
}
