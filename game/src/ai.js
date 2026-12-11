// Enemy behaviour: foes execute the intent they declared — a shove that
// moves them rewrites where the blow lands, which is the player's lever.

import { ENEMY_DEFS, makeFoe } from "./enemies.js";
import { isWalkable, tileProps } from "./tiles.js";
import { findPath } from "./pathfind.js";
import { foeAt } from "./combat.js";
import { stanceDamageTaken } from "./stances.js";

export function foeTurn(state, region, foe, rng, log) {
  if (!foe.alive) return;
  const p = state.player;
  const intent = foe.intent;
  if (foe.bellowCd > 0) foe.bellowCd -= 1;
  if (foe.summoned) { foe.summoned = false; return; } // grace: never acts the turn it arrives
  if (foe.rooted > 0) { foe.rooted -= 1; return; }
  if (foe.blinded > 0) { foe.blinded -= 1; wander(state, region, foe, rng); return; }
  if (foe.staggered > 0) { foe.staggered -= 1; return; }
  if (!intent) { stalk(state, region, foe, rng); return; }

  if (intent.kind === "bellow") {
    bellow(state, region, foe, rng, log);
  } else if (intent.kind === "ward") {
    // Holds its ground beside the foes it wards.
  } else if (intent.kind === "strike") {
    if (adjacent(foe, p)) hitPlayer(state, foe, intent, rng, log);
    else stalk(state, region, foe, rng);
  } else if (intent.kind === "lunge") {
    const nx = foe.x + intent.dx;
    const ny = foe.y + intent.dy;
    if (canStep(state, region, foe, nx, ny)) { foe.x = nx; foe.y = ny; }
    if (adjacent(foe, p)) hitPlayer(state, foe, intent, rng, log);
  } else if (intent.kind === "charge") {
    chargeMove(state, region, foe, intent, rng, log);
  } else if (intent.kind === "bolt") {
    if (boltHits(state, region, foe, intent)) hitPlayer(state, foe, intent, rng, log);
    else log.push({ kind: "boltMiss", foe });
  } else if (intent.kind === "ambush") {
    foe.buried = false;
    if (adjacent(foe, p)) hitPlayer(state, foe, intent, rng, log);
    log.push({ kind: "ambush", foe });
  } else if (intent.kind === "flee") {
    fleeMove(state, region, foe, rng);
    if (foe.kind === "beast" && state.quest.type === "beast" && foe.hp <= foe.maxHp / 3) {
      state.beastDriven = true;
    }
  } else if (intent.kind === "hesitate" || intent.kind === "wait") {
    // holds position
  } else {
    stalk(state, region, foe, rng);
  }
  foe.facing = { dx: Math.sign(p.x - foe.x), dy: Math.sign(p.y - foe.y) };
}

function adjacent(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
}

function canStep(state, region, foe, nx, ny) {
  const g = region.grid[ny] && region.grid[ny][nx];
  if (!g) return false;
  const def = ENEMY_DEFS[foe.kind];
  if (!def.phases && !isWalkable(g)) return false;
  if (foeAt(region, nx, ny)) return false;
  if (nx === state.player.x && ny === state.player.y) return false;
  return true;
}

function bellow(state, region, foe, rng, log) {
  foe.bellowCd = state.echo >= 5 ? 2 : 3;
  foe.summons += 1;
  const spots = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = foe.x + dx;
      const ny = foe.y + dy;
      if (canStep(state, region, foe, nx, ny)) spots.push({ x: nx, y: ny });
    }
  }
  if (!spots.length) {
    log.push({ kind: "bellowEmpty", foe });
    return;
  }
  const spot = spots[rng.int(0, spots.length - 1)];
  const wolf = makeFoe("wolf", spot.x, spot.y, `${foe.id}-wolf${foe.summons}`);
  wolf.summoned = true;
  wolf.seenByPlayer = true;
  region.foes.push(wolf);
  foe.staggered = 1; // the punish window: bellowing leaves it winded
  log.push({ kind: "bellow", foe, wolf });
  state.fx.push({ kind: "dmgNum", x: spot.x, y: spot.y, text: "w!", color: "#ff6b6b", t: 0 });
}

