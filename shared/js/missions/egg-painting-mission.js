/**
 * @file Station mission "painted eggs" (Oravița, on Holy Saturday).
 *
 * A white egg lies big in the middle of the table, with a pattern of dots on
 * it. The child traces the dots with the finger (or the mouse, button held),
 * from the green start, as the women of Banat draw with hot wax: every dot
 * the finger passes over turns into a line of wax. When the pattern is
 * drawn, the child picks a dye; the egg goes into the jar and comes out
 * coloured, the wax pattern left white. Then the next egg.
 *
 * Tracing is forgiving: the finger only has to come near the next dots, and
 * lifting it is fine (the line goes on from where it stopped). Straying far
 * from the dots while drawing is the only mistake, gently noted.
 *
 * The colours chosen are kept as story flags ("egg:<colour>"), so the eggs
 * painted here come back at the end of the journey.
 *
 * Configuration (besides id/title/text/fact):
 *   eggs      the pattern of every egg (see gfx/spring.js EggPattern)
 *   dyes      the colours to choose from (3)
 *   doneText
 */

import { TAU, approach, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawEgg, eggPath, eggPatternStrokes } from '../gfx/spring.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** Distance between two dots of the pattern, in egg half-widths. */
const DOT_STEP = 0.13;
/** How near the finger must come to a dot (stage units, before the phone enlargement). */
const NEAR = 34;
/** How far from the dots the finger may go before it counts as straying. */
const STRAY = 120;
/** Seconds the egg spends in the dye. */
const DIP = 1.2;
/** The names of the dyes, for the flags and the texts. */
const DYE_NAMES = Object.freeze({
  '#d32f2f': 'roșu', '#f9a825': 'galben', '#1e88e5': 'albastru', '#43a047': 'verde', '#8e24aa': 'mov',
});

/**
 * @typedef {object} Stroke
 * @property {Array<[number, number]>} dots   in egg half-widths, centred on the egg
 * @property {number} done                    how many dots are waxed
 *
 * @typedef {import('./mission.js').MissionConfig & {
 *   eggs: import('../gfx/spring.js').EggPattern[], dyes: string[], doneText: string
 * }} EggPaintingConfig
 */

