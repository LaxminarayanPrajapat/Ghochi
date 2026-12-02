import crypto from 'node:crypto';
import {
  advanceAfterTrick,
  createInitialGameState,
  placeBid,
  playCard,
  startNewRound,
  toClientGameView,
} from '../shared/gameEngine.js';
import { chooseBotBid, chooseBotCard } from '../shared/botAI.js';
import { ClientGameView, GameState, PlayerState, SeatIndex } from '../shared/types.js';

export interface ChatMessage {
  id: string;
  seatIndex: SeatIndex;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface RoomRecord {
  roomCode: string;
  hostSeatIndex: SeatIndex;
  seatTokens: [string | null, string | null, string | null, string | null];
  seatSockets: [string | null, string | null, string | null, string | null];
  state: GameState;
  botTimer: ReturnType<typeof setTimeout> | null;
  trickTimer: ReturnType<typeof setTimeout> | null;
  chatHistory: ChatMessage[];
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_NAMES = ['Viper', 'Nova', 'Cipher', 'Apex'];

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export class RoomManager {
  private rooms = new Map<string, RoomRecord>();
  private socketToSeat = new Map<string, { roomCode: string; seatIndex: SeatIndex }>();
  private onBroadcast: (room: RoomRecord) => void;
  private onChat: (roomCode: string, message: ChatMessage) => void;

  constructor(
    onBroadcast: (room: RoomRecord) => void,
    onChat: (roomCode: string, message: ChatMessage) => void,
  ) {
    this.onBroadcast = onBroadcast;
    this.onChat = onChat;
  }

  private clearTimers(room: RoomRecord) {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (room.trickTimer) {
      clearTimeout(room.trickTimer);
      room.trickTimer = null;
    }
  }

  public getRoom(roomCode: string): RoomRecord | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  public getSocketBinding(socketId: string) {
    return this.socketToSeat.get(socketId);
  }

  public getClientViews(room: RoomRecord): Array<{ socketId: string; view: ClientGameView }> {
    const out: Array<{ socketId: string; view: ClientGameView }> = [];
    for (let i = 0; i < 4; i++) {
      const sock = room.seatSockets[i];
      if (sock) {
        out.push({
          socketId: sock,
          view: toClientGameView(room.state, i as SeatIndex, room.hostSeatIndex),
        });
      }
    }
    return out;
  }

  public createRoom(
    playerName: string,
    socketId: string,
  ): { roomCode: string; seatIndex: SeatIndex; token: string; view: ClientGameView } {
    // Clean up any previous socket binding
    this.leaveBySocket(socketId);

    let roomCode = generateRoomCode();
    while (this.rooms.has(roomCode)) {
      roomCode = generateRoomCode();
    }

    const token = crypto.randomBytes(16).toString('hex');
    const cleanName = playerName.trim().slice(0, 18) || 'Player 1';

    const state = createInitialGameState({
      mode: 'online',
      roomCode,
      players: [
        { id: token, name: cleanName, isBot: false, connected: true },
        { id: 'empty-1', name: 'Open Seat', isBot: false, connected: false },
        { id: 'empty-2', name: 'Open Seat', isBot: false, connected: false },
        { id: 'empty-3', name: 'Open Seat', isBot: false, connected: false },
      ],
    });
    state.players[0].ready = true;

    const room: RoomRecord = {
      roomCode,
      hostSeatIndex: 0,
      seatTokens: [token, null, null, null],
      seatSockets: [socketId, null, null, null],
      state,
      botTimer: null,
      trickTimer: null,
      chatHistory: [],
    };

    this.rooms.set(roomCode, room);
    this.socketToSeat.set(socketId, { roomCode, seatIndex: 0 });

    return {
      roomCode,
      seatIndex: 0,
      token,
      view: toClientGameView(room.state, 0, room.hostSeatIndex),
    };
  }

  public joinRoom(
    rawCode: string,
    playerName: string,
    socketId: string,
    existingToken?: string,
  ): { roomCode: string; seatIndex: SeatIndex; token: string; view: ClientGameView; chatHistory: ChatMessage[] } {
    const roomCode = rawCode.trim().toUpperCase();
    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new Error(`Room "${roomCode}" not found. Check the code and try again.`);
    }

    this.leaveBySocket(socketId);

    // 1. Check reconnection via token
    if (existingToken) {
      const seatIdx = room.seatTokens.findIndex((t) => t === existingToken);
      if (seatIdx !== -1) {
        const seat = seatIdx as SeatIndex;
        room.seatSockets[seat] = socketId;
        room.state.players[seat].connected = true;
        this.socketToSeat.set(socketId, { roomCode, seatIndex: seat });
        this.onBroadcast(room);
        return {
          roomCode,
          seatIndex: seat,
          token: existingToken,
          view: toClientGameView(room.state, seat, room.hostSeatIndex),
          chatHistory: room.chatHistory,
        };
      }
    }

    // 2. Join an open seat in lobby
    if (room.state.phase !== 'lobby') {
      throw new Error('This match has already started.');
    }

    const openSeatIndex = room.seatTokens.findIndex((t) => t === null);
    if (openSeatIndex === -1) {
      throw new Error('This 4-player table is already full.');
    }

    const seat = openSeatIndex as SeatIndex;
    const token = crypto.randomBytes(16).toString('hex');
    const cleanName = playerName.trim().slice(0, 18) || `Player ${seat + 1}`;

    room.seatTokens[seat] = token;
    room.seatSockets[seat] = socketId;
    room.state.players[seat] = {
      ...room.state.players[seat],
      id: token,
      name: cleanName,
      isBot: false,
      connected: true,
      ready: false,
    };

    this.socketToSeat.set(socketId, { roomCode, seatIndex: seat });
    this.onBroadcast(room);

    return {
      roomCode,
      seatIndex: seat,
      token,
      view: toClientGameView(room.state, seat, room.hostSeatIndex),
      chatHistory: room.chatHistory,
    };
  }

  public toggleReady(socketId: string) {
    const binding = this.socketToSeat.get(socketId);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || room.state.phase !== 'lobby') return;

    const p = room.state.players[binding.seatIndex];
    p.ready = !p.ready;
    this.onBroadcast(room);
  }

