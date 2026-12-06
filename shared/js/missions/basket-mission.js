/**
 * @file Station mission "the apple basket" (Podu Olt).
 *
 * In the orchard by the station the apples are ripe and fall from the
 * trees. Bubu holds a basket at the bottom of the screen: it follows the
 * finger left and right (anywhere on the screen, or the arrow keys). Red
 * apples go into the basket; now and then a wormy apple falls too (brown,
 * spotted, with a little worm looking out): caught, it is thrown away with
 * a "Bleah!" (a gentle mistake). Missed apples cost nothing. The apples fall
 * slowly, one at a time, so it is a calm game of moving, not of reflexes.
 * When the basket is full, the apples are loaded on the train.
 *
 * Configuration (besides id/title/text/fact):
 *   apples     how many good apples fill the basket
 *   flag       set when the basket is full (the apples go on the wagon)
 *   doneText
 */

import { drawLandscape } from '../gfx/scenes/scenery.js';
import { TAU, approach, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle } from '../gfx/shapes.js';
import { drawBubu } from '../train/bubu.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** Seconds an apple takes to fall the whole height, and between two apples. */
const FALL = 3.4;
const EVERY = 1.1;
/** One apple in this many is wormy (on average). */
const WORMY = 3.5;

/**
 * @typedef {{u: number, y: number, wormy: boolean, spin: number}} Apple  u: 0..1 across, y: 0..1 down
 * @typedef {import('./mission.js').MissionConfig & {apples: number, flag: string, doneText: string}} BasketConfig
 */

