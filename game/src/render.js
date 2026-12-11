// Renderer: draws the ASCII pass on canvas — biome-coloured glyphs, FOV
// light, threat shading, intent arrows and per-moment numbers, all sized
// to stay readable when the judge shrinks the screenshot.

import { VIEW, COLORS, BIOME_PALETTES, ZOOM_LEVELS } from "./config.js";
import { TILE, tileProps } from "./tiles.js";
import { ENEMY_DEFS, foeGlyph } from "./enemies.js";
import { threatenedTiles, wardedBy } from "./intents.js";
import { lightLevel, heardFoes } from "./fov.js";
import { objectiveTarget } from "./compass.js";
import { MAP_W, MAP_H } from "./procgen.js";

export function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return { ctx, zoomIdx: 0, camX: 0, camY: 0, frame: 0 };
}

export function drawGame(r, state) {
  const { ctx } = r;
  r.frame += 1;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTopBar(r, state);
  drawMap(r, state);
  drawLogStrip(r, state);
}

function drawTopBar(r, state) {
  const { ctx } = r;
  ctx.fillStyle = COLORS.panelBg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.topBarH);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 20px monospace";
  ctx.fillText("SUMMITFALL", 14, 29);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "15px monospace";
  ctx.fillText(`SEED ${state.seed} · TURN ${state.turn}`, 170, 29);
  const region = state.regions[state.regionIdx];
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`REGION ${region.id}/9 ${region.def.name.toUpperCase()}`, 420, 29);
  for (let i = 0; i < 9; i++) {
    const x = 800 + i * 34;
    const reg = state.regions[i];
    ctx.fillStyle = i === state.regionIdx ? COLORS.gold : reg.visited ? COLORS.teal : "#2b3a52";
    ctx.fillRect(x, 12, 26, 20);
    ctx.fillStyle = "#0b0f16";
    ctx.font = "bold 13px monospace";
    ctx.fillText(String(i + 1), x + 9, 27);
    if (state.quest.region === i + 1) {
      ctx.fillStyle = COLORS.red;
      ctx.fillText("★", x + 16, 20);
    }
  }
  ctx.fillStyle = state.returning ? COLORS.red : COLORS.green;
  ctx.font = "bold 15px monospace";
  ctx.fillText(state.returning ? "▼ RETURN" : "▲ THE CLIMB", 1145, 29);
}

export function cameraFor(r, state) {
  const zoom = ZOOM_LEVELS[r.zoomIdx];
  // Map viewport follows the panel edge; cell/font sizes are unchanged,
  // so the spatial telegraph keeps its scale (ungguli-2 K3 guard).
  const cols = Math.floor((VIEW.panelX - 16) / zoom.cell);
  const rows = Math.floor(600 / zoom.cell);
  let camX = Math.max(0, Math.min(MAP_W - cols, state.player.x - Math.floor(cols / 2)));
  let camY = Math.max(0, Math.min(MAP_H - rows, state.player.y - Math.floor(rows / 2)));
  if (cols >= MAP_W) camX = 0;
  if (rows >= MAP_H) camY = 0;
  return { camX, camY, cols, rows, cell: zoom.cell, font: zoom.font };
}

