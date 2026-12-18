// render.js — DOM rendering of the court: cards, gates, HUD, log and overlays.

import { SUITS, SUIT_BY_ID, RANK_TITLES, LANES, cardCost } from './cards.js';
import { cardPower, suitBeats } from './rules.js';

const GLYPHS = {
  flame: '<path d="M32 4c3 10 14 16 14 28a14 14 0 1 1-28 0c0-6 3-10 6-14 1 4 3 6 6 7-1-8 0-15 2-21z"/>',
  droplet: '<path d="M32 3c8 12 16 21 16 31a16 16 0 1 1-32 0c0-10 8-19 16-31z"/>',
  leaf: '<path d="M52 8C30 10 14 24 12 46c0 3 1 6 2 8 1-8 6-16 14-22-6 8-9 15-10 24 3 1 6 2 9 2 22 0 30-22 29-42 0-3-1-6-4-8z"/>',
  star: '<path d="M32 2l7.6 20.4L61 24l-16.6 13.4L49.6 59 32 47.2 14.4 59l5.2-21.6L3 24l21.4-1.6z"/>',
};

export function suitGlyph(suitId, size = 44) {
  const suit = SUIT_BY_ID[suitId];
  return `<svg class="glyph" width="${size}" height="${size}" viewBox="0 0 64 64" fill="${suit.color}" aria-hidden="true">${GLYPHS[suit.glyph]}</svg>`;
}

export function cardElement(card, { faceDown = false } = {}) {
  const el = document.createElement('div');
  el.className = 'card';
  el.dataset.cardId = card ? card.id : '';
  if (faceDown || !card) {
    el.classList.add('card-back');
    el.innerHTML = '<div class="back-mark">✦</div>';
    return el;
  }
  const suit = SUIT_BY_ID[card.suit];
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--suit-deep', suit.deep);
  el.style.setProperty('--suit-soft', suit.soft);
  const cost = cardCost(card);
  const pips = Array.from({ length: cost }, () => '<span class="pip"></span>').join('');
  el.innerHTML = `
    <div class="card-top">
      <span class="card-rank">${card.rank}</span>
      <span class="card-pips" title="Cost ${cost}">${pips}</span>
    </div>
    <div class="card-art">${suitGlyph(card.suit, 52)}</div>
    <div class="card-name">${suit.name} ${RANK_TITLES[card.rank]}</div>
    <div class="card-suitline">${suit.name} · cost ${cost}</div>`;
  el.title = `${suit.name} ${RANK_TITLES[card.rank]} — rank ${card.rank}, cost ${cost}`;
  return el;
}

function lanternsHtml(life) {
  const lit = Math.max(0, Math.min(20, life));
  let html = '';
  for (let i = 0; i < 20; i++) {
    html += `<span class="lantern ${i < lit ? 'lit' : 'dark'}"></span>`;
  }
  return html;
}

export function renderHud(state) {
  document.getElementById('rival-life').textContent = Math.max(0, state.rival.life);
  document.getElementById('player-life').textContent = Math.max(0, state.player.life);
  document.getElementById('rival-lanterns').innerHTML = lanternsHtml(state.rival.life);
  document.getElementById('player-lanterns').innerHTML = lanternsHtml(state.player.life);
  document.getElementById('round-label').textContent = state.suddenDeath
    ? `Round ${state.round} · Sudden death`
    : `Round ${state.round} of 12`;
  const phaseText = {
    player: 'Your move — play cards, then end your turn',
    rival: 'The Rival answers…',
    resolve: 'The gates resolve…',
    over: 'The duel is decided',
    title: 'Welcome to the court',
  };
  document.getElementById('phase-label').textContent = phaseText[state.phase] || '';
  const orbs = document.getElementById('energy-orbs');
  const max = Math.max(state.player.energy, 3 + Math.floor((state.round - 1) / 2));
  orbs.innerHTML = Array.from({ length: Math.min(6, max) }, (_, i) =>
    `<span class="orb ${i < state.player.energy ? 'full' : 'spent'}"></span>`).join('');
  document.getElementById('deck-info').textContent =
    `Deck ${state.player.deck.length} · Discard ${state.player.discard.length} · Gates won ${state.stats.gatesWon}–${state.stats.gatesLost}`;
}

