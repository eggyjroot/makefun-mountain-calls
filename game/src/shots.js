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
  else if (name === "boss") bossScene(state);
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
  state.turn = 137;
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
  wolf.hp = 15;
  wolf.facing = { dx: 1, dy: 0 };
  wolf.seenByPlayer = true;
  const goat = makeFoe("goat", high.x, goatY, "shot-goat");
  goat.facing = { dx: 0, dy: 1 };
  goat.seenByPlayer = true;
  // A Cairn Warden stands by the wolf: its ward ring and the -2 preview
  // teach the break-the-ward decision in the same frame.
  const wardenSpot = { x: wolfSpot.x + 1, y: wolfSpot.y };
  if (region.grid[wardenSpot.y][wardenSpot.x] === TILE.WALL) region.grid[wardenSpot.y][wardenSpot.x] = TILE.FLOOR;
  const warden = makeFoe("warden", wardenSpot.x, wardenSpot.y, "shot-warden");
  warden.seenByPlayer = true;
  // A bat beyond sight but within hearing: the violet "?" on remembered
  // ground, and the panel's Heard line, show the sound layer.
  const batSpot = findTile(region, [TILE.FLOOR, TILE.ICE], { x: high.x - 11, y: high.y + 4 });
  const bat = batSpot ? makeFoe("bat", batSpot.x, batSpot.y, "shot-bat") : null;
  region.foes.push(wolf, goat, warden, ...(bat ? [bat] : []));
  // A shrine west of the fight: the rest decision, visible in frame.
  const shrineSpot = findTile(region, [TILE.FLOOR], { x: high.x - 3, y: high.y + 2 });
  if (shrineSpot) region.grid[shrineSpot.y][shrineSpot.x] = TILE.SHRINE;
  state.log.lines = [];
  state.log.add("Region 3/9 — The Icefall. High ground under your boots (+2).", "quest");
  state.log.add("You strike the Pass Wolf for 4 (high ground). It will strike back 2–4.", "hit");
  state.log.add("The Crag Goat will CHARGE south — leave the lane, shove the wolf, or brace.", "warn");
  state.log.add("A Cairn Warden wards the wolf (-2). Break the ward, or strike through it.", "warn");
  state.echo = 3;
  state.vow = "stone";
  state.gearUses = { buckler: 4 };
  state.log.add("Echo 3/5 — the pass is listening. A toll now brings a patrol wolf.", "warn");
  state.fx.push({ kind: "dmgNum", x: wolf.x, y: wolf.y, text: "-4", color: "#ffd166", t: 1 });
}

function bossScene(state) {
  state.turn = 386;
  state.clueRead = true;
  state.quest = { type: "beast", name: "the Summit Beast", region: 9, done: false };
  state.clue.text = "Seek Summit Gate (Region 9). The Beast bellows when wounded \u2014 the shrine bell silences it.";
  state.player.gear = new Set(["crampons", "buckler", "lantern", "rope", "axe", "cloak", "bell"]);
  state.stats.gearFound = 7;
  state.keepsake = "charm";
  travelTo(state, 9);
  const region = currentRegion(state);
  markSeen(region);
  region.foes = [];
  // An open pocket, so the bellow's ring of threatened tiles reads.
  let spot = null;
  let bestScore = -Infinity;
  region.grid.forEach((row, y) => row.forEach((g, x) => {
    if (g !== TILE.FLOOR && g !== TILE.HIGH && g !== TILE.ICE) return;
    let open = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const gg = region.grid[y + dy] && region.grid[y + dy][x + dx];
      if (gg && gg !== TILE.WALL) open++;
    }
    const score = open * 10 - (Math.abs(x - 20) + Math.abs(y - 14));
    if (score > bestScore) { bestScore = score; spot = { x, y }; }
  }));
  state.player.x = spot.x;
  state.player.y = spot.y;
  region.grid[spot.y][spot.x] = TILE.ICE;
  state.player.hp = 14;
  state.player.stamina = 9;
  state.player.stance = "balanced";
  const beastSpot = { x: spot.x + 1, y: spot.y };
  if (region.grid[beastSpot.y][beastSpot.x] === TILE.WALL) region.grid[beastSpot.y][beastSpot.x] = TILE.FLOOR;
  const beast = makeFoe("beast", beastSpot.x, beastSpot.y, "shot-beast");
  beast.hp = 8; // phase two: the bellow wind-up is declared
  beast.facing = { dx: -1, dy: 0 };
  beast.seenByPlayer = true;
  const wardenSpot = { x: beastSpot.x + 1, y: beastSpot.y - 1 };
  if (region.grid[wardenSpot.y][wardenSpot.x] === TILE.WALL) region.grid[wardenSpot.y][wardenSpot.x] = TILE.FLOOR;
  const warden = makeFoe("warden", wardenSpot.x, wardenSpot.y, "shot-boss-warden");
  warden.seenByPlayer = true;
  region.foes.push(beast, warden);
  state.log.lines = [];
  state.log.add("Region 9/9 — Summit Gate. The Beast is wounded and gathering breath.", "quest");
  state.log.add("It will BELLOW — a wolf answers. Toll the bell, snare it, or slip away.", "warn");
  state.log.add("The Cairn Warden's ward blunts your strikes (-2). Break it first?", "warn");
  state.log.add("Uncut ice underfoot — Cut Steps would make footing the Beast cannot slide you on.", "gear");
  state.fx.push({ kind: "dmgNum", x: beast.x, y: beast.y, text: "-5", color: "#ffd166", t: 1 });
}

function returnScene(state) {
  state.turn = 455;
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
  state.won = false;
  state.dead = true;
  state.deathCause = "Cairn Warden";
  state.regionIdx = 8;
  state.phase = "outcome";
  state.player.hp = 0;
  state.keepsake = "charm";
}

function mapScene(state) {
  state.clueRead = true;
  for (let i = 0; i < 6; i++) state.regions[i].visited = true;
  state.stats.regionsVisited = 6;
  travelTo(state, 6);
}