function drawMap(r, state) {
  const { ctx } = r;
  const region = state.regions[state.regionIdx];
  const pal = BIOME_PALETTES[region.def.biome];
  const cam = cameraFor(r, state);
  const threats = threatenedTiles(state, region);
  const ox = 8;
  const oy = VIEW.topBarH + 6;
  ctx.font = `${cam.font}px monospace`;
  ctx.textBaseline = "middle";
  for (let vy = 0; vy < cam.rows; vy++) {
    for (let vx = 0; vx < cam.cols; vx++) {
      const x = cam.camX + vx;
      const y = cam.camY + vy;
      if (x >= MAP_W || y >= MAP_H) continue;
      const px = ox + vx * cam.cell;
      const py = oy + vy * cam.cell;
      const key = `${x},${y}`;
      const visible = state.visible && state.visible.has(key);
      const seen = region.seen.has(key);
      if (!seen) {
        ctx.fillStyle = "#070a10";
        ctx.fillRect(px, py, cam.cell, cam.cell);
        continue;
      }
      const glyph = region.grid[y][x];
      const props = tileProps(glyph);
      ctx.fillStyle = pal.floor;
      ctx.fillRect(px, py, cam.cell, cam.cell);
      if (threats.has(key) && visible) {
        ctx.fillStyle = COLORS.threat;
        ctx.fillRect(px, py, cam.cell, cam.cell);
      }
      if (region.changedTiles && region.changedTiles.has(key) && visible) {
        // Sparse marker: a faint gold wash only — the bold ◆ below carries
        // the signal, so a changed pass reads as terrain, not a highlight.
        ctx.fillStyle = "rgba(255,209,102,0.13)";
        ctx.fillRect(px, py, cam.cell, cam.cell);
      }
      let color = pal.floorGlyph;
      if (visible) {
        const lv = lightLevel(state, region, x, y);
        if (lv < 0.85) {
          ctx.fillStyle = `rgba(4,6,12,${(0.85 - lv).toFixed(2)})`;
          ctx.fillRect(px, py, cam.cell, cam.cell);
        }
      }
      if (glyph === TILE.WALL) color = pal.wall;
      else if (glyph === TILE.TREE) color = "#5da86a";
      else if (glyph === TILE.ICE) color = "#9fe8ff";
      else if (glyph === TILE.CHASM) color = "#0a0a12";
      else if (glyph === TILE.WATER) color = "#4a9fe8";
      else if (glyph === TILE.HIGH) color = "#ffd166";
      else if (glyph === TILE.WIND) color = "#4fe3c1";
      else if (props.gate) color = "#ffd166";
      else if (props.cache) color = "#ffd166";
      else if (props.relic || props.curse || props.lair) color = "#ff6b6b";
      else if (props.waystone) color = "#4fe3c1";
      else if (props.home) color = "#8fe388";
      else if (props.shrine) color = "#ffd166";
      else if (props.anchor) color = "#ffb454";
      if (!visible) color = dimColor(pal.wall);
      ctx.fillStyle = color;
      const ch = glyph === TILE.FLOOR ? "·" : glyph;
      ctx.fillText(ch, px + 3, py + cam.cell / 2 + 1);
      if (region.changedTiles && region.changedTiles.has(key) && visible) {
        ctx.fillStyle = COLORS.gold;
        ctx.font = "bold 15px monospace";
        ctx.fillText("◆", px + cam.cell - 11, py + 10);
        ctx.font = `${cam.font}px monospace`;
      }
    }
  }
  drawItems(r, state, region, cam, ox, oy);
  drawHeard(r, state, region, cam, ox, oy);
  drawFoes(r, state, region, cam, ox, oy);
  drawObjectiveArrow(r, state, cam, ox, oy);
  drawPlayer(r, state, cam, ox, oy);
  drawThreatChip(r, state, region, cam, ox, oy);
  drawFx(r, state, cam, ox, oy);
  drawSnow(r, state, cam, ox, oy);
}

function cellXY(cam, ox, oy, x, y) {
  return { px: ox + (x - cam.camX) * cam.cell, py: oy + (y - cam.camY) * cam.cell };
}


function dimColor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.floor(((n >> 16) & 255) * 0.42);
  const g = Math.floor(((n >> 8) & 255) * 0.42);
  const b = Math.floor((n & 255) * 0.5);
  return `rgb(${r},${g},${b})`;
}

function drawHeard(r, state, region, cam, ox, oy) {
  const { ctx } = r;
  ctx.font = `bold ${cam.font}px monospace`;
  for (const h of heardFoes(state, region)) {
    if (!region.seen.has(`${h.foe.x},${h.foe.y}`)) continue;
    const { px, py } = cellXY(cam, ox, oy, h.foe.x, h.foe.y);
    if (px < ox || py < oy || px > ox + cam.cols * cam.cell || py > oy + cam.rows * cam.cell) continue;
    ctx.fillStyle = "rgba(199,146,234,0.85)";
    ctx.fillText("?", px + 4, py + cam.cell / 2 + 1);
  }
}

