/**
 * @file Station mission "the rainbow after the rain" (Gârliște).
 *
 * The spring rain has stopped over the mountains, and an empty rainbow waits
 * in the sky: its outer band is already red, the others are outlines. Under
 * it lie drops of colour, mixed up. The child drags every colour to its band
 * of the rainbow, in the order of the rainbow (red, orange, yellow, green,
 * blue, indigo, violet, from the outside in). A colour dropped on the wrong
 * band slides back gently (a mistake for the stars); after two wrong tries
 * a band shows its colour faintly, so nobody stays stuck.
 *
 * The bands are thin and a finger would hide them: on a touch screen the
 * held drop floats above the finger, and the band it would land on lights
 * up in the drop's colour while it is dragged, so the child always sees
 * where the colour goes before letting go.
 *
 * Configuration (besides id/title/text/fact):
 *   doneText
 */

import { drawLandscape } from '../gfx/scenes/scenery.js';
import { TAU, approach, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle } from '../gfx/shapes.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** The bands of the rainbow, from the outside in. */
const BANDS = Object.freeze([
  { color: '#e53935', name: 'roșu' },
  { color: '#fb8c00', name: 'portocaliu' },
  { color: '#fdd835', name: 'galben' },
  { color: '#43a047', name: 'verde' },
  { color: '#1e88e5', name: 'albastru' },
  { color: '#3949ab', name: 'indigo' },
  { color: '#8e24aa', name: 'violet' },
]);

/** How far above the finger a held drop floats on touch screens (in drop radii). */
const TOUCH_LIFT = 2.4;

/**
 * @typedef {object} Drop
 * @property {number} band     which band it belongs to
 * @property {number} slot     its place in the row at the bottom
 * @property {boolean} placed
 * @property {number} x        where it is drawn now
 * @property {number} y
 *
 * @typedef {import('./mission.js').MissionConfig & {doneText: string}} RainbowConfig
 */

