// Flavour text: region arrivals, waystone whispers, cache finds and run
// epitaphs — the mountain's voice, tied to what the seed actually built.

export const REGION_ARRIVALS = {
  pines: [
    "Pines crowd the trailhead, resin sweet in the cold.",
    "The last village smoke thins behind you. The pass begins.",
    "Boots on needle-soft earth. Somewhere above, stone.",
  
    "A cairn of village stones marks the true start. Beyond it, no one owes you luck.",
    "Woodsmoke, resin, and the first thin cold. The climb is honest from here.",
  ],
  scree: [
    "Loose stone shifts under every step. The mountain tests your ankles first.",
    "Scree rattles downslope, announcing you to everything listening.",
    "Each foothold is a small negotiation with gravity.",
  
    "Pebbles tick downhill in ones and twos, like the mountain counting.",
    "Someone wedged a boot into the scree as a warning. It points up.",
  ],
  icefall: [
    "Glare ice sheets the path, blue and treacherous and beautiful.",
    "Your breath fogs. The icefall ticks and groans like a settling house.",
    "Crampon country. The fall below is not a metaphor.",
  
    "The ice sings under your weight, a low note that means: carefully.",
    "Blue shadows pool in the crevasses. The fall is patient.",
  ],
  dark: [
    "The dark here has weight. Your light makes a small, brave room of it.",
    "Stone drips somewhere. The lantern finds only what it must.",
    "Old miners cut these galleries; something else keeps them now.",
  
    "Your light is a small country. Everything outside it is weather.",
    "Drips count the seconds. Something counts with them.",
  ],
  chasm: [
    "The pass splits open. Wind rises out of the cut, smelling of deep water.",
    "A gorge too wide to leap, too honest to ignore. Anchors wait.",
    "Pebbles you kick fall a long, long time.",
  
    "The gorge exhales cold air in slow breaths. Anchors gleam mid-span.",
    "A rope bridge died here long ago; its anchors stayed to be useful.",
  ],
  wind: [
    "The shelf takes the full argument of the wind.",
    "Gusts shove at your pack like impatient hands.",
    "Here the mountain breathes out, and means it.",
  
    "Flags of torn cloud stream sideways. Standing is a negotiation.",
    "The shelf hums. Loose stones lean east, all of them, always.",
  ],
  shrine: [
    "Bells hang in the hollow, still as held breath.",
    "Offerings of ribbon and bone. The shrine remembers every climber.",
    "Prayer flags snap once, then think better of it.",
  
    "Bells of three sizes hang from a beam. The smallest is the loudest.",
    "Offerings: ribbon, bone, a small mitten. The shrine keeps them all.",
  ],
  den: [
    "Bones crunch underfoot — small ones, mostly. Mostly.",
    "The den reeks of musk and old kills.",
    "Scratch marks score the stone at head height. Your head height.",
  
    "Old kills whiten in the corners. The den is a larder with teeth.",
    "Musk and iron. Whatever hunts here, hunts fed.",
  ],
  summit: [
    "The summit gate: two stones, one sky, no more up.",
    "Clouds move below you now. The world is a rumour down there.",
    "Thin air, bright stone. Whatever waits, waits here.",
  
    "The gate stones frame a sky with nothing left above it.",
    "Your shadow falls downhill a long way. So would you.",
  ],
};

export const WAYSTONE_WHISPERS = [
  "The waystone is warm despite the cold.",
  "Carved hands point up-pass, worn smooth by gloves.",
  "Someone scratched: \"gear first, glory second.\"",
  "The stone hums faintly when the wind finds its crack.",
  "Names cover the base — climbers who turned back, mostly. Mostly.",
  "A fresh scratch: the compass never lies; my legs did.",
  "The stone is carved with a tiny shrine. Someone rested here, grateful.",
  "Wind-polished on the summit side, mossy on the village side.",
  "Wardens first, someone carved, then underlined it twice.",
  "A bell-rope groove worn into the top. Tolls were rung here, often.",
];

export const CACHE_LINES = [
  "A cache, oilcloth-wrapped against the weather.",
  "Someone's spare kit, left for whoever came next. That is you.",
  "The cache lid is frozen; a firm pull frees it.",
  "Under a flat stone: kit, oilcloth, and a note — pass it on.",
  "The cache smells of pine tar and somebody's good planning.",
];

export const EPITAPHS = [
  "The mountain keeps what it catches.",
  "Somewhere, a waystone gains a name.",
  "The pass closes over the story like snow over tracks.",
  "Not every call is answered. This one was heard, at least.",
  "The cairn gains a stone. It is not the last one it will gain.",
  "Somewhere below, a bell tolls once for no reason anyone names.",
  "The wind files the story smooth, like all the others.",
  "Nine regions keep their own counsel now.",
];

export const DEATH_BY_CAUSE = {
  "Pass Wolf": "The pack did what packs do. The lunge was declared; the lane was yours to leave.",
  "Crag Goat": "The charge lane was painted red. The mountain respects only those who read it.",
  "Cave Bat": "A small death, wings in the dark. Even the frail collect their toll.",
  "Stonefang": "Armour front, patience behind. The flank was there; the turn was not.",
  "Mist Wraith": "The dark kept its tenant. Lantern light is a country; you were abroad.",
  "Scree Lurker": "The mound breathed, and then it erupted. Scree keeps its promises.",
  "Shrine Acolyte": "The bolt travelled its declared line. Cover was a tile away, and a turn too far.",
  "Cairn Warden": "The ward held. Some guards must be broken before the fight behind them.",
  "Summit Beast": "The Beast keeps the summit. Bellows answer bellows; yours came too late.",
};

export const VICTORY_LINES = [
  "You come down changed, and so does the pass.",
  "The village smoke rises to meet you. The mountain lets go.",
  "Nine regions up, nine regions home. The call is answered.",
  "You set a stone on the trailhead cairn. The pass lets you go.",
  "Changed, the mountain says. So are you. That was the bargain.",
];

export const RETURN_LINES = [
  "The way back is not the way up. It never is.",
  "Behind you, the pass rearranges its furniture.",
  "Home is downhill and suddenly very far away.",
  "Every gate behind you opens onto a different mountain now.",
  "The compass still points home. The road has other ideas.",
];

export function arrivalLine(rng, biome) {
  const lines = REGION_ARRIVALS[biome] || REGION_ARRIVALS.pines;
  return lines[Math.floor(rng.next() * lines.length)];
}
