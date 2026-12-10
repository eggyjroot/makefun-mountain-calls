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
  const dmg = [def.dmg[0] + agitated, def.dmg[1] + agitated];

  if (foe.rooted > 0) return { kind: "rooted", tiles: [], dmg, label: "snared — cannot move" };
  if (foe.blinded > 0) return { kind: "blinded", tiles: [], dmg, label: "blinded by lantern light" };
  if (foe.buried) {
    return dist <= 2
      ? { kind: "ambush", tiles: [{ x: p.x, y: p.y }], dmg, label: "will burst from the scree" }
      : { kind: "wait", tiles: [], dmg, label: "buried, waiting" };
  }
  if (foe.kind === "goat" || foe.kind === "beast") {
    if (dist >= 2 && dist <= 5 && (p.x === foe.x || p.y === foe.y || Math.abs(p.x - foe.x) === Math.abs(p.y - foe.y))) {
      const tiles = lineTiles(foe.x, foe.y, dx, dy, 5, region.grid);
      return { kind: "charge", dx, dy, tiles, dmg: [dmg[0] + 1, dmg[1] + 2], label: `will CHARGE ${dirName(dx, dy)} — leave the lane or brace` };
    }
  }
  if (foe.kind === "wolf" && dist === 2 && (p.x === foe.x || p.y === foe.y)) {
    return { kind: "lunge", dx, dy, tiles: [{ x: p.x, y: p.y }], dmg, label: `will LUNGE ${dirName(dx, dy)}` };
  }
  if (def.ranged && dist >= 2 && dist <= 6) {
    // Acolytes gather power between bolts: bolt, then a stalking turn.
    foe.boltCd = (foe.boltCd || 0) + 1;
    if (foe.boltCd % 2 === 1) {
      const tiles = lineTiles(foe.x, foe.y, dx, dy, 6, region.grid);
      const hits = tiles.some((t) => t.x === p.x && t.y === p.y);
      if (hits) return { kind: "bolt", dx, dy, tiles, dmg, label: `will hurl a bolt ${dirName(dx, dy)} — cover breaks it` };
    }
    return { kind: "stalk", dx, dy, tiles: [], dmg, label: "gathers power for a bolt" };
  }
  if (dist <= 1) {
    return { kind: "strike", tiles: [{ x: p.x, y: p.y }], dmg, label: `will strike for ${dmg[0]}–${dmg[1]}` };
  }
  if (foe.kind === "wraith" && p.gear.has("lantern") && dist <= 3) {
    return { kind: "hesitate", tiles: [], dmg, label: "held back by lantern light" };
  }
  if (foe.kind === "beast" && foe.hp <= foe.maxHp / 3 && state.quest.type === "beast") {
    return { kind: "flee", tiles: [], dmg, label: "wounded — ready to flee if pressed" };
  }
  return { kind: "stalk", dx, dy, tiles: [], dmg, label: `stalks ${dirName(dx, dy)}` };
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