  public startGame(socketId: string, fillEmptyWithBots: boolean) {
    const binding = this.socketToSeat.get(socketId);
    if (!binding) throw new Error('Not in a room');
    const room = this.rooms.get(binding.roomCode);
    if (!room) throw new Error('Room not found');
    if (binding.seatIndex !== room.hostSeatIndex) {
      throw new Error('Only the table host can start the game.');
    }
    if (room.state.phase !== 'lobby') {
      throw new Error('Game already started.');
    }

    const occupiedCount = room.seatTokens.filter((t) => t !== null).length;
    if (!fillEmptyWithBots && occupiedCount < 4) {
      throw new Error('Waiting for all 4 human players, or choose "Fill Empty Seats with Bots".');
    }

    if (!fillEmptyWithBots) {
      const allReady = room.state.players.every((p, idx) => idx === room.hostSeatIndex || p.ready);
      if (!allReady) {
        throw new Error('All seated players must mark Ready before starting.');
      }
    }

    // Fill open seats with bots if requested
    let botIdx = 0;
    const updatedPlayers = room.state.players.map((p, idx) => {
      if (room.seatTokens[idx] === null) {
        const botName = `${BOT_NAMES[botIdx++ % BOT_NAMES.length]} (Bot)`;
        return {
          ...p,
          id: `bot-${idx}`,
          name: botName,
          isBot: true,
          connected: true,
          ready: true,
        };
      }
      return p;
    }) as [PlayerState, PlayerState, PlayerState, PlayerState];

    room.state = startNewRound({
      ...room.state,
      players: updatedPlayers,
    });

    this.onBroadcast(room);
    this.scheduleAutomationIfNeeded(room);
  }

  public handleBid(socketId: string, bid: number) {
    const binding = this.socketToSeat.get(socketId);
    if (!binding) throw new Error('Not in a room');
    const room = this.rooms.get(binding.roomCode);
    if (!room) throw new Error('Room not found');

    room.state = placeBid(room.state, binding.seatIndex, bid);
    this.onBroadcast(room);
    this.scheduleAutomationIfNeeded(room);
  }

  public handlePlayCard(socketId: string, cardId: string) {
    const binding = this.socketToSeat.get(socketId);
    if (!binding) throw new Error('Not in a room');
    const room = this.rooms.get(binding.roomCode);
    if (!room) throw new Error('Room not found');

    room.state = playCard(room.state, binding.seatIndex, cardId);
    this.onBroadcast(room);
    this.scheduleAutomationIfNeeded(room);
  }

