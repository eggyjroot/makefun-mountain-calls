// Compass: the pass always answers "which way, how far" — direction and
// honest path steps to the current objective, so navigation is a
// decision, never a search through fog.

import { nextHopToward } from "./regions.js";
import { findPath } from "./pathfind.js";
import { foeAt } from "./combat.js";
import { dirName } from "./intents.js";
import { TILE } from "./tiles.js";

// The tile the player is ultimately walking to inside this region:
// quest site (or the beast itself), the way home, or the gate that
// starts the graph-shortest route to the goal region.
export function objectiveTarget(state) {
  const region = state.regions[state.regionIdx];
  const p = state.player;
  // Hurt climbers get pointed at rest first: an unused shrine in this
  // region outranks the quest until HP is safe again.
  if (p.hp <= 10 && !state.shrinesUsed.has(region.id)) {
    for (let y = 0; y < region.grid.length; y++) {
      for (let x = 0; x < region.grid[y].length; x++) {
        if (region.grid[y][x] === TILE.SHRINE && !(x === p.x && y === p.y)) {
          return { x, y, label: "† Shrine — rest or pray" };
        }
      }
    }
  }
  if (state.returning) {
    if (region.id === 1 && region.home) return { x: region.home.x, y: region.home.y, label: "⌂ Trailhead home" };
    const hop = nextHopToward(state.graph, region.id, 1, p.gear);
    const gate = region.gates.find((g) => g.to === hop) || region.gates[0];
    return gate ? { x: gate.x, y: gate.y, label: `gate to Region ${gate.to}` } : null;
  }
  if (region.id === state.quest.region) {
    if (state.quest.type === "beast" && !state.beastDriven) {
      const beast = region.foes.find((f) => f.kind === "beast" && f.alive);
      if (beast) return { x: beast.x, y: beast.y, label: `★ ${state.quest.name}` };
    }
    if (region.questSite) return { x: region.questSite.x, y: region.questSite.y, label: `★ ${state.quest.name}` };
  }
  const hop = nextHopToward(state.graph, region.id, state.quest.region, p.gear);
  const gate = region.gates.find((g) => g.to === hop) || region.gates[0];
  return gate ? { x: gate.x, y: gate.y, label: `gate to Region ${gate.to}` } : null;
}

export function compassLine(state) {
  const region = state.regions[state.regionIdx];
  const p = state.player;
  const target = objectiveTarget(state);
  if (!target) return "";
  const dx = Math.sign(target.x - p.x);
  const dy = Math.sign(target.y - p.y);
  const path = findPath(region.grid, p.x, p.y, target.x, target.y, (x, y) => !!foeAt(region, x, y));
  const steps = path ? path.length - 1 : Math.max(Math.abs(target.x - p.x), Math.abs(target.y - p.y));
  const arrow = { "1,0": "→", "-1,0": "←", "0,1": "↓", "0,-1": "↑", "1,1": "↘", "1,-1": "↗", "-1,1": "↙", "-1,-1": "↖", "0,0": "•" }[`${dx},${dy}`];
  const short = { "1,0": "E", "-1,0": "W", "0,1": "S", "0,-1": "N", "1,1": "SE", "1,-1": "NE", "-1,1": "SW", "-1,-1": "NW", "0,0": "here" }[`${dx},${dy}`];
  return `➤ ${target.label} ${arrow} ${short} · ${steps} steps`;
}
