// Clues: one true clue always points the way — it names the quest region,
// the danger on the road, and the gear that answers it. Torn notes lie.

import { regionDef } from "./regions.js";
import { GEAR_DEFS } from "./gear.js";

export const HAZARD_GEAR = {
  ice: "crampons",
  dark: "lantern",
  chasm: "rope",
  wind: "cloak",
  scree: "buckler",
  none: "bell",
};

const TRUE_FRAMES = [
  (q, r, g) => `The ${q.name} waits in ${r.name} (Region ${r.id}). ${cap(g.gateText)} — carry the ${g.name}.`,
  (q, r, g) => `Waystone truth: ${r.name}, Region ${r.id}, holds your quest. The ${g.name} answers its danger.`,
  (q, r, g) => `Seek ${r.name} (Region ${r.id}). Without the ${g.name}, its ${r.hazard} will turn you back.`,
];

const DECOYS = [
  "A torn note: \"The relic sleeps under the Trailhead pines. Dig.\" (The hand is shaky. It lies.)",
  "A torn note: \"No gear is needed. Walk barefoot on the ice.\" (It lies.)",
  "A torn note: \"The beast fears loud singing.\" (It lies, and would enjoy it.)",
  "A torn note: \"Region 2 hides everything.\" (It lies.)",
];

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function makeTrueClue(rng, quest) {
  const region = regionDef(quest.region);
  const gearId = HAZARD_GEAR[region.hazard] || "bell";
  const gear = GEAR_DEFS[gearId];
  const frame = rng.pick(TRUE_FRAMES);
  return {
    text: frame(quest, region, gear),
    region: quest.region,
    gear: gearId,
    true: true,
  };
}

export function makeDecoyClue(rng) {
  return { text: rng.pick(DECOYS), true: false };
}

export function cluePanelLines(state) {
  if (!state.clueRead) return ["CLUE", "Read a waystone (§) — one true clue points the way."];
  return ["TRUE CLUE", state.clue.text];
}