export function renderRivalHand(state) {
  const zone = document.getElementById('rival-hand');
  zone.innerHTML = '<div class="zone-label">Rival hand</div>';
  const row = document.createElement('div');
  row.className = 'hand-row rival-row';
  state.rival.hand.forEach(() => row.appendChild(cardElement(null, { faceDown: true })));
  zone.appendChild(row);
}

export function renderLanes(state, ui) {
  const wrap = document.getElementById('lanes');
  wrap.innerHTML = '';
  LANES.forEach((lane, i) => {
    const cell = document.createElement('div');
    cell.className = 'lane';
    cell.dataset.lane = i;
    if (state.rivalIntent.includes(i) && state.phase === 'player') cell.classList.add('eyed');
    if (ui.focusLane === i && state.phase === 'player') cell.classList.add('focused');
    if (ui.selectedCard && !state.lanes[i].player && state.phase === 'player') cell.classList.add('playable');
    const rivalSlot = document.createElement('div');
    rivalSlot.className = 'slot rival-slot';
    if (state.lanes[i].rival) {
      const el = cardElement(state.lanes[i].rival);
      el.classList.add('in-lane', 'rival-card');
      if (ui.justPlayedRival && ui.justPlayedRival.includes(state.lanes[i].rival.id)) el.classList.add('flip-in');
      rivalSlot.appendChild(el);
    } else {
      rivalSlot.innerHTML = '<div class="slot-empty">Rival</div>';
    }
    const mid = document.createElement('div');
    mid.className = 'lane-mid';
    const eye = state.rivalIntent.includes(i) ? '<span class="eye" title="The Rival eyes this gate">◉</span>' : '';
    mid.innerHTML = `<span class="lane-name">${lane.name}</span>${eye}<span class="lane-power">${powerPreview(state, i)}</span>`;
    const playerSlot = document.createElement('div');
    playerSlot.className = 'slot player-slot';
    if (state.lanes[i].player) {
      const el = cardElement(state.lanes[i].player);
      el.classList.add('in-lane');
      playerSlot.appendChild(el);
    } else {
      playerSlot.innerHTML = '<div class="slot-empty">Your card</div>';
    }
    cell.append(rivalSlot, mid, playerSlot);
    wrap.appendChild(cell);
  });
}

/** Live power readout under a gate once both sides have committed. */
function powerPreview(state, lane) {
  const p = state.lanes[lane].player;
  const r = state.lanes[lane].rival;
  if (!p && !r) return '';
  if (p && !r) return `strikes for ${cardCost(p) + 1}`;
  if (r && !p) return `strikes for ${cardCost(r) + 1}`;
  const pCtx = ctxOf(state.player, p);
  const rCtx = ctxOf(state.rival, r);
  const pp = cardPower(p, { ...pCtx, opposing: r }).total;
  const rp = cardPower(r, { ...rCtx, opposing: p }).total;
  return `${pp} vs ${rp}`;
}

function ctxOf(side, card) {
  const idx = side.playedThisRound.indexOf(card);
  const before = idx <= 0 ? [] : side.playedThisRound.slice(0, idx);
  return {
    prevSuit: before.length ? before[before.length - 1].suit : null,
    playedRanks: before.map((c) => c.rank),
  };
}

export function renderPlayerHand(state, ui, onPick) {
  const zone = document.getElementById('player-hand');
  zone.innerHTML = '';
  state.player.hand.forEach((card, idx) => {
    const el = cardElement(card);
    el.classList.add('hand-card');
    if (ui.selectedCard === card) el.classList.add('selected');
    if (cardCost(card) > state.player.energy || state.phase !== 'player') el.classList.add('unaffordable');
    const key = document.createElement('span');
    key.className = 'key-hint';
    key.textContent = idx + 1;
    el.appendChild(key);
    const tags = comboTags(state, card);
    if (tags) {
      const tag = document.createElement('span');
      tag.className = 'combo-tag';
      tag.textContent = tags;
      el.appendChild(tag);
    }
    el.addEventListener('click', () => onPick(card));
    zone.appendChild(el);
  });
  if (state.player.hand.length === 0) {
    zone.innerHTML = '<div class="hand-empty">No cards in hand — end your turn.</div>';
  }
}

