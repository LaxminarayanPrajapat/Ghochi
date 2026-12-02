import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../server/roomManager.js';
import { getLegalCards } from '../shared/gameEngine.js';

test('RoomManager supports 4-player online room creation, joining, reconnect, bidding, and card play', () => {
  const manager = new RoomManager(
    () => {},
    () => {},
  );

  const p0 = manager.createRoom('Alice', 'sock-0');
  assert.equal(p0.seatIndex, 0);
  assert.equal(p0.view.phase, 'lobby');

  const p1 = manager.joinRoom(p0.roomCode, 'Bob', 'sock-1');
  const p2 = manager.joinRoom(p0.roomCode, 'Carol', 'sock-2');
  const p3 = manager.joinRoom(p0.roomCode, 'Dave', 'sock-3');

  assert.equal(p1.seatIndex, 1);
  assert.equal(p2.seatIndex, 2);
  assert.equal(p3.seatIndex, 3);

  // 5th player rejected
  assert.throws(() => manager.joinRoom(p0.roomCode, 'Eve', 'sock-4'), /full/);

  // Cannot start until non-host players are ready
  assert.throws(() => manager.startGame('sock-0', false), /Ready/);

  manager.toggleReady('sock-1');
  manager.toggleReady('sock-2');
  manager.toggleReady('sock-3');

  manager.startGame('sock-0', false);
  const room = manager.getRoom(p0.roomCode)!;
  assert.equal(room.state.phase, 'bidding');

  // Reconnect Bob with new socket id using his token
  manager.leaveBySocket('sock-1', false);
  assert.equal(room.state.players[1].connected, false);
  const reconnected = manager.joinRoom(p0.roomCode, 'Bob', 'sock-1-new', p1.token);
  assert.equal(reconnected.seatIndex, 1);
  assert.equal(room.state.players[1].connected, true);

  // All 4 players bid
  const sockets = ['sock-0', 'sock-1-new', 'sock-2', 'sock-3'];
  for (let i = 0; i < 4; i++) {
    const turn = room.state.currentTurn;
    manager.handleBid(sockets[turn], 3);
  }
  assert.equal(room.state.phase, 'playing');

  // Play trick 1
  for (let i = 0; i < 4; i++) {
    const turn = room.state.currentTurn;
    const legal = getLegalCards(room.state.players[turn].hand, room.state.currentTrick);
    manager.handlePlayCard(sockets[turn], legal[0].id);
  }
  assert.equal(room.state.phase, 'trick_end');

  // Clean up timers
  for (const s of sockets) {
    manager.leaveBySocket(s, true);
  }
});
