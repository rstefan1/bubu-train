/**
 * @file Station mission "the beach bag" (București Nord, before leaving).
 *
 * The first morning of the summer holidays: Bubu packs for the seaside.
 * Things lie on a blanket, the open beach bag waits beside it. The child
 * drags what is needed at the sea into the bag (the swimsuit, the hat, the
 * flip-flops, the sunglasses, the sun cream, the swim ring); a few winter
 * things got mixed in (the scarf, the mittens, the sled): dropped on the
 * bag they jump back out with a "Brrr! Asta e de iarnă!" (a gentle mistake).
 * The bag fills visibly, and the mission ends when everything for the sea is in.
 *
 * Configuration (besides id/title/text/fact):
 *   pack       the icons that go into the bag
 *   decoys     the icons that do not
 *   doneText
 */

import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { drawBubu } from '../train/bubu.js';
import { drawIcon, fillTextIcons } from '../ui/icons.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** Seconds a refused thing takes to jump back to its place. */
const BACK = 0.5;

/**
 * @typedef {object} Thing
 * @property {string} icon
 * @property {boolean} good       it goes into the bag
 * @property {boolean} packed
 * @property {number} slot        its place on the blanket
 * @property {number} back        seconds since it was refused (∞: not refused)
 * @property {{x: number, y: number}} from  where it was refused
 *
 * @typedef {import('./mission.js').MissionConfig & {pack: string[], decoys: string[], doneText: string}} BeachBagConfig
 */