export class BasketMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {BasketConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Apple[]} */
    this.apples = [];
    /** Where the basket is (0..1 across), and where the finger wants it. */
    this.u = 0.5;
    this.want = 0.5;
    this.caught = 0;
    this.mistakes = 0;
    this.nextIn = 0.6;
    /** Seconds since a wormy apple was caught (for the "Bleah!"). */
    this.yuck = 9;
    this.time = 0;
    this.done = false;
    this.touched = false;
    /** The keys held down (arrows). */
    this.keys = { left: false, right: false };
    this.particles = new Particles();
    this.onKey = (/** @type {KeyboardEvent} */ e) => {
      const down = e.type === 'keydown';
      if (e.code === 'ArrowLeft') this.keys.left = down;
      else if (e.code === 'ArrowRight') this.keys.right = down;
      else return;
      e.preventDefault();
      this.touched = true;
    };
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🍎', 0, this.config.apples);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    const s = Math.min(W * 0.09, h * 0.12) * Math.min(1.3, stage.ui);
    // the apples fall from the trees' crowns down to the basket's rim
    const from = top + h * 0.12;
    const rim = bottom - s * 1.6;
    const margin = Math.max(s * 2.8, W * 0.1);
    return { top, bottom, left, W, h, s, from, rim, margin, right: stage.viewRight };
  }

  /** The x of a place across the orchard (0..1). */
  xAt(/** @type {number} */ u) {
    const L = this.layout;
    return L.left + L.margin + u * (L.W - L.margin * 2);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    this.touched = true;
    this.follow(p);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (p.type === 'mouse' || this.touched) this.follow(p);
  }

  /**
   * @private
   * @param {{x: number}} p
   */
  follow(p) {
    const L = this.layout;
    this.want = clamp((p.x - L.left - L.margin) / (L.W - L.margin * 2), 0, 1);
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.yuck += dt;
    this.particles.update(dt);
    if (this.done) return;
    if (this.keys.left) this.want = Math.max(0, this.want - dt * 0.9);
    if (this.keys.right) this.want = Math.min(1, this.want + dt * 0.9);
    this.u = approach(this.u, this.want, 2.2, dt);
    if ((this.nextIn -= dt) <= 0) {
      this.nextIn = EVERY * (0.8 + Math.random() * 0.4);
      // never two wormy ones in a row
      const last = this.apples[this.apples.length - 1];
      const wormy = !(last && last.wormy) && Math.random() < 1 / WORMY;
      this.apples.push({ u: Math.random(), y: 0, wormy, spin: Math.random() * TAU });
    }
    const L = this.layout;
    const reach = (L.s * 1.2) / (L.W - L.margin * 2);
    for (const a of this.apples) {
      a.y += dt / FALL;
      a.spin += dt * 2;
    }
    for (let i = this.apples.length - 1; i >= 0; i--) {
      const a = this.apples[i];
      const y = L.from + (L.rim - L.from) * a.y;
      if (y >= L.rim && y < L.rim + L.s * 0.5 && Math.abs(a.u - this.u) < reach) {
        this.apples.splice(i, 1);
        this.catchApple(a);
        // the last apple filled the basket: the others are gone (see finish)
        if (this.done) break;
      } else if (y > L.bottom + 40) {
        this.apples.splice(i, 1);
      }
    }
  }

  /**
   * @private
   * @param {Apple} a
   */
  catchApple(a) {
    const L = this.layout;
    const x = this.xAt(this.u);
    if (a.wormy) {
      this.mistakes += 1;
      this.yuck = 0;
      this.particles.burst(x, L.rim, ['#8d6e63', '#a1887f'], 10, 160);
      this.oops();
      return;
    }
    this.caught += 1;
    this.particles.burst(x, L.rim, SPARKS, 6, 140);
    this.sound('collect', x);
    this.ctx.hud.setCounter('🍎', this.caught, this.config.apples);
    if (this.caught >= this.config.apples) this.finish();
  }

  /** @private */
  finish() {
    this.done = true;
    this.apples.length = 0;
    this.ctx.state.setFlag(this.config.flag);
    this.ctx.world.train.react('joy');
    this.later(() => this.sound('success'), 300);
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 3, 1),
      result: 'Coșul e plin de mere roșii!',
      delay: 1,
    });
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    // the autumn sky, the grass, the trees' crowns at the top
    drawLandscape(c, stage, 'autumn', L.bottom - L.h * 0.25);
    this.drawTrees(c, L);
    // the apples
    for (const a of this.apples) this.drawApple(c, this.xAt(a.u), L.from + (L.rim - L.from) * a.y, L.s * 0.4, a.wormy, a.spin);
    // Bubu with the basket
    const x = this.xAt(this.u);
    // Bubu walks beside the basket, holding it by its handle
    const bx = x - L.s * 1.9;
    drawBubu(c, bx, L.rim + L.s * 0.25, L.s * 1.5);
    c.strokeStyle = '#8d5524';
    c.lineWidth = Math.max(3, L.s * 0.1);
    c.beginPath();
    c.moveTo(bx + L.s * 0.6, L.rim + L.s * 0.2);
    c.lineTo(x - L.s * 1.1, L.rim + L.s * 0.1);
    c.stroke();
    this.drawBasket(c, x, L.rim, L.s);
    this.particles.draw(c);
    if (this.yuck < 1.5) {
      c.globalAlpha = this.fade * clamp((1.5 - this.yuck) * 2, 0, 1);
      c.font = `900 ${Math.round(34 * stage.ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#6d4c41';
      c.fillText('Bleah! Viermănos!', x, L.rim - L.s * 1.4 - this.yuck * 30);
      c.globalAlpha = this.fade;
    }
    if (!this.touched) drawTouchNote(c, stage, x, L.rim - L.s * 1.1, 'Mișcă degetul stânga-dreapta');
    c.restore();
  }

  /**
   * The crowns of the apple trees along the top, with apples still hanging.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawTrees(c, L) {
    const n = Math.max(3, Math.round(L.W / 320));
    for (let i = 0; i < n; i++) {
      const x = L.left + ((i + 0.5) / n) * L.W;
      const r = (L.W / n) * 0.62;
      c.fillStyle = i % 2 ? '#7cb342' : '#689f38';
      c.beginPath();
      c.ellipse(x, L.from - r * 0.3, r, r * 0.75, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#e5a03a';
      fillCircle(c, x - r * 0.5, L.from - r * 0.2, r * 0.18);
      c.fillStyle = '#e53935';
      for (let k = 0; k < 5; k++) fillCircle(c, x + Math.cos(k * 2.3 + i) * r * 0.6, L.from - r * 0.3 + Math.sin(k * 1.7 + i) * r * 0.4, L.s * 0.16);
    }
  }

  /**
   * An apple: red with a leaf, or wormy (brown, spotted, a worm looking out).
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} y
   * @param {number} r
   * @param {boolean} wormy
   * @param {number} spin
   */
  drawApple(c, x, y, r, wormy, spin) {
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(spin) * 0.3);
    c.fillStyle = wormy ? '#8d6e63' : '#e53935';
    c.beginPath();
    c.arc(-r * 0.35, 0, r * 0.8, 0, TAU);
    c.arc(r * 0.35, 0, r * 0.8, 0, TAU);
    c.fill();
    c.strokeStyle = '#5d4037';
    c.lineWidth = Math.max(2, r * 0.12);
    c.beginPath();
    c.moveTo(0, -r * 0.6);
    c.lineTo(r * 0.1, -r * 1.1);
    c.stroke();
    if (wormy) {
      c.fillStyle = '#5d4037';
      fillCircle(c, -r * 0.4, -r * 0.1, r * 0.16);
      fillCircle(c, r * 0.3, r * 0.35, r * 0.12);
      // the worm, looking out of its hole
      c.fillStyle = '#3e2723';
      fillCircle(c, r * 0.45, -r * 0.2, r * 0.22);
      c.strokeStyle = '#9ccc65';
      c.lineWidth = r * 0.24;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(r * 0.45, -r * 0.2);
      c.quadraticCurveTo(r * 1.1, -r * 0.6, r * 1.05, -r * 1.05);
      c.stroke();
      c.fillStyle = '#111111';
      fillCircle(c, r * 1.1, -r * 1.05, r * 0.06);
    } else {
      c.fillStyle = '#43a047';
      c.beginPath();
      c.ellipse(r * 0.35, -r * 1, r * 0.35, r * 0.16, -0.5, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.45)';
      fillCircle(c, -r * 0.5, -r * 0.25, r * 0.2);
    }
    c.restore();
  }

  /**
   * The wicker basket, fuller as apples go in.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} rim
   * @param {number} s
   */
  drawBasket(c, x, rim, s) {
    const w = s * 1.25;
    const fill = clamp(this.caught / this.config.apples, 0, 1);
    // the apples inside, peeking over the rim
    c.fillStyle = '#e53935';
    const shown = Math.round(fill * 7);
    for (let i = 0; i < shown; i++) fillCircle(c, x - w * 0.7 + (i % 4) * w * 0.47, rim - s * 0.05 - Math.floor(i / 4) * s * 0.18, s * 0.2);
    c.fillStyle = '#c68642';
    c.beginPath();
    c.moveTo(x - w, rim);
    c.lineTo(x + w, rim);
    c.lineTo(x + w * 0.78, rim + s * 0.9);
    c.lineTo(x - w * 0.78, rim + s * 0.9);
    c.closePath();
    c.fill();
    c.strokeStyle = '#8d5524';
    c.lineWidth = Math.max(2, s * 0.06);
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(x - w + (w * 0.22 * i) / 4, rim + (s * 0.9 * i) / 4);
      c.lineTo(x + w - (w * 0.22 * i) / 4, rim + (s * 0.9 * i) / 4);
      c.stroke();
    }
    c.lineWidth = Math.max(3, s * 0.12);
    c.beginPath();
    c.moveTo(x - w, rim);
    c.lineTo(x + w, rim);
    c.stroke();
  }

  dispose() {
    super.dispose();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
  }
}
