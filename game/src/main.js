// Entry point: wires state, renderer, panels, overlays and input into
// the play loop; honours ?seed= and ?shot= for deterministic screenshots.

import { newGame, currentRegion, playerMove } from "./state.js";
import { makeRenderer, drawGame } from "./render.js";
import { drawPanels } from "./panels.js";
import { drawTitle, drawHelp, drawPassMap, drawBanner, drawOutcome } from "./overlays.js";
import { makeInput } from "./input.js";
import { drawExamine } from "./examine.js";
import { buildShot } from "./shots.js";
import { loadBest, recordRun } from "./save.js";
import { KEEPSAKE_ORDER, KEEPSAKES, unlockedKeepsakes } from "./keepsakes.js";
import { objectiveTarget } from "./compass.js";
import { nearestUnexplored, findPath } from "./pathfind.js";
import { foeAt } from "./combat.js";
import { tileProps } from "./tiles.js";
import { sfx } from "./audio.js";

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get("seed") || 7);
const shot = params.get("shot");

const canvas = document.getElementById("game");
const renderer = makeRenderer(canvas);
if (shot === "cover" || shot === "boss") renderer.zoomIdx = 1;

const app = {
  canvas,
  renderer,
  state: shot ? buildShot(shot, seedParam) : newGame(seedParam),
  screen: shot === "outcome" ? "outcome" : shot === "map" ? "map" : shot ? "play" : "title",
  prevScreen: "title",
  best: loadBest(),
  keepsake: null,
  selectKeepsake(key) {
    const id = KEEPSAKE_ORDER.find((k) => KEEPSAKES[k].key === key);
    if (id && unlockedKeepsakes(this.best).includes(id)) {
      this.keepsake = this.keepsake === id ? null : id;
    }
  },
  recorded: false,
  exploreTimer: null,
  act(fn) {
    const before = this.state.player.hp;
    const killsBefore = this.state.stats.kills;
    fn();
    if (this.state.player.hp < before) sfx.hurt();
    else if (this.state.stats.kills > killsBefore) sfx.hit();
    if (this.state.dead || this.state.won) {
      this.screen = "outcome";
      if (!this.recorded) {
        this.best = recordRun(this.state);
        this.recorded = true;
      }
    }
    this.stepQueue();
  },
  startRun(seed) {
    this.state = newGame(seed, this.keepsake);
    this.screen = "play";
    this.recorded = false;
    if (this.exploreTimer) clearInterval(this.exploreTimer);
    this.exploreTimer = null;
  },
  stepQueue() {
    const input = this.input;
    if (!input || !input.moveQueue.length) return;
    const regionNow = currentRegion(this.state);
    const foeSeen = regionNow.foes.some((f) => f.alive && this.state.visible.has(`${f.x},${f.y}`));
    if (foeSeen) {
      input.moveQueue = [];
      this.state.log.add("Movement stops: foe in sight.", "warn");
      return;
    }
    const next = input.moveQueue.shift();
    const p = this.state.player;
    if (Math.abs(next.x - p.x) + Math.abs(next.y - p.y) > 2) { input.moveQueue = []; return; }
    playerMove(this.state, Math.sign(next.x - p.x), Math.sign(next.y - p.y));
    if (input.moveQueue.length) setTimeout(() => this.stepQueue(), 90);
  },
  goToObjective() {
    const state = this.state;
    const region = currentRegion(state);
    const target = objectiveTarget(state);
    if (!target) return;
    let path = findPath(region.grid, state.player.x, state.player.y, target.x, target.y, (x, y) => !!foeAt(region, x, y) || (tileProps(region.grid[y][x]).gate && !(x === target.x && y === target.y)) || (tileProps(region.grid[y][x]).wind && !state.player.gear.has("cloak") && !(x === target.x && y === target.y)) || (tileProps(region.grid[y][x]).anchor && !state.player.gear.has("rope") && !(x === target.x && y === target.y)));
    if (!path) path = findPath(region.grid, state.player.x, state.player.y, target.x, target.y, (x, y) => !!foeAt(region, x, y) || (tileProps(region.grid[y][x]).gate && !(x === target.x && y === target.y)) || (tileProps(region.grid[y][x]).anchor && !state.player.gear.has("rope") && !(x === target.x && y === target.y)));
    if (path && path.length > 1) {
      this.input.moveQueue = path.slice(1);
      state.log.add(`Heading for ${target.label}.`, "quest");
      this.stepQueue();
    }
  },
  autoExplore() {
    if (this.exploreTimer) {
      clearInterval(this.exploreTimer);
      this.exploreTimer = null;
      return;
    }
    this.exploreTimer = setInterval(() => {
      const state = this.state;
      const region = currentRegion(state);
      const foeNear = region.foes.some((f) => f.alive && state.visible.has(`${f.x},${f.y}`));
      if (foeNear || state.dead || state.won) {
        clearInterval(this.exploreTimer);
        this.exploreTimer = null;
        if (foeNear) state.log.add("Auto-explore stops: foe in sight.", "warn");
        return;
      }
      const target = nearestUnexplored(region.grid, region.seen, state.player.x, state.player.y);
      if (!target) {
        clearInterval(this.exploreTimer);
        this.exploreTimer = null;
        state.log.add("Region explored. Gates (>) lead onward.", "quest");
        return;
      }
      const path = findPath(region.grid, state.player.x, state.player.y, target.x, target.y, (x, y) => !!foeAt(region, x, y) || tileProps(region.grid[y][x]).gate || (tileProps(region.grid[y][x]).wind && !state.player.gear.has("cloak")) || (tileProps(region.grid[y][x]).anchor && !state.player.gear.has("rope")));
      if (path && path.length > 1) {
        const n = path[1];
        this.act(() => playerMove(state, Math.sign(n.x - state.player.x), Math.sign(n.y - state.player.y)));
      }
    }, 110);
  },
};

app.input = makeInput(app);

function frame() {
  const state = app.state;
  for (const fx of state.fx) fx.t += 0.08;
  state.fx = state.fx.filter((fx) => fx.t < 6);
  if (app.screen === "title") {
    drawGame(renderer, state);
    drawPanels(renderer, state);
    drawTitle(renderer, state, app.best, app.keepsake);
  } else if (app.screen === "help") {
    drawHelp(renderer);
  } else if (app.screen === "map") {
    drawPassMap(renderer, state);
  } else if (app.screen === "outcome") {
    drawGame(renderer, state);
    drawPanels(renderer, state);
    drawOutcome(renderer, state, app.best);
  } else {
    drawGame(renderer, state);
    drawPanels(renderer, state);
    drawBanner(renderer, state);
    if (app.input.examine) drawExamine(renderer, state, app.input.examine);
  }
  requestAnimationFrame(frame);
}

frame();
