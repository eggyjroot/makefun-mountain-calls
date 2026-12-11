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
import { RunLog, narrateEvent, LOW_HP_LINES } from "./log.js";
import { arrivalLine, CACHE_LINES, WAYSTONE_WHISPERS } from "./flavor.js";
import { TUNING } from "./config.js";
import { computeFov, sightRadiusFor } from "./fov.js";
import { applyKeepsake, shrineHealFor } from "./keepsakes.js";
import { wearOf, snareTurns, shieldBonus, flashCost } from "./gear.js";
import { threatenedTiles } from "./intents.js";
import { firstSightLine } from "./log.js";

export function newGame(seed, keepsake = null) {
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
    keepsake: null,
    shrinesUsed: new Set(),
    blessingRegion: null,
    vow: null,
    echo: 0,
    echoQuiet: 0,
    gearUses: {},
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
      rations: TUNING.startRations, stones: TUNING.startStones,
      bucklerUsed: false,
      facing: { dx: 1, dy: 0 },
    },
  };
  if (keepsake) applyKeepsake(state, keepsake);
  placeQuestSite(state);
  placeGearCaches(state, streamRng(seed, "gear"));
  scatterConsumables(state, streamRng(seed, "items"));
  spawnFoes(state);
  spawnQuestWarden(state);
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

// The quest site is guarded: a Cairn Warden stands by it in the high
// regions, warding whatever fights beside it until displaced.
function spawnQuestWarden(state) {
  if (state.quest.region < 7) return;
  const region = state.regions[state.quest.region - 1];
  if (!region.questSite) return;
  if (region.foes.some((f) => f.kind === "warden")) return;
  const rng = streamRng(state.seed, "warden");
  const spots = [];
  region.grid.forEach((row, y) => row.forEach((g, x) => {
    const d = Math.max(Math.abs(x - region.questSite.x), Math.abs(y - region.questSite.y));
    if (g === TILE.FLOOR && d >= 1 && d <= 3 && !foeAt(region, x, y)) spots.push({ x, y });
  }));
  if (!spots.length) return;
  const spot = spots[rng.int(0, spots.length - 1)];
  region.foes.push(makeFoe("warden", spot.x, spot.y, "quest-warden"));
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
  for (const foe of region.foes) {
    if (foe.alive && !foe.seenByPlayer && state.visible.has(`${foe.x},${foe.y}`)) {
      foe.seenByPlayer = true;
      const line = firstSightLine(state.rng, foe.kind);
      if (line) state.log.add(line, "warn");
    }
  }
}

