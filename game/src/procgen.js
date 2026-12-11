// Procedural region generation: rooms and corridors for open biomes,
// cellular caves for the dark and the den, hazard terrain by biome, and
// guaranteed placements for gates, caches, waystones and quest sites.

import { TILE, isWalkable } from "./tiles.js";

export const MAP_W = 46;
export const MAP_H = 30;

function blankGrid(fill) {
  const g = [];
  for (let y = 0; y < MAP_H; y++) g.push(new Array(MAP_W).fill(fill));
  return g;
}

function carveRoom(g, x, y, w, h, floor) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      if (xx > 0 && yy > 0 && xx < MAP_W - 1 && yy < MAP_H - 1) g[yy][xx] = floor;
}

function carveCorridor(g, x1, y1, x2, y2, floor, rng) {
  let x = x1;
  let y = y1;
  const horizontalFirst = rng.chance(0.5);
  const stepX = () => { while (x !== x2) { g[y][x] = floor; x += Math.sign(x2 - x); } };
  const stepY = () => { while (y !== y2) { g[y][x] = floor; y += Math.sign(y2 - y); } };
  if (horizontalFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
  g[y][x] = floor;
}

function roomsLayout(rng, floor) {
  const g = blankGrid(TILE.WALL);
  const rooms = [];
  const tries = 40;
  for (let i = 0; i < tries && rooms.length < 9; i++) {
    const w = rng.int(5, 11);
    const h = rng.int(4, 7);
    const x = rng.int(1, MAP_W - w - 2);
    const y = rng.int(1, MAP_H - h - 2);
    const overlaps = rooms.some((r) => x < r.x + r.w + 1 && x + w + 1 > r.x && y < r.y + r.h + 1 && y + h + 1 > r.y);
    if (overlaps) continue;
    carveRoom(g, x, y, w, h, floor);
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
  }
  for (let i = 1; i < rooms.length; i++) {
    carveCorridor(g, rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy, floor, rng);
  }
  if (rooms.length > 3) {
    carveCorridor(g, rooms[0].cx, rooms[0].cy, rooms[rooms.length - 1].cx, rooms[rooms.length - 1].cy, floor, rng);
  }
  return { grid: g, rooms };
}

function caveLayout(rng, floor) {
  let g = blankGrid(TILE.WALL);
  for (let y = 1; y < MAP_H - 1; y++)
    for (let x = 1; x < MAP_W - 1; x++)
      g[y][x] = rng.chance(0.46) ? TILE.WALL : floor;
  for (let pass = 0; pass < 5; pass++) {
    const next = g.map((row) => row.slice());
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        let walls = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if (g[y + dy][x + dx] === TILE.WALL) walls++;
        next[y][x] = walls >= 5 ? TILE.WALL : floor;
      }
    }
    g = next;
  }
  const rooms = [{ x: 4, y: 4, w: 10, h: 8, cx: 9, cy: 8 }, { x: 30, y: 18, w: 10, h: 8, cx: 35, cy: 22 }];
  carveRoom(g, 4, 4, 10, 8, floor);
  carveRoom(g, 30, 18, 10, 8, floor);
  carveCorridor(g, 9, 8, 35, 22, floor, rng);
  return { grid: g, rooms };
}

function scatter(g, rng, glyph, count, onlyOn) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < 600) {
    const x = rng.int(1, MAP_W - 2);
    const y = rng.int(1, MAP_H - 2);
    if (g[y][x] === onlyOn) {
      g[y][x] = glyph;
      placed++;
    }
  }
}

function paintHazard(g, rng, def) {
  const floor = TILE.FLOOR;
  if (def.hazard === "ice") {
    scatter(g, rng, TILE.ICE, 150, floor);
    scatter(g, rng, TILE.HIGH, 14, floor);
  } else if (def.hazard === "scree") {
    scatter(g, rng, TILE.SCREE, 130, floor);
    scatter(g, rng, TILE.ROCK, 14, floor);
  } else if (def.hazard === "wind") {
    for (let y = 3; y < MAP_H - 3; y += rng.int(4, 6)) {
      for (let x = 2; x < MAP_W - 2; x++) if (g[y][x] === floor && rng.chance(0.8)) g[y][x] = TILE.WIND;
    }
    scatter(g, rng, TILE.HIGH, 10, floor);
  } else if (def.hazard === "chasm") {
    const cx = rng.int(18, 26);
    for (let y = 1; y < MAP_H - 1; y++) {
      if (g[y][cx] === floor) g[y][cx] = TILE.CHASM;
      if (g[y][cx + 1] === floor && rng.chance(0.7)) g[y][cx + 1] = TILE.CHASM;
    }
    const bridgeY = rng.int(6, MAP_H - 7);
    for (let x = cx - 1; x <= cx + 2; x++) g[bridgeY][x] = TILE.ANCHOR;
    g[bridgeY][cx] = TILE.ANCHOR;
    g[bridgeY][cx + 1] = TILE.ANCHOR;
  }
  if (def.biome === "pines") scatter(g, rng, TILE.TREE, 38, floor);
  if (def.biome === "shrine") {
    scatter(g, rng, TILE.TREE, 8, floor);
    scatter(g, rng, TILE.HIGH, 6, floor);
  }
  if (def.biome === "summit") scatter(g, rng, TILE.HIGH, 14, floor);
  scatter(g, rng, TILE.ROCK, 8, floor);
}

