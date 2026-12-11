// Overlays: title vista, help, the nine-region pass map, the changed-pass
// banner and the run outcome report.

import { VIEW, COLORS } from "./config.js";
import { REGION_DEFS } from "./regions.js";
import { questTitle, questObjective } from "./quest.js";
import { EPITAPHS, VICTORY_LINES, DEATH_BY_CAUSE } from "./flavor.js";
import { wrapText } from "./render.js";
import { KEEPSAKE_ORDER, KEEPSAKES, unlockedKeepsakes } from "./keepsakes.js";
import { marksOf } from "./save.js";

function dim(r, alpha = 0.88) {
  const { ctx } = r;
  ctx.fillStyle = `rgba(5,8,14,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitle(r, state, best, keepsake = null) {
  const { ctx } = r;
  dim(r, 0.96);
  drawVista(r);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 54px monospace";
  ctx.fillText("SUMMITFALL", 380, 300);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "19px monospace";
  ctx.fillText("An ASCII roguelike of the nine-region pass", 385, 338);
  ctx.font = "16px monospace";
  ctx.fillStyle = COLORS.teal;
  ctx.fillText(`Seed ${state.seed} — ${questTitle(state.quest)}`, 300, 392);
  ctx.fillStyle = COLORS.dim;
  let y = 424;
  for (const line of wrapText(questObjective(state.quest), 62)) {
    ctx.fillText(line, 300, y);
    y += 22;
  }
  ctx.fillStyle = COLORS.ink;
  ctx.font = "17px monospace";
  ctx.fillText("ENTER climb · N new seed · ? help", 430, 510);
  if (best) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = "15px monospace";
    ctx.fillText(`Best: ${best.wins} summit${best.wins === 1 ? "" : "s"} · deepest region ${best.deepest}/9 · ${best.runs} runs · ${marksOf(best)} Cairn Marks`, 330, 552);
  }
  const unlocked = unlockedKeepsakes(best);
  ctx.font = "15px monospace";
  ctx.fillStyle = COLORS.teal;
  ctx.fillText("KEEPSAKE — carry one into the climb (keys 1-4):", 330, 592);
  let ky = 620;
  for (const id of KEEPSAKE_ORDER) {
    const def = KEEPSAKES[id];
    const open = unlocked.includes(id);
    ctx.fillStyle = keepsake === id ? COLORS.gold : open ? COLORS.ink : "#5a6b87";
    ctx.fillText(`${def.key}. ${def.name} — ${open ? def.text : `locked: ${def.unlockText}`}${keepsake === id ? "  [carried]" : ""}`, 330, ky);
    ky += 24;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = "13px monospace";
  ctx.fillText("ASCII art original to this game; no third-party pack used. Built with plain Canvas.", 300, 740);
}

function drawVista(r) {
  const { ctx } = r;
  ctx.font = "20px monospace";
  const rows = [
    "        /\\            /\\  /\\",
    "       /  \\    /\\    /  \\/  \\      /\\",
    "      / /\\ \\  /  \\  / /\\    \\    /  \\",
    "     / /  \\ \\/ /\\ \\/ /  \\    \\  / /\\ \\",
    "    / /    \\  /  \\  /    \\    \\/ /  \\ \\",
    "   /_/______\\/__/\\_\\/_/____\\____\\/_/____\\_\\",
  ];
  rows.forEach((row, i) => {
    ctx.fillStyle = i < 2 ? "#9fe8ff" : "#7d9cc4";
    ctx.fillText(row, 330, 120 + i * 24);
  });
  ctx.fillStyle = COLORS.gold;
  ctx.fillText("@", 640, 288);
}

export function drawHelp(r) {
  const { ctx } = r;
  dim(r, 0.94);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 30px monospace";
  ctx.fillText("HOW TO CLIMB", 80, 80);
  ctx.font = "15px monospace";
  ctx.fillStyle = COLORS.ink;
  const lines = [
    "You are @. Nine seeded regions climb to the Summit Gate.",
    "Each seed hides ONE quest. A waystone (§) holds one TRUE clue.",
    "Gear found in caches (▣) gates the dangers ahead — and fights back.",
    "Foes DECLARE their next act: shaded tiles + arrows show the future.",
    "Shove a foe and its declared blow lands where it now stands.",
    "",
    "Move: arrows / WASD / HJKL + diagonals (Y U B N) · . wait",
    "1-6 encounter choices · stance keys also 1/2/3 when no foe near",
    "Tab target · X examine foe/tile · O auto-explore · M pass map",
    "E eat ration · T throw stone · Z zoom · R restart · N new seed",
    "V cycle stance · F retreat step · G walk to the compass goal",
    "On ice with the axe, Cut Steps turns the tile into safe",
    "ground — terrain you edit stays edited.",
    "Echo: loud verbs (toll, flash, crashes) raise it 0-5. At 3+",
    "patrol wolves answer; at 5 the Beast bellows sooner. Quiet",
    "turns and shrine rest let it fade. Gear wears with use (two",
    "stages, previews show it) — mend it at a shrine.",
    "At your first shrine, swear a Vow for the whole run:",
    "Silence (snare +1, slips free, never toll), Stone (shove",
    "+1 tile, never retreat), or Wind (breath safe, never rest).",
    "Shrines (†): step on one, then Rest (heal) or Pray (+1 damage",
    "in this region) — once per region. The compass (➤) always",
    "names the way and the honest step count. Unseen foes are heard (?)",
    "A Cairn Warden wards foes beside it; the wounded Beast bellows",
    "wolves — Toll, shove or stagger silences the wind-up.",
    "Keepsakes (title screen) carry past climbs into the next one.",
    "",
    "High ground +2 · flank (behind facing) +2 · cover blocks bolts.",
    "Knock foes into chasms (+6 fall), slide them on ice, tumble scree.",
    "Finish the quest and the PASS CHANGES for the way home.",
    "Reach the Trailhead home (⌂) alive to win. Death ends the run.",
    "",
    "LEGEND — W warden · B beast · g goat · r rat · w wolf · § waystone",
    "? heard foe · = ice · ^ high ground · > wind · O boulder · $ cache",
    "+ gate · x rubble · ‡ rope anchor · † shrine · ~ meltwater",
    "◆ changed tile · ⌂ home · ★ tactical edge · red tiles = charge lane",
    "During an encounter the side panel shows a one-line legend naming",
    "only what is on screen; this screen always holds the full legend.",
    "",
    "Press ? or ESC to return.",
  ];
  let y = 118;
  for (const line of lines) {
    ctx.fillText(line, 80, y);
    y += 16;
  }
}

export function drawPassMap(r, state) {
  const { ctx } = r;
  dim(r, 0.95);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 30px monospace";
  ctx.fillText("THE PASS — NINE REGIONS", 80, 80);
  const pos = (id) => ({ x: 140 + (id - 1) * 118, y: 300 - Math.abs(id - 5) * 28 });
  ctx.lineWidth = 2;
  for (const e of state.graph.edges) {
    const pa = pos(e.from);
    const pb = pos(e.to);
    ctx.strokeStyle = e.shortcut ? COLORS.gold : COLORS.teal;
    ctx.setLineDash(e.shortcut ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const def of REGION_DEFS) {
    const p = pos(def.id);
    const reg = state.regions[def.id - 1];
    const here = state.regionIdx + 1 === def.id;
    ctx.fillStyle = here ? COLORS.gold : reg.visited ? COLORS.teal : "#2b3a52";
    ctx.fillRect(p.x - 26, p.y - 20, 52, 40);
    ctx.fillStyle = "#0b0f16";
    ctx.font = "bold 16px monospace";
    ctx.fillText(String(def.id), p.x - 5, p.y + 2);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "13px monospace";
    const shortNames = ["Trailhead", "Scree", "Icefall", "Lantern", "Chasm", "Wind", "Shrine", "Den", "Summit"];
    ctx.fillText(shortNames[def.id - 1], p.x - 26, p.y + 42);
    if (state.quest.region === def.id) {
      ctx.fillStyle = COLORS.red;
      ctx.fillText("★ QUEST", p.x - 26, p.y - 30);
    }
    if (here) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("@ YOU", p.x - 26, p.y + 58);
    }
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = "15px monospace";
  ctx.fillText("Gold = you · teal = visited · ★ = quest region · shortcut edge = gear-locked", 80, 560);
  ctx.fillText("M or ESC to return.", 80, 590);
}

export function drawBanner(r, state) {
  if (!state.banner || state.banner.t > 40) return;
  const { ctx } = r;
  ctx.fillStyle = "rgba(20,8,8,0.92)";
  ctx.fillRect(180, 120, 570, 60 + state.banner.lines.length * 24);
  ctx.strokeStyle = COLORS.red;
  ctx.strokeRect(180, 120, 570, 60 + state.banner.lines.length * 24);
  ctx.fillStyle = COLORS.red;
  ctx.font = "bold 24px monospace";
  ctx.fillText("⚠ THE PASS HAS CHANGED", 210, 158);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "15px monospace";
  state.banner.lines.forEach((line, i) => {
    ctx.fillText(line, 210, 188 + i * 24);
  });
}

export function drawOutcome(r, state, best = null) {
  const { ctx } = r;
  dim(r, 0.97);
  ctx.fillStyle = "rgba(10,14,24,0.94)";
  ctx.fillRect(230, 105, 820, 575);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.strokeRect(230, 105, 820, 575);
  const won = state.won;
  ctx.fillStyle = won ? COLORS.green : COLORS.red;
  ctx.font = "bold 42px monospace";
  ctx.fillText(won ? "THE CALL IS ANSWERED" : "THE MOUNTAIN KEEPS YOU", 300, 150);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "18px monospace";
  const line = won ? VICTORY_LINES[state.seed % VICTORY_LINES.length] : (DEATH_BY_CAUSE[state.deathCause] || EPITAPHS[state.seed % EPITAPHS.length]);
  wrapText(line, 62).slice(0, 2).forEach((part, i) => ctx.fillText(part, 300, 196 + i * 24));
  ctx.font = "17px monospace";
  const rows = [
    `Seed ${state.seed} · ${questTitle(state.quest)}`,
    won ? "Outcome: quest complete, home reached alive." : state.quest.done ? `Outcome: quest complete, died in Region ${state.regionIdx + 1} (${state.deathCause || "the pass"}) on the way home.` : `Outcome: died in Region ${state.regionIdx + 1} (${state.deathCause || "the pass"}).`,
    `Quest: ${state.quest.done ? "complete" : "unfinished"} · Turns: ${state.turn}`,
    `Regions visited: ${state.stats.regionsVisited}/9 · Foes felled: ${state.stats.kills}`,
    `Gear carried: ${[...state.player.gear].join(", ") || "none"}`,
    `Pass changes faced: ${[...state.changes].join(", ") || "none"}`,
    `HP at end: ${state.player.hp}/${state.player.maxHp}`,
    `Keepsake carried: ${state.keepsake ? KEEPSAKES[state.keepsake].name : "none"}`,
    best ? `Cairn Marks: ${marksOf(best)}${best.newUnlocks && best.newUnlocks.length ? ` · NEW keepsake unlocked: ${best.newUnlocks.map((id) => KEEPSAKES[id].name).join(", ")}` : ""}` : "",
  ].filter(Boolean);
  let y = 260;
  for (const row of rows) {
    for (const line of wrapText(row, 58)) {
      ctx.fillText(line, 300, y);
      y += 26;
    }
    y += 6;
  }
  ctx.fillStyle = COLORS.gold;
  ctx.font = "18px monospace";
  ctx.fillText("R climb this seed again · N new seed", 420, y + 40);
}
