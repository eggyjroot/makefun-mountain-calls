// Examine mode: point at any foe or tile to read its declared future —
// intent, threatened tiles, strike preview and terrain tactics.

import { ENEMY_DEFS } from "./enemies.js";
import { terrainTacticalNote } from "./tiles.js";
import { strikePreview, foeAt } from "./combat.js";
import { VIEW, COLORS } from "./config.js";
import { wrapText } from "./render.js";

export function examineText(state, region, x, y) {
  const foe = foeAt(region, x, y);
  const glyph = region.grid[y] && region.grid[y][x];
  const lines = [];
  if (foe) {
    const def = ENEMY_DEFS[foe.kind];
    lines.push(`${def.name} — HP ${foe.hp}/${foe.maxHp}${def.armour ? ` · armour ${def.armour} (front)` : ""}`);
    lines.push(def.habit);
    if (foe.intent) lines.push(`Declared: ${foe.intent.label}`);
    const prev = strikePreview(state, region, foe);
    lines.push(`Your strike: ${prev.lo}–${prev.hi} dmg${prev.notes.length ? " (" + prev.notes.join(", ") + ")" : ""}`);
    lines.push(`Standing on: ${terrainTacticalNote(glyph)}`);
  } else if (glyph) {
    lines.push(terrainTacticalNote(glyph));
    const threatened = region.foes.some((f) => f.alive && f.intent && f.intent.tiles.some(([tx, ty]) => tx === x && ty === y));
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
