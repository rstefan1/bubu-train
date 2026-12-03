/**
 * @file Station mission "leaves on the line" (Lotru).
 *
 * The wind blew a thick layer of autumn leaves over the track in front of
 * the train: on wet leaves the wheels would slip. The track is seen from
 * above, across the screen; the child sweeps the leaves off it with long
 * strokes of the finger (a broom follows the finger): the leaves under the
 * stroke fly away in its direction. When most of the track is clean, a gust
 * takes the last leaves and the line is free.
 *
 * There is nothing to get wrong; the counter shows the leaves swept, up to
 * the share needed.
 *
 * Configuration (besides id/title/text/fact):
 *   leaves     how many leaves lie on the track
 *   doneText
 */

import { TAU, clamp } from '../core/math.js';
import { createRng } from '../core/random.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { SceneMission } from './scene-mission.js';

/** The share of the leaves to sweep. */
const GOAL = 0.85;
/** How far from the stroke a leaf is swept (stage units). */
const REACH = 60;
const COLORS = ['#e65100', '#f9a825', '#c62828', '#8d6e63', '#ff8f00', '#d84315'];

/**
 * @typedef {{x: number, y: number, vx: number, vy: number, rot: number, spin: number, size: number, color: string, gone: boolean}} Leaf
 *   x, y: 0..1 over the track's band; vx, vy: in bands per second
 * @typedef {import('./mission.js').MissionConfig & {leaves: number, doneText: string}} LeavesConfig
 */

