// Enemies: eight kinds, each with a readable habit the player can plan
// around — pack flanks, telegraphed charges, armour with a weak back.

export const ENEMY_DEFS = {
  wolf: {
    name: "Pass Wolf", glyph: "w", hp: 8, dmg: [2, 4], speed: 1,
    habit: "packs flank; lunges in a straight line",
    color: "#c8d4e8",
  },
  goat: {
    name: "Crag Goat", glyph: "g", hp: 10, dmg: [3, 5], speed: 1,
    habit: "lowers its horns, then charges a telegraphed lane",
    color: "#e8d8a8",
  },
  bat: {
    name: "Cave Bat", glyph: "b", hp: 5, dmg: [1, 3], speed: 2,
    habit: "erratic; hard to corner, easy to fell",
    color: "#b8a8e8",
  },
  stonefang: {
    name: "Stonefang", glyph: "S", hp: 14, dmg: [2, 5], speed: 1,
    habit: "armoured from the front; strike its back or use the axe",
    color: "#a8b8c8", armoured: true,
  },
  wraith: {
    name: "Mist Wraith", glyph: "m", hp: 9, dmg: [2, 4], speed: 1,
    habit: "drifts through stone; lantern light holds it at bay",
    color: "#9fe8ff", phases: true,
  },
  lurker: {
    name: "Scree Lurker", glyph: "u", hp: 11, dmg: [3, 5], speed: 1,
    habit: "buried in scree; its mound marks the ambush",
    color: "#d8b088", buried: true,
  },
  acolyte: {
    name: "Shrine Acolyte", glyph: "a", hp: 8, dmg: [2, 4], speed: 1,
    habit: "hurls bolts down a telegraphed line; cover breaks them",
    color: "#ffd166", ranged: true,
  },
  warden: {
    name: "Cairn Warden", glyph: "W", hp: 12, dmg: [1, 3], speed: 1,
    habit: "wards foes beside it (-2 dmg taken); shove or stagger it to break the ward",
    color: "#ffd166", warden: true,
  },
  beast: {
    name: "Summit Beast", glyph: "B", hp: 20, dmg: [4, 7], speed: 1,
    habit: "the quest beast: charges; wounded, it bellows wolves to its side — Toll or stagger silences it",
    color: "#ff6b6b", boss: true,
  },
};

export function makeFoe(kind, x, y, id) {
  const def = ENEMY_DEFS[kind];
  return {
    id, kind, x, y,
    hp: def.hp, maxHp: def.hp,
    facing: { dx: 1, dy: 0 },
    intent: null,
    rooted: 0, blinded: 0, staggered: 0,
    buried: !!def.buried,
    alive: true,
    seenByPlayer: false,
    bellowCd: 0,
    summons: 0,
    summoned: false,
  };
}

export function foeName(foe) {
  return ENEMY_DEFS[foe.kind].name;
}

export function foeGlyph(foe) {
  if (foe.buried) return "≈";
  return ENEMY_DEFS[foe.kind].glyph;
}
