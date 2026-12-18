// cards.js — the four suits, the court ranks, and deck building for Emberfall Court.

export const SUITS = [
  { id: 'ember', name: 'Ember', color: '#ff7a3c', deep: '#a83a10', soft: '#ffe3d3', glyph: 'flame' },
  { id: 'tide', name: 'Tide', color: '#3fa7ff', deep: '#14558f', soft: '#d8ecff', glyph: 'droplet' },
  { id: 'thorn', name: 'Thorn', color: '#57c46a', deep: '#216b32', soft: '#dcf5e1', glyph: 'leaf' },
  { id: 'star', name: 'Star', color: '#ffc94d', deep: '#9a6a0a', soft: '#fff0c9', glyph: 'star' },
];

export const SUIT_BY_ID = Object.fromEntries(SUITS.map((s) => [s.id, s]));

export const RANK_TITLES = [
  '', 'Spark', 'Page', 'Squire', 'Knight', 'Banneret',
  'Captain', 'Marshal', 'Regent', 'Sovereign',
];

export const LANES = [
  { id: 'west', name: 'West Gate' },
  { id: 'court', name: 'Court Gate' },
  { id: 'east', name: 'East Gate' },
];

/** Energy cost of a card: rank tier 1/2/3, Stars pay one extra for their shine. */
export function cardCost(card) {
  const tier = card.rank <= 3 ? 1 : card.rank <= 6 ? 2 : 3;
  return card.suit === 'star' ? tier + 1 : tier;
}

export function cardName(card) {
  return `${SUIT_BY_ID[card.suit].name} ${RANK_TITLES[card.rank]}`;
}

/** Small deterministic PRNG so a ?seed= URL replays the same duel. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(cards, rng) {
  const out = cards.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The full 36-card court deck: every suit at every rank 1–9. */
export function buildDeck(rng) {
  const cards = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 9; rank++) {
      cards.push({ id: `${suit.id}-${rank}`, suit: suit.id, rank });
    }
  }
  return shuffle(cards, rng);
}
