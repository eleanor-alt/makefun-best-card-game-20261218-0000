// rules.js — suit cycle, card power, and gate resolution.

import { cardCost, cardName } from './cards.js';

/**
 * The suit cycle: Ember burns Thorn, Thorn drinks Tide, Tide douses Ember.
 * Star outshines every other suit; two Stars shine equally.
 */
export function suitBeats(a, b) {
  if (a === b) return false;
  if (a === 'star') return true;
  if (b === 'star') return false;
  return (
    (a === 'ember' && b === 'thorn') ||
    (a === 'thorn' && b === 'tide') ||
    (a === 'tide' && b === 'ember')
  );
}

/**
 * Power of a card in a gate.
 * context: { prevSuit, playedRanks, opposing } — the side's earlier plays this
 * round (for Resonance and Twin Court) and the card across the gate, if any.
 * Returns { total, parts } where parts lists each bonus for the log and tooltips.
 */
export function cardPower(card, context = {}) {
  const parts = [{ label: `rank ${card.rank}`, value: card.rank }];
  let total = card.rank;
  if (context.opposing && suitBeats(card.suit, context.opposing.suit)) {
    parts.push({ label: 'suit advantage', value: 2 });
    total += 2;
  }
  if (context.prevSuit && context.prevSuit === card.suit) {
    parts.push({ label: 'Resonance', value: 2 });
    total += 2;
  }
  if (context.playedRanks && context.playedRanks.includes(card.rank)) {
    parts.push({ label: 'Twin Court', value: 1 });
    total += 1;
  }
  return { total, parts };
}

/** Damage an unopposed card deals: its cost + 1, so cheap cards still sting. */
export function unopposedDamage(card) {
  return cardCost(card) + 1;
}

/**
 * Resolve one gate. Either card may be null (an empty side).
 * Returns { winner: 'player'|'rival'|null, damage, playerPower, rivalPower, lines }
 * where lines are human-readable log entries explaining the outcome.
 */
export function resolveGate(playerCard, rivalCard, playerCtx, rivalCtx) {
  const lines = [];
  if (!playerCard && !rivalCard) {
    return { winner: null, damage: 0, playerPower: 0, rivalPower: 0, lines };
  }
  if (playerCard && !rivalCard) {
    const damage = unopposedDamage(playerCard);
    lines.push(`${cardName(playerCard)} strikes unopposed for ${damage}.`);
    return { winner: 'player', damage, playerPower: playerCard.rank, rivalPower: 0, lines };
  }
  if (rivalCard && !playerCard) {
    const damage = unopposedDamage(rivalCard);
    lines.push(`${cardName(rivalCard)} strikes unopposed for ${damage}.`);
    return { winner: 'rival', damage, playerPower: 0, rivalPower: rivalCard.rank, lines };
  }
  const p = cardPower(playerCard, { ...playerCtx, opposing: rivalCard });
  const r = cardPower(rivalCard, { ...rivalCtx, opposing: playerCard });
  const describe = (card, power) =>
    `${cardName(card)} power ${power.total} (${power.parts.map((x) => `${x.label} +${x.value}`).join(', ')})`;
  lines.push(`${describe(playerCard, p)} vs ${describe(rivalCard, r)}.`);
  if (p.total === r.total) {
    lines.push('The cards shatter against each other — no wound.');
    return { winner: null, damage: 0, playerPower: p.total, rivalPower: r.total, lines };
  }
  const winner = p.total > r.total ? 'player' : 'rival';
  const damage = Math.max(1, Math.abs(p.total - r.total));
  lines.push(winner === 'player'
    ? `Your card prevails — the Rival loses ${damage} lantern${damage === 1 ? '' : 's'}.`
    : `The Rival's card prevails — you lose ${damage} lantern${damage === 1 ? '' : 's'}.`);
  return { winner, damage, playerPower: p.total, rivalPower: r.total, lines };
}

/** Energy available in a round: 3 to open, growing to 6 as the duel deepens. */
export function roundEnergy(round) {
  return Math.min(6, 3 + Math.floor((round - 1) / 2));
}
