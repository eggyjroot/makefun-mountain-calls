// The changed pass: once the quest objective is done, the mountain answers
// back — storm, rockfall, nightfall, agitation and melt rewrite the road
// home, and every change is announced fairly before it bites.

import { TILE, tileProps, isWalkable } from "./tiles.js";
import { makeFoe } from "./enemies.js";

// Rockfall must never seal the road home: a rubble tile is kept only if
// entry and every gate stay connected without it.
function stillConnected(region) {
  const seen = new Set([`${region.entry.x},${region.entry.y}`]);
  const queue = [region.entry];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const g = region.grid[ny] && region.grid[ny][nx];
      if (!g || !isWalkable(g)) continue;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return region.gates.every((g) => seen.has(`${g.x},${g.y}`));
}

export const RETURN_CHANGES = {
  storm: {
    name: "Stormfront",
    banner: "A stormfront rolls over the pass — wind lanes spread",
    apply(state, region, rng) {
      for (let y = 2; y < region.grid.length - 2; y += rng.int(3, 5)) {
        for (let x = 2; x < region.grid[0].length - 2; x++) {
          if (region.grid[y][x] === TILE.FLOOR && rng.chance(0.5)) {
            region.grid[y][x] = TILE.WIND;
            region.changedTiles.add(`${x},${y}`);
          }
        }
      }
    },
  },
  rockfall: {
    name: "Rockfall",
    banner: "Rockfall chokes an old corridor — find the crack it opened",
    apply(state, region, rng) {
      let placed = 0;
      let guard = 0;
      while (placed < 5 && guard++ < 200) {
        const x = rng.int(3, region.grid[0].length - 4);
        const y = rng.int(3, region.grid.length - 4);
        if (region.grid[y][x] === TILE.FLOOR) {
          region.grid[y][x] = TILE.RUBBLE;
          if (stillConnected(region)) {
            region.changedTiles.add(`${x},${y}`);
            placed++;
          } else {
            region.grid[y][x] = TILE.FLOOR;
          }
        }
      }
      let opened = 0;
      guard = 0;
      while (opened < 3 && guard++ < 200) {
        const x = rng.int(2, region.grid[0].length - 3);
        const y = rng.int(2, region.grid.length - 3);
        if (region.grid[y][x] === TILE.WALL) {
          region.grid[y][x] = TILE.FLOOR;
          region.changedTiles.add(`${x},${y}`);
          opened++;
        }
      }
    },
  },
  nightfall: {
    name: "Nightfall",
    banner: "Night takes the pass — sight shrinks; the lantern earns its keep",
    apply() {},
  },
  agitation: {
    name: "Agitation",
    banner: "The beasts are agitated — more of them, and bolder",
    apply(state, region, rng) {
      const kinds = region.def.foes;
      const extra = region.id >= 4 ? 2 : 1;
      for (let i = 0; i < extra; i++) {
        const floors = [];
        region.grid.forEach((row, y) => row.forEach((g, x) => { if (g === TILE.FLOOR) floors.push({ x, y }); }));
        if (!floors.length) return;
        const spot = floors[rng.int(0, floors.length - 1)];
        region.foes.push(makeFoe(rng.pick(kinds), spot.x, spot.y, `r${region.id}-ret${i}`));
      }
    },
  },
  melt: {
    name: "Meltwater",
    banner: "The ice weeps — glare ice becomes meltwater",
    apply(state, region) {
      region.grid.forEach((row, y) => row.forEach((g, x) => {
        if (g === TILE.ICE) {
          region.grid[y][x] = TILE.WATER;
          region.changedTiles.add(`${x},${y}`);
        }
      }));
    },
  },
};

export function applyReturnChanges(state, rng) {
  const pool = ["storm", "rockfall", "nightfall", "agitation", "melt"];
  const chosen = rng.shuffle(pool).slice(0, 3);
  for (const id of chosen) {
    state.changes.add(id);
    for (const region of state.regions) {
      if (!region.changedTiles) region.changedTiles = new Set();
      RETURN_CHANGES[id].apply(state, region, rng);
    }
  }
  return chosen;
}

export function returnBannerLines(state) {
  return [...state.changes].map((id) => RETURN_CHANGES[id].banner);
}
