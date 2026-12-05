/**
 * @file Travel mission "the raft on the Olt" (the gorge, Turnu Roșu → Lotru).
 *
 * In the gorge the Olt runs right beside the line, and rafters go down the
 * river. While the train rolls on, the screen shows the river from above:
 * Bubu sits on a raft, the water flows down the screen, autumn trees line
 * the banks and golden autumn leaves float down towards the raft, among
 * rocks. The raft follows the finger left and right (anywhere on the
 * screen, or the arrow keys): the goal is to gather as many leaves as
 * possible without bumping into the rocks. Every rock comes with a leaf
 * in another lane, so the child keeps steering. A rock bumped is a splash
 * and a gentle mistake, never a stop. When every leaf has floated by (or
 * the segment ends) the raft reaches calm water and the train is back.
 *
 * Configuration (besides id/title/text/fact):
 *   rocks      how many rocks (and leaves) float down
 */

import { TAU, approach, clamp } from '../core/math.js';
import { createRng } from '../core/random.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle } from '../gfx/shapes.js';
import { drawBubu } from '../train/bubu.js';
import { Mission, starsForMistakes } from './mission.js';

/** Seconds a rock takes to cross the whole height, and between two rocks. */
const CROSS = 3.6;
const EVERY = 1.6;
/** How fast the screen fades in and out (per second). */
const FADE = 2;

/**
 * @typedef {{u: number, y: number, r: number, hit: boolean, leaf: boolean, got: boolean}} Thing
 *   u: 0..1 across the river, y: 0..1 down the screen, r: size (share of the river's width)
 * @typedef {import('./mission.js').MissionConfig & {rocks: number}} RaftConfig
 */

export class RaftMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {RaftConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.rng = createRng(31);
    /** @type {Thing[]} */
    this.things = [];
    this.u = 0.5;
    this.want = 0.5;
    this.spawned = 0;
    this.passed = 0;
    this.hits = 0;
    this.leaves = 0;
    this.nextIn = 0.8;
    this.fade = 0;
    this.time = 0;
    /** Seconds since the last bump (the raft rocks). */
    this.bump = 9;
    this.ending = false;
    this.touched = false;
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

  /** @param {{duration?: number}} hints */
  start(hints) {
    super.start(hints);
    this.ctx.hud.setCounter('🍂', 0, this.config.rocks);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const top = Math.max(stage.viewTop + 60, stage.toStage(0, hud.controlsBottom + 10).y);
    const W = stage.viewRight - stage.viewLeft;
    const h = stage.viewBottom - top;
    // the river: most of the width on a phone, a wide band on a laptop
    const rw = Math.min(W * 0.86, h * 1.25);
    const x0 = stage.viewLeft + (W - rw) / 2;
    const s = Math.min(rw * 0.09, h * 0.11) * Math.min(1.3, stage.ui);
    const raftY = stage.viewBottom - Math.max(s * 1.8, h * 0.18);
    return { top, W, h, rw, x0, s, raftY, bottom: stage.viewBottom };
  }

  /** The x of a place across the river (0..1). */
  xAt(/** @type {number} */ u) {
    const L = this.layout;
    return L.x0 + L.rw * (0.08 + u * 0.84);
  }

