/**
 * @file Station mission "egg tapping" (Anina, after the Resurrection).
 *
 * At the Easter table, everyone taps eggs: "Hristos a înviat!" —
 * "Adevărat a înviat!". The child's egg (one of those painted at Oravița,
 * if the journey began there) faces another egg. The child holds the finger
 * down (anywhere, or Space) and the force gauge fills slowly; letting go
 * swings the egg into the other one. With the needle in the green, the other
 * egg cracks; too gently, the eggs only clink ("Mai tare!"); too hard, the
 * child's own egg gets a little crack ("Mai încet!"). It is never lost: the
 * child simply tries again, and the stars count the tries.
 *
 * The gauge does not swing back and forth: it fills and then stays full,
 * so there is no reaction test, only choosing when to let go.
 *
 * Configuration (besides id/title/text/fact):
 *   rounds     who the child taps eggs with: [{name, dye}]
 *   doneText
 */

import { approach, clamp } from '../core/math.js';
import { Particles } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillRoundRect, glow } from '../gfx/shapes.js';
import { drawEgg, EGG_DYES } from '../gfx/spring.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/** Seconds the gauge takes to fill. */
const FILL = 1.9;
/** The green part of the gauge, in every round (a little narrower each time). */
const ZONES = [[0.4, 0.85], [0.45, 0.82], [0.5, 0.8]];
/** Seconds of the swing and of the result shown before the next round. */
const SWING = 0.35;
const AFTER = 1.8;
/** The flags the egg painting mission leaves, and their dyes. */
const DYE_OF_FLAG = Object.freeze({ 'egg:roșu': '#d32f2f', 'egg:galben': '#f9a825', 'egg:albastru': '#1e88e5', 'egg:verde': '#43a047', 'egg:mov': '#8e24aa' });

/**
 * @typedef {import('./mission.js').MissionConfig & {rounds: Array<{name: string, dye: string}>, doneText: string}} EggTappingConfig
 */

