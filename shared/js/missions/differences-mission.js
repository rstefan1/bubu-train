/**
 * @file Station mission "spot the differences" (Costinești).
 *
 * Bubu took two photos of the beach, one right after the other, but a few
 * things changed in between: the umbrella is another colour, a crab came
 * out, the boat sailed away... The two pictures stand side by side (one
 * above the other on a tall screen). Touching a difference in either
 * picture circles it in both; a touch where nothing changed shows a small
 * cross (a gentle mistake). After a while without finding anything, the
 * next difference twinkles. Which things change is chosen anew every time,
 * so the mission is never the same twice.
 *
 * The two pictures are painted once into cached canvases (repainted only
 * when the screen changes size).
 *
 * Configuration (besides id/title/text/fact):
 *   count      how many differences (about 5)
 *   doneText
 */

import { TAU } from '../core/math.js';
import { createOffscreen, releaseCanvas } from '../core/canvas-cache.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawBeach, drawBeachBall, drawSeagull } from '../gfx/summer.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** The size of a picture, in its own units. */
const PW = 1000;
const PH = 640;
/** How close to a difference a touch counts (picture units). */
const NEAR = 80;
/** Seconds without a find before the next difference twinkles. */
const HELP = 14;

/**
 * Everything that may change between the pictures: where it is, and how it
 * is drawn in either picture (`b` = the second one, where it changed).
 * @type {Array<{id: string, x: number, y: number}>}
 */
const THINGS = [
  { id: 'cloud', x: 190, y: 70 },
  { id: 'boat', x: 600, y: 235 },
  { id: 'gull', x: 400, y: 110 },
  { id: 'umbrella', x: 240, y: 400 },
  { id: 'towel', x: 250, y: 565 },
  { id: 'ball', x: 520, y: 520 },
  { id: 'flag', x: 790, y: 410 },
  { id: 'crab', x: 905, y: 590 },
  { id: 'star', x: 80, y: 600 },
  { id: 'bucket', x: 660, y: 575 },
];

/**
 * @typedef {import('./mission.js').MissionConfig & {count: number, doneText: string}} DifferencesConfig
 */

