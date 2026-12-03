/**
 * @file Station mission "the autumn fair" (Călimănești, the end of the
 * harvest train).
 *
 * The fair's stalls stand in a row, each with its seller and, on a card,
 * the order they sent: a place for every fruit they want (two apples and a
 * pumpkin...). At the bottom wait the four crates brought by the train:
 * apples, quinces, pumpkins, grapes. The child drags a fruit from a crate to
 * a stall: if the stall still needs it, it fills one of the places on the
 * card; if not, it jumps back with "Nu am cerut asta!" (a gentle mistake).
 * Counting is part of the game: the card shows how many are still needed.
 * When a stall has everything, its seller cheers; when all of them have,
 * the fair opens.
 *
 * Configuration (besides id/title/text/fact):
 *   stalls     [{name, wants: {apples?, quinces?, pumpkins?, grapes?}}]
 *   doneText
 */

import { clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawIcon, fillTextIcons } from '../ui/icons.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** @typedef {'apples' | 'quinces' | 'pumpkins' | 'grapes'} Fruit */
/** @type {Fruit[]} */
const FRUITS = ['apples', 'quinces', 'pumpkins', 'grapes'];
/** @type {Record<Fruit, string>} */
const ICON = { apples: '🍎', quinces: '🍐', pumpkins: '🎃', grapes: '🍇' };
const AWNINGS = ['#e53935', '#43a047', '#1e88e5', '#8e24aa'];
const SELLERS = [
  { skin: '#f1c7a3', scarf: '#c62828' },
  { skin: '#e0ac84', scarf: '#2e7d32' },
  { skin: '#f6d2b4', scarf: '#6a1b9a' },
];

/**
 * @typedef {{name: string, wants: Partial<Record<Fruit, number>>}} StallSpec
 * @typedef {{name: string, slots: Array<{fruit: Fruit, filled: boolean}>, cheer: number}} Stall
 * @typedef {import('./mission.js').MissionConfig & {stalls: StallSpec[], doneText: string}} HarvestFairConfig
 */

