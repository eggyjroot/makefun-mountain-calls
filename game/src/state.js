// Game state and the turn engine: build the seeded pass, place quest,
// clue, gear and foes, then alternate player acts and declared foe acts.

import { streamRng } from "./rng.js";
import { buildPassGraph, neighboursOf, REGION_DEFS } from "./regions.js";
import { generateRegion, placeOnFloor } from "./procgen.js";
import { TILE, tileProps, isWalkable } from "./tiles.js";
import { rollQuest, questDoneText } from "./quest.js";
import { makeTrueClue, makeDecoyClue } from "./clue.js";
import { placeGearCaches, scatterConsumables, cacheAt, itemAt } from "./items.js";
import { makeFoe } from "./enemies.js";
import { computeIntent } from "./intents.js";
import { foeTurn } from "./ai.js";
import { foeAt, resolveStrike, shoveFoe, slideOnIce, encounterChoices } from "./combat.js";
import { stanceStaminaDelta } from "./stances.js";
import { applyReturnChanges, returnBannerLines } from "./returnpass.js";
import { applyWind, applyAltitude } from "./weather.js";
import { RunLog, narrateEvent } from "./log.js";
import { arrivalLine, CACHE_LINES, WAYSTONE_WHISPERS } from "./flavor.js";
import { TUNING } from "./config.js";
import { computeFov, sightRadiusFor } from "./fov.js";

export function newGame(seed) {
  const worldRng = streamRng(seed, "world");
  const graph = buildPassGraph(worldRng);
  const quest = rollQuest(streamRng(seed, "quest"));
  const clue = makeTrueClue(streamRng(seed, "clue"), quest);
  const regions = REGION_DEFS.map((def) =>
    generateRegion(streamRng(seed, `region-${def.id}`), def, neighboursOf(graph, def.id))
  );
  const state = {
    seed,
    graph,
    quest,
    clue,
    clueRead: false,
    regions,
    regionIdx: 0,
    turn: 0,
    phase: "play",
    returning: false,
    changes: new Set(),
    dead: false,
    won: false,
    deathCause: "",
    beastDriven: false,
    carryingRelic: false,
    stats: { kills: 0, regionsVisited: 1, gearFound: 0, turns: 0 },
    log: new RunLog(),
    fx: [],
    banner: null,
    rng: streamRng(seed, "play"),
    player: {
      x: regions[0].entry.x, y: regions[0].entry.y,
      hp: TUNING.playerHp, maxHp: TUNING.playerHp,
      stamina: TUNING.playerStamina, breath: 10,
      stance: "balanced",
      gear: new Set(),
      rations: 1, stones: 2,
      bucklerUsed: false,
      facing: { dx: 1, dy: 0 },
    },
  };
  placeQuestSite(state);
  placeGearCaches(state, streamRng(seed, "gear"));
  scatterConsumables(state, streamRng(seed, "items"));
  spawnFoes(state);
  state.regions[0].visited = true;
  state.log.add(`Seed ${seed}. ${quest.type === "relic" ? "Recover" : quest.type === "curse" ? "Break" : "Drive out"}: ${quest.name}.`, "quest");
  state.log.add(arrivalLine(state.rng, "pines"));
  state.log.add("Read the waystone (§) — one true clue points the way.", "quest");
  refreshIntents(state);
  updateFov(state);
  return state;
}

function placeQuestSite(state) {
  const region = state.regions[state.quest.region - 1];
  const rng = streamRng(state.seed, "quest-site");
  const glyph = state.quest.type === "relic" ? TILE.RELIC : state.quest.type === "curse" ? TILE.CURSE : TILE.LAIR;
  const spot = placeOnFloor(region, glyph, rng, [region.entry, ...region.gates]);
  region.questSite = spot;
  if (state.quest.type === "beast" && spot) {
    region.foes.push(makeFoe("beast", spot.x, spot.y, "quest-beast"));
  }
}

