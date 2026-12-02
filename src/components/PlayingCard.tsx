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
  { symbol: string; color: string; label: string }
> = {
  spades: {
    symbol: '♠',
    color: '#111827',
    label: 'Spades (Trump)',
  },
  hearts: {
    symbol: '♥',
    color: '#b91c1c',
    label: 'Hearts',
  },
  diamonds: {
    symbol: '♦',
    color: '#b91c1c',
    label: 'Diamonds',
  },
  clubs: {
    symbol: '♣',
    color: '#111827',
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
  const isCourt = card.rank >= 11 && card.rank <= 13;
  const isAceOfSpades = card.suit === 'spades' && card.rank === 14;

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
    zIndex: 1,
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
      {/* Top-left corner index */}
      <div style={{ ...cornerStyle, alignSelf: 'flex-start' }}>
        <span
          style={{
            fontSize: compact ? '0.88rem' : '0.98rem',
            fontWeight: 800,
            letterSpacing: '-0.04em',
            fontFamily: 'Georgia, serif',
          }}
        >
          {rankLabel}
        </span>
        <span style={{ fontSize: compact ? '0.76rem' : '0.86rem' }}>{meta.symbol}</span>
      </div>

      {/* Center pip / court crest */}
      <div
        style={{
          alignSelf: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1,
          zIndex: 1,
        }}
      >
        {isAceOfSpades ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: compact ? '34px' : '40px',
              height: compact ? '34px' : '40px',
              borderRadius: '999px',
              border: '1.5px solid #b8942e',
              background: 'radial-gradient(circle, rgba(212,175,55,0.14), transparent)',
              fontSize: compact ? '1.65rem' : '1.95rem',
            }}
          >
            ♠
          </div>
        ) : isCourt ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: compact ? '3px 7px' : '4px 9px',
              borderRadius: '5px',
              border: `1px solid ${card.suit === 'hearts' || card.suit === 'diamonds' ? 'rgba(185,28,28,0.3)' : 'rgba(17,24,39,0.25)'}`,
              background: 'rgba(212, 175, 55, 0.08)',
            }}
          >
            <span
              style={{
                fontFamily: 'Cinzel, Georgia, serif',
                fontWeight: 800,
                fontSize: compact ? '0.95rem' : '1.15rem',
                lineHeight: 1,
              }}
            >
              {rankLabel}
            </span>
            <span style={{ fontSize: compact ? '0.8rem' : '0.95rem', marginTop: '1px' }}>
              {meta.symbol}
            </span>
          </div>
        ) : (
          <span
            style={{
              fontSize: compact ? '1.75rem' : '2.1rem',
            }}
          >
            {meta.symbol}
          </span>
        )}
      </div>

      {/* Bottom-right corner index */}
      <div style={{ ...cornerStyle, alignSelf: 'flex-end', transform: 'rotate(180deg)' }}>
        <span
          style={{
            fontSize: compact ? '0.88rem' : '0.98rem',
            fontWeight: 800,
            letterSpacing: '-0.04em',
            fontFamily: 'Georgia, serif',
          }}
        >
          {rankLabel}
        </span>
        <span style={{ fontSize: compact ? '0.76rem' : '0.86rem' }}>{meta.symbol}</span>
      </div>
    </button>
  );
};