  /** The y of a place down the screen (0..1), from just above the top to just below the bottom. */
  yAt(/** @type {number} */ y) {
    const L = this.layout;
    return L.top - 80 + (L.bottom - L.top + 160) * y;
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
    this.want = clamp((p.x - L.x0 - L.rw * 0.08) / (L.rw * 0.84), 0, 1);
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.bump += dt;
    this.particles.update(dt);
    this.fade = approach(this.fade, this.ending ? 0 : 1, FADE, dt);
    if (this.ending) {
      if (this.fade < 0.02 && this.phase !== 'finished') this.finish();
      return;
    }
    if (this.keys.left) this.want = Math.max(0, this.want - dt * 0.9);
    if (this.keys.right) this.want = Math.min(1, this.want + dt * 0.9);
    this.u = approach(this.u, this.want, 2.4, dt);
    const wrapping = this.phase === 'wrapping';
    if (!wrapping && this.spawned < this.config.rocks && (this.nextIn -= dt) <= 0) this.spawn();
    const L = this.layout;
    const raftY = (L.raftY - (L.top - 80)) / (L.bottom - L.top + 160);
    const halfRaft = 0.07;
    for (const t of this.things) {
      const before = t.y;
      t.y += dt / CROSS;
      // the moment it reaches the raft's row
      if (before < raftY && t.y >= raftY) {
        const near = Math.abs(t.u - this.u) < t.r + halfRaft;
        if (t.leaf) {
          if (near) this.takeLeaf(t);
        } else {
          if (near) this.hitRock(t);
          this.passed += 1;
        }
      }
    }
    this.things = this.things.filter(t => t.y < 1.1);
    // done once the last leaf (it comes after its rock) has gone by the raft
    const left = this.things.some(t => t.y < raftY);
    const done = (this.spawned >= this.config.rocks && !left) || (wrapping && !left);
    if (done) this.ending = true;
  }

  /**
   * A new rock, and sometimes a leaf in a free lane.
   * @private
   */
  spawn() {
    this.nextIn = EVERY * (0.85 + this.rng() * 0.3);
    // never straight ahead of the raft twice in a row: it moves the child
    const u = this.spawned % 2 ? this.rng() * 0.45 : 0.55 + this.rng() * 0.45;
    const big = this.spawned > 3 && this.rng() < 0.4;
    this.things.push({ u, y: 0, r: big ? 0.11 : 0.08, hit: false, leaf: false, got: false });
    this.spawned += 1;
    // its leaf, in a lane away from the rock, a little later
    this.things.push({ u: u > 0.5 ? u - 0.42 : u + 0.42, y: -0.08, r: 0.06, hit: false, leaf: true, got: false });
  }

  /**
   * @private
   * @param {Thing} t
   */
  hitRock(t) {
    t.hit = true;
    this.hits += 1;
    this.bump = 0;
    const x = this.xAt(this.u);
    this.particles.burst(x, this.layout.raftY - this.layout.s, ['#ffffff', '#b3e5fc'], 14, 200);
    this.sound('snowPlop', x);
  }

  /**
   * @private
   * @param {Thing} t
   */
  takeLeaf(t) {
    t.got = true;
    this.leaves += 1;
    this.ctx.hud.setCounter('🍂', this.leaves, this.config.rocks);
    const x = this.xAt(t.u);
    this.particles.burst(x, this.layout.raftY, SPARKS, 6, 120);
    this.sound('sparkle', x);
  }

