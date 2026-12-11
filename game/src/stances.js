// Stances: three ways to stand in a fight, switched freely each turn —
// Balanced, Guard and Focus — so the same encounter plays three ways.

import { TUNING } from "./config.js";

export const STANCES = {
  balanced: {
    name: "Balanced",
    key: "1",
    text: "steady strikes, steady feet",
  },
  guard: {
    name: "Guard",
    key: "2",
    text: "incoming damage halved; stamina returns",
  },
  focus: {
    name: "Focus",
    key: "3",
    text: "next strike +60% and may crit; you take +1",
  },
};

export function stanceDamageTaken(player, raw, onHighGround = false) {
  // High ground sheds 1 damage before stance math, as the terrain note
  // has always promised.
  const base = onHighGround ? Math.max(1, raw - TUNING.highGroundDefence) : raw;
  if (player.stance === "guard") {
    if (player.gear.has("buckler") && !player.bucklerUsed) {
      player.bucklerUsed = true;
      return 0;
    }
    return Math.max(1, Math.floor(base * TUNING.guardFactor));
  }
  if (player.stance === "focus") return base + 1;
  return base;
}

export const STANCE_ORDER = ["balanced", "guard", "focus"];

export function cycleStance(player) {
  const i = STANCE_ORDER.indexOf(player.stance);
  player.stance = STANCE_ORDER[(i + 1) % STANCE_ORDER.length];
  return player.stance;
}

export function stanceStrikeBonus(player) {
  return player.stance === "focus" ? TUNING.focusMultiplier : 1;
}

export function stanceStaminaDelta(player) {
  if (player.stance === "guard") return 2;
  if (player.stance === "focus") return -1;
  return 1;
}

export function setStance(state, stanceId) {
  if (!STANCES[stanceId]) return false;
  state.player.stance = stanceId;
  return true;
}
