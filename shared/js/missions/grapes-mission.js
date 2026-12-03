/**
 * @file Station mission "treading the grapes" (two hands in turn; the
 * autumn fair at Călimănești).
 *
 * At the fair, the grapes are trodden the old way: in a wooden tub, with
 * bare feet. Bubu stands in the tub; two big footprints at the bottom of the
 * screen are her left and right foot. The child presses them in turn, left,
 * right, left... (or the arrow keys): every step squashes the grapes and the
 * juice runs from the tub's spout into a jug. The same foot twice does
 * nothing but a little wobble and a "Acum celălalt picior!": the rhythm is
 * free, slow or fast, only the turns count. When the jug is full, everybody
 * gets a glass of sweet must.
 *
 * Configuration (besides id/title/text/fact):
 *   steps      how many steps fill the jug
 *   doneText
 */

import { TAU, approach, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawBubu } from '../train/bubu.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/**
 * @typedef {import('./mission.js').MissionConfig & {steps: number, doneText: string}} GrapesConfig
 */

export class GrapesMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {GrapesConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {'left' | 'right' | null} the foot that stepped last (null: none yet) */
    this.last = null;
    this.steps = 0;
    this.wrong = 0;
    /** How full the jug looks (it follows the steps smoothly). */
    this.shown = 0;
    /** Seconds since the last step, and since the last wrong one. */
    this.stepT = 9;
    this.wrongT = 9;
    this.time = 0;
    this.done = false;
    this.touched = false;
    this.particles = new Particles();
    this.onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.repeat || e.type !== 'keydown') return;
      if (e.code === 'ArrowLeft') this.step('left');
      else if (e.code === 'ArrowRight') this.step('right');
      else return;
      e.preventDefault();
    };
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🍇', 0, this.config.steps);
    window.addEventListener('keydown', this.onKey);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    const ui = stage.ui;
    // the two feet in the bottom corners, big enough for any thumb
    const fr = Math.min(W * 0.14, h * 0.11, 110 * ui);
    const feetY = bottom - fr * 1.25 - 34 * ui;
    const feet = { left: { x: left + W * 0.18, y: feetY }, right: { x: left + W * 0.82, y: feetY } };
    // the tub (with Bubu above it) in the middle of the room left, the jug beside it
    const zoneTop = top + h * 0.1;
    const zoneBottom = feetY - fr * (W > h ? 0.2 : 1.3);
    const zone = zoneBottom - zoneTop;
    const tw = Math.min(W * 0.42, zone * 0.85);
    const tub = { x: left + W * 0.44, y: zoneTop + zone / 2 + tw * 0.08, w: tw };
    const jug = { x: tub.x + tw * 0.85, y: tub.y, h: tw * 0.55 };
    return { top, bottom, left, W, h, fr, feet, tub, jug, ui, right: stage.viewRight };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    const L = this.layout;
    // whichever half of the screen was touched
    this.step(p.x < L.left + L.W / 2 ? 'left' : 'right');
  }

  /**
   * One step of Bubu's.
   * @private
   * @param {'left' | 'right'} foot
   */
  step(foot) {
    if (this.done) return;
    this.touched = true;
    if (foot === this.last) {
      this.wrong += 1;
      this.wrongT = 0;
      this.sound('tock');
      return;
    }
    this.last = foot;
    this.steps += 1;
    this.stepT = 0;
    const L = this.layout;
    const x = L.tub.x + (foot === 'left' ? -1 : 1) * L.tub.w * 0.18;
    this.particles.burst(x, L.tub.y - L.tub.w * 0.12, ['#7b1fa2', '#9c27b0', '#4a148c'], 6, 160);
    this.sound('crunch', x);
    this.ctx.hud.setCounter('🍇', Math.min(this.steps, this.config.steps), this.config.steps);
    if (this.steps >= this.config.steps) this.finish();
  }

  /** @private */
  finish() {
    this.done = true;
    const L = this.layout;
    this.particles.burst(L.jug.x, L.jug.y - L.jug.h, SPARKS, 24, 260);
    this.ctx.world.train.react('joy');
    this.later(() => this.sound('success'), 400);
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.wrong, 6, 2),
      result: 'Cana e plină de must dulce!',
      delay: 1.4,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.wrongT += dt;
    this.particles.update(dt);
    this.shown = approach(this.shown, clamp(this.steps / this.config.steps, 0, 1), 3, dt);
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    // the fair's yard: a vine pergola above, warm ground
    c.fillStyle = '#f3e5c8';
    c.fillRect(L.left, stage.viewTop, L.W, stage.viewBottom - stage.viewTop);
    c.fillStyle = '#7cb342';
    for (let x = L.left; x < L.right; x += 70) {
      c.beginPath();
      c.ellipse(x + 35, L.top + 10, 50, 34, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#6a1b9a';
      for (const [u, v] of [[0, 0], [-8, 10], [8, 10], [0, 20]]) fillCircle(c, x + 35 + u, L.top + 40 + v, 7);
      c.fillStyle = '#7cb342';
    }
    this.drawTub(c, L);
    this.drawJug(c, L);
    this.drawFeet(c, L);
    this.particles.draw(c);
    if (this.wrongT < 1.4) {
      c.globalAlpha = this.fade * clamp((1.4 - this.wrongT) * 2, 0, 1);
      c.font = `800 ${Math.round(28 * L.ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#6a1b9a';
      fillTextIcons(c, 'Acum celălalt picior!', L.left + L.W / 2, L.tub.y + L.tub.w * 0.62);
      c.globalAlpha = this.fade;
    }
    if (!this.touched) drawTouchNote(c, stage, L.feet.left.x, L.feet.left.y - L.fr * 1.1, 'Stânga, dreapta, pe rând!');
    c.restore();
  }

  /**
   * The wooden tub full of grapes, with Bubu stepping in it.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawTub(c, L) {
    const t = L.tub;
    const lean = this.last === 'left' ? -1 : this.last === 'right' ? 1 : 0;
    const bounce = this.stepT < 0.25 ? Math.sin((this.stepT / 0.25) * Math.PI) * t.w * 0.04 : 0;
    const wobble = this.wrongT < 0.5 ? Math.sin(this.wrongT * 30) * 0.12 : 0;
    // the grapes level goes down as they are trodden
    const level = 0.12 - this.shown * 0.08;
    drawBubu(c, t.x, t.y - t.w * (0.18 + level) + bounce, t.w * 0.42, lean * 0.12 + wobble, this.stepT < 0.2 ? 0.15 : 0);
    c.fillStyle = '#6a1b9a';
    c.beginPath();
    c.ellipse(t.x, t.y - t.w * level, t.w * 0.48, t.w * 0.1, 0, 0, TAU);
    c.fill();
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? '#8e24aa' : '#4a148c';
      fillCircle(c, t.x + (i - 4) * t.w * 0.1, t.y - t.w * (level + 0.02) + Math.sin(i * 2) * 4, t.w * 0.05);
    }
    // the staves and hoops
    c.fillStyle = '#a1673a';
    c.beginPath();
    c.moveTo(t.x - t.w * 0.5, t.y - t.w * 0.1);
    c.lineTo(t.x + t.w * 0.5, t.y - t.w * 0.1);
    c.lineTo(t.x + t.w * 0.42, t.y + t.w * 0.45);
    c.lineTo(t.x - t.w * 0.42, t.y + t.w * 0.45);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(70,40,20,0.4)';
    c.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(t.x + i * t.w * 0.13, t.y - t.w * 0.1);
      c.lineTo(t.x + i * t.w * 0.11, t.y + t.w * 0.45);
      c.stroke();
    }
    c.fillStyle = '#546e7a';
    c.fillRect(t.x - t.w * 0.49, t.y - t.w * 0.02, t.w * 0.98, t.w * 0.04);
    c.fillRect(t.x - t.w * 0.44, t.y + t.w * 0.33, t.w * 0.88, t.w * 0.04);
    // the spout, and the juice running while Bubu treads
    c.fillStyle = '#795548';
    c.fillRect(t.x + t.w * 0.4, t.y + t.w * 0.28, t.w * 0.16, t.w * 0.06);
    if (this.stepT < 0.6 && !this.done) {
      c.strokeStyle = '#8e24aa';
      c.lineWidth = Math.max(3, t.w * 0.025);
      c.beginPath();
      c.moveTo(t.x + t.w * 0.55, t.y + t.w * 0.32);
      c.quadraticCurveTo(L.jug.x - t.w * 0.05, t.y + t.w * 0.34, L.jug.x - t.w * 0.04, L.jug.y + t.w * 0.45 - L.jug.h * 0.8);
      c.stroke();
    }
  }

  /**
   * The glass jug, filling with purple must.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawJug(c, L) {
    const j = L.jug;
    const w = j.h * 0.62;
    const base = L.tub.y + L.tub.w * 0.45;
    const x0 = j.x - w / 2;
    const y0 = base - j.h;
    fillRoundRect(c, x0, y0, w, j.h, w * 0.18, 'rgba(255,255,255,0.6)');
    const fill = this.shown * j.h * 0.88;
    fillRoundRect(c, x0 + 4, base - 4 - fill, w - 8, fill, w * 0.12, '#7b1fa2');
    c.strokeStyle = 'rgba(80,80,90,0.6)';
    c.lineWidth = 3;
    c.strokeRect(x0, y0, w, j.h);
    c.beginPath();
    c.arc(x0 + w, y0 + j.h * 0.45, j.h * 0.2, -Math.PI / 2, Math.PI / 2);
    c.stroke();
  }

  /**
   * The two footprint buttons; the one to press next glows.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawFeet(c, L) {
    for (const side of /** @type {Array<'left' | 'right'>} */ (['left', 'right'])) {
      const f = L.feet[side];
      const next = !this.done && this.last !== side;
      const pressed = this.last === side && this.stepT < 0.15;
      if (next) {
        c.fillStyle = `rgba(255,213,79,${0.35 + 0.25 * Math.sin(this.time * 6)})`;
        fillCircle(c, f.x, f.y, L.fr * 1.25);
      }
      c.fillStyle = 'rgba(0,0,0,0.18)';
      fillCircle(c, f.x, f.y + 6, L.fr);
      c.fillStyle = pressed ? '#ffe0b2' : '#ffffff';
      fillCircle(c, f.x, f.y + (pressed ? 4 : 0), L.fr);
      // the footprint: a sole and five toes (mirrored for the right foot)
      const k = side === 'left' ? -1 : 1;
      const y = f.y + (pressed ? 4 : 0);
      c.fillStyle = '#8d6e63';
      c.beginPath();
      c.ellipse(f.x, y + L.fr * 0.12, L.fr * 0.3, L.fr * 0.48, k * 0.15, 0, TAU);
      c.fill();
      for (let i = 0; i < 5; i++) fillCircle(c, f.x + k * (i - 2) * L.fr * 0.13 - k * L.fr * 0.04, y - L.fr * 0.48 + Math.abs(i - 1) * L.fr * 0.05, L.fr * (i === 0 ? 0.11 : 0.08));
      c.font = `800 ${Math.round(20 * L.ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#5d4037';
      c.fillText(side === 'left' ? 'Stânga' : 'Dreapta', f.x, f.y + L.fr + 26 * L.ui);
    }
  }

  dispose() {
    super.dispose();
    window.removeEventListener('keydown', this.onKey);
  }
}
