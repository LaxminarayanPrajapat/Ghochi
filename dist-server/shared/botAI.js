import { getCurrentWinningPlay, getLegalCards, MAX_BID, MIN_BID, SUITS, } from './gameEngine.js';
/**
 * Estimates a bot's realistic trick-winning potential (clamped to 2..13).
 * Considers high cards in side suits, Spade trump strength/length, and short-suit trump opportunities.
 */
export function chooseBotBid(hand, existingBids = []) {
    let expectedTricks = 0;
    const bySuit = {
        spades: [],
        hearts: [],
        clubs: [],
        diamonds: [],
    };
    for (const card of hand) {
        bySuit[card.suit].push(card);
    }
    // Evaluate side suits (Hearts, Clubs, Diamonds)
    for (const suit of SUITS) {
        if (suit === 'spades')
            continue;
        const cards = bySuit[suit].sort((a, b) => b.rank - a.rank);
        const count = cards.length;
        const ranks = new Set(cards.map((c) => c.rank));
        if (ranks.has(14)) {
            // Ace almost always wins unless someone is void on trick 1
            expectedTricks += count <= 5 ? 0.95 : 0.75;
        }
        if (ranks.has(13)) {
            if (ranks.has(14)) {
                expectedTricks += count <= 4 ? 0.8 : 0.55;
            }
            else if (count >= 2 && count <= 5) {
                expectedTricks += 0.6;
            }
            else if (count === 1) {
                expectedTricks += 0.25;
            }
        }
        if (ranks.has(12)) {
            if (ranks.has(14) && ranks.has(13) && count <= 4) {
                expectedTricks += 0.55;
            }
            else if (count >= 3 && count <= 5) {
                expectedTricks += 0.3;
            }
        }
    }
    // Evaluate Spades (trump suit)
    const spades = bySuit.spades.sort((a, b) => b.rank - a.rank);
    const spadeCount = spades.length;
    const spadeRanks = new Set(spades.map((c) => c.rank));
    if (spadeRanks.has(14))
        expectedTricks += 1.0;
    if (spadeRanks.has(13))
        expectedTricks += spadeCount >= 2 ? 0.9 : 0.65;
    if (spadeRanks.has(12))
        expectedTricks += spadeCount >= 3 ? 0.75 : 0.45;
    if (spadeRanks.has(11))
        expectedTricks += spadeCount >= 4 ? 0.6 : 0.3;
    // Extra spades beyond 3 often win ruffing tricks
    if (spadeCount >= 4) {
        expectedTricks += (spadeCount - 3) * 0.55;
    }
    // Short-suit ruffing bonus if bot holds at least 2 spades
    if (spadeCount >= 2) {
        for (const suit of SUITS) {
            if (suit === 'spades')
                continue;
            const len = bySuit[suit].length;
            if (len === 0)
                expectedTricks += 0.75;
            else if (len === 1 && bySuit[suit][0].rank < 14)
                expectedTricks += 0.45;
        }
    }
    // Slight caution if table bids are already high (tight competition)
    const totalBidsSoFar = existingBids.reduce((sum, b) => sum + (b ?? 0), 0);
    if (totalBidsSoFar >= 10) {
        expectedTricks -= 0.2;
    }
    // Bots shouldn't overbid recklessly since missing target costs -10 * bid
    const rounded = Math.round(expectedTricks - 0.1);
    return Math.max(MIN_BID, Math.min(MAX_BID, rounded));
}
function isMasterCardInSuit(card, hand, playedCardsThisRound) {
    const seenHigher = new Set([...hand, ...playedCardsThisRound]
        .filter((c) => c.suit === card.suit && c.rank > card.rank)
        .map((c) => c.rank));
    const possibleHigherCount = 14 - card.rank;
    return seenHigher.size >= possibleHigherCount;
}
/**
 * Selects a smart legal card for the bot based on Ghochi rules, target bid progress,
 * and remaining unplayed high cards.
 */
