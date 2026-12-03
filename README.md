Ghochi is a full-stack 4-player trick-taking web card game built with React, TypeScript, Vite, Express, and Socket.IO.

Players openly predict their tricks (2–13) before each round, climb higher cards in the led suit, trump with Spades (♠), or strategically pass when unable to beat a higher Spade on the table. Round scores reward exact predictions (bid × 10), add bonuses for over-tricks (bid × 10 + extra), and penalize missed bids (bid × -10) in a race to 360 points.

Features:

Two Game Modes: Instant Single Player vs Bots and real-time 4 Players Online rooms with invite codes, ready checks, reconnect tokens, and table chat.
Traditional Tabletop UI: Emerald felt board, mahogany trim, ivory playing cards, and responsive layouts tailored for desktop, portrait mobile, and horizontal (landscape) mobile play.
In-Memory Architecture: Runs complete matches from deal to 360-point victory with no external database required.
