/**
 * @file Station mission "bees in the cherry trees" (Lișava).
 *
 * On a small grid of a blossoming orchard, every bee waits on a coloured
 * square and a flower of the same colour waits elsewhere. The child draws
 * the bee's way to its flower with the finger, from square to square (not
 * on the slant). Two ways cannot cross or share a square. When every bee
 * has its way, they all fly along them to their flowers.
 *
 * It is forgiving: a way can be drawn again from its bee or from its end,
 * going back over it rubs the end off, and lifting the finger keeps what was
 * drawn. A square taken by another bee's way stops the line (a short shake,
 * counted as a mistake for the stars).
 *
 * Configuration (besides id/title/text/fact):
 *   levels    the boards, played one after the other: {size, pairs: [{color, bee: [row, col], flower: [row, col]}]}
 *   doneText
 */

import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { drawBee, drawBlossom } from '../gfx/spring.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** Seconds the bees take to fly along their ways at the end of a board. */
const FLIGHT = 2.2;

/**
 * @typedef {object} Pair
 * @property {string} color
 * @property {[number, number]} bee
 * @property {[number, number]} flower
 *
 * @typedef {object} Level
 * @property {number} size
 * @property {Pair[]} pairs
 *
 * @typedef {import('./mission.js').MissionConfig & {levels: Level[], doneText: string}} BeePathsConfig
 */

