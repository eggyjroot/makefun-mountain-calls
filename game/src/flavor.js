// Flavour text: region arrivals, waystone whispers, cache finds and run
// epitaphs — the mountain's voice, tied to what the seed actually built.

export const REGION_ARRIVALS = {
  pines: [
    "Pines crowd the trailhead, resin sweet in the cold.",
    "The last village smoke thins behind you. The pass begins.",
    "Boots on needle-soft earth. Somewhere above, stone.",
  ],
  scree: [
    "Loose stone shifts under every step. The mountain tests your ankles first.",
    "Scree rattles downslope, announcing you to everything listening.",
    "Each foothold is a small negotiation with gravity.",
  ],
  icefall: [
    "Glare ice sheets the path, blue and treacherous and beautiful.",
    "Your breath fogs. The icefall ticks and groans like a settling house.",
    "Crampon country. The fall below is not a metaphor.",
  ],
  dark: [
    "The dark here has weight. Your light makes a small, brave room of it.",
    "Stone drips somewhere. The lantern finds only what it must.",
    "Old miners cut these galleries; something else keeps them now.",
  ],
  chasm: [
    "The pass splits open. Wind rises out of the cut, smelling of deep water.",
    "A gorge too wide to leap, too honest to ignore. Anchors wait.",
    "Pebbles you kick fall a long, long time.",
  ],
  wind: [
    "The shelf takes the full argument of the wind.",
    "Gusts shove at your pack like impatient hands.",
    "Here the mountain breathes out, and means it.",
  ],
  shrine: [
    "Bells hang in the hollow, still as held breath.",
    "Offerings of ribbon and bone. The shrine remembers every climber.",
    "Prayer flags snap once, then think better of it.",
  ],
  den: [
    "Bones crunch underfoot — small ones, mostly. Mostly.",
    "The den reeks of musk and old kills.",
    "Scratch marks score the stone at head height. Your head height.",
  ],
  summit: [
    "The summit gate: two stones, one sky, no more up.",
    "Clouds move below you now. The world is a rumour down there.",
    "Thin air, bright stone. Whatever waits, waits here.",
  ],
};

export const WAYSTONE_WHISPERS = [
  "The waystone is warm despite the cold.",
  "Carved hands point up-pass, worn smooth by gloves.",
  "Someone scratched: \"gear first, glory second.\"",
  "The stone hums faintly when the wind finds its crack.",
  "Names cover the base — climbers who turned back, mostly. Mostly.",
];

export const CACHE_LINES = [
  "A cache, oilcloth-wrapped against the weather.",
  "Someone's spare kit, left for whoever came next. That is you.",
  "The cache lid is frozen; a firm pull frees it.",
];

export const EPITAPHS = [
  "The mountain keeps what it catches.",
  "Somewhere, a waystone gains a name.",
  "The pass closes over the story like snow over tracks.",
  "Not every call is answered. This one was heard, at least.",
];

export const VICTORY_LINES = [
  "You come down changed, and so does the pass.",
  "The village smoke rises to meet you. The mountain lets go.",
  "Nine regions up, nine regions home. The call is answered.",
];

export const RETURN_LINES = [
  "The way back is not the way up. It never is.",
  "Behind you, the pass rearranges its furniture.",
  "Home is downhill and suddenly very far away.",
];

export function arrivalLine(rng, biome) {
  const lines = REGION_ARRIVALS[biome] || REGION_ARRIVALS.pines;
  return lines[Math.floor(rng.next() * lines.length)];
}
