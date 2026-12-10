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
  neighbours.forEach((n, i) => {
    const sorted = floors.slice().sort((a, b) => far(b, entry) - far(a, entry));
    // Spread gates: far from entry and at least 9 tiles from other gates.
    const spot = sorted.find((t) => region.gates.every((g) => far(g, t) >= 9)) ||
      sorted[Math.min(i * 7, sorted.length - 1)] || floors[floors.length - 1];
    grid[spot.y][spot.x] = TILE.GATE;
    region.gates.push({ x: spot.x, y: spot.y, to: n.to, shortcut: n.shortcut });
  });
  const mid = floors[Math.floor(floors.length / 2)];
  if (mid) {
    grid[mid.y][mid.x] = TILE.WAYSTONE;
    region.waystone = { x: mid.x, y: mid.y };
  }
  if (def.id === 1) {
    grid[entry.y][entry.x] = TILE.HOME;
    region.home = { x: entry.x, y: entry.y };
  }
  if (def.biome === "shrine" || def.id === 9) {
    const s = floors[floors.length - 3];
    if (s) grid[s.y][s.x] = TILE.SHRINE;
  }
  repairConnectivity(grid, entry, rng);
  return region;
}

// Connectivity repair: scattered trees, boulders and cave pockets can seal
// a corridor. Carve until every walkable tile is reachable from the entry,
// so gates, caches and quest sites can never be stranded.
function reachableSet(grid, entry) {
  // 4-direction BFS: stricter than the game's 8-direction movement, so a
  // repaired map is guaranteed pathable by findPath's corner-cut guard.
  const seen = new Set([`${entry.x},${entry.y}`]);
  const queue = [entry];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const k = `${nx},${ny}`;
      if (seen.has(k) || !isWalkable(grid[ny][nx])) continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function repairConnectivity(grid, entry, rng) {
  for (let iter = 0; iter < 60; iter++) {
    const seen = reachableSet(grid, entry);
    let target = null;
    let bestD = Infinity;
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (!isWalkable(grid[y][x]) || seen.has(`${x},${y}`)) continue;
        const d = Math.abs(x - entry.x) + Math.abs(y - entry.y);
        if (d < bestD) { bestD = d; target = { x, y }; }
      }
    }
    if (!target) return;
    let from = entry;
    let fromD = Infinity;
    for (const k of seen) {
      const [x, y] = k.split(",").map(Number);
      const d = Math.abs(x - target.x) + Math.abs(y - target.y);
      if (d < fromD) { fromD = d; from = { x, y }; }
    }
    let x = from.x;
    let y = from.y;
    const carve = (cx, cy) => {
      const g = grid[cy][cx];
      if (g === TILE.CHASM) grid[cy][cx] = TILE.ANCHOR;
      else if (!isWalkable(g)) grid[cy][cx] = TILE.FLOOR;
    };
    while (x !== target.x) { carve(x, y); x += Math.sign(target.x - x); }
    while (y !== target.y) { carve(x, y); y += Math.sign(target.y - y); }
    carve(x, y);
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
