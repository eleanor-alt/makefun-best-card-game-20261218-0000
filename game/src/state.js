// state.js — match state and turn flow for Emberfall Court.

import { buildDeck, cardCost, LANES, mulberry32, shuffle } from './cards.js';
import { resolveGate, roundEnergy } from './rules.js';
import { planIntent, choosePlays } from './ai.js';

export const START_LIFE = 20;
export const HAND_SIZE = 5;
export const MAX_ROUNDS = 12;

function makeSide(rng) {
  return {
    life: START_LIFE,
    deck: buildDeck(rng),
    discard: [],
    hand: [],
    energy: 0,
    playedThisRound: [],
  };
}

export function createMatch(seed) {
  const rng = mulberry32(seed);
  const state = {
    rng,
    seed,
    round: 1,
    phase: 'title', // title | player | rival | resolve | over
    suddenDeath: false,
    player: makeSide(rng),
    rival: makeSide(rng),
    lanes: LANES.map(() => ({ player: null, rival: null })),
    rivalIntent: [],
    playerCtx: { prevSuit: null, playedRanks: [] },
    rivalCtx: { prevSuit: null, playedRanks: [] },
    stats: { damageDealt: 0, damageTaken: 0, gatesWon: 0, gatesLost: 0, cardsPlayed: 0 },
    winner: null,
    log: [],
  };
  return state;
}

function drawUpTo(state, side) {
  while (side.hand.length < HAND_SIZE) {
    if (side.deck.length === 0) {
      if (side.discard.length === 0) break;
      side.deck = shuffle(side.discard, state.rng);
      side.discard = [];
    }
    side.hand.push(side.deck.pop());
  }
}

export function startRound(state) {
  state.lanes = LANES.map(() => ({ player: null, rival: null }));
  state.playerCtx = { prevSuit: null, playedRanks: [] };
  state.rivalCtx = { prevSuit: null, playedRanks: [] };
  state.player.playedThisRound = [];
  state.rival.playedThisRound = [];
  state.player.energy = roundEnergy(state.round);
  state.rival.energy = roundEnergy(state.round);
  drawUpTo(state, state.player);
  drawUpTo(state, state.rival);
  state.rivalIntent = planIntent(state);
  state.phase = 'player';
  const eyed = state.rivalIntent.map((i) => LANES[i].name).join(' and ');
  state.log.push(`Round ${state.round} — the Rival eyes the ${eyed}.`);
}

export function canPlay(state, card, lane) {
  return state.phase === 'player'
    && !state.lanes[lane].player
    && cardCost(card) <= state.player.energy
    && state.player.hand.includes(card);
}

export function playPlayerCard(state, card, lane) {
  if (!canPlay(state, card, lane)) return false;
  state.player.hand.splice(state.player.hand.indexOf(card), 1);
  state.player.energy -= cardCost(card);
  state.lanes[lane].player = card;
  state.player.playedThisRound.push(card);
  state.stats.cardsPlayed += 1;
  return true;
}

/** Recompute a side's Resonance/Twin context from its plays so far, in play order. */
function refreshCtx(side, ctx) {
  ctx.playedRanks = side.playedThisRound.map((c) => c.rank);
  ctx.prevSuit = side.playedThisRound.length
    ? side.playedThisRound[side.playedThisRound.length - 1].suit
    : null;
}

/** The Rival answers: returns its plays [{card, lane}] already applied to state. */
export function rivalTurn(state) {
  state.phase = 'rival';
  refreshCtx(state.player, state.playerCtx);
  const plays = choosePlays(state);
  for (const { card, lane } of plays) {
    state.rival.hand.splice(state.rival.hand.indexOf(card), 1);
    state.rival.energy -= cardCost(card);
    state.lanes[lane].rival = card;
    state.rival.playedThisRound.push(card);
  }
  refreshCtx(state.rival, state.rivalCtx);
  return plays;
}

/**
 * Resolve every gate and apply damage.
 * Returns [{ lane, result }] in gate order for the renderer to animate.
 */
export function resolveRound(state) {
  state.phase = 'resolve';
  refreshCtx(state.player, state.playerCtx);
  refreshCtx(state.rival, state.rivalCtx);
  const outcomes = [];
  for (let lane = 0; lane < LANES.length; lane++) {
    const { player, rival } = state.lanes[lane];
    // Resonance/Twin context excludes the card itself: rebuild from earlier plays.
    const pCtx = ctxBefore(state.player, player);
    const rCtx = ctxBefore(state.rival, rival);
    const result = resolveGate(player, rival, pCtx, rCtx);
    if (result.winner === 'player') {
      state.rival.life -= result.damage;
      state.stats.damageDealt += result.damage;
      state.stats.gatesWon += 1;
    } else if (result.winner === 'rival') {
      state.player.life -= result.damage;
      state.stats.damageTaken += result.damage;
      state.stats.gatesLost += 1;
    }
    for (const line of result.lines) state.log.push(`${LANES[lane].name}: ${line}`);
    outcomes.push({ lane, result });
  }
  for (const side of [state.player, state.rival]) {
    side.discard.push(...side.playedThisRound);
    side.playedThisRound = [];
  }
  return outcomes;
}

function ctxBefore(side, card) {
  if (!card) return { prevSuit: null, playedRanks: [] };
  const idx = side.playedThisRound.indexOf(card);
  const before = idx <= 0 ? [] : side.playedThisRound.slice(0, idx);
  return {
    prevSuit: before.length ? before[before.length - 1].suit : null,
    playedRanks: before.map((c) => c.rank),
  };
}

/** Decide whether the match is over; returns 'player' | 'rival' | null. */
export function checkEnd(state) {
  if (state.rival.life <= 0 && state.player.life <= 0) {
    // Both courts dark in the same round: the brighter pre-round court wins;
    // a dead heat goes to the Rival, who holds the court.
    return state.stats.damageDealt > state.stats.damageTaken ? 'player' : 'rival';
  }
  if (state.rival.life <= 0) return 'player';
  if (state.player.life <= 0) return 'rival';
  if (state.suddenDeath) {
    if (state.rival.life < state.player.life) return 'player';
    if (state.player.life < state.rival.life) return 'rival';
    return null;
  }
  if (state.round >= MAX_ROUNDS) {
    if (state.player.life > state.rival.life) return 'player';
    if (state.rival.life > state.player.life) return 'rival';
    state.suddenDeath = true;
    state.log.push('The courts burn equally bright — sudden death: first wound wins.');
    return null;
  }
  return null;
}

export function nextRound(state) {
  state.round += 1;
  startRound(state);
}