export function chooseBotCard(state, seatIndex) {
    const player = state.players[seatIndex];
    const legal = getLegalCards(player.hand, state.currentTrick);
    if (legal.length === 1) {
        return legal[0];
    }
    const bid = player.bid ?? MIN_BID;
    const needsTricks = player.tricksWon < bid;
    const sortedAsc = [...legal].sort((a, b) => a.rank - b.rank);
    const sortedDesc = [...legal].sort((a, b) => b.rank - a.rank);
    // Leading a trick
    if (state.currentTrick.length === 0) {
        if (needsTricks) {
            // Cash guaranteed master cards (e.g. Ace or uncontested King/Queen) in non-spade suits first
            const nonSpadeMasters = sortedDesc.filter((c) => c.suit !== 'spades' && isMasterCardInSuit(c, player.hand, state.playedCardsThisRound));
            if (nonSpadeMasters.length > 0) {
                return nonSpadeMasters[0];
            }
            // Otherwise lead master spade if holding one and strong spade length, or lead low to preserve winners
            const spadeMasters = sortedDesc.filter((c) => c.suit === 'spades' && isMasterCardInSuit(c, player.hand, state.playedCardsThisRound));
            if (spadeMasters.length > 0 && player.hand.filter((c) => c.suit === 'spades').length >= 3) {
                return spadeMasters[0];
            }
            // Lead lowest card of longest non-spade suit to probe/void
            const nonSpades = sortedAsc.filter((c) => c.suit !== 'spades');
            if (nonSpades.length > 0) {
                return nonSpades[0];
            }
            return sortedAsc[0];
        }
        else {
            // Already met bid: lead lowest non-spade card to avoid taking unnecessary extras or wasting trumps
            const nonSpades = sortedAsc.filter((c) => c.suit !== 'spades');
            return nonSpades.length > 0 ? nonSpades[0] : sortedAsc[0];
        }
    }
    // Following in an existing trick
    const ledSuit = state.currentTrick[0].card.suit;
    const currentWinner = getCurrentWinningPlay(state.currentTrick);
    const isLastToPlay = state.currentTrick.length === 3;
    const canBeatCurrentWinner = (card) => {
        if (currentWinner.card.suit === 'spades') {
            return card.suit === 'spades' && card.rank > currentWinner.card.rank;
        }
        if (card.suit === 'spades')
            return true;
        return card.suit === ledSuit && card.rank > currentWinner.card.rank;
    };
    const winningOptions = sortedAsc.filter(canBeatCurrentWinner);
    const nonWinningOptions = sortedAsc.filter((c) => !canBeatCurrentWinner(c));
    if (needsTricks) {
        if (winningOptions.length > 0) {
            // If we are last to play, win as cheaply as possible!
            if (isLastToPlay) {
                return winningOptions[0];
            }
            // If playing a master card or strong winner, take it; otherwise win with cheapest high enough or highest if mid-trick
            const masterWinner = winningOptions.find((c) => isMasterCardInSuit(c, player.hand, state.playedCardsThisRound));
            if (masterWinner)
                return masterWinner;
            // If we have to follow suit higher anyway (Rule 2), prefer winning cleanly without burning Ace if a lower winner exists unless needed
            return winningOptions[0];
        }
        // Cannot win the trick: dump lowest useless card (prefer non-spade)
        const lowNonSpade = sortedAsc.filter((c) => c.suit !== 'spades');
        return lowNonSpade.length > 0 ? lowNonSpade[0] : sortedAsc[0];
    }
    else {
        // Bid already met: avoid winning if possible!
        if (nonWinningOptions.length > 0) {
            // Dump highest safe non-winning card (prefer non-spade) so we don't accidentally win later tricks
            const nonSpadeSafe = nonWinningOptions.filter((c) => c.suit !== 'spades');
            if (nonSpadeSafe.length > 0) {
                return nonSpadeSafe[nonSpadeSafe.length - 1];
            }
            return nonWinningOptions[nonWinningOptions.length - 1];
        }
        // Forced to win (e.g. must follow higher under Rule 2 or forced trump): play lowest legal card
        return sortedAsc[0];
    }
}