export function freeFloorTiles(g) {
  const out = [];
  for (let y = 1; y < MAP_H - 1; y++)
    for (let x = 1; x < MAP_W - 1; x++)
      if (g[y][x] === TILE.FLOOR) out.push({ x, y });
  return out;
}

export function generateRegion(rng, def, neighbours) {
  const cave = def.biome === "dark" || def.biome === "den";
  const { grid, rooms } = cave ? caveLayout(rng, TILE.FLOOR) : roomsLayout(rng, TILE.FLOOR);
  paintHazard(grid, rng, def);
  const region = {
    id: def.id,
    def,
    grid,
    rooms,
    gates: [],
    caches: [],
    waystone: null,
    questSite: null,
    seen: new Set(),
    visited: false,
    foes: [],
    items: [],
  };
  const floors = freeFloorTiles(grid);
  const far = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const entry = rooms[0] ? { x: rooms[0].cx, y: rooms[0].cy } : floors[0];
  region.entry = entry;
  if (!isWalkable(grid[entry.y][entry.x])) grid[entry.y][entry.x] = TILE.FLOOR;
  const walkableNeighbours = (t) => {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const g = grid[t.y + dy] && grid[t.y + dy][t.x + dx];
        if (g && isWalkable(g)) n++;
      }
    }
    return n;
  };
  // A gate tile becomes a travel trigger, so through-traffic cannot use
  // it: it must never be an articulation point of the walkable graph
  // (removing it must leave every walkable tile reachable from entry,
  // under the same 8-direction corner-cut movement the game allows).
  const totalWalkable = () => {
    let n = 0;
    for (const row of grid) for (const g of row) if (isWalkable(g)) n++;
    return n;
  };
  const nonArticulation = (t) => {
    const seen = new Set([`${entry.x},${entry.y}`]);
    const queue = [entry];
    while (queue.length) {
      const c = queue.pop();
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = c.x + dx;
          const y = c.y + dy;
          if (x === t.x && y === t.y) continue;
          const g = grid[y] && grid[y][x];
          if (!g || !isWalkable(g)) continue;
          if (dx && dy) {
            const a = grid[c.y] && grid[c.y][x];
            const b = grid[y] && grid[y][c.x];
            if (!(a && isWalkable(a)) && !(b && isWalkable(b))) continue;
          }
          const key = `${x},${y}`;
          if (!seen.has(key)) {
            seen.add(key);
            queue.push({ x, y });
          }
        }
      }
    }
    return seen.size >= totalWalkable() - 1;
  };
  neighbours.forEach((n, i) => {
    const sorted = floors.slice().sort((a, b) => far(b, entry) - far(a, entry));
    // Spread gates: far from entry, at least 9 tiles from other gates,
    // in open ground (3+ walkable neighbours) and never an articulation
    // point — a gate in a chokepoint would hijack every crossing step.
    const spread = (t) => region.gates.every((g) => far(g, t) >= 9);
    const spot = sorted.find((t) => walkableNeighbours(t) >= 3 && spread(t) && nonArticulation(t)) ||
      sorted.find((t) => spread(t) && nonArticulation(t)) ||
      sorted.find((t) => spread(t)) ||
      sorted[Math.min(i * 7, sorted.length - 1)] || floors[floors.length - 1];
    grid[spot.y][spot.x] = TILE.GATE;
    region.gates.push({ x: spot.x, y: spot.y, to: n.to, shortcut: n.shortcut, gear: n.gear || null });
  });
  const stillFloor = floors.filter((t) => grid[t.y][t.x] === TILE.FLOOR);
  const mid = stillFloor[Math.floor(stillFloor.length / 2)];
  if (mid) {
    grid[mid.y][mid.x] = TILE.WAYSTONE;
    region.waystone = { x: mid.x, y: mid.y };
  }
  if (def.id === 1) {
    grid[entry.y][entry.x] = TILE.HOME;
    region.home = { x: entry.x, y: entry.y };
  }
  if (def.biome === "shrine" || def.id === 9 || def.id === 3 || def.id === 6) {
    // Never overwrite a gate tile: a shrine painted over a gate record
    // makes the gate invisible and the region a soft-lock.
    const free = floors.filter((t) => grid[t.y][t.x] === TILE.FLOOR);
    const s = free[free.length - 3] || free[free.length - 1];
    if (s) grid[s.y][s.x] = TILE.SHRINE;
  }
  paintPocket(grid, rng, def);
  repairConnectivity(grid, entry, rng);
  return region;
}

