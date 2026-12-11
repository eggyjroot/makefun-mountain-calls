// SUMMITFALL — an original ASCII roguelike of the nine-region pass.
// Config: canvas layout, glyph sizes, colours and tuning constants.

export const VIEW = {
  width: 1280,
  height: 800,
  mapCols: 46,
  mapRows: 30,
  panelX: 860,
  panelW: 420,
  topBarH: 44,
};

export const ZOOM_LEVELS = [
  { name: "wide", cell: 20, font: 19 },
  { name: "close", cell: 24, font: 23 },
  { name: "near", cell: 28, font: 27 },
];

export const TUNING = {
  playerHp: 30,
  playerStamina: 10,
  strikeMin: 4,
  strikeMax: 6,
  heightBonus: 2,
  flankBonus: 2,
  focusMultiplier: 1.6,
  guardFactor: 0.5,
  highGroundDefence: 1,
  shoveDamage: 1,
  hazardFallDamage: 6,
  rationHeal: 12,
  startRations: 2,
  startStones: 2,
  shrineHeal: 6,
  sightRadius: 10,
  darkSightRadius: 3,
  lanternSightRadius: 9,
  hearRadius: 12,
  wardReduction: 2,
};

export const COLORS = {
  bg: "#0b0f16",
  panelBg: "#101826",
  panelLine: "#2b3a52",
  ink: "#e8eef7",
  dim: "#8fa3bd",
  gold: "#ffd166",
  amber: "#ffb454",
  red: "#ff6b6b",
  threat: "rgba(255,70,70,0.28)",
  threatLine: "#ff5252",
  teal: "#4fe3c1",
  green: "#8fe388",
  violet: "#c792ea",
  seenDim: "#3d4a5f",
};

export const BIOME_PALETTES = {
  pines: { floor: "#16251c", floorGlyph: "#2e5d3a", wall: "#5b7a5e", accent: "#8fe388" },
  scree: { floor: "#241d16", floorGlyph: "#6b5636", wall: "#a08b62", accent: "#ffd166" },
  icefall: { floor: "#12222e", floorGlyph: "#3d7ea6", wall: "#bfe9ff", accent: "#7fe7ff" },
  dark: { floor: "#0d0d18", floorGlyph: "#3a3a5e", wall: "#6a6aa8", accent: "#c792ea" },
  chasm: { floor: "#1c1626", floorGlyph: "#5e4a7a", wall: "#9d8bc2", accent: "#ffb454" },
  wind: { floor: "#14202a", floorGlyph: "#4a7a8c", wall: "#a8c8d8", accent: "#4fe3c1" },
  shrine: { floor: "#221a12", floorGlyph: "#8c6a3a", wall: "#d8b078", accent: "#ffd166" },
  den: { floor: "#221216", floorGlyph: "#7a3a42", wall: "#c27882", accent: "#ff6b6b" },
  summit: { floor: "#1a2233", floorGlyph: "#5a76a8", wall: "#e8eef7", accent: "#ffffff" },
};
