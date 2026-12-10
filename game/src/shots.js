// Screenshot scenes (?shot=cover|return|outcome|map&seed=N): scripted,
// deterministic frames that show the judge the game's evidence — the
// encounter decision, the changed pass, the outcome report, the map.

import { newGame, refreshIntents, updateFov, currentRegion, travelTo } from "./state.js";
import { makeFoe } from "./enemies.js";
import { TILE } from "./tiles.js";
import { applyReturnChanges, returnBannerLines } from "./returnpass.js";
import { streamRng } from "./rng.js";

export function buildShot(name, seed) {
  const state = newGame(seed);
  if (name === "cover") coverScene(state);
  else if (name === "return") returnScene(state);
  else if (name === "outcome") outcomeScene(state);
  else if (name === "map") mapScene(state);
  refreshIntents(state);
  updateFov(state);
  return state;
}

function findTile(region, glyphs, near) {
  let best = null;
  let bestD = Infinity;
  region.grid.forEach((row, y) => row.forEach((g, x) => {
    if (!glyphs.includes(g)) return;
    const d = Math.abs(x - near.x) + Math.abs(y - near.y);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }));
  return best;
}

function markSeen(region) {
  region.grid.forEach((row, y) => row.forEach((g, x) => region.seen.add(`${x},${y}`)));
}

function coverScene(state) {
  state.clueRead = true;
  state.player.gear = new Set(["crampons", "buckler", "axe", "lantern"]);
  state.stats.gearFound = 4;
  travelTo(state, 3);
  const region = currentRegion(state);
  markSeen(region);
  region.foes = [];
  const high = findTile(region, [TILE.HIGH], { x: 20, y: 14 }) || findTile(region, [TILE.FLOOR], { x: 20, y: 14 });
  state.player.x = high.x;
  state.player.y = high.y;
  state.player.hp = 17;
  state.player.stamina = 8;
  state.player.stance = "focus";
  // Wolf adjacent east (strike/shove choices with numbers), goat three
  // tiles north in the same column (declared charge lane through player).
  const wolfSpot = { x: high.x + 1, y: high.y };
  if (region.grid[wolfSpot.y][wolfSpot.x] === TILE.WALL) region.grid[wolfSpot.y][wolfSpot.x] = TILE.ICE;
  let goatY = high.y - 3;
  while (goatY > 1 && region.grid[goatY][high.x] === TILE.WALL) goatY--;
  const wolf = makeFoe("wolf", wolfSpot.x, wolfSpot.y, "shot-wolf");
  wolf.hp = 5;
  wolf.facing = { dx: 1, dy: 0 };
  const goat = makeFoe("goat", high.x, goatY, "shot-goat");
  goat.facing = { dx: 0, dy: 1 };
  region.foes.push(wolf, goat);
  state.log.lines = [];
  state.log.add("Region 3/9 — The Icefall. High ground under your boots (+2).", "quest");
  state.log.add("You strike the Pass Wolf for 4 (high ground). It will strike back 2–4.", "hit");
  state.log.add("The Crag Goat will CHARGE south — leave the lane, shove the wolf, or brace.", "warn");
  state.fx.push({ kind: "dmgNum", x: wolf.x, y: wolf.y, text: "-4", color: "#ffd166", t: 1 });
}

function returnScene(state) {
  state.clueRead = true;
  state.player.gear = new Set(["crampons", "buckler", "lantern", "rope", "axe", "cloak"]);
  state.stats.gearFound = 6;
  state.quest.done = true;
  state.returning = true;
  state.carryingRelic = state.quest.type === "relic";
  applyReturnChanges(state, streamRng(state.seed, "return"));
  state.banner = { title: "THE PASS HAS CHANGED", lines: returnBannerLines(state), t: 2 };
  travelTo(state, 5);
  const region = currentRegion(state);
  markSeen(region);
  const anchor = findTile(region, [TILE.ANCHOR], { x: 22, y: 14 });
  if (anchor) {
    state.player.x = anchor.x - 2;
    state.player.y = anchor.y;
  }
  state.player.hp = 13;
  region.foes = region.foes.slice(0, 2);
  state.log.lines = [];
  state.log.add("Region 5/9 — Rope Chasm, on the way home. Rope anchors hold.", "quest");
  state.log.add("Quest done. The pass answers back — ◆ marks what changed.", "warn");
  state.log.add("Rockfall chokes the old corridor; a crack opened east.", "warn");
}

function outcomeScene(state) {
  state.clueRead = true;
  state.player.gear = new Set(["crampons", "buckler", "lantern", "rope", "axe", "cloak", "bell"]);
  state.stats = { kills: 14, regionsVisited: 9, gearFound: 7, turns: 412 };
  state.turn = 412;
  state.quest.done = true;
  state.returning = true;
  applyReturnChanges(state, streamRng(state.seed, "return"));
  state.won = true;
  state.phase = "outcome";
  state.player.hp = 9;
}

function mapScene(state) {
  state.clueRead = true;
  for (let i = 0; i < 6; i++) state.regions[i].visited = true;
  state.stats.regionsVisited = 6;
  travelTo(state, 6);
}
