import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, X, ArrowRight, RotateCcw, Home } from 'lucide-react';
import { ClientGameView } from '@shared/types';

interface ScoreboardModalProps {
  game: ClientGameView;
  open: boolean;
  onClose?: () => void;
  onNextRound?: () => void;
  onLeave?: () => void;
}

export const ScoreboardModal: React.FC<ScoreboardModalProps> = ({
  game,
  open,
  onClose,
  onNextRound,
  onLeave,
}) => {
  const isRoundEnd = game.phase === 'round_end';
  const isGameOver = game.phase === 'game_over';
  const latestRound = game.roundHistory[game.roundHistory.length - 1];
  const isHost = game.mode === 'solo' || game.mySeatIndex === game.hostSeatIndex;

  useEffect(() => {
    if (open && isGameOver) {
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#e5be53', '#f6df96', '#16a34a', '#b91c1c'],
      });
    }
  }, [open, isGameOver]);

  if (!open) return null;

  const sortedStandings = [...game.players].sort((a, b) => b.totalScore - a.totalScore);
  const winnerSeat = game.winnerIndices[0];
  const winnerPlayer = winnerSeat !== undefined ? game.players[winnerSeat] : null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        background: 'rgba(10, 6, 4, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={!isRoundEnd && !isGameOver ? onClose : undefined}
    >
      <div
        className="neon-panel"
        style={{
          width: '100%',
          maxWidth: '720px',
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: '20px',
          padding: '24px',
          border: isGameOver
            ? '2px solid rgba(229, 190, 83, 0.7)'
            : '1px solid rgba(212, 175, 55, 0.38)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: '10px',
                background: 'rgba(229, 190, 83, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(229, 190, 83, 0.4)',
              }}
            >
              <Trophy size={22} color="#e5be53" />
            </div>
            <div>
              <h2 className="font-display" style={{ fontSize: '1.25rem', letterSpacing: '0.05em', color: '#f6df96' }}>
                {isGameOver
                  ? `${winnerPlayer?.name ?? 'Champion'} Wins Ghochi!`
                  : isRoundEnd
                    ? `Round ${game.roundNumber} Complete`
                    : `Scoreboard — Target ${game.targetScore}`}
              </h2>
              <p style={{ color: '#cbbba0', fontSize: '0.85rem' }}>
                {isGameOver
                  ? `Reached ${winnerPlayer?.totalScore ?? 360}+ points in ${game.roundNumber} rounds`
                  : `First player to ${game.targetScore} points claims victory`}
              </p>
            </div>
          </div>

          {!isRoundEnd && !isGameOver && onClose && (
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: '6px 10px' }}>
              <X size={18} />
            </button>
          )}
        </div>

        {/* Standings progress bars */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: '10px',
            marginBottom: '20px',
          }}
        >
          {sortedStandings.map((p, rankIdx) => {
            const pct = Math.max(0, Math.min(100, Math.round((p.totalScore / game.targetScore) * 100)));
            const isWinner = game.winnerIndices.includes(p.seatIndex);
            const roundEntry = latestRound?.players.find((rp) => rp.seatIndex === p.seatIndex);

            return (
              <div
                key={p.seatIndex}
                style={{
                  background: 'rgba(15, 9, 6, 0.72)',
                  borderRadius: '12px',
                  padding: '12px',
                  border: isWinner
                    ? '1.5px solid #e5be53'
                    : p.seatIndex === game.mySeatIndex
                      ? '1px solid rgba(229, 190, 83, 0.45)'
                      : '1px solid rgba(212, 175, 55, 0.18)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#cbbba0', fontWeight: 600 }}>
                    #{rankIdx + 1} {p.seatIndex === game.mySeatIndex ? '(You)' : ''}
                  </span>
                  {roundEntry && (isRoundEnd || isGameOver) && (
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: roundEntry.roundScore >= 0 ? '#86efac' : '#fca5a5',
                      }}
                    >
                      {roundEntry.roundScore >= 0 ? `+${roundEntry.roundScore}` : roundEntry.roundScore}
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {p.name}
                </div>
                <div className="font-display" style={{ fontSize: '1.35rem', color: isWinner ? '#f6df96' : '#faf5e8', marginBottom: '8px' }}>
                  {p.totalScore}
                  <span style={{ fontSize: '0.75rem', color: '#9c8b70', marginLeft: '4px' }}>/ {game.targetScore}</span>
                </div>
                <div style={{ height: '6px', background: 'rgba(65, 44, 30, 0.65)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: isWinner
                        ? 'linear-gradient(90deg, #e5be53, #f6df96)'
                        : 'linear-gradient(90deg, #16a34a, #e5be53)',
                      transition: 'width 400ms ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Latest round breakdown */}
        {latestRound && (
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#e5be53', marginBottom: '8px' }}>
              Round {latestRound.roundNumber} Breakdown
            </h3>
            <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid rgba(212, 175, 55, 0.22)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(15, 9, 6, 0.88)', color: '#cbbba0', textAlign: 'left' }}>
                    <th style={{ padding: '10px 12px' }}>Player</th>
                    <th style={{ padding: '10px 12px' }}>Target Bid</th>
                    <th style={{ padding: '10px 12px' }}>Tricks Won</th>
                    <th style={{ padding: '10px 12px' }}>Result</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Round Pts</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {latestRound.players.map((rp) => (
                    <tr key={rp.seatIndex} style={{ borderTop: '1px solid rgba(212, 175, 55, 0.12)' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 600 }}>
                        {rp.name} {rp.seatIndex === game.mySeatIndex ? '★' : ''}
                      </td>
                      <td style={{ padding: '10px 12px' }}>{rp.bid}</td>
                      <td style={{ padding: '10px 12px' }}>{rp.tricksWon}</td>
                      <td style={{ padding: '10px 12px' }}>
                        {rp.status === 'exact' && (
                          <span style={{ color: '#86efac', fontWeight: 600 }}>Perfect (×10)</span>
                        )}
                        {rp.status === 'over' && (
                          <span style={{ color: '#f6df96', fontWeight: 600 }}>
                            +{rp.tricksWon - rp.bid} Extra
                          </span>
                        )}
                        {rp.status === 'failed' && (
                          <span style={{ color: '#fca5a5', fontWeight: 600 }}>Missed (×-10)</span>
                        )}
                      </td>
                      <td
                        style={{
                          padding: '10px 12px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: rp.roundScore >= 0 ? '#86efac' : '#fca5a5',
                        }}
                      >
                        {rp.roundScore >= 0 ? `+${rp.roundScore}` : rp.roundScore}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700 }}>
                        {rp.totalScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Round-by-round history */}
        {game.roundHistory.length > 1 && (
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#e5be53', marginBottom: '8px' }}>
              All Rounds History
            </h3>
            <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid rgba(212, 175, 55, 0.22)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(15, 9, 6, 0.88)', color: '#cbbba0' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Rnd</th>
                    {game.players.map((p) => (
                      <th key={p.seatIndex} style={{ padding: '8px 10px', textAlign: 'right' }}>
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {game.roundHistory.map((rh) => (
                    <tr key={rh.roundNumber} style={{ borderTop: '1px solid rgba(212, 175, 55, 0.12)' }}>
                      <td style={{ padding: '7px 10px', color: '#cbbba0' }}>R{rh.roundNumber}</td>
                      {rh.players.map((rp) => (
                        <td key={rp.seatIndex} style={{ padding: '7px 10px', textAlign: 'right' }}>
                          <span style={{ color: rp.roundScore >= 0 ? '#86efac' : '#fca5a5', fontWeight: 600 }}>
                            {rp.roundScore >= 0 ? `+${rp.roundScore}` : rp.roundScore}
                          </span>
                          <span style={{ color: '#9c8b70', marginLeft: '5px' }}>({rp.bid}/{rp.tricksWon})</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
          {(isRoundEnd || isGameOver) && onLeave && (
            <button type="button" className="btn-ghost" onClick={onLeave} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Home size={16} /> Back to Lounge
            </button>
          )}
          {isRoundEnd && onNextRound && (
            isHost ? (
              <button type="button" className="btn-neon" onClick={onNextRound} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                Start Round {game.roundNumber + 1} <ArrowRight size={17} />
              </button>
            ) : (
              <span style={{ color: '#cbbba0', fontSize: '0.88rem', alignSelf: 'center' }}>
                Waiting for host to deal Round {game.roundNumber + 1}...
              </span>
            )
          )}
          {isGameOver && onNextRound && (
            isHost ? (
              <button type="button" className="btn-neon" onClick={onNextRound} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <RotateCcw size={17} /> Play Rematch
              </button>
            ) : (
              <span style={{ color: '#cbbba0', fontSize: '0.88rem', alignSelf: 'center' }}>
                Waiting for host to start rematch...
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
};
