// Keepsakes: what the mountain lets you carry into the next climb.
// Earned by past runs (deepest region, summits), chosen on the title
// screen, one per run — meta-progression that changes the opening
// decisions without flattening the pass.

export const KEEPSAKES = {
  ration: {
    id: "ration", name: "Trail Ration", key: "1",
    text: "+1 ration at the trailhead",
    unlock: () => true,
    unlockText: "always carried",
    apply(state) { state.player.rations += 1; },
  },
  pouch: {
    id: "pouch", name: "Stone Pouch", key: "2",
    text: "+2 throwing stones",
    unlock: (best) => best && best.deepest >= 5,
    unlockText: "reach Region 5",
    apply(state) { state.player.stones += 2; },
  },
  boots: {
    id: "boots", name: "Warm Boots", key: "3",
    text: "thin air drains breath half as often",
    unlock: (best) => best && best.deepest >= 7,
    unlockText: "reach Region 7",
    apply() {},
  },
  charm: {
    id: "charm", name: "Cairn Charm", key: "4",
    text: "shrines heal +4 more",
    unlock: (best) => best && best.wins >= 1,
    unlockText: "answer the call once",
    apply() {},
  },
};

export const KEEPSAKE_ORDER = ["ration", "pouch", "boots", "charm"];

export function unlockedKeepsakes(best) {
  return KEEPSAKE_ORDER.filter((id) => KEEPSAKES[id].unlock(best));
}

export function applyKeepsake(state, keepsakeId) {
  const def = KEEPSAKES[keepsakeId];
  if (!def) return;
  state.keepsake = keepsakeId;
  def.apply(state);
}

export function shrineHealFor(state) {
  return state.keepsake === "charm" ? 10 : 6;
}
