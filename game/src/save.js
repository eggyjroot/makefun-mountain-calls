// Best-run memory in localStorage: wins, deepest region, run count and
// the Cairn Marks that unlock keepsakes for the next climb.

import { unlockedKeepsakes } from "./keepsakes.js";

const KEY = "summitfall-best-v1";

export function loadBest() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function marksOf(best) {
  if (!best) return 0;
  return best.wins * 2 + (best.deepest >= 7 ? 2 : best.deepest >= 5 ? 1 : 0) + (best.deepest >= 9 ? 1 : 0);
}

export function recordRun(state) {
  try {
    const before = loadBest() || { wins: 0, deepest: 0, runs: 0 };
    const unlockedBefore = unlockedKeepsakes(before);
    const best = { ...before };
    best.runs += 1;
    if (state.won) best.wins += 1;
    best.deepest = Math.max(best.deepest, state.stats.regionsVisited);
    best.marks = marksOf(best);
    const unlockedAfter = unlockedKeepsakes(best);
    best.newUnlocks = unlockedAfter.filter((id) => !unlockedBefore.includes(id));
    localStorage.setItem(KEY, JSON.stringify(best));
    return best;
  } catch {
    return null;
  }
}