  /** @private */
  finish() {
    const n = this.config.rocks;
    // a missed leaf counts half as much as a bumped rock
    const mistakes = this.hits + Math.floor((n - this.leaves) / 2);
    const rocks = this.hits ? '' : ', fără să atingi nicio stâncă';
    this.complete(starsForMistakes(mistakes, 4, 1), `Ai strâns ${this.leaves} din ${n} frunze aurii${rocks}!`);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    if (this.fade <= 0) return;
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade > 0.95 ? 1 : this.fade;
    // the banks: autumn woods; the river between them
    c.fillStyle = '#6d8b3a';
    c.fillRect(stage.viewLeft, stage.viewTop, L.W, stage.viewBottom - stage.viewTop);
    const flow = (this.time / CROSS) * (L.bottom - L.top + 160);
    const trees = ['#d84315', '#f9a825', '#ef6c00', '#8d6e63', '#c0ca33'];
    for (const side of [0, 1]) {
      const bx = side ? L.x0 + L.rw : stage.viewLeft;
      const bw = side ? stage.viewRight - bx : L.x0 - stage.viewLeft;
      if (bw < 10) continue;
      for (let i = 0; i < 9; i++) {
        const y = ((i * 130 + flow) % 1170) + stage.viewTop - 120;
        c.fillStyle = trees[(i + side * 2) % trees.length];
        fillCircle(c, bx + bw * (0.3 + ((i * 0.37) % 0.4)), y, Math.min(bw * 0.4, 60));
      }
    }
    c.fillStyle = '#2f7fa6';
    c.fillRect(L.x0, stage.viewTop, L.rw, stage.viewBottom - stage.viewTop);
    c.fillStyle = '#c8b38a';
    c.fillRect(L.x0 - 10, stage.viewTop, 14, stage.viewBottom - stage.viewTop);
    c.fillRect(L.x0 + L.rw - 4, stage.viewTop, 14, stage.viewBottom - stage.viewTop);
    // the current: light streaks flowing down
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const x = L.x0 + L.rw * ((i * 0.61803) % 1);
      const y = ((i * 97 + flow * 1.1) % (L.bottom - stage.viewTop + 100)) + stage.viewTop - 50;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + 40);
      c.stroke();
    }
    for (const t of this.things) this.drawThing(c, t, L);
    this.drawRaft(c, L);
    this.particles.draw(c);
    if (!this.touched) drawTouchNote(c, stage, this.xAt(this.u), L.raftY - L.s * 1.6, 'Mișcă degetul stânga-dreapta');
    c.restore();
  }

  /**
   * A rock (with foam around it) or a golden leaf.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Thing} t
   * @param {any} L
   */
  drawThing(c, t, L) {
    const x = this.xAt(t.u);
    const y = this.yAt(t.y);
    const r = t.r * L.rw * 0.84;
    if (t.leaf) {
      if (t.got) return;
      c.save();
      c.translate(x, y);
      c.rotate(this.time * 1.5 + t.u * 6);
      c.fillStyle = '#ffb300';
      c.beginPath();
      c.moveTo(0, -r * 1.2);
      c.quadraticCurveTo(r, -r * 0.3, 0, r);
      c.quadraticCurveTo(-r, -r * 0.3, 0, -r * 1.2);
      c.fill();
      c.strokeStyle = '#e65100';
      c.lineWidth = Math.max(1.5, r * 0.12);
      c.beginPath();
      c.moveTo(0, -r);
      c.lineTo(0, r * 1.3);
      c.stroke();
      c.restore();
      return;
    }
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.beginPath();
    c.ellipse(x, y + r * 0.2, r * 1.3, r * 1.05, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#78909c';
    c.beginPath();
    c.ellipse(x, y, r, r * 0.8, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#90a4ae';
    c.beginPath();
    c.ellipse(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.35, 0, 0, TAU);
    c.fill();
  }

  /**
   * The raft (logs tied together) with Bubu and a paddle; it rocks after a bump.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawRaft(c, L) {
    const x = this.xAt(this.u);
    const y = L.raftY;
    const s = L.s;
    const tilt = (this.want - this.u) * 0.6 + (this.bump < 0.6 ? Math.sin(this.bump * 25) * 0.12 * (1 - this.bump / 0.6) : 0);
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.beginPath();
    c.ellipse(0, s * 1.3, s * 1.1, s * 0.35, 0, 0, TAU);
    c.fill();
    for (let i = -2; i <= 2; i++) {
      c.fillStyle = i % 2 ? '#a1724a' : '#8d6e63';
      c.fillRect(i * s * 0.36 - s * 0.17, -s * 1.1, s * 0.34, s * 2.4);
    }
    c.fillStyle = '#5d4037';
    c.fillRect(-s * 0.95, -s * 0.7, s * 1.9, s * 0.12);
    c.fillRect(-s * 0.95, s * 0.8, s * 1.9, s * 0.12);
    c.strokeStyle = '#6d4c41';
    c.lineWidth = s * 0.1;
    c.beginPath();
    c.moveTo(s * 0.4, -s * 0.2);
    c.lineTo(s * 1.4, s * 0.7 + Math.sin(this.time * 4) * s * 0.2);
    c.stroke();
    c.restore();
    drawBubu(c, x, y - s * 0.1, s * 1.5, tilt);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    this.ctx.hud.hideCounter();
  }
}