function spawnFoes(state) {
  const rng = streamRng(state.seed, "foes");
  for (const region of state.regions) {
    const count = region.id === 1 ? 1 : rng.int(1, 3);
    const floors = [];
    region.grid.forEach((row, y) => row.forEach((g, x) => {
      if (g === TILE.FLOOR && Math.abs(x - region.entry.x) + Math.abs(y - region.entry.y) > 6) floors.push({ x, y });
    }));
    for (let i = 0; i < count && floors.length; i++) {
      const spot = floors[rng.int(0, floors.length - 1)];
      if (region.foes.some((f) => f.x === spot.x && f.y === spot.y)) continue;
      region.foes.push(makeFoe(rng.pick(region.def.foes), spot.x, spot.y, `r${region.id}-f${i}`));
    }
  }
}

export function currentRegion(state) {
  return state.regions[state.regionIdx];
}

export function refreshIntents(state) {
  const region = currentRegion(state);
  for (const foe of region.foes) {
    if (foe.alive) foe.intent = computeIntent(state, region, foe);
  }
}

export function updateFov(state) {
  const region = currentRegion(state);
  const radius = sightRadiusFor(state, region);
  state.visible = computeFov(region.grid, state.player.x, state.player.y, radius);
  for (const k of state.visible) region.seen.add(k);
}

export function playerMove(state, dx, dy) {
  if (state.dead || state.won) return false;
  const region = currentRegion(state);
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  p.facing = { dx, dy };
  const foe = foeAt(region, nx, ny);
  if (foe) {
    const events = [];
    resolveStrike(state, region, foe, state.rng, events);
    narrate(state, events);
    spendStamina(state, 1);
    endTurn(state);
    return true;
  }
  const g = region.grid[ny] && region.grid[ny][nx];
  if (!g) return false;
  const props = tileProps(g);
  if (props.chasm) {
    state.log.add("The chasm yawns. Cross at a rope anchor (‡) with Rope & Pitons.", "warn");
    return false;
  }
  if (props.anchor && !p.gear.has("rope")) {
    state.log.add("A rope anchor — but you carry no rope. The cache below may hold one.", "warn");
    return false;
  }
  if (!isWalkable(g)) return false;
  p.x = nx; p.y = ny;
  if (props.scree) spendStamina(state, 1);
  if (props.water) spendStamina(state, 1);
  if (props.ice && !p.gear.has("crampons")) {
    const slid = slideOnIce(state, region, p, dx, dy);
    if (slid) state.log.add("The ice takes your feet — you slide!", "warn");
  }
  onEnterTile(state, region);
  endTurn(state);
  return true;
}

function onEnterTile(state, region) {
  const p = state.player;
  const g = region.grid[p.y][p.x];
  const props = tileProps(g);
  if (props.gate) {
    const gate = region.gates.find((gt) => gt.x === p.x && gt.y === p.y);
    if (gate && gate.shortcut && !p.gear.has("rope")) {
      state.log.add("A ledge shortcut — the anchors need Rope & Pitons. The long way climbs through the regions between.", "warn");
      return;
    }
    if (gate) travelTo(state, gate.to);
    return;
  }
  if (props.home && state.returning && state.quest.done) {
    state.won = true;
    state.phase = "outcome";
    return;
  }
  if (props.cache) {
    const cache = cacheAt(region, p.x, p.y);
    if (cache) {
      cache.opened = true;
      p.gear.add(cache.gear);
      state.stats.gearFound += 1;
      region.grid[p.y][p.x] = TILE.FLOOR;
      state.log.add(`${state.rng.pick(CACHE_LINES)} Found: ${cache.gear}.`, "gear");
    }
  }
  if (props.waystone) {
    if (!state.clueRead) {
      state.clueRead = true;
      state.log.add(state.clue.text, "clue");
    } else {
      state.log.add(state.rng.pick(WAYSTONE_WHISPERS));
    }
  }
  const item = itemAt(region, p.x, p.y);
  if (item) {
    region.items = region.items.filter((i) => i !== item);
    if (item.kind === "ration") { p.rations += 1; state.log.add("Picked up a ration (E to eat).", "gear"); }
    if (item.kind === "stone") { p.stones += 1; state.log.add("Picked up a throwing stone (T to throw).", "gear"); }
  }
  if (props.relic && state.quest.type === "relic" && !state.quest.done) {
    completeQuest(state, region);
    state.carryingRelic = true;
    region.grid[p.y][p.x] = TILE.FLOOR;
  }
  if (props.curse && state.quest.type === "curse" && !state.quest.done) {
    if (p.gear.has("axe") || p.gear.has("bell")) {
      completeQuest(state, region);
      region.grid[p.y][p.x] = TILE.FLOOR;
    } else {
      state.log.add("The curse-stone resists bare hands. An ice axe or the shrine bell could break it.", "warn");
    }
  }
  if (props.lair && state.quest.type === "beast" && state.beastDriven && !state.quest.done) {
    completeQuest(state, region);
  }
}