export class LeavesMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {LeavesConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    const rng = createRng(17);
    /** @type {Leaf[]} */
    this.leaves = Array.from({ length: config.leaves }, () => ({
      x: 0.03 + rng() * 0.94,
      y: 0.08 + rng() * 0.84,
      vx: 0,
      vy: 0,
      rot: rng() * TAU,
      spin: 0,
      size: 0.8 + rng() * 0.5,
      color: COLORS[Math.floor(rng() * COLORS.length)],
      gone: false,
    }));
    this.goal = Math.ceil(config.leaves * GOAL);
    this.swept = 0;
    /** @type {{x: number, y: number} | null} */
    this.last = null;
    /** @type {{x: number, y: number} | null} */
    this.broom = null;
    this.time = 0;
    this.done = false;
    this.touched = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🍂', 0, this.goal);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    // the track's band: the rails and the gravel between them
    const bh = Math.min(h * 0.62, W * (h > W ? 1 : 0.55));
    const band = { x: left, y: top + (h - bh) / 2, w: W, h: bh };
    const leaf = Math.max(26, Math.min(bh * 0.075, 48)) * Math.min(1.2, stage.ui);
    return { top, bottom, left, W, h, band, leaf, right: stage.viewRight };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    this.touched = true;
    this.last = { x: p.x, y: p.y };
    this.broom = { x: p.x, y: p.y };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (!this.last || this.done) return;
    this.broom = { x: p.x, y: p.y };
    this.sweep(this.last, p);
    this.last = { x: p.x, y: p.y };
  }

  pointerUp() {
    this.last = null;
    this.broom = null;
  }

  /**
   * Sends flying the leaves near the stroke from a to b.
   * @private
   * @param {{x: number, y: number}} a
   * @param {{x: number, y: number}} b
   */
  sweep(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const L = this.layout;
    const reach = REACH * Math.min(1.3, this.ctx.stage.ui);
    let any = false;
    for (const f of this.leaves) {
      if (f.gone) continue;
      const x = L.band.x + f.x * L.band.w;
      const y = L.band.y + f.y * L.band.h;
      // distance from the leaf to the stroke
      const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (len * len), 0, 1);
      const d = Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
      if (d > reach) continue;
      // pushed along the stroke, a little apart, faster for a quick stroke
      const push = clamp(len / 40, 0.35, 1.3);
      f.vx += (dx / len) * push * (L.band.h / L.band.w) * (0.8 + Math.random() * 0.4);
      f.vy += (dy / len) * push + (Math.random() - 0.5) * 0.4;
      f.spin = (Math.random() - 0.5) * 10;
      any = true;
    }
    if (any && Math.random() < 0.3) this.sound('brush');
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    for (const f of this.leaves) {
      if (f.vx === 0 && f.vy === 0) continue;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.spin * dt;
      // the air slows the leaves down; once off the track they are gone
      const k = Math.max(0, 1 - 2.2 * dt);
      f.vx *= k;
      f.vy *= k;
      if (Math.abs(f.vx) + Math.abs(f.vy) < 0.02) {
        f.vx = 0;
        f.vy = 0;
      }
      if (!f.gone && (f.x < -0.02 || f.x > 1.02 || f.y < -0.05 || f.y > 1.05)) {
        f.gone = true;
        this.swept += 1;
        if (this.swept <= this.goal) this.ctx.hud.setCounter('🍂', this.swept, this.goal);
      }
    }
    if (!this.done && this.swept >= this.goal) this.finish();
  }

  /** @private */
  finish() {
    this.done = true;
    this.last = null;
    this.broom = null;
    // a gust takes the last leaves
    for (const f of this.leaves) {
      if (f.gone) continue;
      f.vx += 1.5 + Math.random();
      f.vy += (Math.random() - 0.5) * 1.5;
      f.spin = 6;
    }
    this.sound('gust');
    const L = this.layout;
    this.particles.burst(L.band.x + L.band.w / 2, L.band.y + L.band.h / 2, SPARKS, 20, 280);
    this.ctx.world.train.react('joy');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: 3,
      result: 'Linia e curată, trenul poate pleca!',
      delay: 1.4,
    });
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const B = L.band;
    c.save();
    c.globalAlpha = this.fade;
    // the grass, the gravel bed, the sleepers and the two rails
    c.fillStyle = '#8a9a4a';
    c.fillRect(L.left, stage.viewTop, L.W, stage.viewBottom - stage.viewTop);
    c.fillStyle = '#9e9486';
    c.fillRect(B.x, B.y, B.w, B.h);
    const sleeper = B.h * 0.16;
    for (let x = B.x + sleeper * 0.4; x < B.x + B.w; x += sleeper * 1.8) fillRoundRect(c, x, B.y + B.h * 0.06, sleeper, B.h * 0.88, 4, '#6d4c41');
    for (const k of [0.27, 0.73]) {
      c.fillStyle = '#90a4ae';
      c.fillRect(B.x, B.y + B.h * k - B.h * 0.035, B.w, B.h * 0.07);
      c.fillStyle = '#cfd8dc';
      c.fillRect(B.x, B.y + B.h * k - B.h * 0.035, B.w, B.h * 0.02);
    }
    // the leaves
    for (const f of this.leaves) {
      if (f.gone && (f.x < -0.2 || f.x > 1.2 || f.y < -0.6 || f.y > 1.6)) continue;
      this.drawLeaf(c, B.x + f.x * B.w, B.y + f.y * B.h, L.leaf * f.size, f.rot, f.color);
    }
    if (this.broom) this.drawBroom(c, this.broom.x, this.broom.y, L.leaf);
    this.particles.draw(c);
    if (!this.touched) drawTouchNote(c, stage, B.x + B.w / 2, B.y + B.h * 0.4, 'Mătură frunzele cu degetul');
    c.restore();
  }

  /**
   * One leaf: an oak-like shape with its stem.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} y
   * @param {number} s
   * @param {number} rot
   * @param {string} color
   */
  drawLeaf(c, x, y, s, rot, color) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, -s * 0.6);
    c.quadraticCurveTo(s * 0.55, -s * 0.35, s * 0.32, 0);
    c.quadraticCurveTo(s * 0.55, s * 0.3, 0, s * 0.55);
    c.quadraticCurveTo(-s * 0.55, s * 0.3, -s * 0.32, 0);
    c.quadraticCurveTo(-s * 0.55, -s * 0.35, 0, -s * 0.6);
    c.fill();
    c.strokeStyle = 'rgba(80,40,20,0.5)';
    c.lineWidth = Math.max(1.2, s * 0.05);
    c.beginPath();
    c.moveTo(0, -s * 0.5);
    c.lineTo(0, s * 0.75);
    c.stroke();
    c.restore();
  }

  /**
   * The broom under the finger.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} y
   * @param {number} s
   */
  drawBroom(c, x, y, s) {
    c.strokeStyle = '#8d6e63';
    c.lineWidth = s * 0.22;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x + s * 0.4, y - s * 0.4);
    c.lineTo(x + s * 2.4, y - s * 2.6);
    c.stroke();
    c.fillStyle = '#d7b46a';
    c.beginPath();
    c.moveTo(x - s * 0.6, y + s * 0.5);
    c.lineTo(x + s * 0.9, y - s * 0.9);
    c.lineTo(x + s * 0.3, y - s * 0.2);
    c.lineTo(x - s * 1.0, y + s * 1.0);
    c.closePath();
    c.fill();
  }
}