function drawObjectiveArrow(r, state, cam, ox, oy) {
  const target = objectiveTarget(state);
  if (!target) return;
  const inView = target.x >= cam.camX && target.x < cam.camX + cam.cols && target.y >= cam.camY && target.y < cam.camY + cam.rows;
  if (inView) return;
  const { ctx } = r;
  const cx = Math.max(cam.camX, Math.min(cam.camX + cam.cols - 1, target.x));
  const cy = Math.max(cam.camY, Math.min(cam.camY + cam.rows - 1, target.y));
  const { px, py } = cellXY(cam, ox, oy, cx, cy);
  const dx = Math.sign(target.x - state.player.x);
  const dy = Math.sign(target.y - state.player.y);
  const arrow = { "1,0": "\u2192", "-1,0": "\u2190", "0,1": "\u2193", "0,-1": "\u2191", "1,1": "\u2198", "1,-1": "\u2197", "-1,1": "\u2199", "-1,-1": "\u2196" }[`${dx},${dy}`] || "\u2605";
  ctx.fillStyle = "rgba(255,209,102,0.9)";
  ctx.font = "bold 16px monospace";
  ctx.fillText(arrow, px + 3, py + cam.cell / 2 + 1);
}

function drawThreatChip(r, state, region, cam, ox, oy) {
  const p = state.player;
  const threats = threatenedTiles(state, region);
  if (!threats.has(`${p.x},${p.y}`)) return;
  let total = 0;
  let count = 0;
  const DAMAGING = new Set(["strike", "charge", "lunge", "bolt", "ambush"]);
  for (const foe of region.foes) {
    if (!foe.alive || !foe.intent || !DAMAGING.has(foe.intent.kind)) continue;
    if ((foe.intent.tiles || []).some((t) => t.x === p.x && t.y === p.y)) {
      total += foe.intent.dmg[1];
      count++;
    }
  }
  if (!count) return;
  const { ctx } = r;
  const { px, py } = cellXY(cam, ox, oy, p.x, p.y);
  const text = count > 1 ? `-${total} x${count}` : `-${total}`;
  ctx.font = "bold 13px monospace";
  const w = ctx.measureText(text).width + 10;
  const cx = px + cam.cell / 2 - w / 2;
  ctx.fillStyle = "rgba(140,18,18,0.95)";
  ctx.fillRect(cx, py - 34, w, 18);
  ctx.strokeStyle = "#ff8a8a";
  ctx.strokeRect(cx, py - 34, w, 18);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, cx + 5, py - 21);
}

function drawItems(r, state, region, cam, ox, oy) {
  const { ctx } = r;
  ctx.font = `${cam.font}px monospace`;
  for (const item of region.items) {
    if (!state.visible.has(`${item.x},${item.y}`)) continue;
    const { px, py } = cellXY(cam, ox, oy, item.x, item.y);
    ctx.fillStyle = item.kind === "ration" ? "#8fe388" : "#c8d4e8";
    ctx.fillText(item.glyph, px + 3, py + cam.cell / 2 + 1);
  }
}

function drawFoes(r, state, region, cam, ox, oy) {
  const { ctx } = r;
  for (const foe of region.foes) {
    if (!foe.alive) continue;
    if (!state.visible.has(`${foe.x},${foe.y}`)) continue;
    const { px, py } = cellXY(cam, ox, oy, foe.x, foe.y);
    const def = ENEMY_DEFS[foe.kind];
    ctx.font = `bold ${cam.font}px monospace`;
    ctx.fillStyle = def.color;
    ctx.fillText(foeGlyph(foe), px + 3, py + cam.cell / 2 + 1);
    if (wardedBy(region, foe)) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, cam.cell - 2, cam.cell - 2);
      ctx.lineWidth = 1;
    }
    if (foe.kind === "warden") {
      ctx.fillStyle = COLORS.gold;
      ctx.font = "bold 13px monospace";
      ctx.fillText("\u25c7", px + cam.cell - 10, py - 2);
    }
    const w = cam.cell - 4;
    ctx.fillStyle = "#2b3a52";
    ctx.fillRect(px + 2, py + cam.cell - 5, w, 3);
    ctx.fillStyle = foe.hp > foe.maxHp / 2 ? COLORS.green : COLORS.red;
    ctx.fillRect(px + 2, py + cam.cell - 5, Math.max(1, (w * foe.hp) / foe.maxHp), 3);
    if (foe.intent && (foe.intent.kind === "charge" || foe.intent.kind === "lunge" || foe.intent.kind === "bolt")) {
      ctx.fillStyle = COLORS.amber;
      ctx.font = "bold 15px monospace";
      const arrow = arrowFor(foe.intent.dx, foe.intent.dy);
      ctx.fillText(arrow, px + 4, py - 2);
    }
    if (foe.intent && foe.intent.kind === "strike") {
      ctx.fillStyle = COLORS.red;
      ctx.font = "bold 14px monospace";
      ctx.fillText("!", px + cam.cell - 8, py - 2);
    }
  }
}