export class EggTappingMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {EggTappingConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.round = 0;
    /** @type {'wait' | 'hold' | 'swing' | 'result' | 'done'} */
    this.step = 'wait';
    this.stepT = 0;
    this.power = 0;
    /** @type {'won' | 'soft' | 'hard' | ''} */
    this.outcome = '';
    this.mistakes = 0;
    this.time = 0;
    /** How many little cracks the child's egg has (from tapping too hard). */
    this.ownCracks = 0;
    this.touched = false;
    this.particles = new Particles();
    /** The child's eggs: the ones painted at Oravița, else red ones. */
    const own = Object.entries(DYE_OF_FLAG).filter(([f]) => ctx.state.flags.has(f)).map(([, d]) => d);
    this.ownDyes = own.length ? own : [EGG_DYES[0]];
    this.onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      if (e.type === 'keydown') this.press();
      else this.release();
    };
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🥚', 0, this.config.rounds.length);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  /** The colour of the child's egg in this round. */
  get ownDye() {
    return this.ownDyes[this.round % this.ownDyes.length];
  }

  /** The green part of the gauge now. */
  get zone() {
    return ZONES[Math.min(this.round, ZONES.length - 1)];
  }

  // ------------------------------------------------------------ layout

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 100, stage.toStage(0, hud.controlsBottom + 16).y, card ? stage.toStage(0, card + 16).y : -Infinity);
    const bottom = stage.viewBottom - 30;
    const w = stage.viewRight - stage.viewLeft;
    const h = bottom - top;
    const cx = (stage.viewLeft + stage.viewRight) / 2;
    const r = Math.min(h * 0.16, w * 0.12);
    const cy = top + h * 0.5;
    const gauge = { x: stage.viewRight - Math.max(70, w * 0.08), y: top + h * 0.15, w: 36 * stage.ui, h: h * 0.7 };
    return { top, bottom, cx, cy, r, gauge, w, left: stage.viewLeft };
  }

  // ------------------------------------------------------------ input

  pointerDown() {
    this.press();
  }

  pointerUp() {
    this.release();
  }

  /** @private */
  press() {
    if (this.step !== 'wait') return;
    this.step = 'hold';
    this.stepT = 0;
    this.power = 0;
    this.touched = true;
  }

  /** @private */
  release() {
    if (this.step !== 'hold') return;
    const [lo, hi] = this.zone;
    this.outcome = this.power < lo ? 'soft' : this.power > hi ? 'hard' : 'won';
    this.step = 'swing';
    this.stepT = 0;
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.particles.update(dt);
    if (this.step === 'hold') this.power = clamp(this.stepT / FILL, 0, 1);
    else if (this.step === 'wait') this.power = approach(this.power, 0, 6, dt);
    if (this.step === 'swing' && this.stepT >= SWING) this.hit();
    if (this.step === 'result' && this.stepT >= AFTER) this.next();
  }

  /** @private */
  hit() {
    this.step = 'result';
    this.stepT = 0;
    const L = this.layout;
    const x = L.cx;
    if (this.outcome === 'won') {
      this.sound('crunch', x);
      this.sound('collect', x);
      this.particles.burst(x + L.r * 0.4, L.cy, ['#fffaf0', this.config.rounds[this.round].dye], 14, 180);
      this.ctx.hud.setCounter('🥚', this.round + 1, this.config.rounds.length);
    } else {
      this.mistakes += 1;
      this.sound(this.outcome === 'soft' ? 'ding' : 'crunch', x);
      if (this.outcome === 'hard') this.ownCracks = Math.min(3, this.ownCracks + 1);
    }
  }

  /** @private */
  next() {
    if (this.outcome !== 'won') {
      this.step = 'wait';
      this.stepT = 0;
      return;
    }
    this.round += 1;
    this.ownCracks = 0;
    if (this.round < this.config.rounds.length) {
      this.step = 'wait';
      this.stepT = 0;
      return;
    }
    this.step = 'done';
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 4, 1),
      result: 'Oul tău a câștigat la ciocnit!',
      delay: 0.4,
    });
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    // the Easter table under the lamp, at night
    c.fillStyle = '#2a2236';
    c.fillRect(L.left, stage.viewTop, L.w, stage.viewBottom - stage.viewTop);
    glow(c, L.cx, L.cy - L.r, L.w * 0.5, 'rgba(255,214,140,0.35)', 'rgba(255,214,140,0)');
    c.fillStyle = '#f3e6cf';
    c.fillRect(L.left, L.cy + L.r * 0.7, L.w, stage.viewBottom - L.cy);
    c.fillStyle = '#c62828';
    for (let x = L.left + 10; x < stage.viewRight; x += 40) c.fillRect(x, L.cy + L.r * 0.7 + 14, 18, 8);
    const done = this.step === 'done';
    const round = Math.min(this.round, this.config.rounds.length - 1);
    const other = this.config.rounds[round];
    // the eggs, tip to tip; the child's moves back while the gauge fills, and swings
    const back = this.step === 'hold' ? this.power * L.r * 1.2 : this.step === 'swing' ? (1 - this.stepT / SWING) * this.power * L.r * 1.2 : 0;
    const gap = L.r * 0.05;
    const ownX = L.cx - L.r * 0.95 - gap - back;
    const otherX = L.cx + L.r * 0.95 + gap;
    const result = this.step === 'result' || done;
    drawEggSide(c, ownX, L.cy, L.r, this.ownDye, -Math.PI / 2, result && this.outcome === 'hard' ? this.ownCracks : 0);
    drawEggSide(c, otherX, L.cy, L.r, other.dye, Math.PI / 2, result && this.outcome === 'won' ? 3 : 0);
    // what they say
    c.font = `800 ${Math.round(26 * stage.ui)}px "Baloo 2", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = '#5d4037';
    fillTextIcons(c, 'Tu', ownX + back, L.cy + L.r * 1.4);
    fillTextIcons(c, other.name, otherX, L.cy + L.r * 1.4);
    if (result) this.drawSaying(c, L);
    this.drawGauge(c, L);
    this.particles.draw(c);
    if (!this.touched) drawTouchNote(c, stage, L.cx, L.cy - L.r * 1.45, 'Ține apăsat, apoi dă drumul');
    c.restore();
  }

  /**
   * What is said over the eggs: the Easter greeting and its answer on two
   * lines (one line does not fit on a phone held upright), or "Mai tare!" /
   * "Mai încet!". The text shrinks to fit between the left edge and the gauge.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {EggTappingMission['layout']} L
   */
  drawSaying(c, L) {
    const won = this.outcome === 'won';
    const lines = won ? ['Hristos a înviat!', 'Adevărat a înviat!'] : [this.outcome === 'soft' ? 'Mai tare!' : 'Mai încet!'];
    const font = (/** @type {number} */ px) => `800 ${Math.round(px)}px "Baloo 2", system-ui, sans-serif`;
    let size = 34 * this.ctx.stage.ui;
    c.font = font(size);
    const half = Math.min(L.cx - L.left, L.gauge.x - L.gauge.w / 2 - 12 - L.cx) - 16;
    const widest = Math.max(...lines.map(t => c.measureText(t).width));
    if (widest / 2 > half) {
      size *= (2 * half) / widest;
      c.font = font(size);
    }
    c.fillStyle = won ? '#fff59d' : '#ffccbc';
    const bottom = L.cy - L.r * 1.75;
    lines.forEach((t, i) => fillTextIcons(c, t, L.cx, bottom - (lines.length - 1 - i) * size * 1.2));
  }

  /**
   * The force gauge: green in the middle, the needle rising while held.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawGauge(c, L) {
    const g = L.gauge;
    const [lo, hi] = this.zone;
    fillRoundRect(c, g.x - g.w / 2 - 6, g.y - 6, g.w + 12, g.h + 12, g.w / 2, 'rgba(255,255,255,0.85)');
    fillRoundRect(c, g.x - g.w / 2, g.y, g.w, g.h, g.w / 2 - 2, '#ffcdd2');
    c.fillStyle = '#66bb6a';
    c.fillRect(g.x - g.w / 2, g.y + g.h * (1 - hi), g.w, g.h * (hi - lo));
    c.fillStyle = '#fff59d';
    c.fillRect(g.x - g.w / 2, g.y + g.h * (1 - lo), g.w, g.h * lo);
    // the needle
    const y = g.y + g.h * (1 - this.power);
    c.fillStyle = '#263238';
    c.beginPath();
    c.moveTo(g.x - g.w / 2 - 18, y - 10);
    c.lineTo(g.x - g.w / 2 - 2, y);
    c.lineTo(g.x - g.w / 2 - 18, y + 10);
    c.closePath();
    c.fill();
    c.fillRect(g.x - g.w / 2, y - 3, g.w, 6);
  }

  dispose() {
    super.dispose();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
  }
}

/**
 * An egg lying on its side, its tip towards the other egg, with cracks.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} dye
 * @param {number} tilt    −π/2: tip to the right; π/2: tip to the left
 * @param {number} cracks  0..3
 */
function drawEggSide(c, x, y, r, dye, tilt, cracks) {
  drawEgg(c, x, y, r * 0.78, dye, 'wave', tilt + Math.PI);
  if (!cracks) return;
  const tipX = x + (tilt < 0 ? 1 : -1) * r * 0.95;
  c.strokeStyle = '#3e2723';
  c.lineWidth = Math.max(2, r * 0.03);
  c.lineJoin = 'round';
  for (let k = 0; k < cracks; k++) {
    const a = (k - 1) * 0.6;
    const dir = tilt < 0 ? -1 : 1;
    c.beginPath();
    c.moveTo(tipX, y + Math.sin(a) * r * 0.1);
    let px = tipX;
    let py = y;
    for (let i = 1; i <= 4; i++) {
      px += dir * r * 0.1;
      py += (i % 2 ? 1 : -1) * r * 0.06 + Math.sin(a) * r * 0.08;
      c.lineTo(px, py);
    }
    c.stroke();
  }
}
