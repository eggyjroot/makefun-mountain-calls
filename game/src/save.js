// Best-run memory in localStorage: wins, deepest region and run count.

const KEY = "summitfall-best-v1";

export function loadBest() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function recordRun(state) {
  try {
    const best = loadBest() || { wins: 0, deepest: 0, runs: 0 };
    best.runs += 1;
    if (state.won) best.wins += 1;
    best.deepest = Math.max(best.deepest, state.stats.regionsVisited);
    localStorage.setItem(KEY, JSON.stringify(best));
    return best;
  } catch {
    return null;
  }
}
