// The nine regions of the pass: biomes, hazards, gear gates and the seeded
// graph that connects them, with one gear-locked shortcut.

export const REGION_DEFS = [
  { id: 1, name: "Trailhead Pines", biome: "pines", altitude: 1, hazard: "none", foes: ["wolf"] },
  { id: 2, name: "Scree Steps", biome: "scree", altitude: 2, hazard: "scree", foes: ["wolf", "goat"] },
  { id: 3, name: "The Icefall", biome: "icefall", altitude: 3, hazard: "ice", foes: ["goat", "bat"] },
  { id: 4, name: "Lantern Dark", biome: "dark", altitude: 3, hazard: "dark", foes: ["bat", "wraith"] },
  { id: 5, name: "Rope Chasm", biome: "chasm", altitude: 4, hazard: "chasm", foes: ["lurker", "acolyte"] },
  { id: 6, name: "Wind Shelf", biome: "wind", altitude: 5, hazard: "wind", foes: ["goat", "acolyte"] },
  { id: 7, name: "Shrine Hollow", biome: "shrine", altitude: 6, hazard: "scree", foes: ["stonefang", "acolyte", "warden"] },
  { id: 8, name: "Beast Den", biome: "den", altitude: 7, hazard: "dark", foes: ["wolf", "stonefang"] },
  { id: 9, name: "Summit Gate", biome: "summit", altitude: 9, hazard: "ice", foes: ["stonefang", "wraith", "warden"] },
];

export function buildPassGraph(rng) {
  const edges = [];
  for (let i = 1; i < 9; i++) edges.push({ from: i, to: i + 1, shortcut: false, gear: null });
  const shortcut = rng.pick([
    { from: 2, to: 5 },
    { from: 3, to: 6 },
    { from: 4, to: 7 },
  ]);
  edges.push({ from: shortcut.from, to: shortcut.to, shortcut: true, gear: "rope" });
  // The Icewall Climb: a second, axe-gated shortcut from the Wind Shelf
  // straight to the Summit Gate — the axe earns a map verb, not just a
  // combat one, and the return home gains a real route choice.
  edges.push({ from: 6, to: 9, shortcut: true, gear: "axe" });
  return { edges, shortcut };
}

export function neighboursOf(graph, regionId) {
  const out = [];
  for (const e of graph.edges) {
    if (e.from === regionId) out.push({ to: e.to, shortcut: e.shortcut, gear: e.gear || null });
    if (e.to === regionId) out.push({ to: e.from, shortcut: e.shortcut, gear: e.gear || null });
  }
  return out;
}

// Next hop on the region graph toward a goal, honouring gear-gated
// edges. The chain always connects, so a hop always exists.
export function nextHopToward(graph, fromId, goalId, gearSet) {
  if (fromId === goalId) return null;
  const prev = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighboursOf(graph, cur)) {
      if (n.gear && !(gearSet && gearSet.has(n.gear))) continue;
      if (prev.has(n.to)) continue;
      prev.set(n.to, cur);
      if (n.to === goalId) {
        let hop = n.to;
        while (prev.get(hop) !== fromId) hop = prev.get(hop);
        return hop;
      }
      queue.push(n.to);
    }
  }
  return fromId + Math.sign(goalId - fromId);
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
