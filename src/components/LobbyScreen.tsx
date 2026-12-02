import React, { useState } from 'react';
import { Bot, Users, Plus, LogIn, BookOpen, Spade, Sparkles } from 'lucide-react';

interface LobbyScreenProps {
  initialRoomCode?: string;
  playerName: string;
  onChangeName: (name: string) => void;
  onStartSolo: () => void;
  onCreateOnline: () => void;
  onJoinOnline: (roomCode: string) => void;
  onOpenRules: () => void;
  error: string | null;
  connecting: boolean;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  initialRoomCode = '',
  playerName,
  onChangeName,
  onStartSolo,
  onCreateOnline,
  onJoinOnline,
  onOpenRules,
  error,
  connecting,
}) => {
  const [roomInput, setRoomInput] = useState(initialRoomCode);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
    >
      <div style={{ width: '100%', maxWidth: '880px' }}>
        {/* Header Hero */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgba(34, 211, 238, 0.1)',
              border: '1px solid rgba(34, 211, 238, 0.35)',
              color: '#22d3ee',
              fontSize: '0.8rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              marginBottom: '14px',
            }}
          >
            <Spade size={14} /> STRICTLY 4 PLAYERS • RACE TO 360
          </div>

          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(2.4rem, 6vw, 4rem)',
              fontWeight: 800,
              letterSpacing: '0.12em',
              background: 'linear-gradient(135deg, #f8fafc 0%, #22d3ee 52%, #a855f7 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginBottom: '10px',
            }}
          >
            GHOCHI
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '1.02rem', maxWidth: '560px', margin: '0 auto' }}>
            Predict your exact tricks (2–13), climb every suit, unleash Spades to ruin rivals, and claim 360 points first.
          </p>
        </div>

        {/* Main Lounge Card */}
        <div className="neon-panel" style={{ borderRadius: '24px', padding: '26px' }}>
          {/* Player Name Input */}
          <div style={{ marginBottom: '22px' }}>
            <label
              htmlFor="player-name"
              style={{
                display: 'block',
                fontSize: '0.8rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#94a3b8',
                marginBottom: '8px',
              }}
            >
              Your Seat Name
            </label>
            <input
              id="player-name"
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Enter your name..."
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: '12px',
                background: 'rgba(9, 13, 24, 0.85)',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                color: '#f8fafc',
                fontSize: '1rem',
                fontWeight: 600,
                outline: 'none',
              }}
            />
          </div>

          {error && (
            <div
              style={{
                marginBottom: '18px',
                padding: '10px 14px',
                borderRadius: '12px',
                background: 'rgba(251, 113, 133, 0.14)',
                border: '1px solid rgba(251, 113, 133, 0.45)',
                color: '#fecdd3',
                fontSize: '0.9rem',
              }}
            >
              {error}
            </div>
          )}

          {/* Two Mode Columns */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '18px',
            }}
          >
            {/* Mode 1: Solo vs Bots */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                borderRadius: '18px',
                padding: '20px',
                border: '1px solid rgba(34, 211, 238, 0.25)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '10px',
                      background: 'rgba(34, 211, 238, 0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#22d3ee',
                    }}
                  >
                    <Bot size={20} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Single Player vs Bots</h2>
                    <span style={{ fontSize: '0.78rem', color: '#22d3ee', fontWeight: 600 }}>Instant Offline Table</span>
                  </div>
                </div>
                <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.5 }}>
                  Face 3 tactical AI opponents (Viper, Nova &amp; Cipher) who bid smartly, climb suits, and trump with Spades.
                </p>
              </div>

              <button
                type="button"
                className="btn-neon"
                onClick={onStartSolo}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                <Sparkles size={17} /> Play Solo Table
              </button>
            </div>

            {/* Mode 2: 4-Player Online */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                borderRadius: '18px',
                padding: '20px',
                border: '1px solid rgba(168, 85, 247, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '10px',
                      background: 'rgba(168, 85, 247, 0.16)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#c084fc',
                    }}
                  >
                    <Users size={20} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>4 Players Online</h2>
                    <span style={{ fontSize: '0.78rem', color: '#c084fc', fontWeight: 600 }}>Live Multiplayer Room</span>
                  </div>
                </div>
                <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.5 }}>
                  Create a private 4-seat table and share the room code or invite link with friends.
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-neon"
                  disabled={connecting}
                  onClick={onCreateOnline}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
                  }}
                >
                  <Plus size={17} /> {connecting ? 'Connecting...' : 'Create Online Room'}
                </button>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    maxLength={8}
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                    placeholder="ROOM CODE"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(9, 13, 24, 0.85)',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      color: '#f8fafc',
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={connecting || roomInput.trim().length < 4}
                    onClick={() => onJoinOnline(roomInput.trim())}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <LogIn size={16} /> Join
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Rules Footer */}
          <div
            style={{
              marginTop: '20px',
              paddingTop: '16px',
              borderTop: '1px solid rgba(148, 163, 184, 0.14)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.82rem', color: '#94a3b8' }}>
              <span>♠ Spades = Supreme Trump</span>
              <span>↑ Must Climb Higher Card</span>
              <span>★ Perfect Bid = ×10</span>
              <span>✖ Missed Bid = ×-10</span>
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenRules}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}
            >
              <BookOpen size={15} color="#22d3ee" /> View Full Rules
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
