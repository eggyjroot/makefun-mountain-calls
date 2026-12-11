// Combat: strikes, shoves and gear verbs resolved against terrain —
// height, flanks, cover and hazards decide ordinary encounters.

import { TUNING } from "./config.js";
import { TILE, tileProps, isWalkable } from "./tiles.js";
import { ENEMY_DEFS } from "./enemies.js";
import { stanceStrikeBonus } from "./stances.js";
import { wardedBy } from "./intents.js";
import { shrineHealFor } from "./keepsakes.js";
import { wearOf, snareTurns, shieldBonus, flashCost } from "./gear.js";

export function foeAt(region, x, y) {
  return region.foes.find((f) => f.alive && f.x === x && f.y === y) || null;
}

export function isFlank(foe, fromX, fromY) {
  const dx = Math.sign(fromX - foe.x);
  const dy = Math.sign(fromY - foe.y);
  return !(dx === foe.facing.dx && dy === foe.facing.dy);
}

export function strikePreview(state, region, foe, opts = {}) {
  const p = state.player;
  let lo = TUNING.strikeMin;
  let hi = TUNING.strikeMax;
  const notes = [];
  if (tileProps(region.grid[p.y][p.x]).high) { lo += TUNING.heightBonus; hi += TUNING.heightBonus; notes.push("high+2"); }
  if (state.blessingRegion === region.id) { lo += 1; hi += 1; notes.push("blessed+1"); }
  if (isFlank(foe, p.x, p.y)) { lo += TUNING.flankBonus; hi += TUNING.flankBonus; notes.push("flank+2"); }
  const mult = stanceStrikeBonus(p);
  lo = Math.round(lo * mult);
  hi = Math.round(hi * mult);
  if (mult > 1) notes.push("focus+60%");
  const def = ENEMY_DEFS[foe.kind];
  if (def.armoured && !isFlank(foe, p.x, p.y) && !p.gear.has("axe")) {
    lo = Math.max(1, lo - 3);
    hi = Math.max(1, hi - 3);
    notes.push("armour-3");
  }
  if (wardedBy(region, foe) && !opts.ignoreWard) {
    lo = Math.max(1, lo - TUNING.wardReduction);
    hi = Math.max(1, hi - TUNING.wardReduction);
    notes.push(`warded-${TUNING.wardReduction}`);
  }
  return { lo, hi, notes };
}

