/**
 * @file Station mission "drawing in the sand" (Mangalia, at the end of the
 * summer journey).
 *
 * On the wet sand by the water lie little shells with numbers. The child
 * joins them in order with the finger (dragging from one to the next, or
 * touching them one after another): a groove is drawn in the sand. When the
 * last shell is joined to the first, the drawing comes alive (a heart, a
 * fish, a star) and, a moment later, a wave rolls up the beach and takes it
 * away, leaving the sand smooth for the next one. There are no mistakes: a
 * touch on a wrong shell does nothing, and the next one to join glows. A
 * calm stop before the last game of the day.
 *
 * Configuration (besides id/title/text/fact):
 *   figures    in order: 'heart' | 'fish' | 'star'
 *   doneText
 */

import { drawSeaside } from '../gfx/scenes/scenery.js';
import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle } from '../gfx/shapes.js';
import { drawBeachFoam, drawBeachWaves } from '../gfx/summer.js';
import { SceneMission } from './scene-mission.js';

/** The figures: their shells in a box of 0..1, in order, and how they look when done. */
const FIGURES = {
  heart: {
    color: '#f06292',
    points: [[0.5, 0.92], [0.14, 0.55], [0.1, 0.28], [0.28, 0.1], [0.5, 0.26], [0.72, 0.1], [0.9, 0.28], [0.86, 0.55]],
  },
  fish: {
    color: '#ffa726',
    points: [[0.06, 0.5], [0.28, 0.22], [0.56, 0.18], [0.76, 0.4], [0.96, 0.18], [0.96, 0.82], [0.76, 0.6], [0.56, 0.82], [0.28, 0.78]],
  },
  star: {
    color: '#ffd54f',
    points: Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.2 : 0.48;
      return [0.5 + Math.cos(a) * r, 0.53 + Math.sin(a) * r];
    }),
  },
};
/** Seconds the finished drawing is admired, and the wave's whole run. */
const ADMIRE = 1.4;
const WAVE = 2.2;

/**
 * @typedef {import('./mission.js').MissionConfig & {figures: Array<keyof typeof FIGURES>, doneText: string}} SandDrawingConfig
 */

