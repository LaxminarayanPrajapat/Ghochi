import React from 'react';
import { Card, Suit } from '@shared/types';
import { formatRank } from '@shared/gameEngine';

interface PlayingCardProps {
  card: Card;
  playable?: boolean;
  locked?: boolean;
  winning?: boolean;
  compact?: boolean;
  animateIn?: boolean;
  onClick?: () => void;
  title?: string;
}

const SUIT_META: Record<
  Suit,
  { symbol: string; color: string; glow: string; label: string }
> = {
  spades: {
    symbol: '♠',
    color: '#22d3ee',
    glow: '0 0 10px rgba(34, 211, 238, 0.7)',
    label: 'Spades (Trump)',
  },
  hearts: {
    symbol: '♥',
    color: '#fb7185',
    glow: '0 0 10px rgba(251, 113, 133, 0.55)',
    label: 'Hearts',
  },
  diamonds: {
    symbol: '♦',
    color: '#fbbf24',
    glow: '0 0 10px rgba(251, 191, 36, 0.5)',
    label: 'Diamonds',
  },
  clubs: {
    symbol: '♣',
    color: '#c084fc',
    glow: '0 0 10px rgba(192, 132, 252, 0.55)',
    label: 'Clubs',
  },
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  playable = false,
  locked = false,
  winning = false,
  compact = false,
  animateIn = false,
  onClick,
  title,
}) => {
  const meta = SUIT_META[card.suit];
  const rankLabel = formatRank(card.rank);

  const classNames = [
    'playing-card',
    `suit-${card.suit}`,
    compact ? 'compact' : '',
    playable ? 'playable' : '',
    locked ? 'locked' : '',
    winning ? 'winning-card' : '',
    animateIn ? 'animate-card-in' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cornerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    lineHeight: 1,
  };

  return (
    <button
      type="button"
      className={classNames}
      onClick={playable ? onClick : undefined}
      disabled={!playable && Boolean(onClick)}
      title={title ?? `${rankLabel} of ${meta.label}`}
      aria-label={`${rankLabel} of ${card.suit}`}
      style={{
        color: meta.color,
      }}
    >
      {/* Top-left corner */}
      <div style={{ ...cornerStyle, alignSelf: 'flex-start' }}>
        <span
          style={{
            fontSize: compact ? '0.9rem' : '1rem',
            fontWeight: 800,
            letterSpacing: '-0.03em',
          }}
        >
          {rankLabel}
        </span>
        <span style={{ fontSize: compact ? '0.78rem' : '0.88rem' }}>{meta.symbol}</span>
      </div>

      {/* Center pip */}
      <div
        style={{
          alignSelf: 'center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: compact ? '1.65rem' : '1.95rem',
          textShadow: meta.glow,
          lineHeight: 1,
        }}
      >
        {meta.symbol}
      </div>

      {/* Bottom-right corner */}
      <div style={{ ...cornerStyle, alignSelf: 'flex-end', transform: 'rotate(180deg)' }}>
        <span
          style={{
            fontSize: compact ? '0.9rem' : '1rem',
            fontWeight: 800,
            letterSpacing: '-0.03em',
          }}
        >
          {rankLabel}
        </span>
        <span style={{ fontSize: compact ? '0.78rem' : '0.88rem' }}>{meta.symbol}</span>
      </div>
    </button>
  );
};
