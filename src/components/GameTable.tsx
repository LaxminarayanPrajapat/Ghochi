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
      ? 'Predict your tricks (2–13). Your bid is disclosed to all players.'
      : `Waiting for ${game.players[game.currentTurn].name} to predict their score...`;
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
    return `No ♠ higher than ${formatRank(highestSpade as never)}♠ — play any ♠.`;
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
      className={`neon-panel ${isActive ? 'active-turn-ring' : ''}`}
      style={{
        borderRadius: '14px',
        padding: compact ? '8px 10px' : '10px 14px',
        minWidth: compact ? '138px' : '164px',
        border: isActive
          ? '1.5px solid #22d3ee'
          : isMe
            ? '1px solid rgba(34, 211, 238, 0.35)'
            : '1px solid rgba(148, 163, 184, 0.2)',
        transition: 'all 180ms ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
          {player.isBot ? (
            <Bot size={14} color="#a855f7" />
          ) : (
            <User size={14} color={isMe ? '#22d3ee' : '#94a3b8'} />
          )}
          <span
            style={{
              fontWeight: 700,
              fontSize: '0.85rem',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              color: isMe ? '#22d3ee' : '#f8fafc',
            }}
          >
            {player.name}
          </span>
          {isHost && (
            <span title="Host" style={{ display: 'inline-flex' }}>
              <Crown size={12} color="#fbbf24" />
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {isDealer && (
            <span
              title="Dealer"
              style={{
                fontSize: '0.65rem',
                fontWeight: 800,
                padding: '1px 5px',
                borderRadius: '999px',
                background: 'rgba(251, 191, 36, 0.2)',
                color: '#fbbf24',
                border: '1px solid rgba(251, 191, 36, 0.45)',
              }}
            >
              D
            </span>
          )}
          {!player.isBot && !player.connected && (
            <span title="Disconnected" style={{ display: 'inline-flex' }}>
              <WifiOff size={12} color="#fb7185" />
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.76rem' }}>
        <span style={{ color: '#94a3b8' }}>
          Score:{' '}
          <strong style={{ color: player.totalScore >= 0 ? '#f8fafc' : '#fb7185' }}>
            {player.totalScore}
          </strong>
        </span>

        {player.bid !== null ? (
          <span
            style={{
              padding: '2px 7px',
              borderRadius: '999px',
              fontWeight: 700,
              background: metBid ? 'rgba(52, 211, 153, 0.16)' : 'rgba(34, 211, 238, 0.12)',
              color: metBid ? '#34d399' : '#22d3ee',
              border: metBid
                ? '1px solid rgba(52, 211, 153, 0.4)'
                : '1px solid rgba(34, 211, 238, 0.3)',
            }}
          >
            {player.tricksWon}/{player.bid}
          </span>
        ) : (
          <span style={{ color: '#64748b', fontSize: '0.73rem' }}>
            {player.handCount > 0 ? `${player.handCount} cards` : 'Ready'}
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

  // Perspective mapping so mySeatIndex is always South (bottom)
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
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '10px 14px 14px',
        gap: '10px',
        maxWidth: '1240px',
        margin: '0 auto',
      }}
    >
      {/* Top HUD */}
      <header
        className="neon-panel"
        style={{
          borderRadius: '16px',
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            className="font-display"
            style={{
              fontWeight: 800,
              fontSize: '1.1rem',
              letterSpacing: '0.1em',
              color: '#22d3ee',
            }}
          >
            GHOCHI
          </span>

          {game.mode === 'online' && game.roomCode ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={handleCopyInvite}
              style={{
                padding: '4px 10px',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                borderColor: 'rgba(168, 85, 247, 0.4)',
              }}
              title="Copy shareable invite link"
            >
              <Wifi size={13} color="#c084fc" />
              Room: <strong style={{ letterSpacing: '0.08em' }}>{game.roomCode}</strong>
              {copiedCode ? <Check size={13} color="#34d399" /> : <Copy size={13} />}
            </button>
          ) : (
            <span
              style={{
                fontSize: '0.78rem',
                padding: '4px 10px',
                borderRadius: '999px',
                background: 'rgba(34, 211, 238, 0.12)',
                color: '#22d3ee',
                fontWeight: 600,
              }}
            >
              Solo vs Bots
            </span>
          )}
        </div>

        {/* Round & Trick Status */}
        {game.phase !== 'lobby' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.85rem' }}>
            <span>
              Round <strong style={{ color: '#22d3ee' }}>{game.roundNumber}</strong>
            </span>
            <span style={{ color: '#475569' }}>•</span>
            <span>
              Trick <strong>{game.trickNumber}</strong>/13
            </span>
            <span style={{ color: '#475569' }}>•</span>
            <span>
              Goal <strong style={{ color: '#fbbf24' }}>{game.targetScore}</strong>
            </span>
          </div>
        )}

        {/* Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={onToggleSound}
            style={{ padding: '7px 10px' }}
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} color="#64748b" />}
          </button>

          {game.phase !== 'lobby' && (
            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenScoreboard}
              style={{ padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
            >
              <Trophy size={15} color="#fbbf24" /> Scores
            </button>
          )}

          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenRules}
            style={{ padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
          >
            <BookOpen size={15} color="#22d3ee" /> Rules
          </button>

          {game.mode === 'online' && onSendChat && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setChatOpen((v) => !v)}
              style={{ padding: '7px 10px', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.82rem' }}
            >
              <MessageSquare size={15} color="#c084fc" />
              {chatMessages.length > 0 && <span>{chatMessages.length}</span>}
            </button>
          )}

          <button
            type="button"
            className="btn-ghost"
            onClick={onLeave}
            style={{ padding: '7px 10px', color: '#fb7185' }}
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
            padding: '8px 16px',
            borderRadius: '10px',
            background: 'rgba(251, 113, 133, 0.16)',
            border: '1px solid rgba(251, 113, 133, 0.45)',
            color: '#fecdd3',
            fontSize: '0.86rem',
          }}
        >
          {actionError}
        </div>
      )}

      {/* Main 4-Seat Table Area */}
      <main
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateRows: 'auto 1fr auto',
          gap: '10px',
          alignItems: 'center',
        }}
      >
        {/* North Player */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <SeatBadge
            player={game.players[northSeat]}
            isMe={false}
            isActive={game.phase !== 'lobby' && game.phase !== 'round_end' && game.phase !== 'game_over' && game.currentTurn === northSeat}
            isDealer={game.phase !== 'lobby' && game.dealerIndex === northSeat}
            isHost={game.mode === 'online' && game.hostSeatIndex === northSeat}
          />
        </div>

        {/* Middle Row: West + Felt Table + East */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'auto minmax(280px, 640px) auto',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
          }}
        >
          {/* West Player */}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <SeatBadge
              player={game.players[westSeat]}
              isMe={false}
              isActive={game.phase !== 'lobby' && game.phase !== 'round_end' && game.phase !== 'game_over' && game.currentTurn === westSeat}
              isDealer={game.phase !== 'lobby' && game.dealerIndex === westSeat}
              isHost={game.mode === 'online' && game.hostSeatIndex === westSeat}
              compact
            />
          </div>

          {/* Center Lounge Table */}
          <div
            className="lounge-table"
            style={{
              minHeight: '295px',
              borderRadius: '36px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            {/* ONLINE LOBBY OVERLAY */}
            {game.phase === 'lobby' && (
              <div style={{ width: '100%', maxWidth: '460px', textAlign: 'center', zIndex: 2 }}>
                <h2 className="font-display" style={{ fontSize: '1.15rem', marginBottom: '6px', color: '#22d3ee' }}>
                  4-PLAYER ONLINE TABLE
                </h2>
                <p style={{ color: '#94a3b8', fontSize: '0.86rem', marginBottom: '14px' }}>
                  Share room code <strong style={{ color: '#f8fafc', letterSpacing: '0.1em' }}>{game.roomCode}</strong> ({humanSeatedCount}/4 humans seated)
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '16px' }}>
                  {game.players.map((p) => {
                    const isEmpty = p.id.startsWith('empty-');
                    return (
                      <div
                        key={p.seatIndex}
                        style={{
                          padding: '9px 12px',
                          borderRadius: '10px',
                          background: 'rgba(9, 13, 24, 0.72)',
                          border: isEmpty
                            ? '1px dashed rgba(148, 163, 184, 0.28)'
                            : p.ready
                              ? '1px solid rgba(52, 211, 153, 0.5)'
                              : '1px solid rgba(148, 163, 184, 0.25)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.82rem',
                        }}
                      >
                        <span style={{ color: isEmpty ? '#64748b' : '#f8fafc', fontWeight: 600 }}>
                          {p.name}
                        </span>
                        {!isEmpty && (
                          <span style={{ fontSize: '0.72rem', color: p.ready ? '#34d399' : '#fbbf24', fontWeight: 700 }}>
                            {p.seatIndex === game.hostSeatIndex ? 'HOST' : p.ready ? 'READY' : 'WAIT'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px' }}>
                  <button type="button" className="btn-ghost" onClick={handleCopyInvite} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {copiedCode ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
                    {copiedCode ? 'Invite Copied!' : 'Copy Invite Link'}
                  </button>

                  {!isHost && onToggleReady && (
                    <button type="button" className="btn-neon" onClick={onToggleReady}>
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
                      >
                        Start 4-Player Match
                      </button>
                      {humanSeatedCount < 4 && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => onStartOnline(true)}
                          style={{ borderColor: 'rgba(168, 85, 247, 0.45)', color: '#e9d5ff' }}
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
              <div style={{ width: '100%', maxWidth: '440px', textAlign: 'center', zIndex: 2 }}>
                <div
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    color: '#22d3ee',
                    marginBottom: '6px',
                  }}
                >
                  Phase 1 • Open Score Prediction
                </div>

                {isMyTurn ? (
                  <>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '12px' }}>
                      Predict your tricks for Round {game.roundNumber}
                    </h3>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(6, 1fr)',
                        gap: '8px',
                        marginBottom: '10px',
                      }}
                    >
                      {Array.from({ length: MAX_BID - MIN_BID + 1 }, (_, i) => MIN_BID + i).map(
                        (num) => (
                          <button
                            key={num}
                            type="button"
                            className="btn-ghost"
                            onClick={() => onBid(num)}
                            style={{
                              padding: '10px 0',
                              fontWeight: 800,
                              fontSize: '1rem',
                              borderColor: 'rgba(34, 211, 238, 0.32)',
                              background: 'rgba(15, 23, 42, 0.85)',
                            }}
                          >
                            {num}
                          </button>
                        ),
                      )}
                    </div>
                    <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      Inspect your cards below before locking your prediction (Min 2, Max 13).
                    </p>
                  </>
                ) : (
                  <div style={{ padding: '18px 10px' }}>
                    <h3 style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: '8px' }}>
                      {game.players[game.currentTurn].name} is predicting...
                    </h3>
                    <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
                      All predictions are disclosed to every player before trick 1 begins.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* PLAYING / TRICK END CENTER */}
            {(game.phase === 'playing' || game.phase === 'trick_end') && (
              <div
                style={{
                  width: '100%',
                  height: '245px',
                  display: 'grid',
                  gridTemplateAreas: `
                    ". north ."
                    "west center east"
                    ". south ."
                  `,
                  gridTemplateColumns: '1fr auto 1fr',
                  gridTemplateRows: '1fr auto 1fr',
                  alignItems: 'center',
                  justifyItems: 'center',
                  gap: '6px',
                }}
              >
                {/* North played card */}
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

                {/* West played card */}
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

                {/* Center status */}
                <div style={{ gridArea: 'center', textAlign: 'center', padding: '0 8px' }}>
                  {game.phase === 'trick_end' && game.lastCompletedTrick ? (
                    <div
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        background: 'rgba(52, 211, 153, 0.16)',
                        border: '1px solid rgba(52, 211, 153, 0.5)',
                        color: '#34d399',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                      }}
                    >
                      {game.players[game.lastCompletedTrick.winnerIndex].name} takes trick!
                    </div>
                  ) : game.currentTrick.length > 0 ? (
                    <div style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>
                      Led: <span style={{ color: '#e2e8f0', fontSize: '0.9rem' }}>{SUIT_SYMBOL[game.currentTrick[0].card.suit]}</span>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>
                      Lead Trick {game.trickNumber}
                    </div>
                  )}
                </div>

                {/* East played card */}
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

                {/* South played card */}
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

          {/* East Player */}
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <SeatBadge
              player={game.players[eastSeat]}
              isMe={false}
              isActive={game.phase !== 'lobby' && game.phase !== 'round_end' && game.phase !== 'game_over' && game.currentTurn === eastSeat}
              isDealer={game.phase !== 'lobby' && game.dealerIndex === eastSeat}
              isHost={game.mode === 'online' && game.hostSeatIndex === eastSeat}
              compact
            />
          </div>
        </div>

        {/* South (You) & Hand */}
        <section style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <SeatBadge
              player={game.players[southSeat]}
              isMe
              isActive={isMyTurn}
              isDealer={game.phase !== 'lobby' && game.dealerIndex === southSeat}
              isHost={game.mode === 'online' && game.hostSeatIndex === southSeat}
            />

            {ruleHint && (
              <div
                style={{
                  padding: '8px 14px',
                  borderRadius: '12px',
                  background: isMyTurn ? 'rgba(34, 211, 238, 0.14)' : 'rgba(15, 23, 42, 0.72)',
                  border: isMyTurn
                    ? '1px solid rgba(34, 211, 238, 0.45)'
                    : '1px solid rgba(148, 163, 184, 0.2)',
                  color: isMyTurn ? '#cffafe' : '#94a3b8',
                  fontSize: '0.85rem',
                  fontWeight: 600,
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
            borderRadius: '16px',
            padding: '12px',
            zIndex: 50,
            border: '1px solid rgba(168, 85, 247, 0.4)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#e9d5ff' }}>Table Chat</span>
            <button type="button" className="btn-ghost" onClick={() => setChatOpen(false)} style={{ padding: '2px 8px', fontSize: '0.75rem' }}>
              Hide
            </button>
          </div>

          <div
            style={{
              height: '150px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              marginBottom: '8px',
              fontSize: '0.8rem',
            }}
          >
            {chatMessages.length === 0 ? (
              <span style={{ color: '#64748b' }}>Say hello to the table!</span>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id}>
                  <strong style={{ color: '#22d3ee' }}>{m.senderName}: </strong>
                  <span style={{ color: '#e2e8f0' }}>{m.text}</span>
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
                background: 'rgba(9, 13, 24, 0.85)',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                color: '#f8fafc',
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
