// Combat: strikes, shoves and gear verbs resolved against terrain —
// height, flanks, cover and hazards decide ordinary encounters.

import { TUNING } from "./config.js";
import { TILE, tileProps, isWalkable } from "./tiles.js";
import { ENEMY_DEFS } from "./enemies.js";
import { stanceStrikeBonus } from "./stances.js";

export function foeAt(region, x, y) {
  return region.foes.find((f) => f.alive && f.x === x && f.y === y) || null;
}

export function isFlank(foe, fromX, fromY) {
  const dx = Math.sign(fromX - foe.x);
  const dy = Math.sign(fromY - foe.y);
  return !(dx === foe.facing.dx && dy === foe.facing.dy);
}

export function strikePreview(state, region, foe) {
  const p = state.player;
  let lo = TUNING.strikeMin;
  let hi = TUNING.strikeMax;
  const notes = [];
  if (tileProps(region.grid[p.y][p.x]).high) { lo += TUNING.heightBonus; hi += TUNING.heightBonus; notes.push("high +2"); }
  if (isFlank(foe, p.x, p.y)) { lo += TUNING.flankBonus; hi += TUNING.flankBonus; notes.push("flank +2"); }
  const mult = stanceStrikeBonus(p);
  lo = Math.round(lo * mult);
  hi = Math.round(hi * mult);
  if (mult > 1) notes.push("Focus +60%");
  const def = ENEMY_DEFS[foe.kind];
  if (def.armoured && !isFlank(foe, p.x, p.y) && !p.gear.has("axe")) {
    lo = Math.max(1, lo - 3);
    hi = Math.max(1, hi - 3);
    notes.push("armour -3");
  }
  return { lo, hi, notes };
}

export function resolveStrike(state, region, foe, rng, log) {
  const prev = strikePreview(state, region, foe);
  let dmg = rng.int(prev.lo, prev.hi);
  let crit = false;
  if (state.player.stance === "focus" && rng.chance(0.3)) { dmg += 3; crit = true; }
  foe.hp -= dmg;
  foe.facing = { dx: Math.sign(state.player.x - foe.x), dy: Math.sign(state.player.y - foe.y) };
  log.push({ kind: "hit", foe, dmg, crit, notes: prev.notes });
  if (foe.hp <= 0) killFoe(state, region, foe, log);
  return dmg;
}

export function killFoe(state, region, foe, log) {
  foe.alive = false;
  state.stats.kills += 1;
  log.push({ kind: "kill", foe });
  if (foe.kind === "beast" && state.quest.type === "beast" && !state.quest.done) {
    log.push({ kind: "beastSlain", foe });
  }
}

export function shoveFoe(state, region, foe, dx, dy, power, log) {
  const grid = region.grid;
  let moved = 0;
  let dmg = TUNING.shoveDamage;
  for (let i = 0; i < power; i++) {
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (ny < 0 || nx < 0 || ny >= grid.length || nx >= grid[0].length) break;
    const g = grid[ny][nx];
    if (tileProps(g).chasm) {
      foe.hp -= TUNING.hazardFallDamage;
      foe.x = nx; foe.y = ny;
      log.push({ kind: "fall", foe, dmg: TUNING.hazardFallDamage });
      if (foe.hp <= 0) killFoe(state, region, foe, log);
      else { foe.x -= dx; foe.y -= dy; }
      return { moved, dmg: dmg + TUNING.hazardFallDamage };
    }
    if (!isWalkable(g) || foeAt(region, nx, ny)) break;
    foe.x = nx; foe.y = ny; moved++;
    if (tileProps(g).ice) { dmg += 1; power += 1; }
    if (tileProps(g).scree) { dmg += 1; power += 1; }
  }
  if (moved > 0) {
    foe.hp -= dmg;
    foe.staggered = 1;
    log.push({ kind: "shove", foe, dmg, moved });
    if (foe.hp <= 0) killFoe(state, region, foe, log);
  }
  return { moved, dmg };
}

export function slideOnIce(state, region, entity, dx, dy) {
  const grid = region.grid;
  let slides = 0;
  while (tileProps(grid[entity.y][entity.x]).ice && slides < 4) {
    const nx = entity.x + dx;
    const ny = entity.y + dy;
    if (!isWalkable(grid[ny][nx])) break;
    if (entity === state.player && foeAt(region, nx, ny)) break;
    entity.x = nx; entity.y = ny; slides++;
  }
  return slides;
}

export function encounterChoices(state, region) {
  const p = state.player;
  const choices = [];
  let n = 1;
  for (const foe of region.foes) {
    if (!foe.alive) continue;
    const dist = Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y));
    if (dist > 1) continue;
    const prev = strikePreview(state, region, foe);
    choices.push({ key: String(n++), label: `Strike ${ENEMY_DEFS[foe.kind].name}`, detail: `${prev.lo}–${prev.hi} dmg${prev.notes.length ? " (" + prev.notes.join(", ") + ")" : ""}`, action: "strike", foe });
    const dx = Math.sign(foe.x - p.x);
    const dy = Math.sign(foe.y - p.y);
    const beyond = region.grid[foe.y + dy] && region.grid[foe.y + dy][foe.x + dx];
    const hazard = beyond && tileProps(beyond).chasm ? "into the chasm (+6)" : beyond && tileProps(beyond).ice ? "onto ice (slides)" : beyond && tileProps(beyond).scree ? "onto scree (tumbles)" : "back a tile";
    choices.push({ key: String(n++), label: `Shove ${ENEMY_DEFS[foe.kind].name}`, detail: hazard, action: "shove", foe });
    if (p.gear.has("rope")) choices.push({ key: String(n++), label: `Snare ${ENEMY_DEFS[foe.kind].name}`, detail: "rooted 2 turns (rope)", action: "snare", foe });
    if (p.gear.has("axe")) choices.push({ key: String(n++), label: `Hook ${ENEMY_DEFS[foe.kind].name}`, detail: "+3 vs armour", action: "hook", foe });
    if (p.gear.has("crampons")) choices.push({ key: String(n++), label: `Spiked Kick`, detail: "2 dmg, knockback 2", action: "kick", foe });
  }
  if (!choices.length) {
    let nearest = null;
    let nd = Infinity;
    for (const foe of region.foes) {
      if (!foe.alive) continue;
      const d = Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y));
      if (d < nd) { nd = d; nearest = foe; }
    }
    if (nearest && nd <= 7) {
      choices.push({ key: String(n++), label: `Advance on ${ENEMY_DEFS[nearest.kind].name}`, detail: "close the distance (its declared act still lands)", action: "advance", foe: nearest });
      if (p.stones > 0) choices.push({ key: String(n++), label: `Throw stone at ${ENEMY_DEFS[nearest.kind].name}`, detail: "2 dmg, staggers it", action: "throw", foe: nearest });
      choices.push({ key: String(n++), label: "Guard", detail: "halve the next hit, regain stamina", action: "guard" });
    }
  }
  if (choices.length && choices[0].action === "strike") {
    choices.push({ key: String(n++), label: "Guard", detail: "halve the next hit, regain stamina", action: "guard" });
    if (p.gear.has("lantern")) choices.push({ key: String(n++), label: "Lantern Flash", detail: "blind adjacent foes 1 turn", action: "flash" });
    if (p.gear.has("bell")) choices.push({ key: String(n++), label: "Toll the Bell", detail: "every foe steps back", action: "toll" });
  }
  return choices.slice(0, 6);
}
