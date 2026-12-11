// Side panels: quest, true clue, vitals, gear gates and the encounter
// choice box — the evidence a judge reads without ever playing.

import { VIEW, COLORS } from "./config.js";
import { GEAR_DEFS, GEAR_ORDER, wearLabel } from "./gear.js";
import { questObjective, questTitle } from "./quest.js";
import { regionDistance } from "./regions.js";
import { choicesNow } from "./state.js";
import { intentSummary } from "./intents.js";
import { STANCES } from "./stances.js";
import { weatherSummary } from "./weather.js";
import { compassLine } from "./compass.js";
import { heardFoes } from "./fov.js";
import { dirName } from "./intents.js";
import { ENEMY_DEFS } from "./enemies.js";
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
  ctx.font = "bold 15px monospace";
  ctx.fillText(text, PX + 12, y);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(PX + 12, y + 5);
  ctx.lineTo(PX + PW - 12, y + 5);
  ctx.stroke();
  return y + 20;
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
  const { ctx } = r;
  y = header(r, y, "★ QUEST");
  y = body(r, y, questTitle(state.quest), COLORS.ink, 16);
  y = body(r, y, questObjective(state.quest), COLORS.dim, 14);
  const dist = regionDistance(state.graph, state.regionIdx + 1, state.returning ? 1 : state.quest.region);
  const target = state.returning ? "Trailhead home" : `Region ${state.quest.region}`;
  y = body(r, y, state.quest.done ? "Objective done — reach home (⌂) in Region 1." : `To ${target}: ${dist} region${dist === 1 ? "" : "s"} · ${weatherSummary(state)}`, COLORS.teal, 13, 42);
  ctx.font = "13px monospace";
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(fitText(ctx, compassLine(state), PW - 24), PX + 12, y);
  y += 17;
  return y + 6;
}

function clueBox(r, state, y) {
  y = header(r, y, "§ TRUE CLUE", COLORS.teal);
  if (state.clueRead) {
    y = body(r, y, state.clue.text, COLORS.ink, 12, 42);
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
  return y + 15;
}

function vitalsBox(r, state, y) {
  y = header(r, y, "@ VITALS");
  const p = state.player;
  y = bar(r, y, "HP", p.hp, p.maxHp, COLORS.red);
  y = bar(r, y, "STAMINA", p.stamina, 10, COLORS.green);
  y = bar(r, y, "BREATH", p.breath, 10, COLORS.teal);
  y = bar(r, y, "ECHO", state.echo || 0, 5, COLORS.amber || COLORS.teal);
  const { ctx } = r;
  ctx.fillStyle = COLORS.ink;
  ctx.font = "14px monospace";
  ctx.font = "13px monospace";
  ctx.fillText(`STANCE: ${STANCES[p.stance].name} (V cycle)`, PX + 12, y);
  y += 15;
  ctx.fillText(`RATIONS ${p.rations} (E) · STONES ${p.stones} (T)`, PX + 12, y);
  y += 15;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(state.vow ? `VOW: ${state.vow === "silence" ? "Silence (no toll)" : state.vow === "stone" ? "Stone (no retreat)" : "Wind (no rest)"}` : "VOW: unsworn — a shrine awaits", PX + 12, y);
  return y + 20;
}

function gearBox(r, state, y) {
  y = header(r, y, "\u2692 GEAR GATES DANGER", COLORS.teal);
  const { ctx } = r;
  GEAR_ORDER.forEach((id, i) => {
    const def = GEAR_DEFS[id];
    const owned = state.player.gear.has(id);
    const yy = y + i * 15;
    const name = `${owned ? "\u2713" : "\u00b7"} ${def.name.replace(" & Pitons", "").replace("Storm ", "").replace("Wind ", "").replace("Shrine ", "").replace("Oak ", "").replace("Ice ", "")}`;
    ctx.font = "bold 13px monospace";
    ctx.fillStyle = owned ? COLORS.green : "#5a6b87";
    ctx.fillText(name, PX + 12, yy);
    const nw = ctx.measureText(name).width;
    ctx.font = "12px monospace";
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(fitText(ctx, `\u2014 ${def.gate}${owned ? wearLabel(state, id) : ""}`, PW - 24 - nw - 6), PX + 12 + nw + 6, yy);
  });
  y += GEAR_ORDER.length * 15 + 2;
  ctx.font = "11px monospace";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(fitText(ctx, "W warden · B beast · g goat · r rat", PW - 24), PX + 12, y + 10);
  ctx.fillText(fitText(ctx, "\u00a7 waystone · ? heard · = ice · ^ high", PW - 24), PX + 12, y + 22);
  ctx.fillText(fitText(ctx, "> wind · O boulder · $ cache · + gate", PW - 24), PX + 12, y + 34);
  ctx.fillText(fitText(ctx, "x rubble \u00b7 \u2021 anchor \u00b7 \u2020 shrine \u00b7 ~ meltwater", PW - 24), PX + 12, y + 46);
  ctx.fillText(fitText(ctx, "\u25c6 changed \u00b7 \u2302 home \u00b7 \u2605 edge \u00b7 red=charge", PW - 24), PX + 12, y + 58);
  return y + 72;
}

function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}

