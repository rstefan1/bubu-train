/**
 * @file Station mission "the young cherry trees" (Brădișoru de Jos).
 *
 * Early in May the cherry orchards by the line are in blossom, and the
 * orchard keeper plants new trees. Holes are dug in a row; beside them lie
 * young cherry trees (a thin trunk with buds and a ball of earth at the
 * root) and a few dry sticks that got mixed in. The child drags each young
 * tree into a hole; a dry stick dropped on a hole jumps back ("O creangă
 * uscată nu prinde rădăcini!", a gentle mistake). Then the child drags the
 * watering can over each planted tree and holds it there until the tree has
 * drunk enough: it puts out its first flowers.
 *
 * Configuration (besides id/title/text/fact):
 *   trees      how many young trees (and holes)
 *   sticks     how many dry sticks are mixed in
 *   doneText
 */

import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawBlossom } from '../gfx/spring.js';
import { drawBubu } from '../train/bubu.js';
import { fillTextIcons } from '../ui/icons.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** Seconds a refused stick takes to jump back, and of watering a tree needs. */
const BACK = 0.5;
const DRINK = 1.1;

/**
 * @typedef {object} Plant
 * @property {boolean} good      a young tree (else a dry stick)
 * @property {number} slot       its place in the pile
 * @property {number} hole       the hole it was planted in, or −1
 * @property {number} water      seconds it has been watered (DRINK = enough)
 * @property {number} back       seconds since it was refused (∞: not refused)
 * @property {{x: number, y: number}} from  where it was refused
 *
 * @typedef {import('./mission.js').MissionConfig & {trees: number, sticks: number, doneText: string}} SaplingsConfig
 */

