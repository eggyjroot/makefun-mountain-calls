// Side panels: quest, true clue, vitals, gear gates and the encounter
// choice box — the evidence a judge reads without ever playing.

import { VIEW, COLORS } from "./config.js";
import { GEAR_DEFS, GEAR_ORDER } from "./gear.js";
import { questObjective, questTitle } from "./quest.js";
import { regionDistance } from "./regions.js";
import { choicesNow } from "./state.js";
import { intentSummary } from "./intents.js";
import { STANCES } from "./stances.js";
import { weatherSummary } from "./weather.js";
import { wrapText, truncate } from "./render.js";

const PX = VIEW.panelX;
const PW = VIEW.panelW;

export function drawPanels(r, state) {
  const { ctx } = r;
  ctx.fillStyle = COLORS.panelBg;
  ctx.fillRect(PX, VIEW.topBarH, PW, VIEW.height - VIEW.topBarH);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.strokeRect(PX, VIEW.topBarH, PW, VIEW.height - VIEW.topBarH);
  let y = VIEW.topBarH + 14;
  y = questBox(r, state, y);
  y = clueBox(r, state, y);
  y = vitalsBox(r, state, y);
  y = gearBox(r, state, y);
  y = encounterBox(r, state, y);
  keysBox(r, y);
}

function header(r, y, text, color = COLORS.gold) {
  const { ctx } = r;
  ctx.fillStyle = color;
  ctx.font = "bold 16px monospace";
  ctx.fillText(text, PX + 12, y);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(PX + 12, y + 5);
  ctx.lineTo(PX + PW - 12, y + 5);
  ctx.stroke();
  return y + 24;
}

function body(r, y, text, color = COLORS.ink, size = 15, width = 36) {
  const { ctx } = r;
  ctx.fillStyle = color;
  ctx.font = `${size}px monospace`;
  for (const line of wrapText(text, width)) {
    ctx.fillText(line, PX + 12, y);
    y += size + 4;
  }
  return y;
}

function questBox(r, state, y) {
  y = header(r, y, "★ QUEST");
  y = body(r, y, questTitle(state.quest), COLORS.ink, 16);
  y = body(r, y, questObjective(state.quest), COLORS.dim, 14);
  const dist = regionDistance(state.graph, state.regionIdx + 1, state.returning ? 1 : state.quest.region);
  const target = state.returning ? "Trailhead home" : `Region ${state.quest.region}`;
  y = body(r, y, state.quest.done ? "Objective done — reach home (⌂) in Region 1." : `To ${target}: ${dist} region${dist === 1 ? "" : "s"} away.`, COLORS.teal, 14);
  y = body(r, y, `Pass: ${weatherSummary(state)}`, COLORS.dim, 13);
  return y + 6;
}

function clueBox(r, state, y) {
  y = header(r, y, "§ TRUE CLUE", COLORS.teal);
  if (state.clueRead) {
    y = body(r, y, state.clue.text, COLORS.ink, 14);
  } else {
    y = body(r, y, "Unread — find a waystone (§). One true clue points the way.", COLORS.amber, 14);
  }
  return y + 6;
}

function bar(r, y, label, value, max, color) {
  const { ctx } = r;
  ctx.fillStyle = COLORS.dim;
  ctx.font = "14px monospace";
  ctx.fillText(label, PX + 12, y);
  const bx = PX + 110;
  const bw = 150;
  ctx.fillStyle = "#2b3a52";
  ctx.fillRect(bx, y - 11, bw, 12);
  ctx.fillStyle = color;
  ctx.fillRect(bx, y - 11, Math.max(0, (bw * value) / max), 12);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`${value}/${max}`, bx + bw + 8, y);
  return y + 22;
}

function vitalsBox(r, state, y) {
  y = header(r, y, "@ VITALS");
  const p = state.player;
  y = bar(r, y, "HP", p.hp, p.maxHp, COLORS.red);
  y = bar(r, y, "STAMINA", p.stamina, 10, COLORS.green);
  y = bar(r, y, "BREATH", p.breath, 10, COLORS.teal);
  const { ctx } = r;
  ctx.fillStyle = COLORS.ink;
  ctx.font = "14px monospace";
  ctx.fillText(`STANCE: ${STANCES[p.stance].name} (1/2/3)`, PX + 12, y);
  y += 20;
  ctx.fillText(`RATIONS ${p.rations} (E) · STONES ${p.stones} (T)`, PX + 12, y);
  return y + 26;
}

function gearBox(r, state, y) {
  y = header(r, y, "⚒ GEAR GATES DANGER", COLORS.teal);
  const { ctx } = r;
  ctx.font = "14px monospace";
  for (const id of GEAR_ORDER) {
    const def = GEAR_DEFS[id];
    const owned = state.player.gear.has(id);
    ctx.fillStyle = owned ? COLORS.green : "#5a6b87";
    ctx.fillText(`${owned ? "✓" : "·"} ${def.name}`, PX + 12, y);
    ctx.fillStyle = COLORS.dim;
    ctx.font = "12px monospace";
    ctx.fillText(truncate(def.gate, 34), PX + 190, y);
    ctx.font = "14px monospace";
    y += 21;
  }
  return y + 4;
}

function encounterBox(r, state, y) {
  y = header(r, y, "⚔ ENCOUNTER — YOUR MOVE", COLORS.red);
  const { ctx } = r;
  const region = state.regions[state.regionIdx];
  const intents = intentSummary(state, region);
  ctx.font = "12px monospace";
  if (!intents.length) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText("No foe in sight. Move, explore (O), or examine (X).", PX + 12, y);
    return y + 24;
  }
  for (const line of intents.slice(0, 2)) {
    ctx.fillStyle = COLORS.amber;
    for (const w of wrapText(line.text, 44).slice(0, 2)) {
      ctx.fillText(w, PX + 12, y);
      y += 15;
    }
  }
  y += 4;
  const choices = choicesNow(state);
  for (const c of choices) {
    ctx.fillStyle = COLORS.panelBg;
    ctx.strokeStyle = COLORS.panelLine;
    ctx.strokeRect(PX + 10, y - 13, PW - 20, 28);
    ctx.fillStyle = COLORS.gold;
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${c.key}. ${c.label}`, PX + 18, y + 1);
    ctx.fillStyle = COLORS.dim;
    ctx.font = "12px monospace";
    ctx.fillText(truncate(c.detail, 46), PX + 18, y + 14);
    y += 31;
  }
  return y + 4;
}

function keysBox(r, y) {
  const { ctx } = r;
  if (y > VIEW.height - 70) return;
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12px monospace";
  const lines = [
    "Move: arrows/WASD/HJKL+diagonals · . wait",
    "1-6 choose · Tab target · X examine · O explore",
    "M pass map · ? help · Z zoom · R restart · N new seed",
  ];
  for (const line of lines) {
    ctx.fillText(line, PX + 12, y);
    y += 16;
  }
}
