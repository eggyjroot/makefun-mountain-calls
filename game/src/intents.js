// Intents: every foe declares its next act before the player moves —
// the tiles it will strike are shaded, so every ordinary encounter is a
// choice the player can read, dodge, guard or turn into a hazard.

import { ENEMY_DEFS } from "./enemies.js";
import { isWalkable, TILE } from "./tiles.js";

const DIRS8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

export function dirName(dx, dy) {
  const names = { "1,0": "east", "-1,0": "west", "0,1": "south", "0,-1": "north",
    "1,1": "south-east", "1,-1": "north-east", "-1,1": "south-west", "-1,-1": "north-west" };
  return names[`${dx},${dy}`] || "nearby";
}

export function lineTiles(x, y, dx, dy, len, grid) {
  const tiles = [];
  for (let i = 1; i <= len; i++) {
    const nx = x + dx * i;
    const ny = y + dy * i;
    if (ny < 0 || nx < 0 || ny >= grid.length || nx >= grid[0].length) break;
    tiles.push({ x: nx, y: ny });
    if (!isWalkable(grid[ny][nx])) break;
  }
  return tiles;
}

export function computeIntent(state, region, foe) {
  const def = ENEMY_DEFS[foe.kind];
  const p = state.player;
  const dx = Math.sign(p.x - foe.x);
  const dy = Math.sign(p.y - foe.y);
  const dist = Math.max(Math.abs(p.x - foe.x), Math.abs(p.y - foe.y));
  const agitated = state.changes.has("agitation") ? 1 : 0;
  // The low pass teaches gently: foes in regions 1–2 hit 1 softer, so
  // the first lessons cost blood, not runs.
  const early = region.id <= 2 ? 1 : 0;
  const dmg = [Math.max(1, def.dmg[0] + agitated - early), Math.max(1, def.dmg[1] + agitated - early)];

  if (foe.rooted > 0) return { kind: "rooted", tiles: [], dmg, label: "snared — cannot move" };
  if (foe.blinded > 0) return { kind: "blinded", tiles: [], dmg, label: "blinded by lantern light" };
  if (foe.buried) {
    return dist <= 2
      ? { kind: "ambush", tiles: [{ x: p.x, y: p.y }], dmg, label: "bursts from scree" }
      : { kind: "wait", tiles: [], dmg, label: "buried, waiting" };
  }
  if (foe.kind === "beast" && foe.hp <= foe.maxHp / 2 && foe.summons < 2 && foe.bellowCd <= 0 && dist <= 6) {
    // Phase two, by addition: the wounded beast winds up a bellow that
    // calls a wolf. The wind-up is interruptible — Toll the bell, shove
    // or stagger it, or kill the wolf's welcome by standing on the
    // summoning ground. A summoned wolf never acts the turn it arrives.
    return { kind: "bellow", tiles: ringTiles(foe.x, foe.y, region.grid), dmg, label: "BELLOWS — wolf answers" };
  }
  if (foe.kind === "warden" && dist <= 4) {
    const warded = region.foes.filter((f) => f.alive && f !== foe && Math.max(Math.abs(f.x - foe.x), Math.abs(f.y - foe.y)) <= 1);
    if (warded.length) {
      return { kind: "ward", tiles: [], dmg, label: `wards ${warded.length} foe${warded.length > 1 ? "s" : ""} (-2)` };
    }
  }
  if (foe.kind === "goat" || foe.kind === "beast") {
    if (dist >= 2 && dist <= 5 && (p.x === foe.x || p.y === foe.y || Math.abs(p.x - foe.x) === Math.abs(p.y - foe.y))) {
      const tiles = lineTiles(foe.x, foe.y, dx, dy, 5, region.grid);
      return { kind: "charge", dx, dy, tiles, dmg: [dmg[0] + 1, dmg[1] + 1], label: `CHARGE ${dirName(dx, dy)} — leave lane` };
    }
  }
  if (foe.kind === "wolf" && dist === 2 && (p.x === foe.x || p.y === foe.y)) {
    return { kind: "lunge", dx, dy, tiles: [{ x: p.x, y: p.y }], dmg, label: `LUNGES ${dirName(dx, dy)}` };
  }
  if (def.ranged && dist >= 2 && dist <= 6) {
    // Acolytes gather power between bolts: bolt, then a stalking turn.
    foe.boltCd = (foe.boltCd || 0) + 1;
    if (foe.boltCd % 2 === 1) {
      const tiles = lineTiles(foe.x, foe.y, dx, dy, 6, region.grid);
      const hits = tiles.some((t) => t.x === p.x && t.y === p.y);
      if (hits) return { kind: "bolt", dx, dy, tiles, dmg, label: `hurls bolt ${dirName(dx, dy)} — cover breaks it` };
    }
    return { kind: "stalk", dx, dy, tiles: [], dmg, label: "gathers power for a bolt" };
  }
  if (dist <= 1) {
    return { kind: "strike", tiles: [{ x: p.x, y: p.y }], dmg, label: `strikes for ${dmg[0]}–${dmg[1]}` };
  }
  if (foe.kind === "wraith" && p.gear.has("lantern") && dist <= 3) {
    return { kind: "hesitate", tiles: [], dmg, label: "held back by lantern light" };
  }
  if (foe.kind === "beast" && foe.hp <= foe.maxHp / 3 && state.quest.type === "beast") {
    return { kind: "flee", tiles: [], dmg, label: "wounded — ready to flee if pressed" };
  }
  return { kind: "stalk", dx, dy, tiles: [], dmg, label: `stalks ${dirName(dx, dy)}` };
}

export function ringTiles(x, y, grid) {
  const tiles = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (grid[ny] && grid[ny][nx] && isWalkable(grid[ny][nx])) tiles.push({ x: nx, y: ny });
    }
  }
  return tiles;
}

// A foe beside a living, un-staggered warden takes reduced strike
// damage. Displacing or staggering the warden breaks the ward.
export function wardedBy(region, foe) {
  if (foe.kind === "warden") return null;
  return region.foes.find((f) =>
    f.alive && f.kind === "warden" && f.staggered <= 0 && f.rooted <= 0 && f.blinded <= 0 &&
    Math.max(Math.abs(f.x - foe.x), Math.abs(f.y - foe.y)) <= 1
  ) || null;
}

export function threatenedTiles(state, region) {
  const set = new Map();
  for (const foe of region.foes) {
    if (!foe.alive || !foe.intent) continue;
    for (const t of foe.intent.tiles || []) {
      set.set(`${t.x},${t.y}`, foe);
    }
  }
  return set;
}

export function intentSummary(state, region) {
  const lines = [];
  for (const foe of region.foes) {
    if (!foe.alive || !foe.intent) continue;
    const near = Math.max(Math.abs(foe.x - state.player.x), Math.abs(foe.y - state.player.y)) <= 7;
    if (near) lines.push({ foe, text: `${ENEMY_DEFS[foe.kind].name} (HP ${foe.hp}) ${foe.intent.label}` });
  }
  return lines.slice(0, 3);
}
