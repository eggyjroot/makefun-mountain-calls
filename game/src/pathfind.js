// Pathfinding: A* over walkable tiles for foe movement, click-to-move and
// auto-explore, plus BFS distance fields for threat and clue routing.

import { isWalkable } from "./tiles.js";

const DIRS8 = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

export function findPath(grid, sx, sy, tx, ty, blocked) {
  const h = grid.length;
  const w = grid[0].length;
  const key = (x, y) => y * w + x;
  const open = [{ x: sx, y: sy, g: 0, f: 0, parent: null }];
  const seen = new Map([[key(sx, sy), open[0]]]);
  const heur = (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty));
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let n = cur;
      while (n) { path.push({ x: n.x, y: n.y }); n = n.parent; }
      return path.reverse();
    }
    for (const [dx, dy] of DIRS8) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (!isWalkable(grid[ny][nx])) continue;
      if (blocked && blocked(nx, ny) && !(nx === tx && ny === ty)) continue;
      // No corner-cut guard: playerMove allows diagonal steps onto any
      // walkable tile, so pathfinding must use the same movement model or
      // G/O routing stalls on pockets a human can simply walk into.
      const g = cur.g + (dx !== 0 && dy !== 0 ? 1.4 : 1);
      const k = key(nx, ny);
      const prev = seen.get(k);
      if (prev && prev.g <= g) continue;
      const node = { x: nx, y: ny, g, f: g + heur(nx, ny), parent: cur };
      seen.set(k, node);
      open.push(node);
    }
  }
  return null;
}

export function distanceField(grid, sx, sy, blocked) {
  const h = grid.length;
  const w = grid[0].length;
  const dist = new Map([[`${sx},${sy}`, 0]]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(`${cur.x},${cur.y}`);
    for (const [dx, dy] of DIRS8) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (!isWalkable(grid[ny][nx])) continue;
      if (blocked && blocked(nx, ny)) continue;
      const k = `${nx},${ny}`;
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function nearestUnexplored(grid, seen, sx, sy) {
  const dist = distanceField(grid, sx, sy, null);
  let best = null;
  let bestD = Infinity;
  for (const [k, d] of dist) {
    if (seen.has(k)) continue;
    const [x, y] = k.split(",").map(Number);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  return best;
}