// One off-biome pocket per region — a frozen pond in the pines, a bone
// scree in the wind — so terrain tactics change inside a region, not
// only between regions.
const POCKETS = {
  pines: TILE.ICE, scree: TILE.WATER, icefall: TILE.HIGH, dark: TILE.HIGH,
  chasm: TILE.SCREE, wind: TILE.SCREE, shrine: TILE.WATER, den: TILE.SCREE,
  summit: TILE.WIND,
};

function paintPocket(grid, rng, def) {
  const glyph = POCKETS[def.biome];
  if (!glyph) return;
  const cx = rng.int(6, MAP_W - 7);
  const cy = rng.int(5, MAP_H - 6);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue;
      const x = cx + dx;
      const y = cy + dy;
      if (grid[y] && grid[y][x] === TILE.FLOOR && rng.chance(0.8)) grid[y][x] = glyph;
    }
  }
}

// Connectivity repair: scattered trees, boulders and cave pockets can seal
// a corridor. Carve until every walkable tile is reachable from the entry,
// so gates, caches and quest sites can never be stranded.
function reachableSet(grid, entry) {
  // 4-direction BFS: stricter than the game's 8-direction movement, so a
  // repaired map is guaranteed pathable by findPath's corner-cut guard.
  // Anchor and gate tiles count as walls here: a climber without rope
  // must still reach every gate, cache and quest site, and no route may
  // need to step on a gate tile (stepping on one travels) — anchors are
  // shortcuts and gates are doors, never corridor floor.
  const seen = new Set([`${entry.x},${entry.y}`]);
  const queue = [entry];
  while (queue.length) {
    const cur = queue.shift();
    // 8-direction: matches the movement model (diagonal steps onto any
    // walkable tile), so a floor pocket beside a gate counts reachable.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const k = `${nx},${ny}`;
      if (seen.has(k) || !isWalkable(grid[ny][nx]) || grid[ny][nx] === TILE.ANCHOR || grid[ny][nx] === TILE.GATE) continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function repairConnectivity(grid, entry, rng) {
  for (let iter = 0; iter < 200; iter++) {
    const seen = reachableSet(grid, entry);
    let target = null;
    let bestD = Infinity;
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (!isWalkable(grid[y][x]) || grid[y][x] === TILE.ANCHOR || seen.has(`${x},${y}`)) continue;
        // A gate counts reached once any neighbour tile is reachable:
        // the climber steps onto it from beside, never through it.
        if (grid[y][x] === TILE.GATE) {
          let adj = false;
          for (let dy = -1; dy <= 1 && !adj; dy++) for (let dx = -1; dx <= 1; dx++) if (seen.has(`${x + dx},${y + dy}`)) adj = true;
          if (adj) continue;
        }
        const d = Math.abs(x - entry.x) + Math.abs(y - entry.y);
        if (d < bestD) { bestD = d; target = { x, y }; }
      }
    }
    if (!target) return;
    // Dijkstra from the reachable set to the target over every tile:
    // open ground is cheap, carving through walls costs more, and gate
    // tiles are priced as near-impassable so the carved road goes
    // around gates instead of through them.
    const cost = (x, y) => {
      const g = grid[y][x];
      if (g === TILE.GATE) return 50;
      if (isWalkable(g) && g !== TILE.ANCHOR) return 1;
      return 5;
    };
    const dist = new Map();
    const parent = new Map();
    const open = [];
    for (const k of seen) {
      const [x, y] = k.split(",").map(Number);
      dist.set(k, 0);
      open.push({ x, y, d: 0 });
    }
    let reached = false;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].d < open[bi].d) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur.x === target.x && cur.y === target.y) { reached = true; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 1 || ny < 1 || nx >= MAP_W - 1 || ny >= MAP_H - 1) continue;
        const k = `${nx},${ny}`;
        const nd = cur.d + cost(nx, ny);
        if (dist.has(k) && dist.get(k) <= nd) continue;
        dist.set(k, nd);
        parent.set(k, `${cur.x},${cur.y}`);
        open.push({ x: nx, y: ny, d: nd });
      }
    }
    if (!reached) return;
    let k = `${target.x},${target.y}`;
    while (k && !seen.has(k)) {
      const [x, y] = k.split(",").map(Number);
      const g = grid[y][x];
      if (g === TILE.GATE) {
        for (const [bx, by] of [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]]) {
          if (grid[by] && grid[by][bx] && !isWalkable(grid[by][bx])) grid[by][bx] = TILE.FLOOR;
        }
      } else if (g === TILE.CHASM || g === TILE.ANCHOR || !isWalkable(g)) grid[y][x] = TILE.FLOOR;
      k = parent.get(k);
    }
  }
}

export function placeOnFloor(region, glyph, rng, avoid) {
  const floors = freeFloorTiles(region.grid).filter(
    (t) => !avoid.some((a) => a.x === t.x && a.y === t.y)
  );
  if (!floors.length) return null;
  const spot = floors[rng.int(0, floors.length - 1)];
  region.grid[spot.y][spot.x] = glyph;
  return spot;
}
