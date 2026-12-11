// Weather: wind lanes push at turn's end, altitude thins the breath, and
// the stormfront on the return makes both worse.

import { tileProps } from "./tiles.js";

export function applyWind(state, region, log) {
  const p = state.player;
  const here = region.grid[p.y][p.x];
  if (!tileProps(here).wind) return;
  // Gusts pulse on alternate turns: a cloak-less climber can still
  // cross a lane westward by leaning in on the calm turn, so wind
  // lanes price movement instead of soft-locking pockets.
  if (state.turn % 2 === 1) return;
  if (p.gear.has("cloak")) {
    log.push({ kind: "windCloak" });
    return;
  }
  const nx = p.x + 1;
  const g = region.grid[p.y][nx];
  if (g && tileProps(g).walk) {
    p.x = nx;
    log.push({ kind: "windPush" });
  }
}

export function applyAltitude(state, region, log) {
  const p = state.player;
  if (region.def.altitude >= 7) {
    if (state.vow === "wind") return;
    if (state.keepsake === "boots" && state.turn % 2 === 0) return;
    p.breath = Math.max(0, p.breath - 1);
    if (p.breath === 0) {
      p.stamina = Math.max(0, p.stamina - 1);
      log.push({ kind: "breath" });
    }
  } else {
    p.breath = Math.min(10, p.breath + 1);
  }
}

export function weatherSummary(state) {
  const parts = [];
  if (state.changes.has("storm")) parts.push("stormfront");
  if (state.changes.has("nightfall")) parts.push("night");
  if (state.changes.has("melt")) parts.push("meltwater");
  if (state.changes.has("agitation")) parts.push("beasts agitated");
  if (state.changes.has("rockfall")) parts.push("rockfall");
  return parts.length ? parts.join(" · ") : "clear, cold";
}