  public handleNextRound(socketId: string) {
    const binding = this.socketToSeat.get(socketId);
    if (!binding) throw new Error('Not in a room');
    const room = this.rooms.get(binding.roomCode);
    if (!room) throw new Error('Room not found');
    if (binding.seatIndex !== room.hostSeatIndex) {
      throw new Error('Only the host can start the next round.');
    }

    if (room.state.phase === 'round_end') {
      room.state = startNewRound(room.state);
      this.onBroadcast(room);
      this.scheduleAutomationIfNeeded(room);
    } else if (room.state.phase === 'game_over') {
      const resetPlayers = room.state.players.map((p) => ({
        ...p,
        hand: [],
        bid: null,
        tricksWon: 0,
        totalScore: 0,
      })) as [PlayerState, PlayerState, PlayerState, PlayerState];
      room.state = startNewRound({
        ...room.state,
        roundNumber: 0,
        dealerIndex: 3,
        roundHistory: [],
        winnerIndices: [],
        players: resetPlayers,
      });
      this.onBroadcast(room);
      this.scheduleAutomationIfNeeded(room);
    }
  }

  public handleChat(socketId: string, text: string) {
    const binding = this.socketToSeat.get(socketId);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    const clean = text.trim().slice(0, 120);
    if (!clean) return;

    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      seatIndex: binding.seatIndex,
      senderName: room.state.players[binding.seatIndex].name,
      text: clean,
      timestamp: Date.now(),
    };
    room.chatHistory = [...room.chatHistory.slice(-29), msg];
    this.onChat(room.roomCode, msg);
  }

  public leaveBySocket(socketId: string, explicitLeave = false) {
    const binding = this.socketToSeat.get(socketId);
    if (!binding) return;
    this.socketToSeat.delete(socketId);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    const seat = binding.seatIndex;
    room.seatSockets[seat] = null;

    if (room.state.phase === 'lobby' || explicitLeave) {
      if (room.state.phase === 'lobby') {
        room.seatTokens[seat] = null;
        room.state.players[seat] = {
          ...room.state.players[seat],
          id: `empty-${seat}`,
          name: 'Open Seat',
          isBot: false,
          connected: false,
          ready: false,
        };
      } else {
        room.state.players[seat].connected = false;
      }

      // Reassign host if needed
      if (seat === room.hostSeatIndex) {
        const nextHuman = room.seatSockets.findIndex((s) => s !== null);
        if (nextHuman !== -1) {
          room.hostSeatIndex = nextHuman as SeatIndex;
        }
      }

      const anyConnected = room.seatSockets.some((s) => s !== null);
      if (!anyConnected) {
        this.clearTimers(room);
        this.rooms.delete(room.roomCode);
        return;
      }
    } else {
      room.state.players[seat].connected = false;
    }

    this.onBroadcast(room);
  }

  private scheduleAutomationIfNeeded(room: RoomRecord) {
    this.clearTimers(room);

    if (room.state.phase === 'trick_end') {
      room.trickTimer = setTimeout(() => {
        if (!this.rooms.has(room.roomCode)) return;
        room.state = advanceAfterTrick(room.state);
        this.onBroadcast(room);
        this.scheduleAutomationIfNeeded(room);
      }, 1450);
      return;
    }

    if (room.state.phase === 'bidding' || room.state.phase === 'playing') {
      const turnSeat = room.state.currentTurn;
      const activePlayer = room.state.players[turnSeat];
      if (activePlayer.isBot) {
        room.botTimer = setTimeout(() => {
          if (!this.rooms.has(room.roomCode)) return;
          if (room.state.phase === 'bidding' && room.state.currentTurn === turnSeat) {
            const bid = chooseBotBid(
              activePlayer.hand,
              room.state.players.map((p) => p.bid),
            );
            room.state = placeBid(room.state, turnSeat, bid);
            this.onBroadcast(room);
            this.scheduleAutomationIfNeeded(room);
          } else if (room.state.phase === 'playing' && room.state.currentTurn === turnSeat) {
            const card = chooseBotCard(room.state, turnSeat);
            room.state = playCard(room.state, turnSeat, card.id);
            this.onBroadcast(room);
            this.scheduleAutomationIfNeeded(room);
          }
        }, 700);
      }
    }
  }
}
