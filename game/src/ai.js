// ai.js — the Ashen Rival: telegraphed intent and greedy, readable play.

import { cardCost, LANES } from './cards.js';
import { cardPower, unopposedDamage } from './rules.js';

/**
 * Choose the gates the Rival will eye this round. The telegraph is honest:
 * the Rival always contests an eyed gate if it holds a card that can win or
 * tie it, and the player can plan around that.
 */
export function planIntent(state) {
  const hand = state.rival.hand;
  const strongest = hand.reduce((best, c) => Math.max(best, c.rank), 0);
  const order = LANES.map((_, i) => i).sort(() => state.rng() - 0.5);
  const eyed = [order[0]];
  // A strong hand (or a late round) eyes a second gate.
  if (strongest >= 7 || state.round >= 5) eyed.push(order[1]);
  return eyed.sort((a, b) => a - b);
}

/**
 * Pick the Rival's plays after seeing the player's gates.
 * Strategy, in order:
 *  1. In each eyed gate, play the cheapest card that wins; failing that, the
 *     cheapest that ties; failing that, concede the gate.
 *  2. With leftover energy, strike an uneyed empty gate with the lowest card
 *     that still stings (rank 4+), or contest an uneyed gate it can win cheaply.
 *  3. Hold everything else — the Rival never wastes a Sovereign on a lost gate.
 */
export function choosePlays(state) {
  const plays = [];
  let energy = state.rival.energy;
  const hand = state.rival.hand.slice();
  const playedRanks = [];
  let prevSuit = null;

  const affordable = () => hand.filter((c) => cardCost(c) <= energy);
  const ctx = (opposing) => ({ prevSuit, playedRanks, opposing });

  const commit = (card, lane) => {
    plays.push({ card, lane });
    energy -= cardCost(card);
    hand.splice(hand.indexOf(card), 1);
    playedRanks.push(card.rank);
    prevSuit = card.suit;
  };

  const cheapestWinning = (lane) => {
    const foe = state.lanes[lane].player;
    if (!foe) return null;
    let best = null;
    for (const card of affordable()) {
      const mine = cardPower(card, ctx(foe)).total;
      const foeVsMe = cardPower(foe, { ...state.playerCtx, opposing: card }).total;
      if (mine > foeVsMe && (!best || cardCost(card) < cardCost(best) || (cardCost(card) === cardCost(best) && card.rank < best.rank))) {
        best = card;
      }
    }
    return best;
  };

  const cheapestTying = (lane) => {
    const foe = state.lanes[lane].player;
    if (!foe) return null;
    let best = null;
    for (const card of affordable()) {
      const mine = cardPower(card, ctx(foe)).total;
      const foeVsMe = cardPower(foe, { ...state.playerCtx, opposing: card }).total;
      if (mine === foeVsMe && (!best || card.rank < best.rank)) best = card;
    }
    return best;
  };

  // 1. Fight for the eyed gates.
  for (const lane of state.rivalIntent) {
    if (state.lanes[lane].rival) continue;
    const foe = state.lanes[lane].player;
    if (!foe) {
      // An eyed but empty gate: claim it with a mid card for unopposed damage.
      const claim = affordable().filter((c) => c.rank >= 4 && c.rank <= 6).sort((a, b) => a.rank - b.rank)[0]
        || affordable().sort((a, b) => a.rank - b.rank)[0];
      if (claim) commit(claim, lane);
      continue;
    }
    const win = cheapestWinning(lane);
    if (win) { commit(win, lane); continue; }
    const tie = cheapestTying(lane);
    if (tie) commit(tie, lane);
  }

  // 2. Spend what is left where it hurts.
  for (let lane = 0; lane < LANES.length; lane++) {
    if (state.lanes[lane].rival || plays.some((p) => p.lane === lane)) continue;
    const foe = state.lanes[lane].player;
    if (!foe) {
      const sting = affordable().filter((c) => unopposedDamage(c) >= 3).sort((a, b) => a.rank - b.rank)[0];
      if (sting) commit(sting, lane);
    } else {
      const win = cheapestWinning(lane);
      if (win && cardCost(win) <= 2) commit(win, lane);
    }
  }

  return plays;
}
