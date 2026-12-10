// The nine regions of the pass: biomes, hazards, gear gates and the seeded
// graph that connects them, with one gear-locked shortcut.

export const REGION_DEFS = [
  { id: 1, name: "Trailhead Pines", biome: "pines", altitude: 1, hazard: "none", foes: ["wolf"] },
  { id: 2, name: "Scree Steps", biome: "scree", altitude: 2, hazard: "scree", foes: ["wolf", "goat"] },
  { id: 3, name: "The Icefall", biome: "icefall", altitude: 3, hazard: "ice", foes: ["goat", "bat"] },
  { id: 4, name: "Lantern Dark", biome: "dark", altitude: 3, hazard: "dark", foes: ["bat", "wraith"] },
  { id: 5, name: "Rope Chasm", biome: "chasm", altitude: 4, hazard: "chasm", foes: ["lurker", "acolyte"] },
  { id: 6, name: "Wind Shelf", biome: "wind", altitude: 5, hazard: "wind", foes: ["goat", "acolyte"] },
  { id: 7, name: "Shrine Hollow", biome: "shrine", altitude: 6, hazard: "scree", foes: ["stonefang", "acolyte"] },
  { id: 8, name: "Beast Den", biome: "den", altitude: 7, hazard: "dark", foes: ["wolf", "stonefang"] },
  { id: 9, name: "Summit Gate", biome: "summit", altitude: 9, hazard: "ice", foes: ["stonefang", "wraith"] },
];

export function buildPassGraph(rng) {
  const edges = [];
  for (let i = 1; i < 9; i++) edges.push({ from: i, to: i + 1, shortcut: false });
  const shortcut = rng.pick([
    { from: 2, to: 5 },
    { from: 3, to: 6 },
    { from: 4, to: 7 },
  ]);
  edges.push({ from: shortcut.from, to: shortcut.to, shortcut: true });
  return { edges, shortcut };
}

export function neighboursOf(graph, regionId) {
  const out = [];
  for (const e of graph.edges) {
    if (e.from === regionId) out.push({ to: e.to, shortcut: e.shortcut });
    if (e.to === regionId) out.push({ to: e.from, shortcut: e.shortcut });
  }
  return out;
}

export function regionDef(id) {
  return REGION_DEFS[id - 1];
}

export function regionDistance(graph, fromId, toId) {
  if (fromId === toId) return 0;
  const seen = new Set([fromId]);
  let frontier = [fromId];
  let dist = 0;
  while (frontier.length) {
    dist += 1;
    const next = [];
    for (const id of frontier) {
      for (const n of neighboursOf(graph, id)) {
        if (n.to === toId) return dist;
        if (!seen.has(n.to)) {
          seen.add(n.to);
          next.push(n.to);
        }
      }
    }
    frontier = next;
  }
  return 99;
}