function hitPlayer(state, foe, intent, rng, log) {
  const raw = rng.int(intent.dmg[0], intent.dmg[1]);
  const onHigh = tileProps(state.regions[state.regionIdx].grid[state.player.y][state.player.x]).high;
  const taken = stanceDamageTaken(state.player, raw, onHigh);
  state.player.hp -= taken;
  log.push({ kind: "hurt", foe, dmg: taken, raw, guarded: taken < raw });
  state.fx.push({ kind: "dmgNum", x: state.player.x, y: state.player.y, text: `-${taken}`, color: "#ff6b6b", t: 0 });
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.dead = true;
    state.deathCause = ENEMY_DEFS[foe.kind].name;
  }
}

function chargeMove(state, region, foe, intent, rng, log) {
  for (let i = 0; i < 5; i++) {
    const nx = foe.x + intent.dx;
    const ny = foe.y + intent.dy;
    if (nx === state.player.x && ny === state.player.y) {
      hitPlayer(state, foe, intent, rng, log);
      log.push({ kind: "chargeHit", foe });
      return;
    }
    if (!canStep(state, region, foe, nx, ny)) {
      foe.staggered = 1;
      foe.hp -= 2;
      log.push({ kind: "chargeCrash", foe, dmg: 2 });
      if (foe.hp <= 0) { foe.alive = false; state.stats.kills += 1; log.push({ kind: "kill", foe }); }
      return;
    }
    foe.x = nx; foe.y = ny;
    if (tileProps(region.grid[ny][nx]).ice && rng.chance(0.6)) {
      log.push({ kind: "chargeSkid", foe });
    }
  }
}

function boltHits(state, region, foe, intent) {
  const p = state.player;
  let x = foe.x;
  let y = foe.y;
  for (let i = 0; i < 6; i++) {
    x += intent.dx; y += intent.dy;
    const g = region.grid[y] && region.grid[y][x];
    if (!g) return false;
    if (x === p.x && y === p.y) return true;
    if (tileProps(g).cover || !isWalkable(g)) return false;
  }
  return false;
}

function stalk(state, region, foe, rng) {
  const p = state.player;
  const def = ENEMY_DEFS[foe.kind];
  if (def.phases) {
    const dx = Math.sign(p.x - foe.x);
    const dy = Math.sign(p.y - foe.y);
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (canStep(state, region, foe, nx, ny)) { foe.x = nx; foe.y = ny; }
    return;
  }
  const path = findPath(region.grid, foe.x, foe.y, p.x, p.y, (x, y) => !!foeAt(region, x, y));
  if (path && path.length > 1) {
    const steps = def.speed >= 2 && rng.chance(0.5) ? 2 : 1;
    for (let i = 1; i <= steps && i < path.length; i++) {
      const n = path[i];
      if (n.x === p.x && n.y === p.y) break;
      if (canStep(state, region, foe, n.x, n.y)) { foe.x = n.x; foe.y = n.y; }
    }
  } else {
    wander(state, region, foe, rng);
  }
}

function fleeMove(state, region, foe, rng) {
  const p = state.player;
  const dx = Math.sign(foe.x - p.x) || rng.pick([-1, 1]);
  const dy = Math.sign(foe.y - p.y);
  const nx = foe.x + dx;
  const ny = foe.y + dy;
  if (canStep(state, region, foe, nx, ny)) { foe.x = nx; foe.y = ny; }
}

function wander(state, region, foe, rng) {
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  const [dx, dy] = rng.pick(dirs);
  const nx = foe.x + dx;
  const ny = foe.y + dy;
  if (canStep(state, region, foe, nx, ny)) { foe.x = nx; foe.y = ny; }
}
