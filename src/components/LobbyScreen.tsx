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
        {/* Classic Parlor Header */}
        <div style={{ textAlign: 'center', marginBottom: '26px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 16px',
              borderRadius: '999px',
              background: 'rgba(13, 74, 43, 0.72)',
              border: '1px solid rgba(229, 190, 83, 0.45)',
              color: '#f6df96',
              fontSize: '0.78rem',
              fontWeight: 700,
              letterSpacing: '0.1em',
              marginBottom: '14px',
            }}
          >
            <Spade size={14} /> STRICTLY 4 PLAYERS • RACE TO 360
          </div>

          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(2.5rem, 6vw, 4.1rem)',
              fontWeight: 800,
              letterSpacing: '0.14em',
              background: 'linear-gradient(180deg, #fff6dc 0%, #e5be53 62%, #b58522 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: '0 6px 24px rgba(0, 0, 0, 0.5)',
              marginBottom: '10px',
            }}
          >
            GHOCHI
          </h1>
          <p style={{ color: '#cbbba0', fontSize: '1.02rem', maxWidth: '560px', margin: '0 auto' }}>
            Predict your exact tricks (2–13), climb every suit, trump with Spades, and reach 360 points first at the emerald table.
          </p>
        </div>

        {/* Main Wooden & Felt Card Board Panel */}
        <div
          className="neon-panel"
          style={{
            borderRadius: '22px',
            padding: '26px',
            border: '2px solid rgba(212, 175, 55, 0.35)',
          }}
        >
          {/* Player Name Input */}
          <div style={{ marginBottom: '22px' }}>
            <label
              htmlFor="player-name"
              style={{
                display: 'block',
                fontSize: '0.78rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: '#e5be53',
                marginBottom: '8px',
              }}
            >
              Player Name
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
                borderRadius: '10px',
                background: 'rgba(15, 9, 6, 0.85)',
                border: '1px solid rgba(212, 175, 55, 0.32)',
                color: '#faf5e8',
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
                borderRadius: '10px',
                background: 'rgba(185, 28, 28, 0.2)',
                border: '1px solid rgba(248, 113, 113, 0.45)',
                color: '#fecaca',
                fontSize: '0.9rem',
              }}
            >
              {error}
            </div>
          )}

          {/* Two Mode Cards */}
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
                background: 'radial-gradient(circle at top, rgba(17, 88, 52, 0.45), rgba(14, 38, 25, 0.72))',
                borderRadius: '16px',
                padding: '20px',
                border: '1px solid rgba(212, 175, 55, 0.3)',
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
                      background: 'rgba(229, 190, 83, 0.14)',
                      border: '1px solid rgba(229, 190, 83, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#f6df96',
                    }}
                  >
                    <Bot size={20} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Single Player vs Bots</h2>
                    <span style={{ fontSize: '0.78rem', color: '#e5be53', fontWeight: 600 }}>Classic Offline Table</span>
                  </div>
                </div>
                <p style={{ color: '#cbbba0', fontSize: '0.88rem', lineHeight: 1.5 }}>
                  Play against 3 smart bot opponents (Viper, Nova &amp; Cipher) following every traditional Ghochi rule.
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
                background: 'radial-gradient(circle at top, rgba(48, 28, 17, 0.75), rgba(24, 14, 9, 0.85))',
                borderRadius: '16px',
                padding: '20px',
                border: '1px solid rgba(212, 175, 55, 0.3)',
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
                      background: 'rgba(185, 28, 28, 0.2)',
                      border: '1px solid rgba(229, 190, 83, 0.32)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#f6df96',
                    }}
                  >
                    <Users size={20} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>4 Players Online</h2>
                    <span style={{ fontSize: '0.78rem', color: '#e5be53', fontWeight: 600 }}>Private Multiplayer Room</span>
                  </div>
                </div>
                <p style={{ color: '#cbbba0', fontSize: '0.88rem', lineHeight: 1.5 }}>
                  Create a 4-seat parlor table and share the room code or invite link with friends.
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
                    background: 'linear-gradient(180deg, #1b7a48 0%, #0f4e2d 100%)',
                    color: '#faf5e8',
                    borderColor: 'rgba(229, 190, 83, 0.65)',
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
                      background: 'rgba(15, 9, 6, 0.85)',
                      border: '1px solid rgba(212, 175, 55, 0.3)',
                      color: '#faf5e8',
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
              borderTop: '1px solid rgba(212, 175, 55, 0.2)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.82rem', color: '#cbbba0' }}>
              <span>♠ Spades = Supreme Trump</span>
              <span>♥ ♦ ♣ Must Climb Higher</span>
              <span>★ Perfect Bid = ×10</span>
              <span>✖ Missed Bid = ×-10</span>
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenRules}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}
            >
              <BookOpen size={15} color="#e5be53" /> View Full Rules
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
