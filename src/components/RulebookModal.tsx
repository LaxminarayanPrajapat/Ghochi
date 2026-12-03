import React from 'react';
import { X, Spade, Target, Trophy, ShieldAlert } from 'lucide-react';

interface RulebookModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulebookModal: React.FC<RulebookModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(10, 6, 4, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        className="neon-panel"
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '88vh',
          overflowY: 'auto',
          borderRadius: '20px',
          padding: '24px',
          border: '1px solid rgba(212, 175, 55, 0.42)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Spade size={22} color="#e5be53" />
            <h2 className="font-display" style={{ fontSize: '1.25rem', letterSpacing: '0.05em', color: '#f6df96' }}>
              GHOCHI OFFICIAL RULES
            </h2>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: '6px 10px' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '0.93rem', lineHeight: 1.55, color: '#e7dcc8' }}>
          <div style={{ background: 'rgba(15, 9, 6, 0.7)', padding: '12px 14px', borderRadius: '10px', borderLeft: '3px solid #e5be53' }}>
            <strong style={{ color: '#faf5e8', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <Target size={16} color="#e5be53" /> 1. Open Prediction (Bid 2 to 13)
            </strong>
            Strictly 4 players, 13 cards each. Before the first trick, every player predicts how many tricks they will win (minimum <strong>2</strong>, maximum <strong>13</strong>) and discloses it to everyone.
          </div>

          <div style={{ background: 'rgba(15, 9, 6, 0.7)', padding: '12px 14px', borderRadius: '10px', borderLeft: '3px solid #dc2626' }}>
            <strong style={{ color: '#faf5e8', marginBottom: '4px', display: 'block' }}>
              2. Must Climb Higher in Led Suit (Unless Trumped)
            </strong>
            Each next player holding the led suit <strong>must play a card higher than the highest card of that suit played so far</strong> (e.g., if 6♥ is winning Hearts, you must play 7♥+ if you have one). Only if you have no higher card in that suit—or if a <strong>Spade (♠)</strong> has already trumped the trick—may you play any card of the led suit.
          </div>

          <div style={{ background: 'rgba(15, 9, 6, 0.7)', padding: '12px 14px', borderRadius: '10px', borderLeft: '3px solid #16a34a' }}>
            <strong style={{ color: '#faf5e8', marginBottom: '4px', display: 'block' }}>
              3. Spade Trump When Void
            </strong>
            If you have no cards in the led suit (♥, ♦, or ♣), you <strong>must play a Spade (♠)</strong> if you have one. Spades trump all other suits and steal the trick. (If you have neither the led suit nor Spades, play any card.)
          </div>

          <div style={{ background: 'rgba(15, 9, 6, 0.7)', padding: '12px 14px', borderRadius: '10px', borderLeft: '3px solid #e5be53' }}>
            <strong style={{ color: '#faf5e8', display: 'block', marginBottom: '4px' }}>
              4. Over-Trumping with Higher Spades
            </strong>
            If a previous player already trumped with a Spade (e.g., 7♠) and you are also void in the led suit, you <strong>must play a Spade higher than the highest Spade played so far</strong> if you have one; if you have no higher Spade, you may pass by playing any card.
          </div>

          <div style={{ background: 'rgba(15, 9, 6, 0.7)', padding: '12px 14px', borderRadius: '10px', borderLeft: '3px solid #f59e0b' }}>
            <strong style={{ color: '#faf5e8', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <ShieldAlert size={16} color="#e5be53" /> 5. Round Scoring Formula
            </strong>
            <ul style={{ paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <li><span style={{ color: '#86efac', fontWeight: 600 }}>Exact target:</span> Bid × 10 (e.g., Bid 5, Won 5 → <strong>+50</strong>)</li>
              <li><span style={{ color: '#f6df96', fontWeight: 600 }}>Exceeded target:</span> Bid × 10 + extra tricks (e.g., Bid 4, Won 6 → <strong>+42</strong>)</li>
              <li><span style={{ color: '#fca5a5', fontWeight: 600 }}>Missed target:</span> Bid × -10 (e.g., Bid 5, Won 3 → <strong>-50</strong>)</li>
            </ul>
          </div>

          <div style={{ background: 'rgba(15, 9, 6, 0.7)', padding: '12px 14px', borderRadius: '10px', borderLeft: '3px solid #22c55e' }}>
            <strong style={{ color: '#faf5e8', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <Trophy size={16} color="#e5be53" /> 6. Race to 360
            </strong>
            First player to reach a cumulative score of <strong>360</strong> or more at the end of a round wins the match! (If multiple players cross 360 in the same round, the highest score wins.)
          </div>
        </div>
      </div>
    </div>
  );
};