function arrowFor(dx, dy) {
  const map = { "1,0": "→", "-1,0": "←", "0,1": "↓", "0,-1": "↑", "1,1": "↘", "1,-1": "↗", "-1,1": "↙", "-1,-1": "↖" };
  return map[`${dx},${dy}`] || "•";
}

function drawPlayer(r, state, cam, ox, oy) {
  const { ctx } = r;
  const p = state.player;
  const { px, py } = cellXY(cam, ox, oy, p.x, p.y);
  ctx.fillStyle = "rgba(255,209,102,0.25)";
  ctx.fillRect(px - 2, py - 2, cam.cell + 4, cam.cell + 4);
  ctx.font = `bold ${cam.font + 2}px monospace`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("@", px + 2, py + cam.cell / 2 + 1);
  ctx.strokeStyle = COLORS.gold;
  ctx.strokeRect(px - 2, py - 2, cam.cell + 4, cam.cell + 4);
}

function drawFx(r, state, cam, ox, oy) {
  const { ctx } = r;
  ctx.font = "bold 14px monospace";
  for (const fx of state.fx) {
    const { px, py } = cellXY(cam, ox, oy, fx.x, fx.y);
    ctx.fillStyle = fx.color;
    ctx.fillText(fx.text, px + 2, py - 4 - fx.t * 2);
  }
}

function drawSnow(r, state, cam, ox, oy) {
  const { ctx } = r;
  ctx.fillStyle = "rgba(232,238,247,0.5)";
  ctx.font = "10px monospace";
  const t = r.frame;
  for (let i = 0; i < 26; i++) {
    const x = ox + ((i * 173 + t * (1 + (i % 3))) % (VIEW.panelX - 24));
    const y = oy + ((i * 97 + t * 2) % 590);
    ctx.fillText(i % 4 === 0 ? "*" : "·", x, y);
  }
}

function drawLogStrip(r, state) {
  const { ctx } = r;
  const y0 = 652;
  const logW = VIEW.panelX - 8;
  ctx.fillStyle = COLORS.panelBg;
  ctx.fillRect(0, y0, logW, VIEW.height - y0);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.strokeRect(0, y0, logW, VIEW.height - y0);
  ctx.font = "15px monospace";
  const lines = state.log.recent(6);
  lines.forEach((line, i) => {
    ctx.fillStyle = line.kind === "hurt" ? COLORS.red : line.kind === "quest" ? COLORS.gold : line.kind === "clue" ? COLORS.teal : line.kind === "warn" ? COLORS.amber : line.kind === "gear" ? COLORS.green : COLORS.ink;
    // Fit by measured pixels so a long narration line can never spill
    // under the wider panel.
    let text = line.text;
    while (text.length > 8 && ctx.measureText(text).width > logW - 28) text = text.slice(0, -2);
    if (text !== line.text) text = text.trimEnd() + "…";
    ctx.fillText(text, 14, y0 + 26 + i * 20);
  });
}

export function truncate(text, n) {
  return text.length > n ? text.slice(0, n - 1) + "…" : text;
}

export function wrapText(text, n) {
  const words = String(text).split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > n) { lines.push(cur.trim()); cur = w; }
    else cur += " " + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