function completeQuest(state, region) {
  state.quest.done = true;
  state.returning = true;
  state.log.add(questDoneText(state.quest), "quest");
  const chosen = applyReturnChanges(state, streamRng(state.seed, "return"));
  state.banner = { title: "THE PASS HAS CHANGED", lines: returnBannerLines(state), t: 0 };
  state.log.add("THE PASS HAS CHANGED: " + returnBannerLines(state).join(" "), "warn");
  refreshIntents(state);
}

export function travelTo(state, regionId) {
  const from = currentRegion(state);
  const target = state.regions[regionId - 1];
  const backGate = target.gates.find((g) => g.to === from.id) || target.gates[0];
  state.regionIdx = regionId - 1;
  state.player.x = backGate ? backGate.x : target.entry.x;
  state.player.y = backGate ? backGate.y : target.entry.y;
  if (!target.visited) {
    target.visited = true;
    state.stats.regionsVisited += 1;
    state.log.add(arrivalLine(state.rng, target.def.biome));
  }
  state.log.add(`Region ${target.id}/9 — ${target.def.name}.`, "quest");
  refreshIntents(state);
  updateFov(state);
}

export function playerAction(state, actionId, foe) {
  if (state.dead || state.won) return false;
  const region = currentRegion(state);
  const p = state.player;
  const events = [];
  if (actionId === "wait") {
    state.log.add("You wait, watching the pass breathe.");
  } else if (actionId === "advance" && foe) {
    const dx = Math.sign(foe.x - p.x);
    const dy = Math.sign(foe.y - p.y);
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (isWalkable(region.grid[ny][nx]) && !foeAt(region, nx, ny)) { p.x = nx; p.y = ny; onEnterTile(state, region); }
  } else if (actionId === "strike" && foe) {
    resolveStrike(state, region, foe, state.rng, events);
    spendStamina(state, 1);
  } else if (actionId === "shove" && foe) {
    shoveFoe(state, region, foe, Math.sign(foe.x - p.x), Math.sign(foe.y - p.y), 1, events);
    spendStamina(state, 1);
  } else if (actionId === "kick" && foe) {
    shoveFoe(state, region, foe, Math.sign(foe.x - p.x), Math.sign(foe.y - p.y), 2, events);
    spendStamina(state, 2);
  } else if (actionId === "snare" && foe) {
    foe.rooted = 2;
    state.log.add(`Your rope snares the ${foe.kind} — rooted for 2 turns.`, "gear");
    spendStamina(state, 2);
  } else if (actionId === "hook" && foe) {
    const prev = resolveStrike(state, region, foe, state.rng, events);
    state.log.add(`The axe hooks home (+armour bite).`, "gear");
    spendStamina(state, 2);
  } else if (actionId === "guard") {
    p.stance = "guard";
    state.log.add("You set your guard.");
  } else if (actionId === "flash") {
    for (const f of region.foes) {
      if (f.alive && Math.max(Math.abs(f.x - p.x), Math.abs(f.y - p.y)) <= 1) f.blinded = 1;
    }
    state.log.add("The lantern flares — adjacent foes are blinded!", "gear");
    spendStamina(state, 2);
  } else if (actionId === "toll") {
    for (const f of region.foes) {
      if (!f.alive) continue;
      const dx = Math.sign(f.x - p.x);
      const dy = Math.sign(f.y - p.y);
      const nx = f.x + dx;
      const ny = f.y + dy;
      if (isWalkable(region.grid[ny][nx]) && !foeAt(region, nx, ny)) { f.x = nx; f.y = ny; }
    }
    state.log.add("The bell tolls. Every foe steps back.", "gear");
    spendStamina(state, 3);
  } else if (actionId === "eat") {
    if (p.rations <= 0) { state.log.add("No rations left.", "warn"); return false; }
    p.rations -= 1;
    p.hp = Math.min(p.maxHp, p.hp + TUNING.rationHeal);
    p.breath = 10;
    state.log.add(`You eat. +${TUNING.rationHeal} HP, breath restored.`, "gear");
  } else if (actionId === "throw") {
    if (p.stones <= 0) { state.log.add("No stones left.", "warn"); return false; }
    const target = nearestFoe(state, region);
    if (!target) { state.log.add("Nothing to throw at.", "warn"); return false; }
    p.stones -= 1;
    target.hp -= 2;
    target.staggered = 1;
    state.log.add(`Your stone cracks the ${target.kind} for 2 and staggers it.`, "gear");
    if (target.hp <= 0) { target.alive = false; state.stats.kills += 1; }
    spendStamina(state, 1);
  } else {
    return false;
  }
  narrate(state, events);
  checkBeastDriven(state, region);
  endTurn(state);
  return true;
}

