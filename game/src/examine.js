// Examine mode: point at any foe or tile to read its declared future —
// intent, threatened tiles, strike preview and terrain tactics.

import { ENEMY_DEFS } from "./enemies.js";
import { terrainTacticalNote } from "./tiles.js";
import { strikePreview, foeAt } from "./combat.js";
import { wardedBy } from "./intents.js";
import { VIEW, COLORS } from "./config.js";
import { wrapText } from "./render.js";

export function examineText(state, region, x, y) {
  const foe = foeAt(region, x, y);
  const glyph = region.grid[y] && region.grid[y][x];
  const lines = [];
  if (foe) {
    const def = ENEMY_DEFS[foe.kind];
    lines.push(`${def.name} — HP ${foe.hp}/${foe.maxHp}${def.armoured ? " · armoured front (flank or axe)" : ""}${def.warden ? " · wards neighbours" : ""}${def.boss ? " · phase 2 bellows at half HP" : ""}`);
    if (wardedBy(region, foe)) lines.push("Warded by the Cairn Warden: strikes -2 until the ward breaks.");
    lines.push(def.habit);
    if (foe.intent) lines.push(`Declared: ${foe.intent.label}`);
    const prev = strikePreview(state, region, foe);
    lines.push(`Your strike: ${prev.lo}–${prev.hi} dmg${prev.notes.length ? " (" + prev.notes.join(", ") + ")" : ""}`);
    lines.push(`Standing on: ${terrainTacticalNote(glyph)}`);
  } else if (glyph) {
    lines.push(terrainTacticalNote(glyph));
    if (glyph === "†") lines.push(state.shrinesUsed.has(region.id) ? "Shrine spent for this region." : "Shrine: step on it, then choose — Rest (heal + breath) or Pray (+1 strike damage in this region). Once per region.");
    const threatened = region.foes.some((f) => f.alive && f.intent && (f.intent.tiles || []).some((t) => t.x === x && t.y === y));
    if (threatened) lines.push("⚠ A declared foe act threatens this tile.");
  }
  return lines;
}

export function drawExamine(r, state, cursor) {
  const { ctx } = r;
  const region = state.regions[state.regionIdx];
  const lines = examineText(state, region, cursor.x, cursor.y);
  if (!lines.length) return;
  ctx.fillStyle = "rgba(10,14,22,0.95)";
  ctx.fillRect(60, 560, 560, 30 + lines.length * 20);
  ctx.strokeStyle = COLORS.teal;
  ctx.strokeRect(60, 560, 560, 30 + lines.length * 20);
  ctx.fillStyle = COLORS.teal;
  ctx.font = "bold 15px monospace";
  ctx.fillText(`EXAMINE (${cursor.x},${cursor.y}) — move cursor, X/ESC exit`, 76, 584);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "14px monospace";
  let y = 610;
  for (const line of lines) {
    for (const w of wrapText(line, 62)) {
      ctx.fillText(w, 76, y);
      y += 19;
    }
  }
}
