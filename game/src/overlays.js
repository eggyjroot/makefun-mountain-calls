// Overlays: title vista, help, the nine-region pass map, the changed-pass
// banner and the run outcome report.

import { VIEW, COLORS } from "./config.js";
import { REGION_DEFS } from "./regions.js";
import { questTitle, questObjective } from "./quest.js";
import { EPITAPHS, VICTORY_LINES } from "./flavor.js";
import { wrapText } from "./render.js";

function dim(r, alpha = 0.88) {
  const { ctx } = r;
  ctx.fillStyle = `rgba(5,8,14,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitle(r, state, best) {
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
    ctx.fillText(`Best: ${best.wins} summit${best.wins === 1 ? "" : "s"} · deepest region ${best.deepest}/9 · ${best.runs} runs`, 400, 552);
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
  ctx.font = "16px monospace";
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
    "",
    "High ground +2 · flank (behind facing) +2 · cover blocks bolts.",
    "Knock foes into chasms (+6 fall), slide them on ice, tumble scree.",
    "Finish the quest and the PASS CHANGES for the way home.",
    "Reach the Trailhead home (⌂) alive to win. Death ends the run.",
    "",
    "Press ? or ESC to return.",
  ];
  let y = 130;
  for (const line of lines) {
    ctx.fillText(line, 80, y);
    y += 26;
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

export function drawOutcome(r, state) {
  const { ctx } = r;
  dim(r, 0.95);
  const won = state.won;
  ctx.fillStyle = won ? COLORS.green : COLORS.red;
  ctx.font = "bold 42px monospace";
  ctx.fillText(won ? "THE CALL IS ANSWERED" : "THE MOUNTAIN KEEPS YOU", 300, 150);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "18px monospace";
  const line = won ? VICTORY_LINES[state.seed % VICTORY_LINES.length] : EPITAPHS[state.seed % EPITAPHS.length];
  ctx.fillText(line, 300, 196);
  ctx.font = "17px monospace";
  const rows = [
    `Seed ${state.seed} · ${questTitle(state.quest)}`,
    won ? "Outcome: quest complete, home reached alive." : `Outcome: died in Region ${state.regionIdx + 1} (${state.deathCause || "the pass"}).`,
    `Quest: ${state.quest.done ? "complete" : "unfinished"} · Turns: ${state.turn}`,
    `Regions visited: ${state.stats.regionsVisited}/9 · Foes felled: ${state.stats.kills}`,
    `Gear carried: ${[...state.player.gear].join(", ") || "none"}`,
    `Pass changes faced: ${[...state.changes].join(", ") || "none"}`,
    `HP at end: ${state.player.hp}/${state.player.maxHp}`,
  ];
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
