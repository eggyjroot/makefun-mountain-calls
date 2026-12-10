// The run log: combat narration, discoveries and warnings, written from
// templates tied to the actual state so the log reads like a story.

import { ENEMY_DEFS } from "./enemies.js";

const HIT_LINES = [
  (f, d) => `You strike the ${f} for ${d}.`,
  (f, d) => `Your blow lands on the ${f} — ${d} damage.`,
  (f, d) => `Steel finds the ${f}: ${d}.`,
  (f, d) => `You cut the ${f} for ${d}; it recoils.`,
];

const CRIT_LINES = [
  (f, d) => `Focused! A telling blow — ${d} to the ${f}.`,
  (f, d) => `You read its guard and strike through: ${d}.`,
];

const KILL_LINES = [
  (f) => `The ${f} falls. The pass is quieter.`,
  (f) => `The ${f} crumples into the trail dust.`,
  (f) => `Down goes the ${f}. One less hunger on the mountain.`,
];

const HURT_LINES = [
  (f, d) => `The ${f} hits you for ${d}.`,
  (f, d) => `The ${f} tears ${d} from you.`,
  (f, d) => `Pain: the ${f} lands ${d}.`,
];

const GUARDED_LINES = [
  (f, d) => `You guard the ${f}'s blow down to ${d}.`,
  (f, d) => `Your guard holds — only ${d} gets through.`,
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
    case "chargeHit": return `The ${fname}'s charge connects!`;
    case "chargeCrash": return `The ${fname} crashes into stone and staggers (${ev.dmg}).`;
    case "chargeSkid": return `The ${fname} skids on the ice.`;
    case "boltMiss": return `The ${fname}'s bolt shatters on cover.`;
    case "ambush": return `The scree erupts — a ${fname}!`;
    case "beastSlain": return `The beast is slain. The lair is silent.`;
    default: return ev.text || "";
  }
}

function pick(rng, list) {
  return list[Math.floor(rng.next() * list.length)];
}
