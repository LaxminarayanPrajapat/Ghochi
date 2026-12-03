import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  Crown,
  LogOut,
  MessageSquare,
  Send,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ClientGameView, PlayedCard, PublicPlayerState, SeatIndex, Suit } from '@shared/types';
import { formatRank, getCurrentWinningPlay, MAX_BID, MIN_BID } from '@shared/gameEngine';
import { PlayingCard } from './PlayingCard';
import { ChatMessage } from '../../server/roomManager';

interface GameTableProps {
  game: ClientGameView;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBid: (bid: number) => void;
  onPlayCard: (cardId: string) => void;
  onOpenRules: () => void;
  onOpenScoreboard: () => void;
  onLeave: () => void;
  onToggleReady?: () => void;
  onStartOnline?: (fillWithBots: boolean) => void;
  chatMessages?: ChatMessage[];
  onSendChat?: (text: string) => void;
  actionError?: string | null;
}

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const QUICK_REACTIONS = ['♠️ Ruined!', '👏 Nice!', '🔥 Clutch!', '😅 Ouch'];

function getRuleHint(game: ClientGameView): string {
  if (game.phase === 'bidding') {
    return game.currentTurn === game.mySeatIndex
      ? 'Predict your tricks (2–13). Disclosed to all players.'
      : `Waiting for ${game.players[game.currentTurn].name} to predict...`;
  }
  if (game.phase === 'trick_end' && game.lastCompletedTrick) {
    const winner = game.players[game.lastCompletedTrick.winnerIndex];
    return `${winner.seatIndex === game.mySeatIndex ? 'You win' : `${winner.name} wins`} Trick #${game.lastCompletedTrick.trickNumber}!`;
  }
  if (game.phase !== 'playing') return '';

  if (game.currentTurn !== game.mySeatIndex) {
    return `Waiting for ${game.players[game.currentTurn].name}...`;
  }

  if (game.currentTrick.length === 0) {
    return 'Your lead — play any card from your hand.';
  }

  const ledSuit = game.currentTrick[0].card.suit;
  const ledSym = SUIT_SYMBOL[ledSuit];
  const hasLedSuit = game.myHand.some((c) => c.suit === ledSuit);

  if (hasLedSuit) {
    const alreadyTrumped =
      ledSuit !== 'spades' && game.currentTrick.some((p) => p.card.suit === 'spades');
    if (alreadyTrumped) {
      return `Trick trumped by ♠ — play any ${ledSym} (no need to play higher).`;
    }
    const highestLed = Math.max(
      ...game.currentTrick.filter((p) => p.card.suit === ledSuit).map((p) => p.card.rank),
    );
    const hasHigher = game.myHand.some((c) => c.suit === ledSuit && c.rank > highestLed);
    if (hasHigher) {
      return `Rule 2: Must play ${ledSym} higher than ${formatRank(highestLed as never)}${ledSym}.`;
    }
    return `No ${ledSym} higher than ${formatRank(highestLed as never)}${ledSym} — play any ${ledSym}.`;
  }

  if (ledSuit !== 'spades' && game.myHand.some((c) => c.suit === 'spades')) {
    const spadesPlayed = game.currentTrick.filter((p) => p.card.suit === 'spades');
    if (spadesPlayed.length === 0) {
      return `Rule 3: Void in ${ledSym} — you must trump with a Spade (♠)!`;
    }
    const highestSpade = Math.max(...spadesPlayed.map((p) => p.card.rank));
    const hasHigherSpade = game.myHand.some((c) => c.suit === 'spades' && c.rank > highestSpade);
    if (hasHigherSpade) {
      return `Rule 4: Must play ♠ higher than ${formatRank(highestSpade as never)}♠.`;
    }
    return `No ♠ higher than ${formatRank(highestSpade as never)}♠ — pass by playing any card.`;
  }

  return `Void in ${ledSym} and ♠ — play any card.`;
}

