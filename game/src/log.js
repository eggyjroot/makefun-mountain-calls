// The run log: combat narration, discoveries and warnings, written from
// templates tied to the actual state so the log reads like a story.

import { ENEMY_DEFS } from "./enemies.js";

const HIT_LINES = [
  (f, d) => `You strike the ${f} for ${d}.`,
  (f, d) => `Your blow lands on the ${f} — ${d} damage.`,
  (f, d) => `Steel finds the ${f}: ${d}.`,
  (f, d) => `You cut the ${f} for ${d}; it recoils.`,
  (f, d) => `A short, honest blow: ${d} to the ${f}.`,
  (f, d) => `The ${f} takes ${d} and thinks better of standing there.`,
  (f, d) => `Your edge writes ${d} across the ${f}.`,
  (f, d) => `Contact. The ${f} staggers under ${d}.`,
];

const CRIT_LINES = [
  (f, d) => `Focused! A telling blow — ${d} to the ${f}.`,
  (f, d) => `You read its guard and strike through: ${d}.`,
  (f, d) => `Everything aligns — ${d} to the ${f}, and the mountain nods.`,
  (f, d) => `A climber's blow: patient, then sudden. ${d}.`,
];

const KILL_LINES = [
  (f) => `The ${f} falls. The pass is quieter.`,
  (f) => `The ${f} crumples into the trail dust.`,
  (f) => `Down goes the ${f}. One less hunger on the mountain.`,
  (f) => `The ${f} is still. Snow begins its slow work.`,
  (f) => `Finished. You breathe; the ${f} does not.`,
  (f) => `The ${f} folds like a tent in wind.`,
];

const HURT_LINES = [
  (f, d) => `The ${f} hits you for ${d}.`,
  (f, d) => `The ${f} tears ${d} from you.`,
  (f, d) => `Pain: the ${f} lands ${d}.`,
  (f, d) => `The ${f} finds you — ${d}. The cold rushes in.`,
  (f, d) => `${d} gone. The ${f} presses its luck.`,
  (f, d) => `A hot line of pain: the ${f}, ${d}.`,
];

const FIRST_SIGHT = {
  wolf: ["A Pass Wolf circles in — pack tactics: it will lunge in straight lines.", "Wolves. Watch the lane two tiles out; the lunge is declared."],
  goat: ["A Crag Goat lowers its horns. The charge lane will be painted red.", "Goat. When it lines up, leave the lane or shove it off true."],
  bat: ["A Cave Bat flickers at the edge of sight — fast, frail, erratic.", "Bats: hard to corner, easy to fell. Stones help."],
  stonefang: ["A Stonefang turns its armoured front to you. Flank it, or bring the axe.", "Stonefang. The back is the argument; the front is a wall."],
  wraith: ["A Mist Wraith drifts through stone. Lantern light holds it at bay.", "Wraith. Without a lantern, do not let it corner you in the dark."],
  lurker: ["Scree shifts in a mound that breathes. Something is buried there.", "A Scree Lurker's mound — the ambush is marked, if you look."],
  acolyte: ["A Shrine Acolyte gathers light. Its bolt travels a declared line; cover breaks it.", "Acolyte. Break the line, or close fast between bolts."],
  warden: ["A Cairn Warden stands guard — foes beside it take reduced strikes.", "Warden. Break the ward: shove it, stagger it, or kill it first."],
  beast: ["The Summit Beast fills the pass. Wounded, it will bellow wolves to its side.", "The Beast. Read the charge, mind the bellow, keep the bell ready."],
};

export function firstSightLine(rng, kind) {
  const lines = FIRST_SIGHT[kind];
  return lines ? pick(rng, lines) : "";
}

export const LOW_HP_LINES = [
  "Your vision narrows. Eat, rest at a shrine, or retreat (F) — now.",
  "Blood on the snow, yours. The pass is winning this exchange.",
  "Every step costs more than it should. Find food or a shrine.",
  "You are one bad turn from the outcome screen. Guard, eat, or go.",
];

const GUARDED_LINES = [
  (f, d) => `You guard the ${f}'s blow down to ${d}.`,
  (f, d) => `Your guard holds — only ${d} gets through.`,
  (f, d) => `Braced: the ${f}'s ${d} is all that leaks past.`,
  (f, d) => `Guard up, feet set — the ${f} spends itself for ${d}.`,
];

export class RunLog {
  constructor() {
    this.lines = [];
  }
  add(text, kind = "info") {
    this.lines.push({ text, kind });
    if (this.lines.length > 200) this.lines.shift();
  }
  recent(n) {
    return this.lines.slice(-n);
  }
}

export function narrateEvent(rng, ev) {
  const fname = ev.foe ? ENEMY_DEFS[ev.foe.kind].name : "";
  switch (ev.kind) {
    case "hit": return ev.crit ? pick(rng, CRIT_LINES)(fname, ev.dmg) : pick(rng, HIT_LINES)(fname, ev.dmg) + (ev.notes && ev.notes.length ? ` (${ev.notes.join(", ")})` : "");
    case "kill": return pick(rng, KILL_LINES)(fname);
    case "hurt": return ev.guarded ? pick(rng, GUARDED_LINES)(fname, ev.dmg) : pick(rng, HURT_LINES)(fname, ev.dmg);
    case "shove": return `You shove the ${fname} back ${ev.moved} tile${ev.moved > 1 ? "s" : ""} (${ev.dmg}). It staggers.`;
    case "fall": return `The ${fname} goes over the edge — ${ev.dmg} damage and a long scream.`;
    case "slam": return `The ${fname} slams into stone (+1). The mountain helps.`;
    case "crash": return `The ${fname} crashes into its ally — both reel from the impact.`;
    case "soak": return `The ${fname} lands in the meltwater, soaked and shivering (+2).`;
    case "chargeHit": return `The ${fname}'s charge connects!`;
    case "chargeCrash": return `The ${fname} crashes into stone and staggers (${ev.dmg}).`;
    case "chargeSkid": return `The ${fname} skids on the ice.`;
    case "boltMiss": return `The ${fname}'s bolt shatters on cover.`;
    case "ambush": return `The scree erupts — a ${fname}!`;
    case "beastSlain": return `The beast is slain. The lair is silent.`;
    case "bellow": return `The ${fname} BELLOWS — a wolf bursts from the treeline to its side!`;
    case "bellowEmpty": return `The ${fname} bellows, but no wolf can reach its side.`;
    default: return ev.text || "";
  }
}

function pick(rng, list) {
  return list[Math.floor(rng.next() * list.length)];
}