export class HarvestFairMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {HarvestFairConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Stall[]} */
    this.stalls = config.stalls.map(s => ({
      name: s.name,
      slots: FRUITS.flatMap(f => Array.from({ length: s.wants[f] ?? 0 }, () => ({ fruit: f, filled: false }))),
      cheer: -1,
    }));
    this.total = this.stalls.reduce((n, s) => n + s.slots.length, 0);
    this.given = 0;
    this.mistakes = 0;
    /** @type {{fruit: Fruit, x: number, y: number} | null} */
    this.drag = null;
    /** @type {{fruit: Fruit, x: number, y: number, tx: number, ty: number, t: number} | null} a fruit jumping back */
    this.back = null;
    /** Seconds since the last refusal, and where (for the "Nu am cerut asta!" bubble). */
    this.refused = 9;
    this.refusedAt = 0;
    this.time = 0;
    this.done = false;
    this.touched = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🧺', 0, this.total);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom - 12;
    const left = stage.viewLeft + 12;
    const right = stage.viewRight - 12;
    const W = right - left;
    const h = bottom - top;
    const n = this.stalls.length;
    const sw = W / n;
    const sh = h * 0.6;
    const stalls = this.stalls.map((_, i) => ({ x: left + i * sw + sw * 0.05, y: top, w: sw * 0.9, h: sh }));
    const icon = Math.min(sw * 0.24, sh * 0.2, 84);
    // the crates of the train, in a row at the bottom
    const cw = Math.min(W / 4 - 12, (h - sh) * 0.9, 190);
    const crates = FRUITS.map((f, i) => ({ fruit: f, x: left + W / 2 + (i - 2) * (cw + 12) + 6, y: bottom - cw * 0.8, w: cw, h: cw * 0.75 }));
    return { top, bottom, left, right, W, h, stalls, crates, icon };
  }

  /** The places of a stall's order card (stage units). */
  slotsOf(/** @type {number} */ i) {
    const L = this.layout;
    const s = L.stalls[i];
    const n = this.stalls[i].slots.length;
    const per = Math.max(1, Math.min(n, Math.floor((s.w * 0.86) / (L.icon * 1.15))));
    const rows = Math.ceil(n / per);
    return this.stalls[i].slots.map((_, k) => {
      const r = Math.floor(k / per);
      const inRow = Math.min(per, n - r * per);
      return {
        x: s.x + s.w / 2 + ((k % per) - (inRow - 1) / 2) * L.icon * 1.15,
        y: s.y + s.h * 0.76 + (r - (rows - 1) / 2) * L.icon * 1.15,
      };
    });
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    const crate = L.crates.find(c => p.x > c.x - 10 && p.x < c.x + c.w + 10 && p.y > c.y - 20 && p.y < c.y + c.h + 10);
    if (!crate) return;
    this.drag = { fruit: crate.fruit, x: p.x, y: p.y };
    this.touched = true;
    this.sound('click');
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
    this.drag = null;
    const L = this.layout;
    const i = L.stalls.findIndex(s => p.x > s.x && p.x < s.x + s.w && p.y > s.y && p.y < s.y + s.h + 30);
    if (i < 0) return;
    const stall = this.stalls[i];
    const slot = stall.slots.find(q => q.fruit === d.fruit && !q.filled);
    const crate = /** @type {{x: number, y: number, w: number}} */ (L.crates.find(c => c.fruit === d.fruit));
    if (!slot) {
      this.mistakes += 1;
      this.refused = 0;
      this.refusedAt = i;
      this.back = { fruit: d.fruit, x: p.x, y: p.y, tx: crate.x + crate.w / 2, ty: crate.y, t: 0 };
      this.oops();
      return;
    }
    slot.filled = true;
    this.given += 1;
    const q = this.slotsOf(i)[stall.slots.indexOf(slot)];
    this.particles.burst(q.x, q.y, SPARKS, 8, 150);
    this.sound('collect', q.x);
    this.ctx.hud.setCounter('🧺', this.given, this.total);
    if (stall.slots.every(x => x.filled)) {
      stall.cheer = 0;
      this.later(() => this.sound('chime'), 200);
    }
    if (this.given === this.total) this.finish();
  }

  /** @private */
  finish() {
    this.done = true;
    this.ctx.world.train.react('joy');
    this.later(() => this.sound('finale'), 500);
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 3, 0),
      result: 'Toate tarabele au primit ce au cerut!',
      delay: 1.5,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.refused += dt;
    this.particles.update(dt);
    for (const s of this.stalls) if (s.cheer >= 0) s.cheer += dt;
    if (this.back && (this.back.t += dt) > 0.45) this.back = null;
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const ui = stage.ui;
    c.save();
    c.globalAlpha = this.fade;
    // the town square in autumn: sky, cobbles
    c.fillStyle = '#d6e9f2';
    c.fillRect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
    c.fillStyle = '#c9b79c';
    const ground = L.top + L.h * 0.45;
    c.fillRect(stage.viewLeft, ground, stage.viewRight - stage.viewLeft, stage.viewBottom - ground);
    c.fillStyle = 'rgba(120,100,80,0.18)';
    for (let y = ground + 20; y < stage.viewBottom; y += 36) {
      for (let x = stage.viewLeft + ((y / 36) % 2) * 30; x < stage.viewRight; x += 60) fillRoundRect(c, x, y, 50, 26, 8, 'rgba(120,100,80,0.18)');
    }
    this.stalls.forEach((s, i) => this.drawStall(c, s, i, L, ui));
    // the crates from the train
    for (const k of L.crates) {
      fillRoundRect(c, k.x, k.y, k.w, k.h, 10, '#c58b4e');
      c.fillStyle = 'rgba(110,60,20,0.35)';
      c.fillRect(k.x, k.y + k.h * 0.45, k.w, 4);
      for (let j = 0; j < 3; j++) drawIcon(c, ICON[k.fruit], k.x + k.w * (0.25 + j * 0.25), k.y + k.h * 0.12 - (j % 2) * 8, k.w * 0.34);
    }
    if (this.back) {
      const u = this.back.t / 0.45;
      drawIcon(c, ICON[this.back.fruit], this.back.x + (this.back.tx - this.back.x) * u, this.back.y + (this.back.ty - this.back.y) * u - Math.sin(u * Math.PI) * 60, L.icon);
    }
    if (this.drag) drawIcon(c, ICON[this.drag.fruit], this.drag.x, this.drag.y - L.icon * 0.3, L.icon * 1.2);
    this.particles.draw(c);
    if (this.refused < 1.8) {
      const s = L.stalls[this.refusedAt];
      c.globalAlpha = this.fade * clamp((1.8 - this.refused) * 2, 0, 1);
      c.font = `800 ${Math.round(22 * ui)}px "Baloo 2", system-ui, sans-serif`;
      const text = 'Nu am cerut asta!';
      const w = c.measureText(text).width + 24 * ui;
      const x = clamp(s.x + s.w / 2, L.left + w / 2, L.right - w / 2);
      fillRoundRect(c, x - w / 2, s.y + s.h * 0.3, w, 38 * ui, 19 * ui, '#ffffff');
      c.textAlign = 'center';
      c.fillStyle = '#bf360c';
      c.fillText(text, x, s.y + s.h * 0.3 + 26 * ui);
      c.globalAlpha = this.fade;
    }
    if (!this.touched) {
      const k = L.crates[0];
      drawTouchNote(c, stage, k.x + k.w / 2, k.y - 10, 'Trage fructele la tarabe');
    }
    c.restore();
  }

  /**
   * A stall: the striped awning, the seller, the order card with its places.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Stall} s
   * @param {number} i
   * @param {any} L
   * @param {number} ui
   */
  drawStall(c, s, i, L, ui) {
    const r = L.stalls[i];
    const hop = s.cheer >= 0 && s.cheer < 1.2 ? Math.abs(Math.sin(s.cheer * 9)) * 14 : 0;
    // the seller behind the counter
    const look = SELLERS[i % SELLERS.length];
    const px = r.x + r.w / 2;
    const py = r.y + r.h * 0.42 - hop;
    c.fillStyle = look.scarf;
    fillRoundRect(c, px - r.w * 0.16, py, r.w * 0.32, r.h * 0.2, 12, look.scarf);
    c.fillStyle = look.skin;
    fillCircle(c, px, py - r.h * 0.04, r.h * 0.075);
    c.fillStyle = look.scarf;
    c.beginPath();
    c.arc(px, py - r.h * 0.06, r.h * 0.085, Math.PI, 0);
    c.fill();
    c.fillStyle = '#3b4250';
    fillCircle(c, px - r.h * 0.025, py - r.h * 0.035, r.h * 0.009 + 1);
    fillCircle(c, px + r.h * 0.025, py - r.h * 0.035, r.h * 0.009 + 1);
    // the posts and the awning
    c.fillStyle = '#795548';
    c.fillRect(r.x + 6, r.y + r.h * 0.12, 8, r.h * 0.88);
    c.fillRect(r.x + r.w - 14, r.y + r.h * 0.12, 8, r.h * 0.88);
    const stripes = 6;
    for (let k = 0; k < stripes; k++) {
      c.fillStyle = k % 2 ? '#ffffff' : AWNINGS[i % AWNINGS.length];
      c.fillRect(r.x + (k * r.w) / stripes, r.y, r.w / stripes + 1, r.h * 0.14);
      c.beginPath();
      c.arc(r.x + ((k + 0.5) * r.w) / stripes, r.y + r.h * 0.14, r.w / stripes / 2, 0, Math.PI);
      c.fill();
    }
    // the counter with the order card
    const done = s.slots.every(q => q.filled);
    fillRoundRect(c, r.x, r.y + r.h * 0.45, r.w, r.h * 0.55, 10, done ? '#fff3c4' : '#fdf6e3');
    c.strokeStyle = done ? '#66bb6a' : '#d7c4a0';
    c.lineWidth = done ? 5 : 3;
    c.strokeRect(r.x + 2, r.y + r.h * 0.45 + 2, r.w - 4, r.h * 0.55 - 4);
    c.font = `800 ${Math.round(18 * ui)}px "Baloo 2", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = '#5d4037';
    fillTextIcons(c, done ? `${s.name} ✅` : s.name, r.x + r.w / 2, r.y + r.h * 0.45 + 24 * ui);
    const places = this.slotsOf(i);
    s.slots.forEach((q, k) => {
      const p = places[k];
      if (q.filled) drawIcon(c, ICON[q.fruit], p.x, p.y, L.icon);
      else {
        c.save();
        c.globalAlpha *= 0.3;
        drawIcon(c, ICON[q.fruit], p.x, p.y, L.icon);
        c.restore();
        c.strokeStyle = 'rgba(93,64,55,0.45)';
        c.lineWidth = 2;
        c.setLineDash([6, 5]);
        c.strokeRect(p.x - L.icon * 0.52, p.y - L.icon * 0.52, L.icon * 1.04, L.icon * 1.04);
        c.setLineDash([]);
      }
    });
  }
}