export class BeePathsMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {BeePathsConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.levelIndex = 0;
    /** @type {Array<Array<[number, number]>>} the way drawn for every bee (starting at the bee) */
    this.paths = [];
    /** Index of the way being drawn, or -1. */
    this.drawing = -1;
    this.mistakes = 0;
    this.time = 0;
    /** Seconds the bees have been flying (−1 = not yet). */
    this.flight = -1;
    /** @type {{r: number, c: number, t: number} | null} a square that refused the line (it shakes) */
    this.refused = null;
    this.touched = false;
    this.particles = new Particles();
  }

  /** @returns {Level} */
  get level() {
    return this.config.levels[this.levelIndex];
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.loadLevel();
  }

  /** @private */
  loadLevel() {
    this.paths = this.level.pairs.map(p => [p.bee]);
    this.flight = -1;
    this.ctx.hud.setCounter('🐝', 0, this.level.pairs.length);
  }

  // ------------------------------------------------------------ layout

  /** The board: its top left corner and the side of a square (stage units). */
  get board() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 100, stage.toStage(0, hud.controlsBottom + 16).y, card ? stage.toStage(0, card + 16).y : -Infinity);
    const bottom = stage.viewBottom - 30;
    const w = stage.viewRight - stage.viewLeft - 60;
    const side = Math.min(w, bottom - top);
    const n = this.level.size;
    const cell = side / n;
    return { x: (stage.viewLeft + stage.viewRight) / 2 - side / 2, y: top + (bottom - top - side) / 2, cell, side };
  }

  /**
   * The square under a point, or null.
   * @param {{x: number, y: number}} p
   * @returns {[number, number] | null}
   */
  cellAt(p) {
    const b = this.board;
    const c = Math.floor((p.x - b.x) / b.cell);
    const r = Math.floor((p.y - b.y) / b.cell);
    const n = this.level.size;
    return r >= 0 && r < n && c >= 0 && c < n ? [r, c] : null;
  }

  /**
   * The middle of a square.
   * @param {[number, number]} rc
   */
  centre(rc) {
    const b = this.board;
    return { x: b.x + (rc[1] + 0.5) * b.cell, y: b.y + (rc[0] + 0.5) * b.cell };
  }

  // ------------------------------------------------------------ rules

  /**
   * Which way (or bee, or flower) takes a square: {pair, index in the way} or null.
   * @param {[number, number]} rc
   */
  owner(rc) {
    for (let i = 0; i < this.paths.length; i++) {
      const k = this.paths[i].findIndex(q => q[0] === rc[0] && q[1] === rc[1]);
      if (k >= 0) return { pair: i, k };
      const f = this.level.pairs[i].flower;
      if (f[0] === rc[0] && f[1] === rc[1]) return { pair: i, k: -1 };
    }
    return null;
  }

  /**
   * Is the way of a pair finished (it reaches its flower)?
   * @param {number} i
   */
  connected(i) {
    const path = this.paths[i];
    const end = path[path.length - 1];
    const f = this.level.pairs[i].flower;
    return end[0] === f[0] && end[1] === f[1];
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.flight >= 0) return;
    const rc = this.cellAt(p);
    if (!rc) return;
    const o = this.owner(rc);
    if (!o) return;
    this.touched = true;
    // from the bee: draw again from the start; from the way: go on from there; from the flower: nothing
    if (o.k < 0) return;
    this.drawing = o.pair;
    this.paths[o.pair].length = o.k + 1;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.drawing < 0) return;
    const rc = this.cellAt(p);
    if (!rc) return;
    const path = this.paths[this.drawing];
    const end = path[path.length - 1];
    if (end[0] === rc[0] && end[1] === rc[1]) return;
    // only to a neighbouring square (a quick finger may skip one: fill the corner in)
    if (Math.abs(end[0] - rc[0]) + Math.abs(end[1] - rc[1]) !== 1) {
      if (Math.abs(end[0] - rc[0]) <= 1 && Math.abs(end[1] - rc[1]) <= 1) {
        this.step(/** @type {[number, number]} */ ([end[0], rc[1]]));
        this.step(rc);
      }
      return;
    }
    this.step(rc);
  }

  /**
   * One square further.
   * @private
   * @param {[number, number]} rc
   */
  step(rc) {
    const i = this.drawing;
    if (i < 0) return;
    const path = this.paths[i];
    const end = path[path.length - 1];
    if (Math.abs(end[0] - rc[0]) + Math.abs(end[1] - rc[1]) !== 1) return;
    if (this.connected(i)) {
      // finished: only going back over it changes it
      const k = path.findIndex(q => q[0] === rc[0] && q[1] === rc[1]);
      if (k >= 0) path.length = k + 1;
      return;
    }
    const o = this.owner(rc);
    if (o && o.pair === i && o.k >= 0) {
      path.length = o.k + 1;   // back over its own way: rub the end off
      return;
    }
    if (o && o.pair !== i) {
      if (!this.refused || this.refused.r !== rc[0] || this.refused.c !== rc[1]) {
        this.refused = { r: rc[0], c: rc[1], t: 0 };
        this.mistakes += 1;
        this.oops();
      }
      return;
    }
    path.push(rc);
    this.sound('tock', this.centre(rc).x);
    if (this.connected(i)) {
      const q = this.centre(rc);
      this.particles.burst(q.x, q.y, SPARKS, 14, 200);
      this.sound('collect', q.x);
      this.drawing = -1;
      const n = this.paths.filter((_, k) => this.connected(k)).length;
      this.ctx.hud.setCounter('🐝', n, this.level.pairs.length);
      if (n === this.level.pairs.length) this.later(() => (this.flight = 0), 300);
    }
  }

  pointerUp() {
    this.drawing = -1;
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    if (this.refused && (this.refused.t += dt) > 0.6) this.refused = null;
    if (this.flight >= 0 && this.phase === 'running') {
      const before = this.flight;
      this.flight += dt;
      if (before < FLIGHT && this.flight >= FLIGHT) this.levelDone();
    }
  }

  /** @private */
  levelDone() {
    this.sound('sparkle');
    if (this.levelIndex + 1 < this.config.levels.length) {
      this.later(() => {
        this.levelIndex += 1;
        this.loadLevel();
      }, 600);
      return;
    }
    this.phase = 'wrapping';
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 8, 3),
      result: 'Toate albinele și-au găsit florile!',
      delay: 0.8,
    });
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const b = this.board;
    const n = this.level.size;
    c.save();
    c.globalAlpha = this.fade;
    // the orchard in blossom
    c.fillStyle = '#c5e1a5';
    c.fillRect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
    for (let i = 0; i < 26; i++) {
      const x = stage.viewLeft + ((i * 0.618034) % 1) * (stage.viewRight - stage.viewLeft);
      const y = stage.viewTop + ((i * 0.381966 * 3.1) % 1) * (stage.viewBottom - stage.viewTop);
      drawBlossom(c, x, y, 16, 'rgba(255,255,255,0.8)', '#f8bbd0');
    }
    // the squares
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        const shake = this.refused && this.refused.r === r && this.refused.c === col ? Math.sin(this.refused.t * 40) * 5 : 0;
        fillRoundRect(c, b.x + col * b.cell + 4 + shake, b.y + r * b.cell + 4, b.cell - 8, b.cell - 8, b.cell * 0.18, (r + col) % 2 ? '#aed581' : '#9ccc65');
      }
    }
    // the coloured squares of the bees and the flowers, then the ways
    this.level.pairs.forEach((p, i) => {
      for (const rc of [p.bee, p.flower]) {
        const q = this.centre(rc);
        fillRoundRect(c, q.x - b.cell / 2 + 4, q.y - b.cell / 2 + 4, b.cell - 8, b.cell - 8, b.cell * 0.18, '#fffdf5');
        c.globalAlpha = this.fade * 0.45;
        fillRoundRect(c, q.x - b.cell / 2 + 4, q.y - b.cell / 2 + 4, b.cell - 8, b.cell - 8, b.cell * 0.18, p.color);
        c.globalAlpha = this.fade;
      }
      this.drawPath(c, i);
    });
    // the flowers, and the bees (flying along their ways at the end)
    this.level.pairs.forEach((p, i) => {
      const f = this.centre(p.flower);
      drawBlossom(c, f.x, f.y, b.cell * 0.38, p.color, '#fff59d');
      const at = this.beeAt(i);
      drawBee(c, at.x, at.y + Math.sin(this.time * 5 + i) * 3, b.cell / 52, this.time + i, at.flip);
    });
    this.particles.draw(c);
    if (!this.touched && this.levelIndex === 0) {
      const q = this.centre(this.level.pairs[0].bee);
      drawTouchNote(c, stage, q.x, q.y - b.cell * 0.35, 'Trage de aici la floarea roșie');
    }
    c.restore();
  }

  /**
   * Where the bee of a pair is now: on its square, or flying along its way.
   * @private
   * @param {number} i
   */
  beeAt(i) {
    const path = this.paths[i];
    if (this.flight < 0) return { ...this.centre(path[0]), flip: false };
    const u = Math.min(1, this.flight / FLIGHT) * (path.length - 1);
    const k = Math.min(path.length - 2, Math.floor(u));
    if (k < 0) return { ...this.centre(path[0]), flip: false };
    const a = this.centre(path[k]);
    const z = this.centre(path[k + 1]);
    const t = u - k;
    return { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t, flip: z.x < a.x };
  }

  /**
   * The way of a bee: a thick line of its colour, with dots.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} i
   */
  drawPath(c, i) {
    const path = this.paths[i];
    if (path.length < 2) return;
    const b = this.board;
    c.strokeStyle = this.level.pairs[i].color;
    c.lineWidth = b.cell * 0.22;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    path.forEach((rc, k) => {
      const q = this.centre(rc);
      if (k) c.lineTo(q.x, q.y);
      else c.moveTo(q.x, q.y);
    });
    c.stroke();
  }
}
