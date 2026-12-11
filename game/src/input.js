// Input: keyboard turns (arrows, WASD, HJKL + diagonals), encounter
// number keys, target cycling, examine cursor and click-to-move.

import { playerMove, playerAction, choicesNow, nearestFoe, currentRegion, retreatStep } from "./state.js";
import { cycleStance, STANCES } from "./stances.js";
import { cameraFor } from "./render.js";
import { findPath } from "./pathfind.js";
import { foeAt } from "./combat.js";

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};

export function makeInput(app) {
  const input = { examine: null, target: null, moveQueue: [] };
  window.addEventListener("keydown", (ev) => handleKey(app, input, ev));
  app.canvas.addEventListener("click", (ev) => handleClick(app, input, ev));
  return input;
}

function handleKey(app, input, ev) {
  const state = app.state;
  const key = ev.key;
  if (app.screen === "title") {
    if (key === "Enter") app.startRun(state.seed);
    if (key === "n" || key === "N") app.startRun(state.seed + 1);
    if (key === "?") app.screen = "help";
    if (["1", "2", "3", "4"].includes(key)) app.selectKeepsake(key);
    return;
  }
  if (app.screen === "help") {
    if (key === "?" || key === "Escape") app.screen = app.prevScreen || "title";
    return;
  }
  if (app.screen === "map") {
    if (key === "m" || key === "M" || key === "Escape") app.screen = "play";
    return;
  }
  if (app.screen === "outcome") {
    if (key === "r" || key === "R") app.startRun(state.seed);
    if (key === "n" || key === "N") app.startRun(state.seed + 1);
    return;
  }
  if (input.examine) {
    const move = MOVES[key] || MOVES[key.toLowerCase()];
    if (move) {
      input.examine.x = Math.max(0, Math.min(45, input.examine.x + move[0]));
      input.examine.y = Math.max(0, Math.min(29, input.examine.y + move[1]));
    }
    if (key === "x" || key === "X" || key === "Escape") input.examine = null;
    ev.preventDefault();
    return;
  }
  if (key === "Tab") {
    ev.preventDefault();
    cycleTarget(app, input);
    return;
  }
  if (key >= "1" && key <= "6") {
    const choices = choicesNow(state);
    const choice = choices.find((c) => c.key === key);
    if (choice) {
      const foe = choice.foe || (input.target && input.target.alive ? input.target : nearestFoe(state, currentRegion(state)));
      app.act(() => playerAction(state, choice.action, foe));
      return;
    }
    if (key === "1") state.player.stance = "balanced";
    if (key === "2") state.player.stance = "guard";
    if (key === "3") state.player.stance = "focus";
    state.log.add(`Stance: ${state.player.stance}.`);
    return;
  }
  const move = MOVES[key] || MOVES[key.toLowerCase()];
  if (move) {
    ev.preventDefault();
    app.act(() => playerMove(state, move[0], move[1]));
    return;
  }
  switch (key) {
    case ".":
    case " ":
      app.act(() => playerAction(state, "wait"));
      break;
    case "e": case "E":
      app.act(() => playerAction(state, "eat"));
      break;
    case "t": case "T":
      app.act(() => playerAction(state, "throw"));
      break;
    case "o": case "O":
      app.autoExplore();
      break;
    case "v": case "V": {
      const stance = cycleStance(state.player);
      state.log.add(`Stance: ${STANCES[stance].name} — ${STANCES[stance].text}.`);
      break;
    }
    case "f": case "F":
      app.act(() => retreatStep(state));
      break;
    case "g": case "G":
      app.goToObjective();
      break;
    case "x": case "X":
      input.examine = { x: state.player.x, y: state.player.y };
      break;
    case "m": case "M":
      app.screen = "map";
      break;
    case "?":
      app.prevScreen = "play";
      app.screen = "help";
      break;
    case "z": case "Z":
      app.renderer.zoomIdx = (app.renderer.zoomIdx + 1) % 3;
      break;
    case "r": case "R":
      app.startRun(state.seed);
      break;
    case "n": case "N":
      app.startRun(state.seed + 1);
      break;
  }
}

function cycleTarget(app, input) {
  const region = currentRegion(app.state);
  const alive = region.foes.filter((f) => f.alive && app.state.visible.has(`${f.x},${f.y}`));
  if (!alive.length) return;
  const idx = alive.indexOf(input.target);
  input.target = alive[(idx + 1) % alive.length];
  input.examine = { x: input.target.x, y: input.target.y };
}

function handleClick(app, input, ev) {
  if (app.screen !== "play") return;
  const rect = app.canvas.getBoundingClientRect();
  const scaleX = 1280 / rect.width;
  const scaleY = 800 / rect.height;
  const mx = (ev.clientX - rect.left) * scaleX;
  const my = (ev.clientY - rect.top) * scaleY;
  const region = currentRegion(app.state);
  const cam = cameraFor(app.renderer, app.state);
  const tx = cam.camX + Math.floor((mx - 8) / cam.cell);
  const ty = cam.camY + Math.floor((my - 50) / cam.cell);
  if (tx < 0 || ty < 0 || tx > 45 || ty > 29) return;
  const foe = foeAt(region, tx, ty);
  if (foe) {
    input.target = foe;
    input.examine = { x: tx, y: ty };
    return;
  }
  const path = findPath(region.grid, app.state.player.x, app.state.player.y, tx, ty, (x, y) => !!foeAt(region, x, y) || (region.grid[y][x] === "+" && !(x === tx && y === ty)));
  if (path && path.length > 1) {
    input.moveQueue = path.slice(1);
    app.stepQueue();
  }
}
