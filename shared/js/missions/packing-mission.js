/**
 * @file Station mission "load the wagon" (the harvest train's headline).
 *
 * The deck of a flat wagon, seen from above, is a grid; beside it wait
 * wooden crates of different shapes (one square, two in a row, an L, a big
 * square crate of pumpkins...). The child drags the crates onto the wagon:
 * a crate snaps onto the squares under it if it fits, the squares it would
 * take light up green (or red, if it does not fit) while dragging. Crates
 * keep their shape and do not turn, so a crate fits only one way round; a
 * crate already on the wagon can be picked up and moved again, so nobody
 * gets stuck. When the deck is full, with no gap, the wagon is loaded.
 *
 * Help: after a while without a placed crate, a crate's place (from one of
 * the solutions) shows faintly on the wagon. Nothing is lost: the stars
 * count the helps used.
 *
 * Configuration (besides id/title/text/fact):
 *   board      the solution, one string per row, a letter per square: the
 *              squares with the same letter form one crate
 *   fruits     what each crate holds: {letter: 'apples' | 'quinces' | 'pumpkins' | 'grapes'}
 *   flags      flags set when the wagon is loaded (they fill the train's wagons)
 *   result     what the ending says
 *   doneText
 */

import { drawGround } from '../gfx/scenes/scenery.js';
import { TAU } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** Seconds without a placed crate before a help shows. */
const HELP = 20;
/** The crates in the tray are drawn smaller than on the wagon: as big as fits, within these. */
const TRAY_MAX = 0.9;
const TRAY_MIN = 0.4;

/**
 * @typedef {'apples' | 'quinces' | 'pumpkins' | 'grapes'} Fruit
 *
 * @typedef {object} Piece
 * @property {string} id
 * @property {Array<[number, number]>} cells   [col, row] from its top-left corner
 * @property {number} w
 * @property {number} h
 * @property {[number, number]} home   where it lies in the solution
 * @property {Fruit} fruit
 * @property {[number, number] | null} at   where it lies on the wagon (null: in the tray)
 *
 * @typedef {import('./mission.js').MissionConfig & {
 *   board: string[], fruits: Record<string, Fruit>, flags: string[], result: string, doneText: string
 * }} PackingConfig
 */

