// Field of view: recursive shadowcasting over the region grid, so lantern
// light, darkness and cover all read honestly on the map.

import { blocksSight } from "./tiles.js";
import { TUNING } from "./config.js";

const MULT = [
  [1, 0, 0, -1, -1, 0, 0, 1],
  [0, 1, -1, 0, 0, -1, 1, 0],
  [0, 1, 1, 0, 0, -1, -1, 0],
  [1, 0, 0, 1, -1, 0, 0, -1],
];

export function computeFov(grid, ox, oy, radius) {
  const visible = new Set();
  const key = (x, y) => `${x},${y}`;
  visible.add(key(ox, oy));
  for (let oct = 0; oct < 8; oct++) {
    castLight(grid, ox, oy, 1, 1.0, 0.0, radius, MULT[0][oct], MULT[1][oct], MULT[2][oct], MULT[3][oct], visible, key);
  }
  return visible;
}

function castLight(grid, cx, cy, row, start, end, radius, xx, xy, yx, yy, visible, key) {
  if (start < end) return;
  const h = grid.length;
  const w = grid[0].length;
  let newStart = 0;
  for (let j = row; j <= radius; j++) {
    let dx = -j - 1;
    const dy = -j;
    let blocked = false;
    while (dx <= 0) {
      dx += 1;
      const x = cx + dx * xx + dy * xy;
      const y = cy + dx * yx + dy * yy;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const lSlope = (dx - 0.5) / (dy + 0.5);
      const rSlope = (dx + 0.5) / (dy - 0.5);
      if (start < rSlope) continue;
      if (end > lSlope) break;
      if (dx * dx + dy * dy <= radius * radius) visible.add(key(x, y));
      const opaque = blocksSight(grid[y][x]);
      if (blocked) {
        if (opaque) {
          newStart = rSlope;
          continue;
        }
        blocked = false;
        start = newStart;
      } else if (opaque && j < radius) {
        blocked = true;
        castLight(grid, cx, cy, j + 1, start, lSlope, radius, xx, xy, yx, yy, visible, key);
        newStart = rSlope;
      }
    }
    if (blocked) break;
  }
}

export function sightRadiusFor(state, region) {
  const dark = region.def.hazard === "dark" || state.changes.has("nightfall");
  if (!dark) return TUNING.sightRadius;
  return state.player.gear.has("lantern") ? TUNING.lanternSightRadius : TUNING.darkSightRadius;
}

// Light falls off with distance: 1 at the player's feet, fading to the
// edge of sight, so the lit area reads as a lantern pool, not a disc.
export function lightLevel(state, region, x, y) {
  const radius = sightRadiusFor(state, region);
  const d = Math.max(Math.abs(x - state.player.x), Math.abs(y - state.player.y));
  return Math.max(0.25, 1 - (d / (radius + 1)) * 0.75);
}

// Foes too far to see but close enough to hear: the map marks them with a
// faint "?" on remembered ground and the panel names the direction, the
// way Brogue keeps its stealth range honest in the sidebar.
export function heardFoes(state, region) {
  const p = state.player;
  const out = [];
  for (const foe of region.foes) {
    if (!foe.alive || foe.buried) continue;
    const d = Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y));
    if (d <= TUNING.hearRadius && !(state.visible && state.visible.has(`${foe.x},${foe.y}`))) {
      out.push({ foe, dist: d });
    }
  }
  return out.sort((a, b) => a.dist - b.dist);
}
