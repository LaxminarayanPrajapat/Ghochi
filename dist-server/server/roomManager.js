import crypto from 'node:crypto';
import { advanceAfterTrick, createInitialGameState, placeBid, playCard, resetForRematch, startNewRound, toClientGameView, } from '../shared/gameEngine.js';
import { chooseBotBid, chooseBotCard } from '../shared/botAI.js';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_NAMES = ['Viper', 'Nova', 'Cipher', 'Apex'];
export function generateRoomCode() {
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    return code;
}
export class RoomManager {
    rooms = new Map();
    socketToSeat = new Map();
    onBroadcast;
    onChat;
    constructor(onBroadcast, onChat) {
        this.onBroadcast = onBroadcast;
        this.onChat = onChat;
    }
    clearTimers(room) {
        if (room.botTimer) {
            clearTimeout(room.botTimer);
            room.botTimer = null;
        }
        if (room.trickTimer) {
            clearTimeout(room.trickTimer);
            room.trickTimer = null;
        }
    }
    getRoom(roomCode) {
        return this.rooms.get(roomCode.toUpperCase());
    }
    getSocketBinding(socketId) {
        return this.socketToSeat.get(socketId);
    }
    getClientViews(room) {
        const out = [];
        for (let i = 0; i < 4; i++) {
            const sock = room.seatSockets[i];
            if (sock) {
                out.push({
                    socketId: sock,
                    view: toClientGameView(room.state, i, room.hostSeatIndex),
                });
            }
        }
        return out;
    }
    createRoom(playerName, socketId) {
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
        const room = {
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
    joinRoom(rawCode, playerName, socketId, existingToken) {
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
                const seat = seatIdx;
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
        const seat = openSeatIndex;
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
    toggleReady(socketId) {
        const binding = this.socketToSeat.get(socketId);
        if (!binding)
            return;
        const room = this.rooms.get(binding.roomCode);
        if (!room || room.state.phase !== 'lobby')
            return;
        const p = room.state.players[binding.seatIndex];
        p.ready = !p.ready;
        this.onBroadcast(room);
    }
    startGame(socketId, fillEmptyWithBots) {
        const binding = this.socketToSeat.get(socketId);
        if (!binding)
            throw new Error('Not in a room');
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            throw new Error('Room not found');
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
        });
        room.state = startNewRound({
            ...room.state,
            players: updatedPlayers,
        });
        this.onBroadcast(room);
        this.scheduleAutomationIfNeeded(room);
    }
    handleBid(socketId, bid) {
        const binding = this.socketToSeat.get(socketId);
        if (!binding)
            throw new Error('Not in a room');
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            throw new Error('Room not found');
        room.state = placeBid(room.state, binding.seatIndex, bid);
        this.onBroadcast(room);
        this.scheduleAutomationIfNeeded(room);
    }
    handlePlayCard(socketId, cardId) {
        const binding = this.socketToSeat.get(socketId);
        if (!binding)
            throw new Error('Not in a room');
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            throw new Error('Room not found');
        room.state = playCard(room.state, binding.seatIndex, cardId);
        this.onBroadcast(room);
        this.scheduleAutomationIfNeeded(room);
    }
    handleNextRound(socketId) {
        const binding = this.socketToSeat.get(socketId);
        if (!binding)
            throw new Error('Not in a room');
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            throw new Error('Room not found');
        if (binding.seatIndex !== room.hostSeatIndex) {
            throw new Error('Only the host can start the next round.');
        }
        if (room.state.phase === 'round_end') {
            room.state = startNewRound(room.state);
            this.onBroadcast(room);
            this.scheduleAutomationIfNeeded(room);
        }
        else if (room.state.phase === 'game_over') {
            room.state = resetForRematch(room.state);
            this.onBroadcast(room);
            this.scheduleAutomationIfNeeded(room);
        }
    }
    handleChat(socketId, text) {
        const binding = this.socketToSeat.get(socketId);
        if (!binding)
            return;
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            return;
        const clean = text.trim().slice(0, 120);
        if (!clean)
            return;
        const msg = {
            id: crypto.randomUUID(),
            seatIndex: binding.seatIndex,
            senderName: room.state.players[binding.seatIndex].name,
            text: clean,
            timestamp: Date.now(),
        };
        room.chatHistory = [...room.chatHistory.slice(-29), msg];
        this.onChat(room.roomCode, msg);
    }
    leaveBySocket(socketId, explicitLeave = false) {
        const binding = this.socketToSeat.get(socketId);
        if (!binding)
            return;
        this.socketToSeat.delete(socketId);
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            return;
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
            }
            else {
                room.state.players[seat].connected = false;
            }
            // Reassign host if needed
            if (seat === room.hostSeatIndex) {
                const nextHuman = room.seatSockets.findIndex((s) => s !== null);
                if (nextHuman !== -1) {
                    room.hostSeatIndex = nextHuman;
                }
            }
            const anyConnected = room.seatSockets.some((s) => s !== null);
            if (!anyConnected) {
                this.clearTimers(room);
                this.rooms.delete(room.roomCode);
                return;
            }
        }
        else {
            room.state.players[seat].connected = false;
        }
        this.onBroadcast(room);
    }
    scheduleAutomationIfNeeded(room) {
        this.clearTimers(room);
        if (room.state.phase === 'trick_end') {
            room.trickTimer = setTimeout(() => {
                if (!this.rooms.has(room.roomCode))
                    return;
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
                    if (!this.rooms.has(room.roomCode))
                        return;
                    if (room.state.phase === 'bidding' && room.state.currentTurn === turnSeat) {
                        const bid = chooseBotBid(activePlayer.hand, room.state.players.map((p) => p.bid));
                        room.state = placeBid(room.state, turnSeat, bid);
                        this.onBroadcast(room);
                        this.scheduleAutomationIfNeeded(room);
                    }
                    else if (room.state.phase === 'playing' && room.state.currentTurn === turnSeat) {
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