export class SandDrawingMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {SandDrawingConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.index = 0;
    /** How many shells are joined (the first one counts as joined from the start). */
    this.joined = 1;
    /** @type {'draw' | 'admire' | 'wave' | 'done'} */
    this.step = 'draw';
    this.stepT = 0;
    this.time = 0;
    this.dragging = false;
    /** @type {{x: number, y: number} | null} */
    this.finger = null;
    this.touched = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('✏', 0, this.config.figures.length);
  }

  get figure() {
    return FIGURES[this.config.figures[Math.min(this.index, this.config.figures.length - 1)]];
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    const sea = top + h * 0.02;
    const shore = top + h * 0.16;
    const size = Math.min(W * 0.8, (bottom - shore) * 0.82);
    const box = { x: left + (W - size) / 2, y: shore + (bottom - shore - size) / 2 + 10, size };
    const shell = Math.max(26, size * 0.062) * Math.min(1.3, stage.ui);
    return { top, bottom, left, W, h, sea, shore, box, shell, right: stage.viewRight };
  }

  /** The shells of the current figure, in stage units. */
  shells() {
    const b = this.layout.box;
    return this.figure.points.map(([u, v]) => ({ x: b.x + u * b.size, y: b.y + v * b.size }));
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step !== 'draw') return;
    this.dragging = true;
    this.touched = true;
    this.finger = { x: p.x, y: p.y };
    this.reach(p);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (!this.dragging) return;
    this.finger = { x: p.x, y: p.y };
    this.reach(p);
  }

  pointerUp() {
    this.dragging = false;
    this.finger = null;
  }

  /**
   * Joins the next shell if the finger is on it.
   * @private
   * @param {{x: number, y: number}} p
   */
  reach(p) {
    if (this.step !== 'draw') return;
    const s = this.shells();
    const n = s.length;
    const next = s[this.joined % n];
    if (Math.hypot(next.x - p.x, next.y - p.y) > this.layout.shell * 1.5) return;
    this.joined += 1;
    this.sound('tock', next.x);
    if (this.joined > n) this.complete1();
  }

  /** The figure is closed. @private */
  complete1() {
    this.step = 'admire';
    this.stepT = 0;
    this.dragging = false;
    this.finger = null;
    const b = this.layout.box;
    this.particles.burst(b.x + b.size / 2, b.y + b.size / 2, SPARKS, 24, 280);
    this.sound('collect');
    this.ctx.hud.setCounter('✏', this.index + 1, this.config.figures.length);
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.particles.update(dt);
    if (this.step === 'admire' && this.stepT >= ADMIRE) {
      this.step = 'wave';
      this.stepT = 0;
      this.sound('whoosh');
    } else if (this.step === 'wave' && this.stepT >= WAVE) {
      this.index += 1;
      this.joined = 1;
      this.stepT = 0;
      if (this.index < this.config.figures.length) {
        this.step = 'draw';
        return;
      }
      this.step = 'done';
      this.showEnding({
        doneText: this.config.doneText,
        fact: this.config.fact ?? '',
        stars: 3,
        result: 'Marea a luat desenele cu ea, ca pe niște scrisori.',
        delay: 0.2,
      });
    }
  }

  /** How far up the beach the wave reaches now (0 = the shore, 1 = the bottom), and whether it is going back. */
  get wave() {
    if (this.step !== 'wave') return 0;
    const u = this.stepT / WAVE;
    return u < 0.45 ? Math.sin((u / 0.45) * (Math.PI / 2)) : Math.cos(((u - 0.45) / 0.55) * (Math.PI / 2));
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    drawSeaside(c, stage, L.sea, L.shore, 0.6);
    drawBeachWaves(c, L, L.sea, L.shore, this.time);
    drawBeachFoam(c, L, L.shore, this.time);
    // the wet sand, a little darker
    c.fillStyle = 'rgba(160,120,70,0.18)';
    c.fillRect(L.left, L.shore + 4, L.W, stage.viewBottom - L.shore);
    if (this.step !== 'done') this.drawFigure(c, L);
    this.drawWave(c, L, stage);
    this.particles.draw(c);
    if (!this.touched && this.step === 'draw') {
      const s = this.shells();
      drawTouchNote(c, stage, s[0].x, s[0].y - L.shell * 1.2, 'Unește scoicile: 1, 2, 3...');
    }
    c.restore();
  }

  /**
   * The grooves drawn so far, the shells with their numbers, the finished picture.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawFigure(c, L) {
    const s = this.shells();
    const n = s.length;
    const wiped = this.step === 'wave' ? clamp(this.stepT / (WAVE * 0.45), 0, 1) : 0;
    c.save();
    c.globalAlpha *= 1 - wiped;
    // the finished picture: filled with colour, with a face for the fish
    if (this.step !== 'draw') {
      c.fillStyle = this.figure.color;
      c.globalAlpha *= 0.8;
      c.beginPath();
      s.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
      c.closePath();
      c.fill();
      c.globalAlpha /= 0.8;
      if (this.figure === FIGURES.fish) {
        c.fillStyle = '#3e2723';
        fillCircle(c, L.box.x + L.box.size * 0.26, L.box.y + L.box.size * 0.45, L.shell * 0.35);
      }
    }
    // the grooves: a dark line with a light edge, like a finger in wet sand
    const joined = Math.min(this.joined, n + 1);
    for (const [color, width] of [['rgba(255,240,210,0.7)', L.shell * 0.5], ['#9c7a4a', L.shell * 0.3]]) {
      c.strokeStyle = /** @type {string} */ (color);
      c.lineWidth = /** @type {number} */ (width);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      for (let i = 0; i < joined; i++) {
        const q = s[i % n];
        if (i) c.lineTo(q.x, q.y);
        else c.moveTo(q.x, q.y);
      }
      if (this.finger && this.step === 'draw') c.lineTo(this.finger.x, this.finger.y);
      c.stroke();
    }
    // the shells, numbered; the next one glows
    const font = Math.round(L.shell * 0.8);
    c.font = `800 ${font}px "Baloo 2", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const q = s[i];
      const next = this.step === 'draw' && i === this.joined % n;
      if (next) {
        c.fillStyle = `rgba(255,255,255,${0.45 + 0.3 * Math.sin(this.time * 6)})`;
        fillCircle(c, q.x, q.y, L.shell * 1.35);
      }
      c.fillStyle = i < this.joined || this.step !== 'draw' ? '#ffccbc' : '#fff3e0';
      c.beginPath();
      c.ellipse(q.x, q.y, L.shell, L.shell * 0.85, 0, 0, TAU);
      c.fill();
      c.strokeStyle = '#d7a48a';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#5d4037';
      c.fillText(String(i + 1), q.x, q.y + 1);
    }
    c.textBaseline = 'alphabetic';
    c.restore();
  }

  /**
   * The wave that rolls up the beach and takes the drawing.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   * @param {import('../core/stage.js').Stage} stage
   */
  drawWave(c, L, stage) {
    const w = this.wave;
    if (w <= 0) return;
    const reach = L.shore + (stage.viewBottom - L.shore) * w * 1.05;
    c.fillStyle = 'rgba(79,179,217,0.6)';
    c.beginPath();
    c.moveTo(L.left, L.shore);
    for (let x = L.left; x <= L.right + 40; x += 40) c.lineTo(x, reach - Math.sin(x / 50 + this.time * 3) * 10);
    c.lineTo(L.right + 40, L.shore);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 8;
    c.beginPath();
    for (let x = L.left; x <= L.right + 40; x += 40) {
      const y = reach - Math.sin(x / 50 + this.time * 3) * 10;
      if (x === L.left) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
}
