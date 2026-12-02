import React, { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  advanceAfterTrick,
  createInitialGameState,
  placeBid,
  playCard,
  startNewRound,
  toClientGameView,
} from '@shared/gameEngine';
import { chooseBotBid, chooseBotCard } from '@shared/botAI';
import { ClientGameView, GameState, PlayerState } from '@shared/types';
import { LobbyScreen } from './components/LobbyScreen';
import { GameTable } from './components/GameTable';
import { RulebookModal } from './components/RulebookModal';
import { ScoreboardModal } from './components/ScoreboardModal';
import { sound } from './utils/sound';
import { ChatMessage } from '../server/roomManager';

const SESSION_KEY = 'ghochi_online_session';

export const App: React.FC = () => {
  const initialRoomFromUrl = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').toUpperCase();
  }, []);

  const [playerName, setPlayerName] = useState<string>(() => {
    return localStorage.getItem('ghochi_player_name') || 'Player';
  });

  const [soloState, setSoloState] = useState<GameState | null>(null);
  const [onlineView, setOnlineView] = useState<ClientGameView | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const socketRef = useRef<Socket | null>(null);

  const handleNameChange = (name: string) => {
    setPlayerName(name);
    localStorage.setItem('ghochi_player_name', name);
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      sound.enabled = next;
      return next;
    });
  };

  // --- SOLO MODE BOT & TRICK AUTOMATION ---
  useEffect(() => {
    if (!soloState) return;

    if (soloState.phase === 'trick_end') {
      const timer = setTimeout(() => {
        setSoloState((prev) => {
          if (!prev || prev.phase !== 'trick_end') return prev;
          return advanceAfterTrick(prev);
        });
      }, 1350);
      return () => clearTimeout(timer);
    }

    if (soloState.phase === 'bidding' || soloState.phase === 'playing') {
      const turnSeat = soloState.currentTurn;
      const activePlayer = soloState.players[turnSeat];
      if (!activePlayer.isBot) return;

      const timer = setTimeout(() => {
        setSoloState((prev) => {
          if (!prev || prev.currentTurn !== turnSeat) return prev;
          if (prev.phase === 'bidding') {
            const bid = chooseBotBid(
              prev.players[turnSeat].hand,
              prev.players.map((p) => p.bid),
            );
            sound.playBid();
            return placeBid(prev, turnSeat, bid);
          }
          if (prev.phase === 'playing') {
            const card = chooseBotCard(prev, turnSeat);
            sound.playCard(card.suit === 'spades');
            const next = playCard(prev, turnSeat, card.id);
            if (next.phase === 'trick_end' && next.lastCompletedTrick) {
              sound.playTrickWin(next.lastCompletedTrick.winnerIndex === 0);
            }
            return next;
          }
          return prev;
        });
      }, 620);

      return () => clearTimeout(timer);
    }
  }, [soloState]);

  // Victory sound trigger
  const activeView: ClientGameView | null = useMemo(() => {
    if (onlineView) return onlineView;
    if (soloState) return toClientGameView(soloState, 0, 0);
    return null;
  }, [onlineView, soloState]);

  useEffect(() => {
    if (activeView?.phase === 'game_over') {
      sound.playVictory();
    }
  }, [activeView?.phase]);

  // --- ONLINE SOCKET CONNECTION HELPER ---
  const ensureSocket = (): Promise<Socket> => {
    if (socketRef.current && socketRef.current.connected) {
      return Promise.resolve(socketRef.current);
    }

    return new Promise((resolve, reject) => {
      const sock = io({ transports: ['websocket', 'polling'] });
      socketRef.current = sock;

      const onConnect = () => {
        cleanup();
        resolve(sock);
      };
      const onError = () => {
        cleanup();
        sock.disconnect();
        reject(new Error('Could not connect to multiplayer server.'));
      };
      const cleanup = () => {
        sock.off('connect', onConnect);
        sock.off('connect_error', onError);
      };

      sock.on('connect', onConnect);
      sock.on('connect_error', onError);

      sock.on('game:state', (view: ClientGameView) => {
        setOnlineView((prev) => {
          if (prev && view.currentTrick.length > prev.currentTrick.length) {
            const latest = view.currentTrick[view.currentTrick.length - 1];
            sound.playCard(latest.card.suit === 'spades');
          }
          if (view.phase === 'trick_end' && prev?.phase !== 'trick_end' && view.lastCompletedTrick) {
            sound.playTrickWin(view.lastCompletedTrick.winnerIndex === view.mySeatIndex);
          }
          return view;
        });
      });

      sock.on('room:chat', (msg: ChatMessage) => {
        setChatMessages((prev) => [...prev.slice(-39), msg]);
      });
    });
  };

  // Attempt seamless reconnect on refresh if session exists
  useEffect(() => {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw || initialRoomFromUrl) return;
    try {
      const saved = JSON.parse(raw) as { roomCode: string; token: string };
      if (!saved.roomCode || !saved.token) return;
      ensureSocket()
        .then((sock) => {
          sock.emit(
            'room:join',
            { roomCode: saved.roomCode, playerName, token: saved.token },
            (res: { ok: boolean; view?: ClientGameView; chatHistory?: ChatMessage[] }) => {
              if (res.ok && res.view) {
                setOnlineView(res.view);
                setChatMessages(res.chatHistory ?? []);
              } else {
                sessionStorage.removeItem(SESSION_KEY);
              }
            },
          );
        })
        .catch(() => {});
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- ACTIONS ---
  const handleStartSolo = () => {
    setLobbyError(null);
    setActionError(null);
    const cleanName = playerName.trim() || 'You';
    const base = createInitialGameState({
      mode: 'solo',
      players: [
        { id: 'human-0', name: cleanName, isBot: false },
        { id: 'bot-1', name: 'Viper (Bot)', isBot: true },
        { id: 'bot-2', name: 'Nova (Bot)', isBot: true },
        { id: 'bot-3', name: 'Cipher (Bot)', isBot: true },
      ],
    });
    setSoloState(startNewRound(base));
  };

  const handleCreateOnline = async () => {
    setLobbyError(null);
    setActionError(null);
    setConnecting(true);
    try {
      const sock = await ensureSocket();
      sock.emit(
        'room:create',
        { playerName: playerName.trim() || 'Player 1' },
        (res: { ok: boolean; error?: string; roomCode?: string; token?: string; view?: ClientGameView }) => {
          setConnecting(false);
          if (!res.ok || !res.view || !res.roomCode || !res.token) {
            setLobbyError(res.error ?? 'Failed to create room.');
            return;
          }
          sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify({ roomCode: res.roomCode, token: res.token }),
          );
          setChatMessages([]);
          setOnlineView(res.view);
        },
      );
    } catch (err) {
      setConnecting(false);
      setLobbyError(err instanceof Error ? err.message : 'Connection failed.');
    }
  };

  const handleJoinOnline = async (roomCode: string) => {
    setLobbyError(null);
    setActionError(null);
    setConnecting(true);
    try {
      const sock = await ensureSocket();
      sock.emit(
        'room:join',
        { roomCode, playerName: playerName.trim() || 'Player' },
        (res: {
          ok: boolean;
          error?: string;
          roomCode?: string;
          token?: string;
          view?: ClientGameView;
          chatHistory?: ChatMessage[];
        }) => {
          setConnecting(false);
          if (!res.ok || !res.view || !res.roomCode || !res.token) {
            setLobbyError(res.error ?? 'Failed to join room.');
            return;
          }
          sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify({ roomCode: res.roomCode, token: res.token }),
          );
          setChatMessages(res.chatHistory ?? []);
          setOnlineView(res.view);
        },
      );
    } catch (err) {
      setConnecting(false);
      setLobbyError(err instanceof Error ? err.message : 'Connection failed.');
    }
  };

  const handleBid = (bid: number) => {
    setActionError(null);
    if (onlineView && socketRef.current) {
      socketRef.current.emit('game:bid', { bid }, (res: { ok: boolean; error?: string }) => {
        if (!res.ok) setActionError(res.error ?? 'Bid rejected');
        else sound.playBid();
      });
      return;
    }
    if (soloState) {
      try {
        sound.playBid();
        setSoloState(placeBid(soloState, 0, bid));
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Invalid bid');
      }
    }
  };

  const handlePlayCard = (cardId: string) => {
    setActionError(null);
    if (onlineView && socketRef.current) {
      socketRef.current.emit('game:play', { cardId }, (res: { ok: boolean; error?: string }) => {
        if (!res.ok) setActionError(res.error ?? 'Illegal move');
      });
      return;
    }
    if (soloState) {
      try {
        const card = soloState.players[0].hand.find((c) => c.id === cardId);
        sound.playCard(card?.suit === 'spades');
        const next = playCard(soloState, 0, cardId);
        if (next.phase === 'trick_end' && next.lastCompletedTrick) {
          sound.playTrickWin(next.lastCompletedTrick.winnerIndex === 0);
        }
        setSoloState(next);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Illegal card');
      }
    }
  };

  const handleNextRound = () => {
    setActionError(null);
    if (onlineView && socketRef.current) {
      socketRef.current.emit('game:nextRound', (res: { ok: boolean; error?: string }) => {
        if (!res.ok) setActionError(res.error ?? 'Could not advance round');
      });
      return;
    }
    if (soloState) {
      if (soloState.phase === 'round_end') {
        setSoloState(startNewRound(soloState));
      } else if (soloState.phase === 'game_over') {
        const resetPlayers = soloState.players.map((p) => ({
          ...p,
          hand: [],
          bid: null,
          tricksWon: 0,
          totalScore: 0,
        })) as [PlayerState, PlayerState, PlayerState, PlayerState];
        setSoloState(
          startNewRound({
            ...soloState,
            roundNumber: 0,
            dealerIndex: 3,
            roundHistory: [],
            winnerIndices: [],
            players: resetPlayers,
          }),
        );
      }
    }
  };

  const handleLeave = () => {
    setActionError(null);
    setScoreboardOpen(false);
    if (onlineView && socketRef.current) {
      socketRef.current.emit('room:leave');
      sessionStorage.removeItem(SESSION_KEY);
      setOnlineView(null);
      setChatMessages([]);
    }
    setSoloState(null);
  };

  const handleToggleReady = () => {
    socketRef.current?.emit('room:ready');
  };

  const handleStartOnline = (fillWithBots: boolean) => {
    setActionError(null);
    socketRef.current?.emit(
      'room:start',
      { fillWithBots },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) setActionError(res.error ?? 'Could not start game');
      },
    );
  };

  const handleSendChat = (text: string) => {
    socketRef.current?.emit('room:chat', { text });
  };

  const showScoreboardModal = Boolean(
    activeView &&
      (scoreboardOpen || activeView.phase === 'round_end' || activeView.phase === 'game_over'),
  );

  return (
    <>
      {!activeView ? (
        <LobbyScreen
          initialRoomCode={initialRoomFromUrl}
          playerName={playerName}
          onChangeName={handleNameChange}
          onStartSolo={handleStartSolo}
          onCreateOnline={handleCreateOnline}
          onJoinOnline={handleJoinOnline}
          onOpenRules={() => setRulesOpen(true)}
          error={lobbyError}
          connecting={connecting}
        />
      ) : (
        <GameTable
          game={activeView}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          onBid={handleBid}
          onPlayCard={handlePlayCard}
          onOpenRules={() => setRulesOpen(true)}
          onOpenScoreboard={() => setScoreboardOpen(true)}
          onLeave={handleLeave}
          onToggleReady={handleToggleReady}
          onStartOnline={handleStartOnline}
          chatMessages={chatMessages}
          onSendChat={handleSendChat}
          actionError={actionError}
        />
      )}

      {activeView && (
        <ScoreboardModal
          game={activeView}
          open={showScoreboardModal}
          onClose={() => setScoreboardOpen(false)}
          onNextRound={handleNextRound}
          onLeave={handleLeave}
        />
      )}

      <RulebookModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </>
  );
};

export default App;