export class PackingMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {PackingConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.rows = config.board.length;
    this.cols = config.board[0].length;
    /** @type {Piece[]} */
    this.pieces = [];
    const seen = new Map();
    config.board.forEach((row, r) => [...row].forEach((id, c) => {
      if (!seen.has(id)) seen.set(id, []);
      seen.get(id).push([c, r]);
    }));
    for (const [id, cells] of seen) {
      const c0 = Math.min(...cells.map(q => q[0]));
      const r0 = Math.min(...cells.map(q => q[1]));
      const rel = cells.map(q => /** @type {[number, number]} */ ([q[0] - c0, q[1] - r0]));
      this.pieces.push({
        id,
        cells: rel,
        w: Math.max(...rel.map(q => q[0])) + 1,
        h: Math.max(...rel.map(q => q[1])) + 1,
        home: [c0, r0],
        fruit: config.fruits[id] ?? 'apples',
        at: null,
      });
    }
    // the tray: big crates first, then shuffled a little
    this.pieces.sort((a, b) => b.cells.length - a.cells.length || Math.random() - 0.5);
    /** @type {{piece: Piece, gx: number, gy: number, x: number, y: number, from: [number, number] | null} | null} */
    this.drag = null;
    this.placed = 0;
    this.helps = 0;
    this.idle = 0;
    /** @type {Piece | null} the crate whose place is shown as a help */
    this.hint = null;
    this.time = 0;
    this.done = false;
    this.touched = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('📦', 0, this.pieces.length);
  }

  // ------------------------------------------------------------ layout

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom - 16;
    const left = stage.viewLeft + 16;
    const right = stage.viewRight - 16;
    const W = right - left;
    const h = bottom - top;
    const tall = h > W * 0.9;
    // the wagon takes about half the room, the tray the rest
    const gw = tall ? W : W * 0.56;
    const gh = tall ? h * 0.48 : h;
    const cell = Math.min((gw - 40) / this.cols, (gh - 40) / (this.rows + 0.6));
    const grid = {
      x: left + (gw - cell * this.cols) / 2,
      y: top + (gh - cell * this.rows) / 2,
      w: cell * this.cols,
      h: cell * this.rows,
    };
    const tray = tall
      ? { x: left, y: top + gh + 10, w: W, h: h - gh - 10 }
      : { x: left + gw + 10, y: top, w: W - gw - 10, h };
    // the biggest size at which every crate fits in the tray
    let scale = TRAY_MAX;
    let fit = this.traySlots(tray, cell * scale);
    while (!fit.fits && scale > TRAY_MIN) {
      scale -= 0.05;
      fit = this.traySlots(tray, cell * scale);
    }
    return { top, bottom, left, right, W, h, cell, grid, tray, tall, slots: fit.slots, trayCell: cell * scale };
  }

  /**
   * Where every crate waits in the tray: in rows, as many as fit; and
   * whether they all fit at this size.
   * @private
   * @param {{x: number, y: number, w: number, h: number}} tray
   * @param {number} cell
   * @returns {{slots: Map<Piece, {x: number, y: number}>, fits: boolean}}
   */
  traySlots(tray, cell) {
    const gap = cell * 0.45;
    /** @type {Map<Piece, {x: number, y: number}>} */
    const slots = new Map();
    let x = 0;
    let y = 0;
    let rowH = 0;
    /** @type {Array<{piece: Piece, x: number, y: number}>} */
    const placed = [];
    for (const p of this.pieces) {
      const w = p.w * cell;
      if (x > 0 && x + w > tray.w) {
        x = 0;
        y += rowH + gap;
        rowH = 0;
      }
      placed.push({ piece: p, x, y });
      x += w + gap;
      rowH = Math.max(rowH, p.h * cell);
    }
    const usedH = y + rowH;
    const dy = Math.max(0, (tray.h - usedH) / 2);
    for (const q of placed) slots.set(q.piece, { x: tray.x + q.x + gap * 0.5, y: tray.y + dy + q.y });
    const widest = Math.max(...this.pieces.map(p => p.w)) * cell + gap;
    return { slots, fits: usedH + gap <= tray.h && widest <= tray.w };
  }

  /**
   * The squares of the wagon a crate would take with its corner at (c, r), and whether they are free.
   * @param {Piece} p
   * @param {number} c
   * @param {number} r
   */
  fits(p, c, r) {
    for (const [dc, dr] of p.cells) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= this.cols || rr >= this.rows) return false;
      if (this.owner(cc, rr)) return false;
    }
    return true;
  }

  /** The crate lying on a square of the wagon, if any (the dragged one excepted). */
  owner(/** @type {number} */ c, /** @type {number} */ r) {
    for (const p of this.pieces) {
      if (!p.at || (this.drag && this.drag.piece === p)) continue;
      if (p.cells.some(([dc, dr]) => p.at && p.at[0] + dc === c && p.at[1] + dr === r)) return p;
    }
    return null;
  }

  /** Where a dragged crate would land (its corner, in squares). */
  dropAt() {
    const d = /** @type {NonNullable<PackingMission['drag']>} */ (this.drag);
    const L = this.layout;
    return [Math.round((d.x - d.gx * L.cell - L.grid.x) / L.cell), Math.round((d.y - d.gy * L.cell - L.grid.y) / L.cell)];
  }

  // ------------------------------------------------------------ input

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    // a crate on the wagon?
    const c = Math.floor((p.x - L.grid.x) / L.cell);
    const r = Math.floor((p.y - L.grid.y) / L.cell);
    const onGrid = this.owner(c, r);
    if (onGrid && onGrid.at) {
      this.drag = { piece: onGrid, gx: (p.x - L.grid.x) / L.cell - onGrid.at[0], gy: (p.y - L.grid.y) / L.cell - onGrid.at[1], x: p.x, y: p.y, from: onGrid.at };
      onGrid.at = null;
      this.placed -= 1;
      this.ctx.hud.setCounter('📦', this.placed, this.pieces.length);
      this.touched = true;
      return;
    }
    // a crate in the tray?
    const cell = L.trayCell;
    for (const piece of this.pieces) {
      if (piece.at) continue;
      const s = L.slots.get(piece);
      if (!s) continue;
      const gx = (p.x - s.x) / cell;
      const gy = (p.y - s.y) / cell;
      // generous: anywhere in the crate's box, or just around it
      if (gx < -0.25 || gy < -0.25 || gx > piece.w + 0.25 || gy > piece.h + 0.25) continue;
      this.drag = { piece, gx: Math.min(Math.max(gx, 0.3), piece.w - 0.3), gy: Math.min(Math.max(gy, 0.3), piece.h - 0.3), x: p.x, y: p.y, from: null };
      this.touched = true;
      this.sound('click');
      return;
    }
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (!this.drag) return;
    this.drag.x = p.x;
    this.drag.y = p.y;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    const d = this.drag;
    if (!d) return;
    d.x = p.x;
    d.y = p.y;
    const [c, r] = this.dropAt();
    const piece = d.piece;
    this.drag = null;
    if (this.fits(piece, c, r)) {
      piece.at = [c, r];
      this.placed += 1;
      this.idle = 0;
      if (this.hint === piece) this.hint = null;
      const L = this.layout;
      this.particles.burst(L.grid.x + (c + piece.w / 2) * L.cell, L.grid.y + (r + piece.h / 2) * L.cell, ['#ffd54f', '#a1887f'], 8, 140);
      this.sound('hammer');
      this.ctx.hud.setCounter('📦', this.placed, this.pieces.length);
      if (this.placed === this.pieces.length) this.finish();
    } else if (d.from && this.fits(piece, d.from[0], d.from[1]) && this.overGrid(p)) {
      // dropped on the wagon where it does not fit: back where it was
      piece.at = d.from;
      this.placed += 1;
      this.ctx.hud.setCounter('📦', this.placed, this.pieces.length);
    }
    // anywhere else: back to the tray
  }

  /** Whether a point is over the wagon. */
  overGrid(/** @type {{x: number, y: number}} */ p) {
    const g = this.layout.grid;
    return p.x > g.x && p.x < g.x + g.w && p.y > g.y && p.y < g.y + g.h;
  }

  /** @private */
  finish() {
    this.done = true;
    for (const f of this.config.flags) this.ctx.state.setFlag(f);
    const g = this.layout.grid;
    this.particles.burst(g.x + g.w / 2, g.y + g.h / 2, SPARKS, 30, 320);
    this.later(() => this.sound('success'), 300);
    this.ctx.world.train.react('joy');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.helps, 1, 0),
      result: this.config.result,
      delay: 1.3,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    if (this.done || !this.touched || this.drag) return;
    this.idle += dt;
    if (this.idle > HELP && !this.hint) {
      // a crate still to place whose place in the solution is free
      this.hint = this.pieces.find(p => !p.at && this.fits(p, p.home[0], p.home[1])) ?? null;
      if (this.hint) this.helps += 1;
      this.idle = 0;
    }
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    // the station's yard: gravel, the wagon's deck with its frame
    drawGround(c, stage, 'gravel');
    const g = L.grid;
    fillRoundRect(c, g.x - 16, g.y - 16, g.w + 32, g.h + 32, 10, '#5d4037');
    const deck = c.createLinearGradient(g.x, g.y, g.x, g.y + g.h);
    deck.addColorStop(0, '#b0947f');
    deck.addColorStop(1, '#957a66');
    c.fillStyle = deck;
    c.fillRect(g.x, g.y, g.w, g.h);
    c.strokeStyle = 'rgba(62,39,35,0.35)';
    c.lineWidth = 2;
    for (let i = 1; i < this.cols; i++) {
      c.beginPath();
      c.moveTo(g.x + i * L.cell, g.y);
      c.lineTo(g.x + i * L.cell, g.y + g.h);
      c.stroke();
    }
    for (let i = 1; i < this.rows; i++) {
      c.beginPath();
      c.moveTo(g.x, g.y + i * L.cell);
      c.lineTo(g.x + g.w, g.y + i * L.cell);
      c.stroke();
    }
    // the tray's place
    fillRoundRect(c, L.tray.x, L.tray.y, L.tray.w, L.tray.h, 18, 'rgba(255,255,255,0.25)');
    // the help: a crate's place, faintly
    if (this.hint && !this.hint.at) {
      c.globalAlpha = this.fade * (0.3 + 0.2 * Math.sin(this.time * 5));
      this.drawPiece(c, this.hint, g.x + this.hint.home[0] * L.cell, g.y + this.hint.home[1] * L.cell, L.cell);
      c.globalAlpha = this.fade;
    }
    for (const p of this.pieces) {
      if (p === this.drag?.piece) continue;
      if (p.at) this.drawPiece(c, p, g.x + p.at[0] * L.cell, g.y + p.at[1] * L.cell, L.cell);
      else {
        const s = L.slots.get(p);
        if (s) this.drawPiece(c, p, s.x, s.y, L.trayCell);
      }
    }
    if (this.drag) this.drawDragged(c, L);
    this.particles.draw(c);
    if (!this.touched) {
      const p = this.pieces[0];
      const s = L.slots.get(p);
      if (s) drawTouchNote(c, stage, s.x + (p.w * L.trayCell) / 2, s.y + p.h * L.trayCell, 'Trage lăzile pe vagon', true);
    }
    c.restore();
  }

  /**
   * The dragged crate under the finger, and the squares it would take.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawDragged(c, L) {
    const d = /** @type {NonNullable<PackingMission['drag']>} */ (this.drag);
    const [col, row] = this.dropAt();
    const p = d.piece;
    const inside = p.cells.some(([dc, dr]) => col + dc >= 0 && row + dr >= 0 && col + dc < this.cols && row + dr < this.rows);
    if (inside) {
      const ok = this.fits(p, col, row);
      c.fillStyle = ok ? 'rgba(102,187,106,0.55)' : 'rgba(239,83,80,0.45)';
      for (const [dc, dr] of p.cells) {
        const cc = col + dc;
        const rr = row + dr;
        if (cc < 0 || rr < 0 || cc >= this.cols || rr >= this.rows) continue;
        c.fillRect(L.grid.x + cc * L.cell + 2, L.grid.y + rr * L.cell + 2, L.cell - 4, L.cell - 4);
      }
    }
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.3)';
    c.shadowBlur = 12;
    c.shadowOffsetY = 8;
    this.drawPiece(c, p, d.x - d.gx * L.cell, d.y - d.gy * L.cell - 6, L.cell);
    c.restore();
  }

  /**
   * A crate: wooden squares with the fruit, a dark edge around the whole shape.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Piece} p
   * @param {number} x
   * @param {number} y
   * @param {number} cell
   */
  drawPiece(c, p, x, y, cell) {
    const has = (/** @type {number} */ dc, /** @type {number} */ dr) => p.cells.some(q => q[0] === dc && q[1] === dr);
    c.fillStyle = '#d8a66a';
    for (const [dc, dr] of p.cells) c.fillRect(x + dc * cell, y + dr * cell, cell, cell);
    // the planks
    c.strokeStyle = 'rgba(120,70,30,0.35)';
    c.lineWidth = Math.max(1, cell * 0.03);
    for (const [dc, dr] of p.cells) {
      for (const k of [0.33, 0.66]) {
        c.beginPath();
        c.moveTo(x + dc * cell, y + (dr + k) * cell);
        c.lineTo(x + (dc + 1) * cell, y + (dr + k) * cell);
        c.stroke();
      }
    }
    // the fruit: a big pumpkin per square, or a few small fruits
    for (const [dc, dr] of p.cells) this.drawFruit(c, p.fruit, x + (dc + 0.5) * cell, y + (dr + 0.5) * cell, cell);
    // the edge of the whole crate
    c.strokeStyle = '#6d3f1a';
    c.lineWidth = Math.max(2, cell * 0.07);
    c.lineCap = 'round';
    c.beginPath();
    for (const [dc, dr] of p.cells) {
      const x0 = x + dc * cell;
      const y0 = y + dr * cell;
      if (!has(dc, dr - 1)) { c.moveTo(x0, y0); c.lineTo(x0 + cell, y0); }
      if (!has(dc, dr + 1)) { c.moveTo(x0, y0 + cell); c.lineTo(x0 + cell, y0 + cell); }
      if (!has(dc - 1, dr)) { c.moveTo(x0, y0); c.lineTo(x0, y0 + cell); }
      if (!has(dc + 1, dr)) { c.moveTo(x0 + cell, y0); c.lineTo(x0 + cell, y0 + cell); }
    }
    c.stroke();
  }

  /**
   * The fruit in one square of a crate.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Fruit} fruit
   * @param {number} x
   * @param {number} y
   * @param {number} cell
   */
  drawFruit(c, fruit, x, y, cell) {
    const r = cell * 0.18;
    if (fruit === 'pumpkins') {
      c.fillStyle = '#ef6c00';
      c.beginPath();
      c.ellipse(x, y + cell * 0.04, cell * 0.36, cell * 0.3, 0, 0, TAU);
      c.fill();
      c.strokeStyle = '#d35400';
      c.lineWidth = Math.max(1, cell * 0.03);
      c.beginPath();
      c.ellipse(x, y + cell * 0.04, cell * 0.14, cell * 0.3, 0, 0, TAU);
      c.stroke();
      c.fillStyle = '#558b2f';
      c.fillRect(x - cell * 0.03, y - cell * 0.32, cell * 0.06, cell * 0.1);
      return;
    }
    if (fruit === 'grapes') {
      c.fillStyle = '#7b1fa2';
      const k = cell * 0.1;
      for (const [u, v] of [[-1, -1.2], [1, -1.2], [0, 0], [-2, 0], [2, 0], [-1, 1.2], [1, 1.2], [0, 2.3]]) fillCircle(c, x + u * k, y + v * k - k * 0.4, k * 1.05);
      return;
    }
    const color = fruit === 'quinces' ? '#d4c22a' : '#e53935';
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      c.fillStyle = color;
      fillCircle(c, x + u * cell * 0.2, y + v * cell * 0.2, r);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      fillCircle(c, x + u * cell * 0.2 - r * 0.35, y + v * cell * 0.2 - r * 0.35, r * 0.3);
    }
  }
}