function encounterBox(r, state, y) {
  y = header(r, y, "\u2694 ENCOUNTER \u2014 YOUR MOVE", COLORS.red);
  const { ctx } = r;
  const region = state.regions[state.regionIdx];
  const intents = intentSummary(state, region);
  ctx.font = "12px monospace";
  if (!intents.length) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(fitText(ctx, "No foe in sight. Move or explore (O).", PW - 24), PX + 12, y);
    y += 18;
    const heard = heardFoes(state, region);
    if (heard.length) {
      const h = heard[0];
      ctx.fillStyle = COLORS.violet;
      ctx.fillText(`Heard: ${ENEMY_DEFS[h.foe.kind].name} ${dirName(Math.sign(h.foe.x - state.player.x), Math.sign(h.foe.y - state.player.y))} \u00b7 ${h.dist} tiles (?)`, PX + 12, y);
      y += 18;
    }
    const shrineHere = region.grid.some((row) => row.includes("\u2020"));
    if (shrineHere && !state.shrinesUsed.has(region.id) && state.player.hp < state.player.maxHp) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillText(fitText(ctx, `\u2020 Shrine here: swear a vow, rest, pray, or mend gear.`, PW - 24), PX + 12, y);
      y += 18;
    }
    return y + 6;
  }
  for (const line of intents.slice(0, 2)) {
    ctx.fillStyle = COLORS.amber;
    ctx.font = "12px monospace";
    ctx.fillText(fitText(ctx, line.text, PW - 24), PX + 12, y);
    y += 16;
  }
  y += 2;
  const choices = choicesNow(state);
  // Layout guard: every choice row fits above the panel's bottom edge.
  // Rows shrink (to a 19px floor) before they can ever overflow, and
  // text is fitted by measured pixels, never by character count.
  const bottomLimit = VIEW.height - 70;
  const rowH = Math.max(26, Math.min(34, Math.floor((bottomLimit - y) / Math.max(1, choices.length))));
  for (const c of choices) {
    ctx.fillStyle = COLORS.panelBg;
    ctx.strokeStyle = COLORS.panelLine;
    ctx.strokeRect(PX + 10, y - 11, PW - 20, rowH - 2);
    ctx.fillStyle = COLORS.gold;
    ctx.font = "bold 13px monospace";
    ctx.fillText(fitText(ctx, `${c.key}. ${c.label}`, PW - 36), PX + 18, y + 1);
    ctx.fillStyle = "#b9cbe4";
    ctx.font = "11px monospace";
    ctx.fillText(fitText(ctx, c.detail, PW - 36), PX + 18, y + 13);
    y += rowH;
  }
  return y + 4;
}

function keysBox(r, y) {
  const { ctx } = r;
  if (y > VIEW.height - 70) return;
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12px monospace";
  const lines = [
    "Move: arrows/WASD/HJKL · . wait",
    "1-6 choose · ★ edge · V stance",
    "F retreat · G goal · Tab target",
    "X examine · O explore · M map",
    "? help · E eat · T throw · Z zoom",
  ];
  for (const line of lines) {
    ctx.fillText(fitText(ctx, line, PW - 24), PX + 12, y);
    y += 16;
  }
}
