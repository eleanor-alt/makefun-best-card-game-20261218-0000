// main.js — boot, input (mouse + keyboard), and the turn choreography.

import { cardCost } from './cards.js';
import { createMatch, startRound, canPlay, playPlayerCard, rivalTurn, resolveRound, checkEnd, nextRound } from './state.js';
import { renderAll, renderTitleSuits, renderEndScreen, floatDamage, showBanner } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);

let state = createMatch(seed);
const ui = { selectedCard: null, focusLane: 1, justPlayedRival: [] };
let busy = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function refresh() {
  renderAll(state, ui, pickCard);
}

function pickCard(card) {
  if (busy || state.phase !== 'player') return;
  if (cardCost(card) > state.player.energy) {
    showBanner('Not enough energy for that card', 900);
    return;
  }
  ui.selectedCard = ui.selectedCard === card ? null : card;
  sfx.select();
  refresh();
}

function playInto(lane) {
  if (busy || state.phase !== 'player' || !ui.selectedCard) return;
  const card = ui.selectedCard;
  if (!canPlay(state, card, lane)) {
    showBanner(state.lanes[lane].player ? 'That gate already holds your card' : 'That card cannot be played there', 900);
    return;
  }
  playPlayerCard(state, card, lane);
  ui.selectedCard = null;
  ui.focusLane = lane;
  sfx.play();
  refresh();
}

async function endTurn() {
  if (busy || state.phase !== 'player') return;
  busy = true;
  ui.selectedCard = null;
  const plays = rivalTurn(state);
  ui.justPlayedRival = plays.map((p) => p.card.id);
  refresh();
  for (const _ of plays) { sfx.flip(); await sleep(260); }
  await sleep(plays.length ? 420 : 200);

  const outcomes = resolveRound(state);
  refresh();
  for (const { lane, result } of outcomes) {
    const laneEl = document.querySelector(`.lane[data-lane="${lane}"]`);
    if (laneEl) laneEl.classList.add('resolving');
    if (result.winner === 'player') {
      floatDamage(lane, `-${result.damage} Rival`, 'good');
      sfx.hit(result.damage >= 5);
    } else if (result.winner === 'rival') {
      floatDamage(lane, `-${result.damage} You`, 'bad');
      sfx.hit(result.damage >= 5);
      document.getElementById('app').classList.add('shake');
      setTimeout(() => document.getElementById('app').classList.remove('shake'), 350);
    } else if (result.playerPower > 0) {
      floatDamage(lane, 'Shattered', 'tie');
      sfx.shatter();
    }
    refresh();
    await sleep(750);
    if (laneEl) laneEl.classList.remove('resolving');
  }
  ui.justPlayedRival = [];

  const winner = checkEnd(state);
  if (winner) {
    state.winner = winner;
    state.phase = 'over';
    refresh();
    await sleep(600);
    renderEndScreen(state);
    if (winner === 'player') sfx.win(); else sfx.lose();
  } else {
    nextRound(state);
    sfx.draw();
    showBanner(`Round ${state.round}`, 900);
    refresh();
  }
  busy = false;
}

function startMatch(newSeed) {
  state = createMatch(newSeed ?? (Date.now() % 2147483647));
  ui.selectedCard = null;
  ui.focusLane = 1;
  ui.justPlayedRival = [];
  document.getElementById('title-screen').hidden = true;
  document.getElementById('end-screen').hidden = true;
  startRound(state);
  showBanner('Round 1 — the Rival eyes its gates', 1300);
  refresh();
}

function toggleHelp(force) {
  const el = document.getElementById('help-screen');
  el.hidden = force !== undefined ? !force : !el.hidden;
}

function toggleMute() {
  setMuted(!isMuted());
  document.getElementById('mute-btn').innerHTML = `Sound: ${isMuted() ? 'off' : 'on'} <kbd>M</kbd>`;
}

function onLaneClick(event) {
  const laneEl = event.target.closest('.lane');
  if (!laneEl) return;
  const lane = Number(laneEl.dataset.lane);
  ui.focusLane = lane;
  if (ui.selectedCard) playInto(lane);
  else refresh();
}

function onKey(event) {
  const titleOpen = !document.getElementById('title-screen').hidden;
  const endOpen = !document.getElementById('end-screen').hidden;
  if (titleOpen && (event.key === 'Enter' || event.key === ' ')) { startMatch(); return; }
  if (endOpen && (event.key === 'r' || event.key === 'R' || event.key === 'Enter')) { startMatch(); return; }
  if (event.key === 'h' || event.key === 'H') { toggleHelp(); return; }
  if (event.key === 'm' || event.key === 'M') { toggleMute(); return; }
  if (event.key === 'Escape') { toggleHelp(false); ui.selectedCard = null; refresh(); return; }
  if (busy || state.phase !== 'player') return;
  if (/^[1-5]$/.test(event.key)) {
    const card = state.player.hand[Number(event.key) - 1];
    if (card) pickCard(card);
    return;
  }
  if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
    ui.focusLane = (ui.focusLane + 2) % 3; refresh(); return;
  }
  if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
    ui.focusLane = (ui.focusLane + 1) % 3; refresh(); return;
  }
  if (event.key === 'Enter') { playInto(ui.focusLane); return; }
  if (event.key === 'e' || event.key === 'E' || event.key === ' ') { event.preventDefault(); endTurn(); }
}

function boot() {
  renderTitleSuits();
  refresh();
  document.getElementById('start-btn').addEventListener('click', () => startMatch());
  document.getElementById('again-btn').addEventListener('click', () => startMatch());
  document.getElementById('end-turn').addEventListener('click', endTurn);
  document.getElementById('help-btn').addEventListener('click', () => toggleHelp());
  document.getElementById('help-close').addEventListener('click', () => toggleHelp(false));
  document.getElementById('mute-btn').addEventListener('click', toggleMute);
  document.getElementById('lanes').addEventListener('click', onLaneClick);
  document.addEventListener('keydown', onKey);
  // A small handle for automated play-testing and screenshots.
  window.EMBERFALL = {
    get state() { return state; },
    startMatch,
    endTurn,
    playInto,
    pickCard,
    ui,
  };
  setupShot(params.get('shot'));
}

/** Deterministic screenshot setups: ?shot=table|victory|defeat&seed=N. */
function setupShot(shot) {
  if (!shot || shot === 'title') return;
  startMatch(seed);
  // Fill two gates from each hand so the table reads mid-duel.
  for (const lane of [0, 2]) {
    const card = state.player.hand.find((c) => canPlay(state, c, lane));
    if (card) playPlayerCard(state, card, lane);
  }
  rivalTurn(state);
  state.round = 3;
  state.player.life = 14;
  state.rival.life = 11;
  state.stats = { damageDealt: 9, damageTaken: 6, gatesWon: 4, gatesLost: 2, cardsPlayed: 11 };
  if (shot === 'victory') {
    state.rival.life = 0;
    state.player.life = 9;
    state.winner = 'player';
    state.phase = 'over';
    refresh();
    renderEndScreen(state);
  } else if (shot === 'defeat') {
    state.player.life = 0;
    state.rival.life = 8;
    state.winner = 'rival';
    state.phase = 'over';
    refresh();
    renderEndScreen(state);
  } else {
    refresh();
  }
}

boot();
