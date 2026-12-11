// Terrain tiles: glyphs, walkability, cover, height and hazard behaviour.

export const TILE = {
  WALL: "#",
  FLOOR: ".",
  TREE: "T",
  ROCK: "o",
  ICE: "=",
  SCREE: ":",
  CHASM: "%",
  WATER: "~",
  HIGH: "^",
  WIND: ">",
  SHRINE: "†",
  CACHE: "$",
  WAYSTONE: "§",
  GATE: "+",
  HOME: "<",
  RELIC: "*",
  CURSE: "◈",
  LAIR: "◉",
  RUBBLE: "x",
  ANCHOR: "‡",
};

const PROPS = {
  "#": { walk: false, cover: true, name: "rock wall" },
  ".": { walk: true, name: "trail" },
  T: { walk: false, cover: true, name: "pine cover" },
  o: { walk: false, cover: true, name: "boulder cover" },
  "=": { walk: true, ice: true, name: "glare ice" },
  ":": { walk: true, scree: true, name: "loose scree" },
  "%": { walk: false, chasm: true, name: "chasm" },
  "~": { walk: true, water: true, name: "meltwater" },
  "^": { walk: true, high: true, name: "high ground" },
  ">": { walk: true, wind: true, name: "wind lane" },
  "†": { walk: true, shrine: true, name: "shrine" },
  $: { walk: true, cache: true, name: "gear cache" },
  "§": { walk: true, waystone: true, name: "waystone" },
  "+": { walk: true, gate: true, name: "pass gate" },
  "<": { walk: true, home: true, name: "way home" },
  "*": { walk: true, relic: true, name: "relic" },
  "◈": { walk: true, curse: true, name: "curse-stone" },
  "◉": { walk: true, lair: true, name: "beast lair" },
  x: { walk: false, rubble: true, name: "rockfall rubble" },
  "‡": { walk: true, anchor: true, name: "rope anchor" },
};

export function tileProps(glyph) {
  return PROPS[glyph] || PROPS["."];
}

export function isWalkable(glyph) {
  return tileProps(glyph).walk;
}

export function blocksSight(glyph) {
  return glyph === TILE.WALL || glyph === TILE.TREE;
}

export function isCover(glyph) {
  return !!tileProps(glyph).cover;
}

export function terrainName(glyph) {
  return tileProps(glyph).name;
}

export function terrainTacticalNote(glyph) {
  const p = tileProps(glyph);
  if (p.high) return "high ground: +2 damage dealt, -1 taken";
  if (p.ice) return "ice: slides without crampons; shoves travel far";
  if (p.scree) return "scree: tiring to cross; shoves tumble +1 tile";
  if (p.chasm) return "chasm: a fall deals 6; cross at rope anchors";
  if (p.wind) return "wind lane: gusts push you east on alternate turns; cross on the calm turn";
  if (p.water) return "meltwater: wading costs stamina";
  if (p.cover) return "cover: blocks bolts and charges";
  return "";
}