export class BeachBagMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {BeachBagConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    const all = [...config.pack.map(icon => ({ icon, good: true })), ...config.decoys.map(icon => ({ icon, good: false }))]
      .sort(() => Math.random() - 0.5);
    /** @type {Thing[]} */
    this.things = all.map((t, slot) => ({ ...t, packed: false, slot, back: Infinity, from: { x: 0, y: 0 } }));
    /** @type {Thing | null} */
    this.drag = null;
    this.dragAt = { x: 0, y: 0 };
    this.packed = 0;
    this.mistakes = 0;
    this.time = 0;
    /** Seconds since the last refusal (for the "Brrr!" bubble). */
    this.brrr = 9;
    this.done = false;
    this.touched = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🎒', 0, this.config.pack.length);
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
    const tall = h > W;
    const n = this.things.length;
    const cols = tall ? 3 : Math.ceil(n / 3);
    const rows = Math.ceil(n / cols);
    // the blanket with the things, and the bag
    const blanket = tall
      ? { x: left, y: top, w: W, h: h * 0.56 }
      : { x: left, y: top + h * 0.06, w: W * 0.58, h: h * 0.88 };
    const bag = tall
      ? { x: left + W * 0.5, y: bottom - h * 0.03, w: Math.min(W * 0.6, h * 0.36) }
      : { x: left + W * 0.8, y: bottom - h * 0.08, w: Math.min(W * 0.3, h * 0.62) };
    const cell = Math.min(blanket.w / cols, blanket.h / rows);
    const icon = cell * 0.62;
    /** @type {Array<{x: number, y: number}>} */
    const slots = this.things.map((_, i) => ({
      x: blanket.x + blanket.w / 2 + ((i % cols) - (cols - 1) / 2) * cell,
      y: blanket.y + blanket.h / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * cell,
    }));
    return { top, bottom, left, right, W, h, blanket, bag, icon, slots, tall };
  }

  /** Whether a point is over the bag's opening (generously). */
  overBag(/** @type {number} */ x, /** @type {number} */ y) {
    const b = this.layout.bag;
    return Math.abs(x - b.x) < b.w * 0.65 && y > b.y - b.w * 1.25 && y < b.y;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    let best = null;
    let bestD = L.icon * 0.8;
    for (const t of this.things) {
      if (t.packed || t.back < BACK) continue;
      const q = L.slots[t.slot];
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) {
        best = t;
        bestD = d;
      }
    }
    if (!best) return;
    this.drag = best;
    this.dragAt = { x: p.x, y: p.y };
    this.touched = true;
    this.sound('click');
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.drag) this.dragAt = { x: p.x, y: p.y };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    const t = this.drag;
    if (!t) return;
    this.drag = null;
    if (!this.overBag(p.x, p.y)) return;   // dropped elsewhere: it goes back to the blanket
    if (t.good) {
      t.packed = true;
      this.packed += 1;
      const b = this.layout.bag;
      this.particles.burst(b.x, b.y - b.w * 0.8, SPARKS, 12, 200);
      this.sound('collect', b.x);
      this.ctx.hud.setCounter('🎒', this.packed, this.config.pack.length);
      if (this.packed === this.config.pack.length) this.finish();
    } else {
      t.back = 0;
      t.from = { x: p.x, y: p.y };
      this.brrr = 0;
      this.mistakes += 1;
      this.oops();
    }
  }

  /** @private */
  finish() {
    this.done = true;
    this.later(() => this.sound('sparkle'), 300);
    this.ctx.world.train.react('joy');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 2, 0),
      result: 'Geanta de plajă e gata!',
      delay: 1.2,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.brrr += dt;
    this.particles.update(dt);
    for (const t of this.things) t.back += dt;
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const ui = stage.ui;
    c.save();
    c.globalAlpha = this.fade;
    // Bubu's room: a warm wall, a wooden floor
    c.fillStyle = '#fff3e0';
    c.fillRect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
    c.fillStyle = '#d7a86e';
    const floor = L.tall ? L.blanket.y + L.blanket.h * 0.4 : L.top + L.h * 0.45;
    c.fillRect(stage.viewLeft, floor, stage.viewRight - stage.viewLeft, stage.viewBottom - floor);
    // the blanket: blue and white checks
    const B = L.blanket;
    fillRoundRect(c, B.x, B.y, B.w, B.h, 24, '#e3f2fd');
    c.save();
    c.beginPath();
    c.rect(B.x, B.y, B.w, B.h);
    c.clip();
    c.fillStyle = 'rgba(66,165,245,0.25)';
    for (let x = B.x; x < B.x + B.w; x += 60) c.fillRect(x, B.y, 30, B.h);
    for (let y = B.y; y < B.y + B.h; y += 60) c.fillRect(B.x, y, B.w, 30);
    c.restore();
    this.drawBag(c, L);
    // the things
    for (const t of this.things) {
      if (t.packed || t === this.drag) continue;
      const q = L.slots[t.slot];
      let x = q.x;
      let y = q.y;
      if (t.back < BACK) {
        const u = t.back / BACK;
        x = t.from.x + (q.x - t.from.x) * u;
        y = t.from.y + (q.y - t.from.y) * u - Math.sin(u * Math.PI) * L.icon;
      }
      drawIcon(c, t.icon, x, y, L.icon);
    }
    if (this.drag) drawIcon(c, this.drag.icon, this.dragAt.x, this.dragAt.y - L.icon * 0.2, L.icon * 1.15);
    this.particles.draw(c);
    if (this.brrr < 2) {
      const b = L.bag;
      const y = b.y - b.w * 1.45;
      c.globalAlpha = this.fade * clamp((2 - this.brrr) * 2, 0, 1);
      c.font = `800 ${Math.round(24 * ui)}px "Baloo 2", system-ui, sans-serif`;
      const text = 'Brrr! Asta e de iarnă!';
      const w = c.measureText(text).width + 30 * ui;
      fillRoundRect(c, clamp(b.x - w / 2, L.left, L.right - w), y - 26 * ui, w, 40 * ui, 20 * ui, '#ffffff');
      c.textAlign = 'center';
      c.fillStyle = '#1565c0';
      fillTextIcons(c, text, clamp(b.x, L.left + w / 2, L.right - w / 2), y + 2 * ui);
      c.globalAlpha = this.fade;
    }
    if (!this.touched) {
      const t = this.things.find(x => x.good) ?? this.things[0];
      const q = L.slots[t.slot];
      drawTouchNote(c, stage, q.x, q.y + L.icon * 0.6, 'Trage în geantă ce iei la mare', true);
    }
    c.restore();
  }

  /**
   * The striped beach bag (fuller as things go in), Bubu peeking beside it.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawBag(c, L) {
    const b = L.bag;
    const w = b.w;
    const h = w * 0.85;
    const x0 = b.x - w / 2;
    const y0 = b.y - h;
    const over = this.drag && this.overBag(this.dragAt.x, this.dragAt.y);
    drawBubu(c, b.x - w * 0.62, b.y - w * 0.18, w * 0.38);
    // the handles
    c.strokeStyle = '#8d6e63';
    c.lineWidth = w * 0.05;
    c.beginPath();
    c.arc(b.x - w * 0.18, y0, w * 0.17, Math.PI, TAU);
    c.arc(b.x + w * 0.18, y0, w * 0.17, Math.PI, TAU);
    c.stroke();
    // what sticks out of the bag, as it fills
    const inside = this.things.filter(t => t.packed);
    inside.forEach((t, i) => drawIcon(c, t.icon, x0 + w * (0.2 + (i % 4) * 0.2), y0 + w * 0.02 - Math.floor(i / 4) * w * 0.1, w * 0.26));
    // the body with its stripes
    c.save();
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x0 + w, y0);
    c.lineTo(x0 + w * 0.92, b.y);
    c.lineTo(x0 + w * 0.08, b.y);
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
    c.clip();
    c.fillStyle = '#ef5350';
    for (let i = 0; i < 6; i += 2) c.fillRect(x0, y0 + (h * i) / 6, w, h / 6);
    c.restore();
    c.strokeStyle = over ? '#ffb300' : 'rgba(0,0,0,0.2)';
    c.lineWidth = over ? 8 : 3;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x0 + w, y0);
    c.lineTo(x0 + w * 0.92, b.y);
    c.lineTo(x0 + w * 0.08, b.y);
    c.closePath();
    c.stroke();
  }
}