/** Show live combo hints on hand cards: Resonance / Twin Court / suit edge. */
function comboTags(state, card) {
  const tags = [];
  const played = state.player.playedThisRound;
  if (played.length && played[played.length - 1].suit === card.suit) tags.push('Resonance +2');
  if (played.some((c) => c.rank === card.rank)) tags.push('Twin +1');
  const beatsSomewhere = state.lanes.some((l) => l.rival && suitBeats(card.suit, l.rival.suit));
  if (beatsSomewhere) tags.push('Suit edge');
  return tags.join(' · ');
}

export function renderLog(state) {
  const list = document.getElementById('log-list');
  list.innerHTML = state.log.slice(-14).map((line) => `<li>${line}</li>`).join('');
  list.scrollTop = list.scrollHeight;
}

export function renderAll(state, ui, onPick) {
  renderHud(state);
  renderRivalHand(state);
  renderLanes(state, ui);
  renderPlayerHand(state, ui, onPick);
  renderLog(state);
  document.getElementById('end-turn').disabled = state.phase !== 'player';
}

export function floatDamage(laneIndex, text, kind) {
  const lane = document.querySelector(`.lane[data-lane="${laneIndex}"]`);
  if (!lane) return;
  const el = document.createElement('div');
  el.className = `floater ${kind}`;
  el.textContent = text;
  lane.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

export function showBanner(text, ms = 1400) {
  const banner = document.getElementById('banner');
  banner.textContent = text;
  banner.hidden = false;
  banner.classList.remove('banner-pop');
  void banner.offsetWidth;
  banner.classList.add('banner-pop');
  setTimeout(() => { banner.hidden = true; }, ms);
}

export function renderTitleSuits() {
  const row = document.querySelector('.title-suits');
  row.innerHTML = SUITS.map((s) => `<span class="title-suit">${suitGlyph(s.id, 40)}<em>${s.name}</em></span>`).join('');
  const cycle = document.getElementById('cycle-diagram');
  cycle.innerHTML = `
    <span>${suitGlyph('ember', 26)} Ember</span><span class="arrow">burns →</span>
    <span>${suitGlyph('thorn', 26)} Thorn</span><span class="arrow">drinks →</span>
    <span>${suitGlyph('tide', 26)} Tide</span><span class="arrow">douses →</span>
    <span>${suitGlyph('ember', 26)} Ember</span>
    <span class="star-note">${suitGlyph('star', 26)} Star outshines all</span>`;
}

export function renderEndScreen(state) {
  const won = state.winner === 'player';
  document.getElementById('end-title').textContent = won ? 'The Court Is Yours' : 'The Lanterns Fade';
  document.getElementById('end-text').textContent = won
    ? 'The Ashen Rival bows as the last of their lanterns gutters out. Emberfall Court keeps your light tonight.'
    : 'Your lanterns dim one by one until the court belongs to the Rival. Shuffle up and take it back.';
  const s = state.stats;
  document.getElementById('end-stats').innerHTML = `
    <div><strong>${state.round}</strong><span>rounds</span></div>
    <div><strong>${s.damageDealt}</strong><span>damage dealt</span></div>
    <div><strong>${s.damageTaken}</strong><span>damage taken</span></div>
    <div><strong>${s.gatesWon}–${s.gatesLost}</strong><span>gates won–lost</span></div>
    <div><strong>${s.cardsPlayed}</strong><span>cards played</span></div>
    <div><strong>${Math.max(0, state.player.life)}–${Math.max(0, state.rival.life)}</strong><span>lanterns left</span></div>`;
  document.getElementById('end-screen').hidden = false;
  if (won) confettiBurst();
}

function confettiBurst() {
  const host = document.querySelector('.end-card');
  const colors = SUITS.map((s) => s.color);
  for (let i = 0; i < 60; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.background = colors[i % colors.length];
    bit.style.left = `${50 + (Math.random() - 0.5) * 30}%`;
    bit.style.animationDelay = `${Math.random() * 0.4}s`;
    bit.style.setProperty('--drift', `${(Math.random() - 0.5) * 320}px`);
    host.appendChild(bit);
    setTimeout(() => bit.remove(), 2600);
  }
}
