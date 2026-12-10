// Items: rations that heal, stones that can be thrown, and the caches
// that place gear fairly ahead of the danger it answers.

import { TILE, isWalkable } from "./tiles.js";
import { GEAR_PLACEMENT } from "./gear.js";
import { placeOnFloor, freeFloorTiles } from "./procgen.js";

// Floors reachable from the entry WITHOUT the gear being placed: rope
// anchors count as blocked, so the rope cache can never sit across its
// own chasm. Gear always precedes the danger it answers.
function preGearReachable(region) {
  // Multi-source: the entry plus every gate (players arrive at gates).
  const sources = [region.entry, ...region.gates];
  const seen = new Set(sources.map((s) => `${s.x},${s.y}`));
  const queue = sources.slice();
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const g = region.grid[ny] && region.grid[ny][nx];
      if (!g || g === TILE.ANCHOR || !isWalkable(g)) continue;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

export function placeGearCaches(state, rng) {
  const placed = [];
  for (const slot of GEAR_PLACEMENT) {
    const regionId = slot.regions[Math.floor(rng.next() * slot.regions.length)];
    const region = state.regions[regionId - 1];
    const avoid = [region.entry, ...region.gates];
    const reachable = preGearReachable(region);
    const floors = freeFloorTiles(region.grid).filter(
      (t) => reachable.has(`${t.x},${t.y}`) && !avoid.some((a) => a.x === t.x && a.y === t.y)
    );
    const spot = floors.length ? floors[rng.int(0, floors.length - 1)] : placeOnFloor(region, TILE.CACHE, rng, avoid);
    if (spot) {
      region.grid[spot.y][spot.x] = TILE.CACHE;
      region.caches.push({ x: spot.x, y: spot.y, gear: slot.gear, opened: false });
      placed.push({ gear: slot.gear, region: regionId });
    }
  }
  return placed;
}

export function scatterConsumables(state, rng) {
  for (const region of state.regions) {
    const rations = 2;
    for (let i = 0; i < rations; i++) {
      const spot = placeOnFloor(region, TILE.FLOOR, rng, [region.entry]);
      if (spot) region.items.push({ x: spot.x, y: spot.y, kind: "ration", glyph: "r" });
    }
    const stones = rng.int(2, 4);
    for (let i = 0; i < stones; i++) {
      const spot = placeOnFloor(region, TILE.FLOOR, rng, [region.entry]);
      if (spot) region.items.push({ x: spot.x, y: spot.y, kind: "stone", glyph: "•" });
    }
  }
}

export function itemAt(region, x, y) {
  return region.items.find((i) => i.x === x && i.y === y) || null;
}

export function cacheAt(region, x, y) {
  return region.caches.find((c) => c.x === x && c.y === y && !c.opened) || null;
}
