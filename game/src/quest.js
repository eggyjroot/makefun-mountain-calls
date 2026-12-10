// Quests: each seed sets exactly one — recover a relic, break a curse, or
// drive out a beast — and every quest ends with the changed walk home.

export const QUEST_TYPES = {
  relic: {
    verb: "Recover",
    title: (q) => `Recover the ${q.name}`,
    objective: (q) => `Take the ${q.name} from Region ${q.region} and carry it home`,
    doneText: "The relic is in your pack. Now the pass must be crossed again — changed.",
  },
  curse: {
    verb: "Break",
    title: (q) => `Break the ${q.name}`,
    objective: (q) => `Break the curse-stone in Region ${q.region}, then return home`,
    doneText: "The curse-stone cracks and the wind drops. The way back will not be the way up.",
  },
  beast: {
    verb: "Drive out",
    title: (q) => `Drive out ${q.name}`,
    objective: (q) => `Drive ${q.name} from its lair in Region ${q.region}, then return home`,
    doneText: "The beast flees over the ridge. Behind you, the pass is already changing.",
  },
};

const RELIC_NAMES = ["Sun Disk", "Ember Crown", "Tide Bell", "Star Anvil", "Moon Chalice", "First Cairn Stone"];
const CURSE_NAMES = ["Stone Sleep", "Pale Hunger", "Hollow Winter", "Ninefold Silence"];
const BEAST_NAMES = ["the Ash-Winged Wyvern", "Old Stonefang", "the Crown Beast", "Mother of Scree"];

export function rollQuest(rng) {
  const type = rng.pick(["relic", "curse", "beast"]);
  if (type === "relic") return { type, name: rng.pick(RELIC_NAMES), region: 9, done: false };
  if (type === "curse") return { type, name: rng.pick(CURSE_NAMES), region: rng.pick([7, 9]), done: false };
  return { type, name: rng.pick(BEAST_NAMES), region: rng.pick([8, 9]), done: false };
}

export function questTitle(quest) {
  return QUEST_TYPES[quest.type].title(quest);
}

export function questObjective(quest, returning) {
  if (returning) return "Return to the Trailhead — the pass has changed behind you";
  return QUEST_TYPES[quest.type].objective(quest);
}

export function questDoneText(quest) {
  return QUEST_TYPES[quest.type].doneText;
}