function checkBeastDriven(state, region) {
  if (state.quest.type !== "beast" || state.quest.done) return;
  const beast = region.foes.find((f) => f.kind === "beast");
  if (beast && (!beast.alive || state.beastDriven)) {
    if (!beast.alive) state.beastDriven = true;
    if (state.beastDriven) completeQuest(state, region);
  }
}

export function nearestFoe(state, region) {
  let best = null;
  let bestD = Infinity;
  for (const f of region.foes) {
    if (!f.alive) continue;
    const d = Math.max(Math.abs(f.x - state.player.x), Math.abs(f.y - state.player.y));
    if (d < bestD) { bestD = d; best = f; }
  }
  return bestD <= 6 ? best : null;
}

function spendStamina(state, n) {
  state.player.stamina = Math.max(0, state.player.stamina - n);
}

function narrate(state, events) {
  for (const ev of events) {
    const text = narrateEvent(state.rng, ev);
    if (text) state.log.add(text, ev.kind === "hurt" ? "hurt" : "hit");
  }
}

export function endTurn(state) {
  const region = currentRegion(state);
  const events = [];
  for (const foe of region.foes) {
    if (state.dead) break;
    foeTurn(state, region, foe, state.rng, events);
  }
  narrate(state, events);
  checkBeastDriven(state, region);
  const weatherEvents = [];
  applyWind(state, region, weatherEvents);
  applyAltitude(state, region, weatherEvents);
  for (const ev of weatherEvents) {
    if (ev.kind === "windPush") state.log.add("A gust shoves you east!", "warn");
    if (ev.kind === "windCloak") state.log.add("The gust breaks on your wind cloak.", "gear");
    if (ev.kind === "breath") state.log.add("Thin air: your breath burns, stamina drains.", "warn");
  }
  const p = state.player;
  const regen = stanceStaminaDelta(p) - (state.carryingRelic ? 1 : 0);
  p.stamina = Math.max(0, Math.min(TUNING.playerStamina, p.stamina + regen));
  state.turn += 1;
  state.stats.turns = state.turn;
  if (state.banner) state.banner.t += 1;
  refreshIntents(state);
  updateFov(state);
  if (state.dead) state.phase = "outcome";
}

export function choicesNow(state) {
  return encounterChoices(state, currentRegion(state));
}