const SeatBadge: React.FC<{
  player: PublicPlayerState;
  isMe: boolean;
  isActive: boolean;
  isDealer: boolean;
  isHost: boolean;
  compact?: boolean;
}> = ({ player, isMe, isActive, isDealer, isHost, compact }) => {
  const metBid = player.bid !== null && player.tricksWon >= player.bid;

  return (
    <div
      className={`neon-panel seat-badge ${compact ? 'compact' : ''} ${isActive ? 'active-turn-ring' : ''}`}
      style={{
        border: isActive
          ? '1.5px solid #e5be53'
          : isMe
            ? '1px solid rgba(229, 190, 83, 0.45)'
            : '1px solid rgba(212, 175, 55, 0.22)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '2px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
          {player.isBot ? (
            <Bot size={13} color="#cbbba0" style={{ flexShrink: 0 }} />
          ) : (
            <User size={13} color={isMe ? '#e5be53' : '#cbbba0'} style={{ flexShrink: 0 }} />
          )}
          <span
            style={{
              fontWeight: 700,
              fontSize: '0.8rem',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              color: isMe ? '#f6df96' : '#faf5e8',
            }}
          >
            {player.name}
          </span>
          {isHost && (
            <span title="Host" style={{ display: 'inline-flex', flexShrink: 0 }}>
              <Crown size={11} color="#e5be53" />
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {isDealer && (
            <span
              title="Dealer"
              style={{
                fontSize: '0.62rem',
                fontWeight: 800,
                padding: '1px 5px',
                borderRadius: '999px',
                background: 'rgba(229, 190, 83, 0.22)',
                color: '#f6df96',
                border: '1px solid rgba(229, 190, 83, 0.5)',
              }}
            >
              D
            </span>
          )}
          {!player.isBot && !player.connected && (
            <span title="Disconnected" style={{ display: 'inline-flex' }}>
              <WifiOff size={11} color="#f87171" />
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', fontSize: '0.73rem' }}>
        <span style={{ color: '#cbbba0', whiteSpace: 'nowrap' }}>
          <strong style={{ color: player.totalScore >= 0 ? '#faf5e8' : '#fca5a5' }}>
            {player.totalScore}
          </strong>{' '}
          pts
        </span>

        {player.bid !== null ? (
          <span
            style={{
              padding: '1px 6px',
              borderRadius: '999px',
              fontWeight: 700,
              background: metBid ? 'rgba(22, 163, 74, 0.25)' : 'rgba(229, 190, 83, 0.14)',
              color: metBid ? '#86efac' : '#f6df96',
              border: metBid
                ? '1px solid rgba(74, 222, 128, 0.45)'
                : '1px solid rgba(229, 190, 83, 0.35)',
              whiteSpace: 'nowrap',
            }}
          >
            {player.tricksWon}/{player.bid}
          </span>
        ) : (
          <span style={{ color: '#9c8b70', fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
            {player.handCount > 0 ? `${player.handCount}c` : 'Ready'}
          </span>
        )}
      </div>
    </div>
  );
};

export const GameTable: React.FC<GameTableProps> = ({
  game,
  soundEnabled,
  onToggleSound,
  onBid,
  onPlayCard,
  onOpenRules,
  onOpenScoreboard,
  onLeave,
  onToggleReady,
  onStartOnline,
  chatMessages = [],
  onSendChat,
  actionError,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const southSeat = game.mySeatIndex;
  const westSeat = ((game.mySeatIndex + 1) % 4) as SeatIndex;
  const northSeat = ((game.mySeatIndex + 2) % 4) as SeatIndex;
  const eastSeat = ((game.mySeatIndex + 3) % 4) as SeatIndex;

  const legalSet = useMemo(() => new Set(game.legalCardIds), [game.legalCardIds]);
  const winningPlay = useMemo(() => getCurrentWinningPlay(game.currentTrick), [game.currentTrick]);
  const isMyTurn =
    (game.phase === 'bidding' || game.phase === 'playing') &&
    game.currentTurn === game.mySeatIndex;

  const trickBySeat = useMemo(() => {
    const map = new Map<SeatIndex, PlayedCard>();
    for (const play of game.currentTrick) {
      map.set(play.seatIndex, play);
    }
    return map;
  }, [game.currentTrick]);

  const ruleHint = getRuleHint(game);

  const handleCopyInvite = async () => {
    if (!game.roomCode) return;
    const url = `${window.location.origin}/?room=${game.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !onSendChat) return;
    onSendChat(chatInput.trim());
    setChatInput('');
  };

  const humanSeatedCount = game.players.filter((p) => !p.isBot && p.id && !p.id.startsWith('empty-')).length;
  const isHost = game.mySeatIndex === game.hostSeatIndex;

  return (
    <div className="game-shell">
      {/* Top Wooden & Brass HUD */}
      <header className="neon-panel top-hud">
        <div className="hud-brand">
          <span
            className="font-display"
            style={{
              fontWeight: 800,
              fontSize: '1.05rem',
              letterSpacing: '0.1em',
              color: '#f6df96',
            }}
          >
            ♠ GHOCHI
          </span>

          {game.mode === 'online' && game.roomCode ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={handleCopyInvite}
              style={{
                padding: '4px 10px',
                fontSize: '0.76rem',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                borderColor: 'rgba(229, 190, 83, 0.45)',
              }}
              title="Copy shareable invite link"
            >
              <Wifi size={13} color="#e5be53" />
              <strong style={{ letterSpacing: '0.08em' }}>{game.roomCode}</strong>
              {copiedCode ? <Check size={13} color="#86efac" /> : <Copy size={13} />}
            </button>
          ) : (
            <span
              style={{
                fontSize: '0.74rem',
                padding: '3px 9px',
                borderRadius: '999px',
                background: 'rgba(17, 88, 52, 0.6)',
                border: '1px solid rgba(212, 175, 55, 0.35)',
                color: '#f6df96',
                fontWeight: 600,
              }}
            >
              Solo
            </span>
          )}
        </div>

        {/* Round & Trick Status */}
        {game.phase !== 'lobby' && (
          <div className="hud-status" style={{ fontSize: '0.84rem' }}>
            <span>
              R<strong style={{ color: '#f6df96' }}>{game.roundNumber}</strong>
            </span>
            <span style={{ color: '#78664e' }}>•</span>
            <span>
              Trick <strong>{game.trickNumber}</strong>/13
            </span>
            <span style={{ color: '#78664e' }}>•</span>
            <span>
              Goal <strong style={{ color: '#e5be53' }}>{game.targetScore}</strong>
            </span>
          </div>
        )}

        {/* Controls */}
        <div className="hud-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={onToggleSound}
            style={{ padding: '7px 10px' }}
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} color="#9c8b70" />}
          </button>

          {game.phase !== 'lobby' && (
            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenScoreboard}
              style={{ padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
              title="Scoreboard"
            >
              <Trophy size={15} color="#e5be53" />
              <span className="hud-btn-label">Scores</span>
            </button>
          )}

          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenRules}
            style={{ padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
            title="Official Rules"
          >
            <BookOpen size={15} color="#e5be53" />
            <span className="hud-btn-label">Rules</span>
          </button>

          {game.mode === 'online' && onSendChat && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setChatOpen((v) => !v)}
              style={{ padding: '7px 10px', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.82rem' }}
              title="Table Chat"
            >
              <MessageSquare size={15} color="#e5be53" />
              {chatMessages.length > 0 && <span>{chatMessages.length}</span>}
            </button>
          )}

          <button
            type="button"
            className="btn-ghost"
            onClick={onLeave}
            style={{ padding: '7px 10px', color: '#fca5a5' }}
            title="Leave Table"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Action error banner */}
      {actionError && (
        <div
          style={{
            alignSelf: 'center',
            padding: '6px 14px',
            borderRadius: '10px',
            background: 'rgba(185, 28, 28, 0.25)',
            border: '1px solid rgba(248, 113, 113, 0.45)',
            color: '#fecaca',
            fontSize: '0.82rem',
          }}
        >
          {actionError}
        </div>
      )}

      {/* Main 4-Seat Table Stage */}
      <main className="table-stage">
        {/* North Player */}
        <div className="seat-north">
          <SeatBadge
            player={game.players[northSeat]}
            isMe={false}
            isActive={game.phase !== 'lobby' && game.phase !== 'round_end' && game.phase !== 'game_over' && game.currentTurn === northSeat}
            isDealer={game.phase !== 'lobby' && game.dealerIndex === northSeat}
            isHost={game.mode === 'online' && game.hostSeatIndex === northSeat}
          />
        </div>

        {/* West Player */}
        <div className="seat-west">
          <SeatBadge
            player={game.players[westSeat]}
            isMe={false}
            isActive={game.phase !== 'lobby' && game.phase !== 'round_end' && game.phase !== 'game_over' && game.currentTurn === westSeat}
            isDealer={game.phase !== 'lobby' && game.dealerIndex === westSeat}
            isHost={game.mode === 'online' && game.hostSeatIndex === westSeat}
            compact
          />
        </div>

        {/* Center Emerald Felt Table */}
        <div className="table-center-wrap">
          <div className="lounge-table">
            {/* ONLINE LOBBY OVERLAY */}
            {game.phase === 'lobby' && (
              <div style={{ width: '100%', maxWidth: '460px', textAlign: 'center', zIndex: 2 }}>
                <h2 className="font-display" style={{ fontSize: '1.05rem', marginBottom: '4px', color: '#f6df96' }}>
                  4-PLAYER ONLINE TABLE
                </h2>
                <p style={{ color: '#d7e7dc', fontSize: '0.82rem', marginBottom: '10px' }}>
                  Room code <strong style={{ color: '#fff', letterSpacing: '0.1em' }}>{game.roomCode}</strong> ({humanSeatedCount}/4 humans seated)
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '12px' }}>
                  {game.players.map((p) => {
                    const isEmpty = p.id.startsWith('empty-');
                    return (
                      <div
                        key={p.seatIndex}
                        style={{
                          padding: '7px 10px',
                          borderRadius: '9px',
                          background: 'rgba(10, 32, 19, 0.78)',
                          border: isEmpty
                            ? '1px dashed rgba(246, 223, 150, 0.3)'
                            : p.ready
                              ? '1px solid rgba(134, 239, 172, 0.55)'
                              : '1px solid rgba(212, 175, 55, 0.35)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.78rem',
                        }}
                      >
                        <span style={{ color: isEmpty ? '#9db8a6' : '#faf5e8', fontWeight: 600 }}>
                          {p.name}
                        </span>
                        {!isEmpty && (
                          <span style={{ fontSize: '0.68rem', color: p.ready ? '#86efac' : '#f6df96', fontWeight: 700 }}>
                            {p.seatIndex === game.hostSeatIndex ? 'HOST' : p.ready ? 'READY' : 'WAIT'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px' }}>
                  <button type="button" className="btn-ghost" onClick={handleCopyInvite} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}>
                    {copiedCode ? <Check size={14} color="#86efac" /> : <Copy size={14} />}
                    {copiedCode ? 'Copied!' : 'Invite Link'}
                  </button>

                  {!isHost && onToggleReady && (
                    <button type="button" className="btn-neon" onClick={onToggleReady} style={{ fontSize: '0.84rem' }}>
                      {game.players[game.mySeatIndex].ready ? 'Unready' : 'Mark Ready'}
                    </button>
                  )}

                  {isHost && onStartOnline && (
                    <>
                      <button
                        type="button"
                        className="btn-neon"
                        disabled={humanSeatedCount < 4}
                        onClick={() => onStartOnline(false)}
                        title={humanSeatedCount < 4 ? 'Need 4 human players seated' : 'Start 4-Player Match'}
                        style={{ fontSize: '0.84rem' }}
                      >
                        Start Match
                      </button>
                      {humanSeatedCount < 4 && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => onStartOnline(true)}
                          style={{ borderColor: 'rgba(229, 190, 83, 0.5)', color: '#f6df96', fontSize: '0.82rem' }}
                        >
                          Fill Bots &amp; Start
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* BIDDING PHASE OVERLAY */}
            {game.phase === 'bidding' && (
              <div style={{ width: '100%', maxWidth: '460px', textAlign: 'center', zIndex: 2 }}>
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.12em',
                    color: '#f6df96',
                    marginBottom: '4px',
                  }}
                >
                  Phase 1 • Open Score Prediction
                </div>

                {isMyTurn ? (
                  <>
                    <h3 style={{ fontSize: '0.98rem', fontWeight: 700, marginBottom: '8px', color: '#fff' }}>
                      Predict your tricks for Round {game.roundNumber} (2–13)
                    </h3>
                    <div className="bid-grid">
                      {Array.from({ length: MAX_BID - MIN_BID + 1 }, (_, i) => MIN_BID + i).map(
                        (num) => (
                          <button
                            key={num}
                            type="button"
                            className="btn-ghost bid-btn"
                            onClick={() => onBid(num)}
                            style={{
                              padding: '9px 0',
                              fontWeight: 800,
                              fontSize: '0.96rem',
                              borderColor: 'rgba(229, 190, 83, 0.45)',
                              background: 'rgba(19, 12, 8, 0.85)',
                              color: '#f6df96',
                            }}
                          >
                            {num}
                          </button>
                        ),
                      )}
                    </div>
                  </>
                ) : (
                  <div style={{ padding: '12px 8px' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '4px' }}>
                      {game.players[game.currentTurn].name} is predicting...
                    </h3>
                    <p style={{ fontSize: '0.8rem', color: '#d7e7dc' }}>
                      Predictions are disclosed to all players before Trick 1.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* PLAYING / TRICK END CENTER */}
            {(game.phase === 'playing' || game.phase === 'trick_end') && (
              <div className="trick-grid">
                <div style={{ gridArea: 'north' }}>
                  {trickBySeat.get(northSeat) && (
                    <PlayingCard
                      card={trickBySeat.get(northSeat)!.card}
                      compact
                      animateIn
                      winning={winningPlay?.seatIndex === northSeat}
                    />
                  )}
                </div>

                <div style={{ gridArea: 'west' }}>
                  {trickBySeat.get(westSeat) && (
                    <PlayingCard
                      card={trickBySeat.get(westSeat)!.card}
                      compact
                      animateIn
                      winning={winningPlay?.seatIndex === westSeat}
                    />
                  )}
                </div>

                <div style={{ gridArea: 'center', textAlign: 'center', padding: '0 6px' }}>
                  {game.phase === 'trick_end' && game.lastCompletedTrick ? (
                    <div
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        background: 'rgba(20, 12, 8, 0.85)',
                        border: '1px solid rgba(229, 190, 83, 0.7)',
                        color: '#f6df96',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {game.players[game.lastCompletedTrick.winnerIndex].name} wins!
                    </div>
                  ) : game.currentTrick.length > 0 ? (
                    <div
                      style={{
                        fontSize: '0.74rem',
                        color: '#d7e7dc',
                        fontWeight: 600,
                        background: 'rgba(8, 36, 20, 0.65)',
                        padding: '3px 9px',
                        borderRadius: '999px',
                        border: '1px solid rgba(212, 175, 55, 0.25)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Led: <strong style={{ color: '#f6df96', fontSize: '0.86rem' }}>{SUIT_SYMBOL[game.currentTrick[0].card.suit]}</strong>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.74rem', color: '#c4dccb', fontWeight: 600 }}>
                      Trick {game.trickNumber}
                    </div>
                  )}
                </div>

                <div style={{ gridArea: 'east' }}>
                  {trickBySeat.get(eastSeat) && (
                    <PlayingCard
                      card={trickBySeat.get(eastSeat)!.card}
                      compact
                      animateIn
                      winning={winningPlay?.seatIndex === eastSeat}
                    />
                  )}
                </div>

                <div style={{ gridArea: 'south' }}>
                  {trickBySeat.get(southSeat) && (
                    <PlayingCard
                      card={trickBySeat.get(southSeat)!.card}
                      compact
                      animateIn
                      winning={winningPlay?.seatIndex === southSeat}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* East Player */}
        <div className="seat-east">
          <SeatBadge
            player={game.players[eastSeat]}
            isMe={false}
            isActive={game.phase !== 'lobby' && game.phase !== 'round_end' && game.phase !== 'game_over' && game.currentTurn === eastSeat}
            isDealer={game.phase !== 'lobby' && game.dealerIndex === eastSeat}
            isHost={game.mode === 'online' && game.hostSeatIndex === eastSeat}
            compact
          />
        </div>

        {/* South (You) & Hand along longer horizontal width */}
        <section className="south-zone">
          <div className="south-meta">
            <SeatBadge
              player={game.players[southSeat]}
              isMe
              isActive={isMyTurn}
              isDealer={game.phase !== 'lobby' && game.dealerIndex === southSeat}
              isHost={game.mode === 'online' && game.hostSeatIndex === southSeat}
            />

            {ruleHint && (
              <div
                className="rule-hint-pill"
                style={{
                  background: isMyTurn ? 'rgba(13, 74, 43, 0.85)' : 'rgba(26, 15, 10, 0.82)',
                  border: isMyTurn
                    ? '1px solid rgba(229, 190, 83, 0.55)'
                    : '1px solid rgba(212, 175, 55, 0.22)',
                  color: isMyTurn ? '#f6df96' : '#cbbba0',
                }}
              >
                {ruleHint}
              </div>
            )}
          </div>

          {/* Player's 13-card fan */}
          {game.myHand.length > 0 && (
            <div className="hand-fan">
              {game.myHand.map((card) => {
                const canPlay =
                  game.phase === 'playing' &&
                  game.currentTurn === game.mySeatIndex &&
                  legalSet.has(card.id);
                const locked =
                  game.phase === 'playing' &&
                  game.currentTurn === game.mySeatIndex &&
                  !legalSet.has(card.id);

                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    playable={canPlay}
                    locked={locked}
                    onClick={() => onPlayCard(card.id)}
                    title={
                      locked
                        ? ruleHint
                        : canPlay
                          ? `Play ${formatRank(card.rank)}${SUIT_SYMBOL[card.suit]}`
                          : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Collapsible Online Chat Drawer */}
      {game.mode === 'online' && chatOpen && onSendChat && (
        <div
          className="neon-panel"
          style={{
            position: 'fixed',
            right: '16px',
            bottom: '16px',
            width: '300px',
            maxWidth: 'calc(100vw - 32px)',
            borderRadius: '14px',
            padding: '12px',
            zIndex: 50,
            border: '1px solid rgba(212, 175, 55, 0.45)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f6df96' }}>Table Chat</span>
            <button type="button" className="btn-ghost" onClick={() => setChatOpen(false)} style={{ padding: '2px 8px', fontSize: '0.75rem' }}>
              Hide
            </button>
          </div>

          <div
            style={{
              height: '140px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              marginBottom: '8px',
              fontSize: '0.8rem',
            }}
          >
            {chatMessages.length === 0 ? (
              <span style={{ color: '#9c8b70' }}>Say hello to the table!</span>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id}>
                  <strong style={{ color: '#e5be53' }}>{m.senderName}: </strong>
                  <span style={{ color: '#faf5e8' }}>{m.text}</span>
                </div>
              ))
            )}
          </div>

          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '8px' }}>
            {QUICK_REACTIONS.map((rx) => (
              <button
                key={rx}
                type="button"
                className="btn-ghost"
                onClick={() => onSendChat(rx)}
                style={{ padding: '3px 7px', fontSize: '0.72rem' }}
              >
                {rx}
              </button>
            ))}
          </div>

          <form onSubmit={handleChatSubmit} style={{ display: 'flex', gap: '6px' }}>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Message..."
              maxLength={120}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '6px 10px',
                borderRadius: '8px',
                background: 'rgba(15, 9, 6, 0.85)',
                border: '1px solid rgba(212, 175, 55, 0.3)',
                color: '#faf5e8',
                fontSize: '0.82rem',
                outline: 'none',
              }}
            />
            <button type="submit" className="btn-neon" style={{ padding: '6px 10px' }}>
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
