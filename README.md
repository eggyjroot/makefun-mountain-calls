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
  numeric outcomes. Shove a foe and its declared blow lands where it
  now stands.
- Gear is both key and weapon: crampons (ice / Spiked Kick), storm
  lantern (dark / Flash), rope & pitons (chasm / Snare), ice axe
  (armour / Hook), wind cloak (wind lanes / Slip), shrine bell
  (beasts / Toll), oak buckler (first blows / Guard).
- Finish the quest and the pass answers back — stormfront, rockfall,
  nightfall, agitation, meltwater — announced fairly, marked ◆.
  Reach the Trailhead home alive to win; death ends the run with a
  full outcome report.

## Controls

Arrows / WASD / HJKL + diagonals · `.` wait · `1–6` encounter choices ·
`1/2/3` stances · `Tab` target · `X` examine · `O` auto-explore ·
`M` pass map · `E` eat · `T` throw · `Z` zoom · `R` restart ·
`N` new seed · click to move.

## Structure

`game/src/` holds one-job modules: rng, tiles, regions, procgen, fov,
pathfind, gear, quest, clue, enemies, intents, stances, combat, ai,
returnpass, weather, items, log, flavor, state, render, panels,
overlays, examine, input, audio, save, shots, main.

All ASCII art is original to this game; no third-party pack is used.
Plain Canvas + ES modules, no network loads. Screenshots regenerate
from `?shot=cover|return|map|outcome&seed=7` (see `shots.json`).
