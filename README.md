# SUMMITFALL — When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/eggyjroot/makefun-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/eggyjroot/makefun-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

A seeded ASCII roguelike across a nine-region mountain pass. One `@`
climber, keyboard turns, one quest per seed (recover a relic, break a
curse, or drive out a beast), one true clue on the waystones, gear that
gates the dangers ahead — and a pass that changes on the way home.

## How it plays

- Foes **declare** their next act: threatened tiles shade red, arrows
  point the way, and the encounter panel lists numbered choices with
  numeric outcomes, ranked by what the foe declared. Shove a foe and
  its declared blow lands where it now stands; shoves slam into
  stone, crash foes into each other, soak in meltwater, slide on ice.
- Gear is both key and weapon: crampons (ice / Spiked Kick), storm
  lantern (dark / Flash), rope & pitons (chasm / Snare), ice axe
  (armour / Hook), wind cloak (wind lanes / Slip), shrine bell
  (beasts / Toll), oak buckler (first blows / Shield Shove). Gear
  **wears** with use in two stages — previews show the weaker verb —
  and shrines mend it.
- **Echo** prices loud play: tolls, flares and crashes raise it 0–5;
  at 3+ patrol wolves answer, at 5 the Summit Beast bellows sooner.
  Quiet turns and shrine rest let it fade.
- At your first shrine, **swear a vow** for the whole run: Silence
  (snares +1 turn, slips free, the bell must never toll), Stone
  (shoves drive +1 tile, retreat is forbidden), or Wind (thin air
  cannot burn your breath, shrines will not rest you). Taboos are
  enforced in play, not decorative.
- Trail shrines are a decision, not a heal button: **Rest** (+HP,
  echo fades), **Pray** (+1 strike damage while in the region), or
  **Mend** worn gear — once per region. The compass points to the
  shrine when you are hurt.
- A Cairn Warden wards its neighbours (−2 to your strikes) until you
  break the ward; the wounded Beast bellows wolves to its side —
  toll, snare or shove the wind-up, then punish the stagger.
- Finish the quest and the pass answers back — stormfront, rockfall,
  nightfall, agitation, meltwater — announced fairly, marked ◆.
  Reach the Trailhead home alive to win; death ends the run with a
  full outcome report. Cairn Marks from past runs unlock keepsakes
  (Trail Ration, Stone Pouch, Warm Boots, Cairn Charm) for the next
  climb.

## Controls

Arrows / WASD / HJKL + diagonals · `.` wait · `1–6` encounter choices ·
`1/2/3` stances · `V` cycle stance · `F` retreat · `G` go to
objective · `Tab` target · `X` examine · `O` auto-explore ·
`M` pass map · `E` eat · `T` throw · `Z` zoom · `R` restart ·
`N` new seed · click to move.

## Structure

`game/src/` holds 32 one-job modules: rng, tiles, regions, procgen,
fov, pathfind, gear, quest, clue, enemies, intents, stances, combat,
ai, returnpass, weather, items, log, flavor, state, render, panels,
overlays, examine, input, audio, save, shots, main, config, compass,
keepsakes.

All ASCII art is original to this game; no third-party pack is used.
Plain Canvas + ES modules, no network loads. Screenshots regenerate
from `?shot=cover|boss|return|outcome&seed=7` (see `shots.json`).