export class RainbowMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {RainbowConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** The bands already coloured (the red one is given). */
    this.filled = BANDS.map((_, i) => i === 0);
    /** Wrong tries on every band (two: it shows its colour faintly). */
    this.wrong = BANDS.map(() => 0);
    this.mistakes = 0;
    const order = BANDS.map((_, i) => i).slice(1).sort(() => Math.random() - 0.5);
    /** @type {Drop[]} */
    this.drops = order.map((band, slot) => ({ band, slot, placed: false, x: NaN, y: NaN }));
    /** @type {Drop | null} */
    this.held = null;
    /** How far above the pointer the held drop is drawn (stage units). */
    this.lift = 0;
    /** The band the held drop is over now (or −1): it lights up. */
    this.aim = -1;
    this.time = 0;
    this.done = false;
    /** Seconds since the rainbow was whole (it shines). */
    this.shine = -1;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🌈', 1, BANDS.length);
  }

  // ------------------------------------------------------------ layout

  /** The rainbow's centre and radii, and the row of drops. */
  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 100, stage.toStage(0, hud.controlsBottom + 16).y, card ? stage.toStage(0, card + 16).y : -Infinity);
    const bottom = stage.viewBottom - 20;
    const w = stage.viewRight - stage.viewLeft;
    const h = bottom - top;
    const cx = (stage.viewLeft + stage.viewRight) / 2;
    const n = this.drops.length;
    const dropR = Math.min(w / (n * 2.6), 46 * stage.ui);
    const outer = Math.min(w * 0.46, (h - dropR * 4.6) * 0.92);
    const band = outer * 0.085;
    // the drops just under the rainbow, and the whole picture in the middle of the free screen
    const shift = Math.max(0, (bottom - (top + outer + band * 0.5 + dropR * 4.4)) / 2);
    const cy = top + shift + outer + band * 0.5;
    const rowY = Math.min(bottom - dropR * 1.6, cy + dropR * 3);
    return { cx, cy, outer, band, dropR, rowY, left: stage.viewLeft, w, top };
  }

  /**
   * The radius of the middle of a band.
   * @param {number} i
   */
  bandRadius(i) {
    const L = this.layout;
    return L.outer - L.band * (i + 0.5);
  }

  /**
   * Where a drop waits in the row.
   * @param {Drop} d
   */
  home(d) {
    const L = this.layout;
    const n = this.drops.length;
    return { x: L.left + (L.w * (d.slot + 0.5)) / n, y: L.rowY };
  }

  /**
   * Which band a point is on (or −1).
   * @param {{x: number, y: number}} p
   */
  bandAt(p) {
    const L = this.layout;
    if (p.y > L.cy + L.band) return -1;
    const r = Math.hypot(p.x - L.cx, p.y - L.cy);
    const i = Math.floor((L.outer - r) / L.band);
    // a little help: a drop let go just outside the rainbow counts for the nearest band
    return clamp(i, 0, BANDS.length - 1) === i ? i : r > L.outer && r < L.outer + L.band ? 0 : -1;
  }

  // ------------------------------------------------------------ input

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    const d = this.drops.find(x => !x.placed && Math.hypot(this.home(x).x - p.x, this.home(x).y - p.y) < L.dropR * 1.4);
    if (!d) return;
    this.held = d;
    this.lift = p.type === 'touch' ? L.dropR * TOUCH_LIFT : 0;
    this.drag(p);
    this.sound('tock', p.x);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.held) this.drag(p);
  }

  /**
   * The held drop follows the pointer (above the finger on touch screens).
   * @private
   * @param {{x: number, y: number}} p
   */
  drag(p) {
    const d = /** @type {Drop} */ (this.held);
    d.x = p.x;
    d.y = p.y - this.lift;
    this.aim = this.bandAt(d);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    const d = this.held;
    if (!d) return;
    this.drag(p);
    this.held = null;
    this.aim = -1;
    const i = this.bandAt(d);
    if (i < 0) return;   // not on the rainbow: it goes back
    if (i === d.band && !this.filled[i]) {
      d.placed = true;
      this.filled[i] = true;
      this.particles.burst(d.x, d.y, SPARKS, 16, 220);
      this.sound('collect', d.x);
      const n = this.filled.filter(Boolean).length;
      this.ctx.hud.setCounter('🌈', n, BANDS.length);
      if (n === BANDS.length) this.finish();
      return;
    }
    if (!this.filled[i]) this.wrong[i] += 1;
    this.mistakes += 1;
    this.oops();
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    if (this.shine >= 0) this.shine += dt;
    // the drops not held slide back home
    for (const d of this.drops) {
      if (d === this.held || d.placed) continue;
      const h = this.home(d);
      d.x = Number.isNaN(d.x) ? h.x : approach(d.x, h.x, 10, dt);
      d.y = Number.isNaN(d.y) ? h.y : approach(d.y, h.y, 10, dt);
    }
  }

  /** @private */
  finish() {
    this.done = true;
    this.shine = 0;
    this.sound('sparkle');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 4, 1),
      result: 'Curcubeul are toate cele 7 culori, în ordine!',
      delay: 1.6,
    });
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    // the washed sky after the rain, the green mountains, the last clouds going away
    drawLandscape(c, stage, 'spring', L.cy + L.band * 0.6, { sunX: 0.1 });
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [u, v, s] of [[0.12, 0.1, 1], [0.86, 0.16, 0.8]]) {
      const x = stage.viewLeft + L.w * u + Math.sin(this.time * 0.3) * 10;
      const y = L.top + (L.cy - L.top) * v;
      for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 28], [-34, 8, 26], [10, -18, 26]]) fillCircle(c, x + dx * s, y + dy * s, r * s);
    }
    // the bands
    c.lineCap = 'butt';
    BANDS.forEach((b, i) => {
      const r = this.bandRadius(i);
      c.lineWidth = L.band * (this.filled[i] ? 1.02 : 0.86);
      if (this.filled[i]) {
        c.strokeStyle = b.color;
      } else {
        c.strokeStyle = this.wrong[i] >= 2 ? `${b.color}66` : 'rgba(255,255,255,0.45)';
      }
      c.beginPath();
      c.arc(L.cx, L.cy, r, Math.PI, TAU);
      c.stroke();
    });
    // the band the held drop would land on lights up in the drop's colour, with a white rim
    if (this.held && this.aim >= 0 && !this.filled[this.aim]) {
      const r = this.bandRadius(this.aim);
      c.strokeStyle = '#ffffff';
      c.lineWidth = L.band * 1.25;
      c.beginPath();
      c.arc(L.cx, L.cy, r, Math.PI, TAU);
      c.stroke();
      c.strokeStyle = BANDS[this.held.band].color;
      c.lineWidth = L.band * 0.8;
      c.stroke();
    }
    if (this.shine >= 0 && this.shine < 1.5) {
      c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - this.shine / 1.5)})`;
      c.lineWidth = L.band * 7;
      c.beginPath();
      c.arc(L.cx, L.cy, L.outer - L.band * 3.5, Math.PI, TAU);
      c.stroke();
    }
    // the drops of colour
    for (const d of this.drops) {
      if (d.placed || d === this.held) continue;
      drawDrop(c, d.x, d.y, L.dropR, BANDS[d.band].color);
    }
    // the held drop a little smaller, so it hides less of the bands
    if (this.held) drawDrop(c, this.held.x, this.held.y, L.dropR * 0.8, BANDS[this.held.band].color);
    this.particles.draw(c);
    if (!this.done && this.filled.filter(Boolean).length === 1 && !this.held) {
      const r = this.bandRadius(1);
      drawTouchNote(c, stage, L.cx, L.cy - r, 'După roșu vine…');
    }
    c.restore();
  }
}

/**
 * A big drop of colour, its point up.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} color
 */
function drawDrop(c, x, y, r, color) {
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.beginPath();
  c.ellipse(x, y + r * 1.05, r * 0.8, r * 0.2, 0, 0, TAU);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - r * 1.5);
  c.bezierCurveTo(x + r * 0.4, y - r * 0.9, x + r, y - r * 0.3, x + r, y + r * 0.2);
  c.arc(x, y + r * 0.2, r, 0, Math.PI);
  c.bezierCurveTo(x - r, y - r * 0.3, x - r * 0.4, y - r * 0.9, x, y - r * 1.5);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.4)';
  fillCircle(c, x - r * 0.35, y - r * 0.05, r * 0.22);
}
