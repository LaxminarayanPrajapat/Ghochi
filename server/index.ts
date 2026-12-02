import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3001);
const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
  },
});

const roomManager = new RoomManager(
  (room) => {
    const views = roomManager.getClientViews(room);
    for (const { socketId, view } of views) {
      io.to(socketId).emit('game:state', view);
    }
  },
  (roomCode, message) => {
    io.to(`room:${roomCode}`).emit('room:chat', message);
  },
);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, game: 'Ghochi' });
});

// Serve built client assets when running in production mode
const distClientDir = path.resolve(__dirname, '../../dist');
if (fs.existsSync(distClientDir)) {
  app.use(express.static(distClientDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distClientDir, 'index.html'));
  });
}

io.on('connection', (socket) => {
  socket.on(
    'room:create',
    (
      payload: { playerName: string },
      ack?: (res: { ok: boolean; error?: string; roomCode?: string; seatIndex?: number; token?: string; view?: unknown }) => void,
    ) => {
      try {
        const result = roomManager.createRoom(payload?.playerName ?? 'Player 1', socket.id);
        socket.join(`room:${result.roomCode}`);
        ack?.({ ok: true, ...result });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to create room' });
      }
    },
  );

  socket.on(
    'room:join',
    (
      payload: { roomCode: string; playerName: string; token?: string },
      ack?: (res: { ok: boolean; error?: string; roomCode?: string; seatIndex?: number; token?: string; view?: unknown; chatHistory?: unknown[] }) => void,
    ) => {
      try {
        const result = roomManager.joinRoom(
          payload?.roomCode ?? '',
          payload?.playerName ?? 'Player',
          socket.id,
          payload?.token,
        );
        socket.join(`room:${result.roomCode}`);
        ack?.({ ok: true, ...result });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to join room' });
      }
    },
  );

  socket.on('room:ready', () => {
    roomManager.toggleReady(socket.id);
  });

  socket.on(
    'room:start',
    (
      payload: { fillWithBots?: boolean },
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        roomManager.startGame(socket.id, Boolean(payload?.fillWithBots));
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Unable to start' });
      }
    },
  );

  socket.on(
    'game:bid',
    (
      payload: { bid: number },
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        roomManager.handleBid(socket.id, payload.bid);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Invalid bid' });
      }
    },
  );

  socket.on(
    'game:play',
    (
      payload: { cardId: string },
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        roomManager.handlePlayCard(socket.id, payload.cardId);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Invalid card play' });
      }
    },
  );

  socket.on(
    'game:nextRound',
    (ack?: (res: { ok: boolean; error?: string }) => void) => {
      try {
        roomManager.handleNextRound(socket.id);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Unable to advance round' });
      }
    },
  );

  socket.on('room:chat', (payload: { text: string }) => {
    roomManager.handleChat(socket.id, payload?.text ?? '');
  });

  socket.on('room:leave', () => {
    const binding = roomManager.getSocketBinding(socket.id);
    if (binding) {
      socket.leave(`room:${binding.roomCode}`);
    }
    roomManager.leaveBySocket(socket.id, true);
  });

  socket.on('disconnect', () => {
    roomManager.leaveBySocket(socket.id, false);
  });
});

server.listen(PORT, () => {
  console.log(`Ghochi server listening on http://localhost:${PORT}`);
});