export class DifferencesMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {DifferencesConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    const pick = [...THINGS].sort(() => Math.random() - 0.5).slice(0, config.count);
    /** The differences, and whether each one was found. */
    this.diffs = pick.map(t => ({ ...t, found: false, t: 0 }));
    /** @type {Set<string>} */
    this.changed = new Set(pick.map(t => t.id));
    this.found = 0;
    this.mistakes = 0;
    this.time = 0;
    this.idle = 0;
    this.done = false;
    this.touched = false;
    /** @type {Array<{x: number, y: number, t: number}>} crosses where nothing changed (stage units) */
    this.crosses = [];
    /** @type {{a: HTMLCanvasElement, b: HTMLCanvasElement, key: string} | null} */
    this.pics = null;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('👀', 0, this.diffs.length);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom - 16;
    const left = stage.viewLeft + 16;
    const right = stage.viewRight - 16;
    const W = right - left;
    const h = bottom - top;
    const gap = 18;
    // side by side, or one above the other: whichever makes them bigger
    const sideW = Math.min((W - gap) / 2, (h * PW) / PH);
    const stackW = Math.min(W, ((h - gap) / 2) * (PW / PH));
    const stacked = stackW > sideW;
    const pw = stacked ? stackW : sideW;
    const ph = (pw * PH) / PW;
    const totalW = stacked ? pw : pw * 2 + gap;
    const totalH = stacked ? ph * 2 + gap : ph;
    const x0 = left + (W - totalW) / 2;
    const y0 = top + (h - totalH) / 2;
    const panels = stacked
      ? [{ x: x0, y: y0 }, { x: x0, y: y0 + ph + gap }]
      : [{ x: x0, y: y0 }, { x: x0 + pw + gap, y: y0 }];
    return { pw, ph, panels, k: pw / PW };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    const panel = L.panels.find(q => p.x >= q.x && p.x <= q.x + L.pw && p.y >= q.y && p.y <= q.y + L.ph);
    if (!panel) return;
    this.touched = true;
    const u = (p.x - panel.x) / L.k;
    const v = (p.y - panel.y) / L.k;
    const d = this.diffs.find(t => !t.found && Math.hypot(t.x - u, t.y - v) < NEAR);
    if (d) {
      d.found = true;
      d.t = 0;
      this.found += 1;
      this.idle = 0;
      for (const q of L.panels) this.particles.burst(q.x + d.x * L.k, q.y + d.y * L.k, SPARKS, 8, 160);
      this.sound('collect', p.x);
      this.ctx.hud.setCounter('👀', this.found, this.diffs.length);
      if (this.found === this.diffs.length) this.finish();
      return;
    }
    // a found one touched again is not a mistake
    if (this.diffs.some(t => t.found && Math.hypot(t.x - u, t.y - v) < NEAR)) return;
    this.mistakes += 1;
    this.crosses.push({ x: p.x, y: p.y, t: 0 });
    this.sound('tock', p.x);
  }

  /** @private */
  finish() {
    this.done = true;
    this.ctx.world.train.react('joy');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 6, 2),
      result: `Ai găsit toate cele ${this.diffs.length} diferențe!`,
      delay: 1,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    if (this.touched && !this.done) this.idle += dt;
    this.particles.update(dt);
    for (const d of this.diffs) d.t += dt;
    for (const x of this.crosses) x.t += dt;
    if (this.crosses.length && this.crosses[0].t > 1) this.crosses.shift();
  }

  /**
   * Paints both pictures into cached canvases, when the size changed.
   * @private
   * @param {any} L
   */
  ensurePictures(L) {
    const ratio = Math.min(2, this.ctx.stage.pixelRatio) * L.k;
    const key = `${Math.round(L.pw)}x${ratio.toFixed(3)}`;
    if (this.pics && this.pics.key === key) return this.pics;
    this.releasePictures();
    const paint = (/** @type {boolean} */ b) => {
      const { canvas, ctx } = createOffscreen({ x: 0, y: 0, width: PW, height: PH, ratio });
      this.paintPicture(ctx, b);
      return canvas;
    };
    this.pics = { a: paint(false), b: paint(true), key };
    return this.pics;
  }

  /** @private */
  releasePictures() {
    if (!this.pics) return;
    releaseCanvas(this.pics.a);
    releaseCanvas(this.pics.b);
    this.pics = null;
  }

  /**
   * One beach picture; in the second one (`b`) the chosen things are changed.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {boolean} b
   */
  paintPicture(c, b) {
    /** Whether a thing looks "changed" in this picture. */
    const alt = (/** @type {string} */ id) => b && this.changed.has(id);
    drawBeach(c, { left: 0, right: PW, top: 0, bottom: PH }, 170, 330, 0);
    c.fillStyle = '#ffd54f';
    fillCircle(c, 880, 80, 48);
    if (!alt('cloud')) {
      c.fillStyle = '#ffffff';
      fillCircle(c, 160, 75, 34);
      fillCircle(c, 205, 60, 42);
      fillCircle(c, 245, 80, 30);
      c.fillRect(160, 75, 85, 35);
    }
    if (!alt('gull')) drawSeagull(c, 400, 110, 1.6, 0.4);
    if (!alt('boat')) {
      c.fillStyle = '#8d6e63';
      c.beginPath();
      c.moveTo(540, 250);
      c.lineTo(660, 250);
      c.lineTo(640, 272);
      c.lineTo(560, 272);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(600, 245);
      c.lineTo(600, 160);
      c.lineTo(650, 245);
      c.closePath();
      c.fill();
    }
    // the umbrella: red and white, or blue and white
    c.strokeStyle = '#6d4c41';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(240, 330);
    c.lineTo(250, 520);
    c.stroke();
    const canopy = alt('umbrella') ? '#1e88e5' : '#e53935';
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#ffffff' : canopy;
      c.beginPath();
      c.moveTo(240, 330);
      c.arc(240, 380, 120, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
      c.closePath();
      c.fill();
    }
    // the towel: red or green stripes
    fillRoundRect(c, 150, 540, 200, 60, 8, '#ffffff');
    c.fillStyle = alt('towel') ? '#43a047' : '#e53935';
    for (let i = 0; i < 5; i++) c.fillRect(160 + i * 40, 540, 20, 60);
    if (!alt('ball')) drawBeachBall(c, 520, 520, 38, 0.4);
    // the sandcastle, with or without its flag
    c.fillStyle = '#e0b872';
    c.fillRect(730, 470, 120, 70);
    c.fillRect(720, 440, 40, 40);
    c.fillRect(820, 440, 40, 40);
    c.fillRect(765, 420, 50, 60);
    c.fillStyle = '#c89a52';
    c.fillRect(780, 500, 20, 40);
    if (!alt('flag')) {
      c.strokeStyle = '#5d4037';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(790, 420);
      c.lineTo(790, 360);
      c.stroke();
      c.fillStyle = '#fdd835';
      c.beginPath();
      c.moveTo(792, 360);
      c.lineTo(832, 372);
      c.lineTo(792, 385);
      c.closePath();
      c.fill();
    }
    if (alt('crab')) this.paintCrab(c, 905, 590);
    if (!alt('star')) {
      c.fillStyle = '#ff7043';
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 14 : 34;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        c.lineTo(80 + Math.cos(a) * r, 600 + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    }
    // the bucket: yellow or pink
    c.fillStyle = alt('bucket') ? '#ec407a' : '#fdd835';
    c.beginPath();
    c.moveTo(630, 550);
    c.lineTo(690, 550);
    c.lineTo(680, 610);
    c.lineTo(640, 610);
    c.closePath();
    c.fill();
    c.strokeStyle = '#5d4037';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(660, 550, 28, Math.PI, TAU);
    c.stroke();
  }

  /**
   * A little red crab.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} y
   */
  paintCrab(c, x, y) {
    c.strokeStyle = '#d84315';
    c.lineWidth = 5;
    c.lineCap = 'round';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(x + s * 18, y + i * 8 - 4);
        c.lineTo(x + s * 38, y + i * 10 + 6);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(x + s * 20, y - 10);
      c.lineTo(x + s * 34, y - 30);
      c.stroke();
      c.fillStyle = '#e64a19';
      fillCircle(c, x + s * 36, y - 34, 10);
    }
    c.fillStyle = '#f4511e';
    c.beginPath();
    c.ellipse(x, y, 26, 18, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#ffffff';
    fillCircle(c, x - 8, y - 18, 5);
    fillCircle(c, x + 8, y - 18, 5);
    c.fillStyle = '#111111';
    fillCircle(c, x - 8, y - 18, 2.5);
    fillCircle(c, x + 8, y - 18, 2.5);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const pics = this.ensurePictures(L);
    c.save();
    c.globalAlpha = this.fade;
    c.fillStyle = '#fff8e1';
    c.fillRect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
    L.panels.forEach((q, i) => {
      fillRoundRect(c, q.x - 6, q.y - 6, L.pw + 12, L.ph + 12, 12, '#ffffff');
      c.drawImage(i ? pics.b : pics.a, q.x, q.y, L.pw, L.ph);
    });
    // the circles around what was found, on both pictures
    c.lineWidth = 6;
    for (const d of this.diffs) {
      if (!d.found) continue;
      const grow = Math.min(1, d.t * 4);
      for (const q of L.panels) {
        c.strokeStyle = '#43a047';
        c.beginPath();
        c.arc(q.x + d.x * L.k, q.y + d.y * L.k, NEAR * L.k * (1.4 - grow * 0.4), 0, TAU);
        c.stroke();
      }
    }
    // the help: the next difference twinkles on the second picture
    if (this.idle > HELP && !this.done) {
      const d = this.diffs.find(t => !t.found);
      if (d) {
        const q = L.panels[1];
        c.globalAlpha = this.fade * (0.4 + 0.4 * Math.sin(this.time * 6));
        c.fillStyle = '#fff59d';
        fillCircle(c, q.x + d.x * L.k, q.y + d.y * L.k, NEAR * L.k);
        c.globalAlpha = this.fade;
      }
    }
    c.strokeStyle = '#e53935';
    c.lineWidth = 5;
    for (const x of this.crosses) {
      c.globalAlpha = this.fade * Math.max(0, 1 - x.t);
      const r = 14;
      c.beginPath();
      c.moveTo(x.x - r, x.y - r);
      c.lineTo(x.x + r, x.y + r);
      c.moveTo(x.x + r, x.y - r);
      c.lineTo(x.x - r, x.y + r);
      c.stroke();
    }
    c.globalAlpha = this.fade;
    this.particles.draw(c);
    if (!this.touched) {
      const q = L.panels[1];
      drawTouchNote(c, stage, q.x + L.pw / 2, q.y + L.ph * 0.1, 'Atinge ce s-a schimbat');
    }
    c.restore();
  }

  dispose() {
    super.dispose();
    this.releasePictures();
  }
}