export function resolveStrike(state, region, foe, rng, log, opts = {}) {
  const prev = strikePreview(state, region, foe, opts);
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

export function shoveFoe(state, region, foe, dx, dy, power, log, dmgBonus = 0) {
  const grid = region.grid;
  let moved = 0;
  let dmg = TUNING.shoveDamage + dmgBonus;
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
    if (!isWalkable(g)) {
      // Slammed into stone: the mountain itself deals the extra point.
      dmg += 1;
      log.push({ kind: "slam", foe });
      break;
    }
    const blocker = foeAt(region, nx, ny);
    if (blocker) {
      // Foe-into-foe collision: both pay for the impact.
      dmg += 1;
      blocker.hp -= 1;
      log.push({ kind: "crash", foe, other: blocker });
      if (blocker.hp <= 0) killFoe(state, region, blocker, log);
      break;
    }
    foe.x = nx; foe.y = ny; moved++;
    if (tileProps(g).ice) { dmg += 1; power += 1; }
    if (tileProps(g).scree) { dmg += 1; power += 1; }
    if (tileProps(g).water) {
      // Soaked in meltwater: the shove ends here, the foe is drenched
      // and staggered longer — cold water is a weapon too.
      dmg += 2;
      foe.staggered = 2;
      log.push({ kind: "soak", foe });
      power = 0;
    }
  }
  if (moved > 0) {
    foe.hp -= dmg;
    foe.staggered = Math.max(foe.staggered || 0, 1);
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
  const ranked = [];
  // Standing on an unused shrine is itself a decision (the altar choice):
  // rest for HP, or pray for a blessing that lasts while you stay in
  // this region. Foes still act either way.
  if (tileProps(region.grid[p.y][p.x]).shrine && !state.shrinesUsed.has(region.id)) {
    if (!state.vow) {
      ranked.push({ rank: 5, label: "Swear the Vow of Silence", detail: "snare +1 turn, slips free — the bell must never toll", action: "vowSilence", foe: null });
      ranked.push({ rank: 6, label: "Swear the Vow of Stone", detail: "shoves drive +1 tile — you may never retreat (F)", action: "vowStone", foe: null });
      ranked.push({ rank: 7, label: "Swear the Vow of Wind", detail: "thin air cannot burn breath — shrines will not rest you", action: "vowWind", foe: null });
    } else {
      if (state.vow !== "wind") ranked.push({ rank: 5, label: "Rest at the shrine", detail: `+${shrineHealFor(state)} HP, breath restored, echo fades`, action: "shrineRest", foe: null });
      ranked.push({ rank: 6, label: "Pray for a blessing", detail: "+1 strike damage while in this region, breath +4", action: "shrinePray", foe: null });
    }
    if (state.vow && ["rope", "lantern", "buckler", "axe"].some((g) => wearOf(state, g) >= 1)) {
      ranked.push({ rank: 7, label: "Mend your gear", detail: "repair all worn gear (no heal, no blessing)", action: "shrineMend", foe: null });
    }
  }
  const add = (rank, label, detail, action, foe, edge = false) => ranked.push({ rank, label: edge ? label + " \u2605" : label, detail, action, foe });
  const adjacent = region.foes.filter((f) => f.alive && Math.max(Math.abs(f.x - p.x), Math.abs(f.y - p.y)) <= 1);
  for (const foe of adjacent) {
    const def = ENEMY_DEFS[foe.kind];
    const prev = strikePreview(state, region, foe);
    const warden = wardedBy(region, foe);
    const lethal = prev.lo >= foe.hp ? " \u00b7 LETHAL" : prev.hi >= foe.hp ? " \u00b7 KILL?" : "";
    add(10, `Strike ${def.name}`, `${prev.lo}\u2013${prev.hi}${prev.notes.length ? " \u00b7 " + prev.notes.join(" ") : ""}${lethal}`, "strike", foe);
    const dx = Math.sign(foe.x - p.x);
    const dy = Math.sign(foe.y - p.y);
    const beyond = region.grid[foe.y + dy] && region.grid[foe.y + dy][foe.x + dx];
    const hazardEdge = beyond && (tileProps(beyond).chasm || tileProps(beyond).water || tileProps(beyond).ice);
    const hazard = beyond && tileProps(beyond).chasm ? "into chasm (+6 fall)" : beyond && tileProps(beyond).water ? "into meltwater (soaked +2)" : beyond && !isWalkable(beyond) ? "slams into stone (+1)" : beyond && tileProps(beyond).ice ? "onto ice, slides +1" : beyond && tileProps(beyond).scree ? "onto scree (tumbles +1)" : "back a tile, staggered";
    const shield = p.gear.has("buckler");
    const breaksWard = foe.kind === "warden" ? " \u00b7 breaks ward" : foe.intent && foe.intent.kind === "bellow" ? " \u00b7 stops bellow" : foe.intent && foe.intent.kind === "charge" ? " \u00b7 spoils charge" : "";
    add(20, shield ? `Shield Shove ${def.name}` : `Shove ${def.name}`, `${hazard}${shield ? ` \u00b7 +${shieldBonus(state)} dmg${wearOf(state, "buckler") ? " (worn)" : ""}` : ""}${state.vow === "stone" ? " \u00b7 vow +1" : ""}${breaksWard}`, "shove", foe, hazardEdge || !!breaksWard);
    // Counterplay verbs rank by what the foe declared: the panel teaches
    // the answer to this exact moment, not a fixed menu.
    if (p.gear.has("bell") && foe.intent && foe.intent.kind === "bellow") {
      add(15, "Toll the Bell", state.vow === "silence" ? "\u2715 forbidden by your Vow of Silence" : "silences the bellow; foes step back", "toll", foe, state.vow !== "silence");
    }
    if (p.gear.has("rope") && foe.intent && (foe.intent.kind === "charge" || foe.intent.kind === "bellow")) {
      add(16, `Snare ${def.name}`, `rooted ${snareTurns(state)} turn${snareTurns(state) > 1 ? "s" : ""}${wearOf(state, "rope") ? " (rope worn)" : ""} \u2014 declared act dies`, "snare", foe, true);
    }
    if (p.gear.has("cloak")) {
      const bx = foe.x + dx;
      const by = foe.y + dy;
      const bg = region.grid[by] && region.grid[by][bx];
      if (bg && isWalkable(bg) && !foeAt(region, bx, by)) {
        add(18, `Slip Past ${def.name}`, "through its tile, unseen; it loses your scent", "slip", foe);
      }
    }
    if (p.gear.has("axe")) {
      const hp2 = strikePreview(state, region, foe, { ignoreWard: true });
      const hookEdge = wardedBy(region, foe) || def.armoured;
      add(hookEdge ? 17 : 30, `Hook ${def.name}${hookEdge ? " \u2605" : ""}`, `${hp2.lo}\u2013${hp2.hi} dmg \u00b7 ignores ward \u00b7 drags foe \u00b7 2 stam`, "hook", foe);
    }
    if (p.gear.has("crampons")) {
      add(beyond && (tileProps(beyond).ice || tileProps(beyond).chasm) ? 17 : 32, "Spiked Kick", "2 dmg, knockback 2 (3 on ice)", "kick", foe);
    }
    if (p.gear.has("rope") && !(foe.intent && (foe.intent.kind === "charge" || foe.intent.kind === "bellow"))) {
      add(34, `Snare ${def.name}`, `rooted ${snareTurns(state)} turn${snareTurns(state) > 1 ? "s" : ""} (rope${wearOf(state, "rope") ? " worn" : ""})`, "snare", foe);
    }
  }
  if (p.gear.has("axe") && tileProps(region.grid[p.y][p.x]).ice) {
    add(19, "Cut Steps", "ice becomes safe ground (2 stamina)", "cutsteps", null);
  }
  if (!adjacent.length) {
    let nearest = null;
    let nd = Infinity;
    for (const foe of region.foes) {
      if (!foe.alive) continue;
      const d = Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y));
      if (d < nd) { nd = d; nearest = foe; }
    }
    if (nearest && nd <= 7) {
      add(10, `Advance on ${ENEMY_DEFS[nearest.kind].name}`, "close the distance (its declared act still lands)", "advance", nearest);
      if (p.stones > 0) add(20, `Throw stone at ${ENEMY_DEFS[nearest.kind].name}`, "2 dmg, staggers it \u2014 cancels a wind-up", "throw", nearest);
      add(30, "Guard", "halve the next hit, regain stamina", "guard", null);
    }
  } else {
    if (p.gear.has("lantern") && adjacent.length >= 2) {
      add(14, "Lantern Flash", `blinds ${adjacent.length} foes 1 turn (2 on ice)`, "flash", null, true);
    }
    add(40, "Guard", "halve the next hit, regain stamina", "guard", null);
    if (p.gear.has("lantern") && adjacent.length < 2) {
      add(44, "Lantern Flash", "blind adjacent foes 1 turn", "flash", null);
    }
    if (p.gear.has("bell") && !adjacent.some((f) => f.intent && f.intent.kind === "bellow")) {
      add(46, "Toll the Bell", "every foe steps back a tile", "toll", null);
    }
    if (p.hp <= 12 && p.rations > 0) {
      add(12, "Eat a ration", `+${TUNING.rationHeal} HP, breath restored (foes still act)`, "eat", null);
    }
  }
  ranked.sort((a, b) => a.rank - b.rank);
  return ranked.slice(0, 6).map((c, i) => ({ key: String(i + 1), label: c.label, detail: c.detail, action: c.action, foe: c.foe }));
}
