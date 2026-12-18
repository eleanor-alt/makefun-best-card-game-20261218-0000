# makefun-best-card-game-20261218-0000

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/eleanor-alt/makefun-best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/eleanor-alt/makefun-best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Court** — an original duelling card game for the browser. You are the Lantern Keeper, facing the Ashen Rival across three gates of a candle-lit court. Each round you spend energy to commit cards to the gates, the Rival answers, and the stronger card in each gate snuffs the loser's lanterns. First to darken all twenty of the foe's lanterns takes the court.

The 36-card court deck spans four suits told apart by colour and shape — Ember (flame), Tide (droplet), Thorn (leaf) and Star — at ranks 1–9, from Spark to Sovereign. Power is more than rank: the suit cycle (Ember burns Thorn, Thorn drinks Tide, Tide douses Ember, Star outshines all) grants +2, chaining the same suit twice grants Resonance +2, and twin ranks grant Twin Court +1, while every card's energy cost forces hard choices about where to fight. The Rival telegraphs the gates it eyes each round, so every turn is a readable bluff: counter its strong gates cheaply, concede one, or punish the gates it ignores.

![Title screen: the four suits and the cycle](screenshots/01-title.png)
![The table mid-duel: gates, hands, energy and lanterns](screenshots/02-table.png)
![Victory: the court is yours](screenshots/03-victory.png)
![Defeat: the lanterns fade](screenshots/04-defeat.png)

## The game

- **Complete duel loop**: title screen → round-by-round gate duels with a telegraphed, counterable AI rival → win and loss screens with full match stats → instant rematch.
- **Depth in every hand**: energy costs by rank tier (Stars pay extra), a four-suit advantage cycle, Resonance chains and Twin Court pairs, unopposed strikes, and a 12-round limit with sudden death on a tie.
- **Readable table**: big rank numerals, suit glyphs and cost pips on every card, live power readouts per gate, combo tags on hand cards, lantern life tracks for both duelists, and a duel log explaining every resolution.
- **Feel**: cards snap and flip into gates, damage numbers float, the court shakes on heavy hits, victory rains suit-coloured confetti, and synthesized WebAudio effects cover play, flips, hits, shatters, wins and losses (mutable).
- **Deterministic when asked**: a `?seed=` URL parameter replays the same shuffle, so any duel can be reproduced exactly.

## Controls

- **Mouse**: click a card to select it, then click a gate to play it there; click **End turn** when your gates are set.
- **Keyboard**: `1`–`5` pick a hand card, `←`/`→` (or `A`/`D`) choose a gate, `Enter` plays, `E` ends the turn, `H` toggles help, `M` mutes, `R` restarts after the duel.

## Run it

Serve the `game/` folder with any static file server and open it in a desktop browser — no build step, no network requests, everything (scripts, styles, sounds) is generated or loaded from inside `game/`:

```sh
node serve.ts        # then open http://localhost:8080
```

To produce the hand-in output (`game/`, `screenshots/`, `dossier.json`) exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for make.fun — enter free card-game bounties and more at https://make.fun/?ref=mfztwn6d&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000