export class EggPaintingMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {EggPaintingConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.index = 0;
    /** @type {'trace' | 'dye' | 'dipping' | 'done'} */
    this.step = 'trace';
    /** @type {Stroke[]} */
    this.strokes = [];
    this.time = 0;
    this.mistakes = 0;
    /** True while the finger is down, and whether this press already strayed. */
    this.drawing = false;
    this.strayed = false;
    /** @type {{x: number, y: number} | null} where the wax pen is */
    this.pen = null;
    /** @type {string[]} the colour of every egg already painted */
    this.painted = [];
    this.dye = '';
    this.dipT = 0;
    /** How far the egg is shown down in the jar (0..1). */
    this.sink = 0;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🥚', 0, this.config.eggs.length);
    this.loadEgg();
  }

  /** @private */
  loadEgg() {
    this.strokes = eggPatternStrokes(this.config.eggs[this.index]).map(pts => ({ dots: resample(pts, DOT_STEP), done: 0 }));
    this.step = 'trace';
  }

  // ------------------------------------------------------------ layout

  /** The free part of the screen (stage units). */
  get area() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 100, stage.toStage(0, hud.controlsBottom + 16).y, card ? stage.toStage(0, card + 16).y : -Infinity);
    const bottom = stage.viewBottom - 30;
    return { left: stage.viewLeft + 30, right: stage.viewRight - 30, top, bottom };
  }

  /** Where the big egg is, and the jars of dye: beside it on wide screens, under it on tall ones. */
  get layout() {
    const a = this.area;
    const w = a.right - a.left;
    const h = a.bottom - a.top;
    const tall = h > w * 1.1;
    const r = tall ? Math.min(w * 0.3, h * 0.24) : Math.min(h * 0.3, w * 0.2);
    const egg = tall ? { x: (a.left + a.right) / 2, y: a.top + h * 0.38 } : { x: a.left + w * 0.45, y: (a.top + a.bottom) / 2 };
    const jarR = Math.min(r * 0.55, 90 * this.ctx.stage.ui, tall ? w / (this.config.dyes.length * 2.5) : h / (this.config.dyes.length * 2.4));
    const jars = this.config.dyes.map((_, i, all) => (tall
      ? { x: a.left + w * ((i + 0.5) / all.length), y: a.top + h * 0.82 }
      : { x: a.left + w * 0.8, y: a.top + jarR * 1.15 + (h - jarR * 2.3) * (all.length > 1 ? i / (all.length - 1) : 0.5) }));
    return { egg, r, jars, jarR, tall };
  }

  /**
   * Screen position of a dot of the pattern.
   * @param {[number, number]} d
   */
  dotAt(d) {
    const { egg, r } = this.layout;
    return { x: egg.x + d[0] * r, y: egg.y + d[1] * r };
  }

  /** The stroke being drawn now (the first not finished), or undefined. */
  get stroke() {
    return this.strokes.find(s => s.done < s.dots.length);
  }

  // ------------------------------------------------------------ input

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step === 'trace') {
      this.drawing = true;
      this.strayed = false;
      this.pen = { x: p.x, y: p.y };
      this.trace(p);
      return;
    }
    if (this.step === 'dye') {
      const { jars, jarR } = this.layout;
      const i = jars.findIndex(j => Math.hypot(j.x - p.x, j.y - p.y) < jarR * 1.3);
      if (i >= 0) this.dip(this.config.dyes[i]);
    }
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.step !== 'trace') return;
    this.pen = { x: p.x, y: p.y };
    if (this.drawing) this.trace(p);
  }

  pointerUp() {
    this.drawing = false;
  }

  /**
   * Waxes the next dots the finger comes near.
   * @private
   * @param {{x: number, y: number}} p
   */
  trace(p) {
    const s = this.stroke;
    if (!s) return;
    const near = NEAR * this.ctx.stage.ui;
    let moved = false;
    // the finger may be a few dots ahead: everything up to there is drawn
    for (let k = 0; k < 4 && s.done + k < s.dots.length; k++) {
      const q = this.dotAt(s.dots[s.done + k]);
      if (Math.hypot(q.x - p.x, q.y - p.y) < near) {
        s.done += k + 1;
        moved = true;
        k = -1;
      }
    }
    if (moved) {
      this.sound('brush', p.x);
      if (s.done >= s.dots.length) {
        this.sound('collect', p.x);
        if (!this.stroke) this.patternDone();
      }
      return;
    }
    // far from the line, while drawing: a gentle mistake, once per press
    const q = this.dotAt(s.dots[Math.min(s.done, s.dots.length - 1)]);
    if (this.drawing && !this.strayed && s.done > 0 && Math.hypot(q.x - p.x, q.y - p.y) > STRAY * this.ctx.stage.ui) {
      this.strayed = true;
      this.mistakes += 1;
    }
  }

  /** @private */
  patternDone() {
    const { egg } = this.layout;
    this.particles.burst(egg.x, egg.y, SPARKS, 20, 260);
    this.step = 'dye';
    this.drawing = false;
    this.pen = null;
  }

  /**
   * @private
   * @param {string} dye
   */
  dip(dye) {
    this.dye = dye;
    this.step = 'dipping';
    this.dipT = 0;
    this.sound('whoosh');
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    if (this.step === 'dipping') {
      this.dipT += dt;
      this.sink = approach(this.sink, this.dipT < DIP * 0.6 ? 1 : 0, 6, dt);
      if (this.dipT >= DIP) this.eggDone();
    } else {
      this.sink = approach(this.sink, 0, 6, dt);
    }
  }

  /** @private */
  eggDone() {
    this.painted.push(this.dye);
    this.ctx.state.setFlag(`egg:${DYE_NAMES[/** @type {keyof typeof DYE_NAMES} */ (this.dye)] ?? this.dye}`);
    const { egg } = this.layout;
    this.particles.burst(egg.x, egg.y, SPARKS, 24, 300);
    this.sound('sparkle');
    this.index += 1;
    this.ctx.hud.setCounter('🥚', this.index, this.config.eggs.length);
    if (this.index < this.config.eggs.length) {
      this.step = 'trace';
      this.loadEgg();
      return;
    }
    this.step = 'done';
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 5, 2),
      result: `Ai încondeiat ${this.index} ouă de Paște!`,
      delay: 1.4,
    });
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    c.save();
    c.globalAlpha = this.fade;
    this.drawTable(c, stage);
    const L = this.layout;
    // the eggs already painted, in a row at the top left
    const small = L.r * 0.32;
    this.painted.forEach((dye, i) => drawEgg(c, this.area.left + small * 1.4 + i * small * 2.4, this.area.top + small * 1.5, small, dye, this.config.eggs[i]));
    if (this.step !== 'done') this.drawWorkEgg(c, L);
    if (this.step === 'dye') this.drawJars(c, L);
    this.particles.draw(c);
    c.restore();
  }

  /**
   * The table with its embroidered cloth, in the spring light.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {import('../core/stage.js').Stage} stage
   */
  drawTable(c, stage) {
    const left = stage.viewLeft;
    const w = stage.viewRight - left;
    c.fillStyle = '#f3e6cf';
    c.fillRect(left, stage.viewTop, w, stage.viewBottom - stage.viewTop);
    // the red embroidery along the edges of the cloth
    c.fillStyle = '#c62828';
    for (const y of [stage.viewTop + 30, stage.viewBottom - 46]) {
      for (let x = left + 10; x < stage.viewRight; x += 40) {
        c.beginPath();
        c.moveTo(x, y + 8);
        c.lineTo(x + 8, y);
        c.lineTo(x + 16, y + 8);
        c.lineTo(x + 8, y + 16);
        c.closePath();
        c.fill();
      }
    }
    c.fillStyle = 'rgba(198,40,40,0.12)';
    for (let x = left; x < stage.viewRight; x += 80) c.fillRect(x, stage.viewTop, 3, stage.viewBottom - stage.viewTop);
  }

  /**
   * The egg being painted: white with the dots, the wax lines, the start.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {{egg: {x: number, y: number}, r: number}} L
   */
  drawWorkEgg(c, L) {
    const { egg, r } = L;
    const dipping = this.step === 'dipping';
    // in the dye: the egg goes down out of sight and comes back coloured
    const coloured = dipping && this.dipT > DIP * 0.6;
    c.save();
    if (dipping) {
      c.beginPath();
      c.rect(egg.x - r * 2, egg.y - r * 3, r * 4, r * 3 + r * 1.35);
      c.clip();
    }
    const y = egg.y + this.sink * r * 2.8;
    c.fillStyle = 'rgba(0,0,0,0.12)';
    c.beginPath();
    c.ellipse(egg.x, egg.y + r * 1.32, r * 0.9, r * 0.18, 0, 0, TAU);
    c.fill();
    if (coloured) {
      drawEgg(c, egg.x, y, r, this.dye, this.config.eggs[this.index]);
    } else {
      c.fillStyle = '#fdf8ec';
      eggPath(c, egg.x, y, r);
      c.fill();
      c.strokeStyle = 'rgba(120,90,60,0.25)';
      c.lineWidth = 3;
      c.stroke();
      this.drawPattern(c, egg.x, y, r);
    }
    c.restore();
    // the bowl of dye the egg goes into
    if (dipping) {
      const top = egg.y + r * 1.35;
      fillRoundRect(c, egg.x - r * 1.5, top - r * 0.1, r * 3, r * 1.2, r * 0.4, 'rgba(255,255,255,0.85)');
      c.fillStyle = this.dye;
      c.beginPath();
      c.ellipse(egg.x, top, r * 1.35, r * 0.22, 0, 0, TAU);
      c.fill();
    }
  }

  /**
   * The dots still to trace, the wax lines drawn, the start of the next line.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} y
   * @param {number} r
   */
  drawPattern(c, x, y, r) {
    const ui = this.ctx.stage.ui;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const s of this.strokes) {
      // the wax line drawn so far
      if (s.done > 1) {
        c.strokeStyle = '#4e342e';
        c.lineWidth = Math.max(5, r * 0.07);
        c.beginPath();
        for (let i = 0; i < s.done; i++) {
          const [u, v] = s.dots[i];
          if (i) c.lineTo(x + u * r, y + v * r);
          else c.moveTo(x + u * r, y + v * r);
        }
        c.stroke();
      }
      // the dots still to trace
      c.fillStyle = 'rgba(78,52,46,0.55)';
      for (let i = Math.max(1, s.done); i < s.dots.length; i++) fillCircle(c, x + s.dots[i][0] * r, y + s.dots[i][1] * r, Math.max(4, r * 0.035));
    }
    if (this.step !== 'trace') return;
    const s = this.stroke;
    if (!s) return;
    // where to go on: a pulsing green dot (and, before the first touch, a note)
    const [u, v] = s.dots[Math.min(s.done, s.dots.length - 1)];
    const px = x + u * r;
    const py = y + v * r;
    const pulse = 1 + Math.sin(this.time * 6) * 0.15;
    c.fillStyle = 'rgba(67,160,71,0.35)';
    fillCircle(c, px, py, 22 * ui * pulse);
    c.fillStyle = '#43a047';
    fillCircle(c, px, py, 10 * ui);
    if (s.done === 0 && this.strokes[0] === s && this.index === 0) drawTouchNote(c, this.ctx.stage, px, py - 22 * ui, 'Pornește de aici!');
    // the wax pen under the finger
    if (this.pen) {
      c.fillStyle = '#8d6e63';
      c.save();
      c.translate(this.pen.x, this.pen.y);
      c.rotate(-0.7);
      fillRoundRect(c, -5 * ui, -70 * ui, 10 * ui, 56 * ui, 4 * ui, '#8d6e63');
      c.fillStyle = '#ffd54f';
      c.beginPath();
      c.moveTo(-5 * ui, -16 * ui);
      c.lineTo(5 * ui, -16 * ui);
      c.lineTo(0, 0);
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  /**
   * The jars of dye, with a note above the first.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {{jars: Array<{x: number, y: number}>, jarR: number, tall: boolean}} L
   */
  drawJars(c, L) {
    L.jars.forEach((j, i) => {
      const r = L.jarR;
      fillRoundRect(c, j.x - r, j.y - r * 0.9, r * 2, r * 1.9, r * 0.35, 'rgba(255,255,255,0.75)');
      fillRoundRect(c, j.x - r * 0.86, j.y - r * 0.45, r * 1.72, r * 1.3, r * 0.3, this.config.dyes[i]);
      fillRoundRect(c, j.x - r * 1.05, j.y - r * 1.05, r * 2.1, r * 0.3, r * 0.12, '#8d6e63');
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(j.x - r * 0.65, j.y - r * 0.35, r * 0.18, r * 0.9);
    });
    if (this.step === 'dye' && this.index === 0) {
      const j = L.jars[0];
      drawTouchNote(c, this.ctx.stage, L.tall ? j.x : j.x + L.jarR * 1.05, L.tall ? j.y - L.jarR * 1.1 : j.y, 'Alege o vopsea', false, L.tall ? {} : { side: true, leftX: j.x - L.jarR * 1.1 });
    }
  }
}

/**
 * Points every `step` along a line given by a few points.
 * @param {Array<[number, number]>} pts
 * @param {number} step
 * @returns {Array<[number, number]>}
 */
function resample(pts, step) {
  /** @type {Array<[number, number]>} */
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    let d = step - carry;
    while (d <= len) {
      const t = d / len;
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      d += step;
    }
    carry = len - (d - step);
  }
  const last = pts[pts.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) > step * 0.4) out.push(last);
  return out.map(([x, y]) => [clamp(x, -1, 1), y]);
}
