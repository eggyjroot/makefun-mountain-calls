// Gear: every piece opens a named danger in the pass and doubles as a
// combat verb, so carrying gear changes decisions, not just numbers.

export const GEAR_DEFS = {
  crampons: {
    name: "Crampons",
    glyph: "c",
    gate: "glare ice",
    gateText: "bite on glare ice — no sliding",
    verb: "Spiked Kick",
    verbText: "kick: 2 dmg, knockback 2 (3 on ice)",
    stamina: 2,
  },
  lantern: {
    name: "Storm Lantern",
    glyph: "l",
    gate: "the dark",
    gateText: "sight 7 in dark regions; wraiths keep their distance",
    verb: "Lantern Flash",
    verbText: "blind adjacent foes for 1 turn",
    stamina: 2,
  },
  rope: {
    name: "Rope & Pitons",
    glyph: "r",
    gate: "the chasm",
    gateText: "cross chasms at rope anchors",
    verb: "Snare",
    verbText: "root a foe in place for 2 turns",
    stamina: 2,
  },
  axe: {
    name: "Ice Axe",
    glyph: "a",
    gate: "ice walls & armour",
    gateText: "climb ice; bites through stonefang armour",
    verb: "Hook",
    verbText: "pull a foe beside you, or +3 dmg vs armour",
    stamina: 2,
  },
  cloak: {
    name: "Wind Cloak",
    glyph: "w",
    gate: "wind lanes",
    gateText: "gusts cannot push you",
    verb: "Slip Past",
    verbText: "step through a foe's tile, unseen",
    stamina: 3,
  },
  bell: {
    name: "Shrine Bell",
    glyph: "b",
    gate: "beasts",
    gateText: "beasts hesitate before its toll",
    verb: "Toll",
    verbText: "every foe steps back a tile",
    stamina: 3,
  },
  buckler: {
    name: "Oak Buckler",
    glyph: "k",
    gate: "first blows",
    gateText: "Guard blocks the first hit of a fight entirely",
    verb: "Shield Shove",
    verbText: "shove with +2 dmg and a stagger",
    stamina: 1,
  },
};

// Fair gating: each gear is guaranteed in a cache before its danger bites.
export const GEAR_PLACEMENT = [
  { gear: "crampons", regions: [2] },
  { gear: "buckler", regions: [2, 3] },
  { gear: "lantern", regions: [3] },
  { gear: "rope", regions: [4] },
  { gear: "axe", regions: [5] },
  { gear: "cloak", regions: [5] },
  { gear: "bell", regions: [6, 7] },
];

export const GEAR_ORDER = Object.keys(GEAR_DEFS);

export function gearName(id) {
  return GEAR_DEFS[id] ? GEAR_DEFS[id].name : id;
}

export function gearGateLine(id) {
  const g = GEAR_DEFS[id];
  return g ? `${g.name}: ${g.gateText}` : "";
}

export function carriedGearList(player) {
  return [...player.gear].map((id) => GEAR_DEFS[id]).filter(Boolean);
}

// Aus Frost: gear wears with use in two stages. Wear changes the verb
// itself (duration, bonus, cost) and the previews say so — a worn tool
// is a decision, not a silent tax. Shrines mend gear.
export function wearOf(state, gearId) {
  const uses = (state.gearUses && state.gearUses[gearId]) || 0;
  return Math.min(2, Math.floor(uses / 4));
}

export function wearLabel(state, gearId) {
  const w = wearOf(state, gearId);
  return w === 2 ? "✕ worn out" : w === 1 ? "~ worn" : "";
}

export function snareTurns(state) {
  return (wearOf(state, "rope") >= 1 ? 1 : 2) + (state.vow === "silence" ? 1 : 0);
}

export function shieldBonus(state) {
  return wearOf(state, "buckler") >= 1 ? 1 : 2;
}

export function flashCost(state) {
  return wearOf(state, "lantern") >= 1 ? 3 : 2;
}