export class SaplingsMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {SaplingsConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    const kinds = [...Array(config.trees).fill(true), ...Array(config.sticks).fill(false)].sort(() => Math.random() - 0.5);
    /** @type {Plant[]} */
    this.plants = kinds.map((good, slot) => ({ good, slot, hole: -1, water: 0, back: Infinity, from: { x: 0, y: 0 } }));
    /** @type {Plant | null} the plant in the finger */
    this.drag = null;
    /** Whether the watering can is in the finger. */
    this.canHeld = false;
    this.dragAt = { x: 0, y: 0 };
    this.planted = 0;
    this.watered = 0;
    this.mistakes = 0;
    this.time = 0;
    /** Seconds since the last refusal (for the bubble). */
    this.refusedT = 9;
    this.done = false;
    this.touched = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🌿', 0, this.config.trees);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom - 20;
    const left = stage.viewLeft + 20;
    const right = stage.viewRight - 20;
    const W = right - left;
    const h = bottom - top;
    const n = this.config.trees;
    // the holes in rows at the back, the pile (the plants lying down and the watering can)
    // in front; on a tall screen two holes and half the pile in a row
    const tall = h > W * 1.2;
    const hc = tall ? 2 : n;
    const hr = Math.ceil(n / hc);
    const m = this.plants.length + 1;
    const pc = tall ? Math.ceil(m / 2) : m;
    const pr = Math.ceil(m / pc);
    const need = hr * 1.25 + pr * 1.05 + 0.3;   // the height of it all, in tree sizes
    const size = Math.min(W / (hc + 1.2), W / pc / 0.85, h / need, 260);
    const y0 = top + (h - need * size) / 2;
    /** @type {Array<{x: number, y: number}>} the holes (their middle, on the ground) */
    const holes = Array.from({ length: n }, (_, i) => ({
      x: left + W * ((i % hc) + 0.5) / hc,
      y: y0 + size * 1.15 + Math.floor(i / hc) * size * 1.25,
    }));
    const row = holes[holes.length - 1].y;
    const step = Math.min(W / pc, size * 0.85);
    const pileTop = y0 + hr * size * 1.25 + size * 0.3;
    /** @type {Array<{x: number, y: number}>} every place of the pile (the last one is the can's) */
    const places = Array.from({ length: m }, (_, i) => {
      const r = Math.floor(i / pc);
      const inRow = Math.min(pc, m - r * pc);
      return { x: left + (W - step * inRow) / 2 + step * ((i % pc) + 0.5), y: pileTop + (r + 1) * size * 1.05 - size * 0.12 };
    });
    const slots = places.slice(0, -1);
    const last = places[m - 1];
    const can = { x: last.x + size * 0.12, y: last.y - size * 0.3 };
    const pileY = places[0].y;
    return { top, bottom, left, right, W, h, size, row, holes, slots, can, pileY, y0 };
  }

  /** Where a plant is drawn now (the foot of its trunk). */
  plantAt(/** @type {Plant} */ p) {
    const L = this.layout;
    if (p === this.drag) return this.dragAt;
    if (p.hole >= 0) return L.holes[p.hole];
    const q = L.slots[p.slot];
    if (p.back < BACK) {
      const u = p.back / BACK;
      return { x: p.from.x + (q.x - p.from.x) * u, y: p.from.y + (q.y - p.from.y) * u - Math.sin(u * Math.PI) * L.size * 0.4 };
    }
    return q;
  }

  /** Where the watering can is drawn now (the middle of its body). */
  get canAt() {
    return this.canHeld ? this.dragAt : this.layout.can;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    const sz = L.size;
    // the watering can, once there is a tree to water
    const c = L.can;
    if (this.planted > this.watered && Math.abs(p.x - c.x) < sz * 0.45 && Math.abs(p.y - c.y) < sz * 0.4) {
      this.canHeld = true;
      this.dragAt = { x: p.x, y: p.y };
      this.touched = true;
      this.sound('click', p.x);
      return;
    }
    const plant = this.plants.find(x => {
      if (x.hole >= 0 || x.back < BACK) return false;
      const q = L.slots[x.slot];
      return Math.abs(p.x - q.x) < sz * 0.35 && p.y < q.y + sz * 0.25 && p.y > q.y - sz * 0.9;
    });
    if (!plant) return;
    this.drag = plant;
    this.dragAt = { x: p.x, y: p.y + sz * 0.3 };
    this.touched = true;
    this.sound('click', p.x);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.drag) this.dragAt = { x: p.x, y: p.y + this.layout.size * 0.3 };
    else if (this.canHeld) this.dragAt = { x: p.x, y: p.y };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    this.canHeld = false;
    const plant = this.drag;
    if (!plant) return;
    this.drag = null;
    const i = this.holeUnder(this.dragAt);
    if (i < 0) return;   // not over an empty hole: back to the pile
    const L = this.layout;
    if (plant.good) {
      plant.hole = i;
      this.planted += 1;
      this.sound('shovel', L.holes[i].x);
      this.particles.burst(L.holes[i].x, L.holes[i].y, ['#795548', '#8d6e63', '#a1887f'], 10, 160);
    } else {
      plant.back = 0;
      plant.from = { ...this.dragAt };
      this.refusedT = 0;
      this.mistakes += 1;
      this.oops();
    }
  }

  /**
   * The empty hole under a point (generously), or −1.
   * @private
   * @param {{x: number, y: number}} q
   */
  holeUnder(q) {
    const L = this.layout;
    let best = -1;
    let bestD = L.size * 0.6;
    L.holes.forEach((h, i) => {
      if (this.plants.some(x => x.hole === i)) return;
      const d = Math.hypot(q.x - h.x, (q.y - h.y) * 0.7);
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  /**
   * The planted tree, not yet watered enough, under the spout of the can, or null.
   * @private
   */
  treeUnderSpout() {
    const L = this.layout;
    const c = this.canAt;
    const spout = { x: c.x - L.size * 0.42, y: c.y };
    return this.plants.find(x => x.hole >= 0 && x.water < DRINK
      && Math.abs(L.holes[x.hole].x - spout.x) < L.size * 0.4 && spout.y < L.holes[x.hole].y) ?? null;
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.refusedT += dt;
    this.particles.update(dt);
    for (const x of this.plants) x.back += dt;
    if (this.canHeld && !this.done) {
      const L = this.layout;
      const t = this.treeUnderSpout();
      if (t) {
        t.water += dt;
        // the drops
        if (Math.random() < dt * 25) {
          const c = this.canAt;
          this.particles.burst(c.x - L.size * 0.45, c.y - L.size * 0.05, ['#64b5f6', '#90caf9'], 1, 60);
        }
        if (t.water >= DRINK) {
          this.watered += 1;
          const h = L.holes[t.hole];
          this.particles.burst(h.x, h.y - L.size * 0.8, SPARKS, 16, 200);
          this.sound('sparkle', h.x);
          this.ctx.hud.setCounter('🌿', this.watered, this.config.trees);
          if (this.watered === this.config.trees) this.finish();
        }
      }
    }
  }

  /** @private */
  finish() {
    this.done = true;
    this.canHeld = false;
    this.ctx.world.train.react('joy');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 1, 0),
      result: this.mistakes ? 'Cireșii tineri sunt plantați și udați!' : 'Ai ales numai pomi tineri, din prima!',
      delay: 1.4,
    });
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const ui = stage.ui;
    const vw = stage.viewRight - stage.viewLeft;
    const sz = L.size;
    c.save();
    c.globalAlpha = this.fade;
    // the spring sky, the hills, the orchard in blossom behind, the grass
    c.fillStyle = '#bfe3f7';
    c.fillRect(stage.viewLeft, stage.viewTop, vw, stage.viewBottom - stage.viewTop);
    const far = L.y0 + sz * 0.15;
    c.fillStyle = '#9ccc65';
    c.fillRect(stage.viewLeft, far, vw, stage.viewBottom - far);
    for (let i = 0, x = stage.viewLeft + 40; x < stage.viewRight; i++, x += sz * 0.9) this.drawOrchardTree(c, x, far + sz * 0.15, sz * 0.75, i);
    c.fillStyle = '#7cb342';
    const near = L.holes[0].y - sz * 0.35;
    c.fillRect(stage.viewLeft, near, vw, stage.viewBottom - near);
    // the holes
    const under = this.drag ? this.holeUnder(this.dragAt) : -1;
    L.holes.forEach((h, i) => {
      c.fillStyle = '#6d4c41';
      c.beginPath();
      c.ellipse(h.x, h.y, sz * 0.32, sz * 0.1, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#4e342e';
      c.beginPath();
      c.ellipse(h.x, h.y + sz * 0.01, sz * 0.24, sz * 0.06, 0, 0, TAU);
      c.fill();
      if (i === under) {
        c.strokeStyle = '#ffb300';
        c.lineWidth = 6;
        c.beginPath();
        c.ellipse(h.x, h.y, sz * 0.38, sz * 0.14, 0, 0, TAU);
        c.stroke();
      }
    });
    // the plants: planted, in the pile, then the one in the finger
    for (const x of this.plants) if (x !== this.drag) this.drawPlant(c, x, L);
    if (this.drag) this.drawPlant(c, this.drag, L);
    const bubu = Math.max(60 * ui, sz * 0.4);
    drawBubu(c, L.left + bubu * 0.5, L.holes[0].y - bubu * 0.5, bubu);
    this.drawCan(c, L);
    this.particles.draw(c);
    if (this.refusedT < 2.2) {
      c.globalAlpha = this.fade * clamp((2.2 - this.refusedT) * 2, 0, 1);
      c.font = `800 ${Math.round(24 * ui)}px "Baloo 2", system-ui, sans-serif`;
      const text = 'O creangă uscată nu prinde rădăcini!';
      const w = c.measureText(text).width + 30 * ui;
      const y = L.holes[0].y - sz * 1.0;
      const cx = clamp(L.left + L.W / 2, L.left + w / 2, L.right - w / 2);
      fillRoundRect(c, cx - w / 2, y - 28 * ui, w, 40 * ui, 20 * ui, '#ffffff');
      c.textAlign = 'center';
      c.fillStyle = '#6d4c41';
      fillTextIcons(c, text, cx, y);
      c.globalAlpha = this.fade;
    }
    if (!this.touched) {
      const q = L.slots[this.plants.findIndex(x => x.good)];
      drawTouchNote(c, stage, q.x, q.y - sz * 0.95, 'Trage pomii tineri în gropi');
    } else if (this.planted > 0 && this.watered === 0 && !this.canHeld && this.planted === this.config.trees) {
      drawTouchNote(c, stage, L.can.x, L.can.y - sz * 0.4, 'Udă-i cu stropitoarea');
    }
    c.restore();
  }

  /**
   * A big cherry tree in blossom, behind the field.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} ground
   * @param {number} h
   * @param {number} i
   */
  drawOrchardTree(c, x, ground, h, i) {
    c.fillStyle = '#6d4c41';
    c.fillRect(x - h * 0.04, ground - h * 0.5, h * 0.08, h * 0.5);
    c.fillStyle = i % 2 ? '#fdeef4' : '#ffffff';
    fillCircle(c, x, ground - h * 0.7, h * 0.32);
    fillCircle(c, x - h * 0.25, ground - h * 0.55, h * 0.22);
    fillCircle(c, x + h * 0.25, ground - h * 0.58, h * 0.24);
    c.fillStyle = 'rgba(244,143,177,0.55)';
    for (let k = 0; k < 6; k++) fillCircle(c, x + Math.cos(k * 2.1 + i) * h * 0.25, ground - h * 0.65 + Math.sin(k * 1.7 + i) * h * 0.15, h * 0.04);
  }

  /**
   * A young cherry tree (buds, a ball of earth at the root until planted;
   * flowers once watered) or a dry stick (bare, crooked, grey).
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Plant} p
   * @param {any} L
   */
  drawPlant(c, p, L) {
    const q = this.plantAt(p);
    const sz = L.size;
    const x = q.x;
    const y = q.y;
    const h = sz * 0.85;
    c.lineCap = 'round';
    if (!p.good) {
      c.strokeStyle = p.back < BACK ? '#c62828' : '#9e9e9e';
      c.lineWidth = sz * 0.05;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + sz * 0.04, y - h * 0.45);
      c.lineTo(x - sz * 0.03, y - h * 0.8);
      c.moveTo(x + sz * 0.03, y - h * 0.5);
      c.lineTo(x + sz * 0.17, y - h * 0.68);
      c.stroke();
      return;
    }
    const grown = clamp(p.water / DRINK, 0, 1);
    // the ball of earth, until it is in its hole
    if (p.hole < 0) {
      c.fillStyle = '#795548';
      c.beginPath();
      c.ellipse(x, y - sz * 0.04, sz * 0.13, sz * 0.09, 0, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#6d4c41';
    c.lineWidth = sz * 0.045;
    c.beginPath();
    c.moveTo(x, y - sz * 0.02);
    c.lineTo(x, y - h);
    c.moveTo(x, y - h * 0.55);
    c.lineTo(x - sz * 0.16, y - h * 0.78);
    c.moveTo(x, y - h * 0.68);
    c.lineTo(x + sz * 0.17, y - h * 0.9);
    c.stroke();
    // the buds, and the flowers once watered
    const tips = [[0, -h], [-sz * 0.16, -h * 0.78], [sz * 0.17, -h * 0.9], [-sz * 0.07, -h * 0.66], [sz * 0.08, -h * 0.79]];
    for (const [dx, dy] of tips) {
      if (grown >= 1 || (p.hole >= 0 && grown > 0.3)) drawBlossom(c, x + dx, y + dy, sz * 0.07 * Math.max(0.6, grown), '#fce4ec', '#f06292');
      else {
        c.fillStyle = '#7cb342';
        fillCircle(c, x + dx, y + dy, sz * 0.03);
      }
    }
    if (p.water > 0 && p.water < DRINK) {
      // how much it has drunk: a little bar over it
      const w = sz * 0.5;
      fillRoundRect(c, x - w / 2, y - h - sz * 0.22, w, sz * 0.06, sz * 0.03, 'rgba(255,255,255,0.8)');
      fillRoundRect(c, x - w / 2, y - h - sz * 0.22, w * grown, sz * 0.06, sz * 0.03, '#42a5f5');
    }
  }

  /**
   * The green watering can (tilted while watering).
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawCan(c, L) {
    const q = this.canAt;
    const sz = L.size;
    const pouring = this.canHeld && this.treeUnderSpout();
    const ready = this.planted > this.watered;
    c.save();
    c.translate(q.x, q.y);
    c.rotate(pouring ? -0.45 : 0);
    c.globalAlpha *= ready || this.done ? 1 : 0.55;
    c.fillStyle = '#43a047';
    // the spout
    c.beginPath();
    c.moveTo(-sz * 0.15, sz * 0.08);
    c.lineTo(-sz * 0.42, -sz * 0.08);
    c.lineTo(-sz * 0.44, -sz * 0.03);
    c.lineTo(-sz * 0.15, sz * 0.14);
    c.closePath();
    c.fill();
    fillRoundRect(c, -sz * 0.47, -sz * 0.11, sz * 0.08, sz * 0.09, sz * 0.02, '#2e7d32');
    fillRoundRect(c, -sz * 0.18, -sz * 0.1, sz * 0.36, sz * 0.3, sz * 0.05, '#43a047');
    c.strokeStyle = '#2e7d32';
    c.lineWidth = sz * 0.04;
    c.beginPath();
    c.arc(sz * 0.04, -sz * 0.1, sz * 0.12, Math.PI, TAU);
    c.stroke();
    c.restore();
  }
}