// One retreat step: the neighbour that best trades threat for distance.
// Shared by the F key and the balance bot, so the control and the proof
// measure the same decision.
export function retreatStep(state) {
  if (state.vow === "stone") {
    state.log.add("Your Vow of Stone forbids retreat. Stand, or walk out fighting.", "warn");
    return null;
  }
  const region = currentRegion(state);
  const p = state.player;
  const threats = threatenedTiles(state, region);
  const scoreTile = (x, y) => {
    let s = 0;
    if (!threats.has(`${x},${y}`)) s += 6;
    let minD = 99;
    for (const f of region.foes) {
      if (!f.alive) continue;
      minD = Math.min(minD, Math.max(Math.abs(f.x - x), Math.abs(f.y - y)));
    }
    s += Math.min(minD, 6) * 2;
    const props = tileProps(region.grid[y][x]);
    if (props.high) s += 1;
    if (props.ice && !p.gear.has("crampons")) s -= 2;
    if (props.scree) s -= 1;
    // A retreat must never blunder through a gate into another region.
    if (props.gate) s -= 100;
    if (props.chasm) s -= 100;
    return s;
  };
  let best = null;
  let bestScore = -Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = p.x + dx;
      const ny = p.y + dy;
      const g = region.grid[ny] && region.grid[ny][nx];
      if (!g || !isWalkable(g) || foeAt(region, nx, ny)) continue;
      const s = scoreTile(nx, ny);
      if (s > bestScore) { bestScore = s; best = { dx, dy }; }
    }
  }
  if (!best) return playerAction(state, "guard");
  return playerMove(state, best.dx, best.dy);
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
    if (gate && gate.gear && !p.gear.has(gate.gear)) {
      state.log.add(gate.gear === "axe"
        ? "The Icewall Climb — sheer ice needs the Ice Axe. The long way climbs through the regions between."
        : "A ledge shortcut — the anchors need Rope & Pitons. The long way climbs through the regions between.", "warn");
      return;
    }
    if (gate) travelTo(state, gate.to);
    return;
  }
  if (props.shrine && !state.shrinesUsed.has(region.id)) {
    state.log.add("A trail shrine. Rest for HP, or pray for a blessing — the choice is yours (1-2).", "gear");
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
  if (state.blessingRegion !== null && state.blessingRegion !== regionId) {
    state.blessingRegion = null;
    state.log.add("The shrine blessing fades behind you.");
  }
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
    const shield = p.gear.has("buckler");
    shoveFoe(state, region, foe, Math.sign(foe.x - p.x), Math.sign(foe.y - p.y), (shield ? 2 : 1) + (state.vow === "stone" ? 1 : 0), events, shield ? shieldBonus(state) : 0);
    if (shield) useGear(state, "buckler");
    if (events.some((e) => e.kind === "slam" || e.kind === "crash")) addEcho(state, 1, "The crash echoes off the pass walls.");
    spendStamina(state, 1);
  } else if (actionId === "slip" && foe) {
    const dx = Math.sign(foe.x - p.x);
    const dy = Math.sign(foe.y - p.y);
    const bx = foe.x + dx;
    const by = foe.y + dy;
    const bg = region.grid[by] && region.grid[by][bx];
    if (!bg || !isWalkable(bg) || foeAt(region, bx, by)) { state.log.add("No room to slip past.", "warn"); return false; }
    p.x = bx; p.y = by;
    foe.staggered = 1;
    foe.facing = { dx, dy };
    state.log.add(`You slip past the ${foe.kind} — it lunges at empty air.`, "gear");
    spendStamina(state, state.vow === "silence" ? 0 : 3);
    onEnterTile(state, region);
  } else if (actionId === "kick" && foe) {
    shoveFoe(state, region, foe, Math.sign(foe.x - p.x), Math.sign(foe.y - p.y), 2 + (state.vow === "stone" ? 1 : 0), events);
    spendStamina(state, 2);
  } else if (actionId === "snare" && foe) {
    foe.rooted = snareTurns(state);
    state.log.add(`Your rope snares the ${foe.kind} — rooted for ${foe.rooted} turn${foe.rooted > 1 ? "s" : ""}.`, "gear");
    useGear(state, "rope");
    spendStamina(state, 2);
  } else if (actionId === "hook" && foe) {
    // Hook slips past a warden's ward and drags the foe a step closer —
    // the answer to warded foes and to foes holding good ground.
    resolveStrike(state, region, foe, state.rng, events, { ignoreWard: true });
    state.log.add(`The axe hooks past the ward and bites.`, "gear");
    if (foe.alive) {
      const dx = Math.sign(p.x - foe.x), dy = Math.sign(p.y - foe.y);
      const nx = foe.x + dx, ny = foe.y + dy;
      const occupied = region.foes.some((f) => f !== foe && f.alive && f.x === nx && f.y === ny);
      if (!occupied && !(nx === p.x && ny === p.y) && tileProps(region.grid[ny][nx]).walkable) {
        foe.x = nx; foe.y = ny;
        state.log.add(`The hook drags the ${foe.kind} a step closer.`, "gear");
      }
    }
    useGear(state, "axe");
    spendStamina(state, 2);
  } else if (actionId === "cutsteps") {
    if (!tileProps(region.grid[p.y][p.x]).ice) { state.log.add("No ice underfoot to cut.", "warn"); return false; }
    region.grid[p.y][p.x] = TILE.FLOOR;
    state.log.add("You cut steps into the ice. This tile will hold your weight — and a shove will not slide here.", "gear");
    useGear(state, "axe");
    spendStamina(state, 2);
  } else if (actionId === "guard") {
    p.stance = "guard";
    state.log.add("You set your guard.");
  } else if (actionId === "flash") {
    for (const f of region.foes) {
      if (f.alive && Math.max(Math.abs(f.x - p.x), Math.abs(f.y - p.y)) <= 1) {
        // Glare off ice blinds twice as long — light is a terrain weapon.
        f.blinded = tileProps(region.grid[f.y][f.x]).ice ? 2 : 1;
      }
    }
    state.log.add("The lantern flares — adjacent foes are blinded!", "gear");
    useGear(state, "lantern");
    addEcho(state, 1, "The flare paints the pass. Something far off noticed.");
    spendStamina(state, flashCost(state));
  } else if (actionId === "toll") {
    if (state.vow === "silence") { state.log.add("Your Vow of Silence forbids the toll. The bell stays mute.", "warn"); return false; }
    let silenced = false;
    for (const f of region.foes) {
      if (!f.alive) continue;
      if (f.intent && f.intent.kind === "bellow") {
        f.staggered = 1;
        f.bellowCd = 3;
        silenced = true;
      }
      const dx = Math.sign(f.x - p.x);
      const dy = Math.sign(f.y - p.y);
      const nx = f.x + dx;
      const ny = f.y + dy;
      if (isWalkable(region.grid[ny][nx]) && !foeAt(region, nx, ny)) { f.x = nx; f.y = ny; }
    }
    state.log.add(silenced ? "The bell tolls — the bellow dies in the beast's throat. Every foe steps back." : "The bell tolls. Every foe steps back.", "gear");
    // The toll shakes loose scree: foes standing on it are half-buried.
    for (const f of region.foes) {
      if (f.alive && tileProps(region.grid[f.y][f.x]).scree) {
        f.staggered = Math.max(f.staggered || 0, 2);
        state.log.add(`Scree slides — the ${f.kind} is half-buried by the toll.`, "gear");
      }
    }
    addEcho(state, 2, "The bell's echo rolls down the pass. The mountain is listening now.");
    spendStamina(state, 3);
  } else if (actionId === "vowSilence" || actionId === "vowStone" || actionId === "vowWind") {
    if (state.vow) { state.log.add("Your vow is already sworn.", "warn"); return false; }
    state.vow = actionId === "vowSilence" ? "silence" : actionId === "vowStone" ? "stone" : "wind";
    state.shrinesUsed.add(region.id);
    state.log.add(state.vow === "silence"
      ? "VOW OF SILENCE sworn: snares hold +1 turn, slips are free — but the bell must never toll."
      : state.vow === "stone"
      ? "VOW OF STONE sworn: every shove drives +1 tile — but you may never retreat (F)."
      : "VOW OF WIND sworn: thin air cannot burn your breath — but shrines will not let you rest.", "quest");
  } else if (actionId === "shrineRest") {
    if (state.vow === "wind") { state.log.add("Your Vow of Wind forbids shrine rest. The wind provides.", "warn"); return false; }
    if (state.shrinesUsed.has(region.id)) { state.log.add("This shrine has given what it can.", "warn"); return false; }
    state.shrinesUsed.add(region.id);
    const heal = shrineHealFor(state);
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + heal);
    p.breath = 10;
    state.echo = Math.max(0, state.echo - 2);
    state.log.add(`You rest at the shrine. +${p.hp - before} HP, breath restored, echo fades. The bells approve.`, "gear");
  } else if (actionId === "shrinePray") {
    if (state.shrinesUsed.has(region.id)) { state.log.add("This shrine has given what it can.", "warn"); return false; }
    state.shrinesUsed.add(region.id);
    state.blessingRegion = region.id;
    p.breath = Math.min(10, p.breath + 4);
    state.log.add("You pray. A blessing settles on your hands: +1 strike damage while you remain in this region.", "gear");
  } else if (actionId === "shrineMend") {
    if (state.shrinesUsed.has(region.id)) { state.log.add("This shrine has given what it can.", "warn"); return false; }
    state.shrinesUsed.add(region.id);
    state.gearUses = {};
    state.log.add("You mend straps, re-wax the rope, polish the lantern glass. Gear restored.", "gear");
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
  if (events.some((e) => e.kind === "kill" && e.foe && e.foe.kind === "warden")) {
    addEcho(state, 1, "The warden's cairn topples. The pass takes note.");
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

// Gema Lereng: noise and violence raise the mountain's attention.
// Echo 0-5; at 3+ patrol wolves answer, at 5 the beast bellows sooner.
// Quiet turns let it fade; shrine rest settles it. Loud verbs are
// strong — and now they have a visible price.
function addEcho(state, n, line) {
  const before = state.echo;
  state.echo = Math.min(5, state.echo + n);
  state.echoQuiet = 0;
  if (line && state.echo > before) state.log.add(`${line} (Echo ${state.echo}/5)`, "warn");
}

function useGear(state, gearId) {
  const before = wearOf(state, gearId);
  state.gearUses[gearId] = (state.gearUses[gearId] || 0) + 1;
  const after = wearOf(state, gearId);
  if (after > before) {
    state.log.add(after === 2
      ? `Your ${gearId} is worn out — its verb weakens until mended at a shrine.`
      : `Your ${gearId} frays (worn) — its verb weakens. Mend it at a shrine.`, "warn");
  }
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
  state.echoQuiet += 1;
  if (state.echo > 0 && state.echoQuiet >= 10) {
    state.echo -= 1;
    state.echoQuiet = 0;
    state.log.add(`The pass settles. Echo ${state.echo}/5.`);
  }
  if (!state.dead && state.echo >= 3 && state.turn % 12 === 0 && (region.patrols || 0) < (state.echo >= 5 ? 2 : 1)) {
    const gate = region.gates.slice().sort((a, b) =>
      (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)) - (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)))[0];
    if (gate) {
      let spot = null;
      for (let dy = -1; dy <= 1 && !spot; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = gate.x + dx, ny = gate.y + dy;
        const g = region.grid[ny] && region.grid[ny][nx];
        if (g && isWalkable(g) && !foeAt(region, nx, ny)) { spot = { x: nx, y: ny }; break; }
      }
      if (spot) {
        const wolf = makeFoe("wolf", spot.x, spot.y, `patrol-${region.id}-${region.patrols || 0}`);
        wolf.summoned = true;
        region.foes.push(wolf);
        region.patrols = (region.patrols || 0) + 1;
        state.log.add("Pawprints in fresh snow — a patrol wolf answers the echo, entering by the far gate!", "warn");
      }
    }
  }
  if (!state.dead && p.hp > 0 && p.hp <= 8 && state.turn % 6 === 0) {
    state.log.add(state.rng.pick(LOW_HP_LINES), "warn");
  }
  if (state.banner) state.banner.t += 1;
  refreshIntents(state);
  updateFov(state);
  if (state.dead) state.phase = "outcome";
}

export function choicesNow(state) {
  return encounterChoices(state, currentRegion(state));
}
