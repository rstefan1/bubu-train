/**
 * @file Station mission "the lambs on the line" (Dobrei).
 *
 * A few lambs have run off over the meadow by the station. The shepherd's
 * dog runs after the child's finger (or the mouse); the lambs run away from
 * the dog. The child steers the dog behind the lambs so that they run into
 * the pen through its open side. A lamb in the pen stays there.
 *
 * To keep it pleasant, the lambs running from the dog lean a little towards
 * the pen, they slide along the fences instead of getting stuck in the
 * corners, and a lamb in a corner of the meadow wanders back out by itself.
 * Nothing can be lost: the stars only count the time it took.
 *
 * The meadow is a field of fixed size (wide or tall, chosen at the start to
 * match the screen), drawn as big as the free part of the screen allows.
 *
 * Configuration (besides id/title/text/fact):
 *   lambs      how many (about 4)
 *   doneText
 */

import { TAU, approach, clamp } from '../core/math.js';
import { createRng } from '../core/random.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle } from '../gfx/shapes.js';
import { drawBlossom, drawDog, drawLamb } from '../gfx/spring.js';
import { SceneMission } from './scene-mission.js';

/** The field, in its own units: the long side and the short side. */
const LONG = 1000;
const SHORT = 620;
/** Top speed of the dog, and how near the lambs let it come before they run. */
const DOG_SPEED = 560;
const FEAR = 240;
/** Speeds of a lamb running away (at most) and wandering. */
const RUN = 330;
const WANDER = 40;
/** How much a running lamb leans towards the pen (0 = none). */
const LEAN = 0.35;
/** Keep the animals this far from the edges of the meadow. */
const EDGE = 40;

/**
 * @typedef {object} Lamb
 * @property {number} x
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {boolean} penned
 * @property {number} t           seconds since it was penned
 * @property {number} phase
 * @property {number} turn        seconds until it picks a new way to wander
 * @property {number} wx          the way it wanders
 * @property {number} wy
 *
 * @typedef {import('./mission.js').MissionConfig & {lambs: number, doneText: string}} HerdingConfig
 */

export class HerdingMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {HerdingConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.time = 0;
    this.elapsed = 0;
    this.done = false;
    /** The field is tall on screens taller than wide (the pen is then at the bottom). */
    this.tall = false;
    this.W = LONG;
    this.H = SHORT;
    /** @type {{x0: number, y0: number, x1: number, y1: number}} */
    this.pen = { x0: 0, y0: 0, x1: 0, y1: 0 };
    this.dog = { x: 0, y: 0, vx: 0, vy: 0, flip: false };
    /** @type {{x: number, y: number} | null} where the dog runs to (field units) */
    this.goal = null;
    this.touched = false;
    /** @type {Lamb[]} */
    this.lambs = [];
    this.particles = new Particles();
    /** @type {Array<[number, number]>} the flowers in the grass, 0..1 across the field */
    const rng = createRng(7);
    this.flowers = Array.from({ length: 46 }, () => /** @type {[number, number]} */ ([rng(), rng()]));
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    const a = this.area;
    this.tall = a.h > a.w * 1.05;
    this.W = this.tall ? SHORT : LONG;
    this.H = this.tall ? LONG : SHORT;
    // the pen: on the right of a wide field, open on its left; at the bottom of a tall one, open at the top
    this.pen = this.tall
      ? { x0: this.W * 0.2, y0: this.H * 0.74, x1: this.W * 0.8, y1: this.H - EDGE }
      : { x0: this.W * 0.74, y0: this.H * 0.2, x1: this.W - EDGE, y1: this.H * 0.8 };
    this.dog = this.tall ? { x: this.W * 0.5, y: this.H * 0.08, vx: 0, vy: 0, flip: false } : { x: this.W * 0.06, y: this.H * 0.5, vx: 0, vy: 0, flip: true };
    for (let i = 0; i < this.config.lambs; i++) {
      const u = 0.3 + 0.32 * ((i * 0.618) % 1);
      const v = 0.18 + 0.64 * (i / Math.max(1, this.config.lambs - 1));
      this.lambs.push({
        x: this.tall ? this.W * v : this.W * u,
        y: this.tall ? this.H * u : this.H * v,
        vx: 0, vy: 0, penned: false, t: 0, phase: i * 1.3, turn: 0, wx: 0, wy: 0,
      });
    }
    this.ctx.hud.setCounter('🐑', 0, this.lambs.length);
  }

  // ------------------------------------------------------------ layout

  /** The free part of the screen (stage units). */
  get area() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 100, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const left = stage.viewLeft + 20;
    const right = stage.viewRight - 20;
    const bottom = stage.viewBottom - 20;
    return { left, top, w: right - left, h: bottom - top };
  }

  /** How the field is fitted in the free screen: its scale and its top left corner. */
  get fit() {
    const a = this.area;
    const k = Math.min(a.w / this.W, a.h / this.H);
    return { k, x: a.left + (a.w - this.W * k) / 2, y: a.top + (a.h - this.H * k) / 2 };
  }

  /**
   * Field units → stage units.
   * @param {number} x
   * @param {number} y
   */
  toScreen(x, y) {
    const f = this.fit;
    return { x: f.x + x * f.k, y: f.y + y * f.k };
  }

  // ------------------------------------------------------------ input

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    this.steer(p);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    // with a finger only while it touches; with the mouse always (the dog follows it)
    if (p.type === 'mouse' || this.goal) this.steer(p);
  }

  pointerUp() {
    // the dog stops where the finger left
    if (this.goal) this.goal = { x: this.dog.x, y: this.dog.y };
  }

  /**
   * @private
   * @param {{x: number, y: number}} p
   */
  steer(p) {
    if (this.done) return;
    const f = this.fit;
    this.goal = { x: clamp((p.x - f.x) / f.k, EDGE, this.W - EDGE), y: clamp((p.y - f.y) / f.k, EDGE, this.H - EDGE) };
    this.touched = true;
  }

  // ------------------------------------------------------------ simulation

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    if (this.done) {
      for (const l of this.lambs) l.t += dt;
      return;
    }
    this.elapsed += dt;
    this.moveDog(dt);
    for (const l of this.lambs) this.moveLamb(l, dt);
  }

  /**
   * @private
   * @param {number} dt
   */
  moveDog(dt) {
    const d = this.dog;
    let tx = 0;
    let ty = 0;
    if (this.goal) {
      const dx = this.goal.x - d.x;
      const dy = this.goal.y - d.y;
      const dist = Math.hypot(dx, dy);
      const v = Math.min(DOG_SPEED, dist * 6);
      if (dist > 1) {
        tx = (dx / dist) * v;
        ty = (dy / dist) * v;
      }
    }
    d.vx = approach(d.vx, tx, 10, dt);
    d.vy = approach(d.vy, ty, 10, dt);
    d.x = clamp(d.x + d.vx * dt, EDGE, this.W - EDGE);
    d.y = clamp(d.y + d.vy * dt, EDGE, this.H - EDGE);
    // the dog never goes into the pen (it would chase the lambs out)
    const p = this.pen;
    if (d.x > p.x0 - 20 && d.x < p.x1 + 20 && d.y > p.y0 - 20 && d.y < p.y1 + 20) {
      if (this.tall) d.y = p.y0 - 20;
      else d.x = p.x0 - 20;
    }
    if (Math.abs(d.vx) > 20) d.flip = d.vx > 0;
  }

  /**
   * @private
   * @param {Lamb} l
   * @param {number} dt
   */
  moveLamb(l, dt) {
    const p = this.pen;
    if (l.penned) {
      l.t += dt;
      // it wanders a little inside the pen
      l.turn -= dt;
      if (l.turn <= 0) this.newWander(l);
      l.vx = approach(l.vx, l.wx * 0.5, 3, dt);
      l.vy = approach(l.vy, l.wy * 0.5, 3, dt);
      l.x = clamp(l.x + l.vx * dt, p.x0 + 30, p.x1 - 30);
      l.y = clamp(l.y + l.vy * dt, p.y0 + 30, p.y1 - 30);
      return;
    }
    const dx = l.x - this.dog.x;
    const dy = l.y - this.dog.y;
    const dist = Math.hypot(dx, dy);
    let tx;
    let ty;
    if (dist < FEAR) {
      // away from the dog, leaning towards the opening of the pen
      const run = RUN * (1 - dist / FEAR) + 90;
      const gx = this.tall ? (p.x0 + p.x1) / 2 - l.x : p.x0 - 40 - l.x;
      const gy = this.tall ? p.y0 - 40 - l.y : (p.y0 + p.y1) / 2 - l.y;
      const gl = Math.hypot(gx, gy) || 1;
      let ux = dx / (dist || 1) * (1 - LEAN) + (gx / gl) * LEAN;
      let uy = dy / (dist || 1) * (1 - LEAN) + (gy / gl) * LEAN;
      // close to the opening: straight in
      const nearGate = this.tall ? l.y > p.y0 - 120 && l.x > p.x0 && l.x < p.x1 : l.x > p.x0 - 120 && l.y > p.y0 && l.y < p.y1;
      if (nearGate) {
        ux = this.tall ? ux * 0.3 : 1;
        uy = this.tall ? 1 : uy * 0.3;
      }
      const ul = Math.hypot(ux, uy) || 1;
      tx = (ux / ul) * run;
      ty = (uy / ul) * run;
    } else {
      l.turn -= dt;
      if (l.turn <= 0) this.newWander(l);
      tx = l.wx;
      ty = l.wy;
    }
    l.vx = approach(l.vx, tx, 6, dt);
    l.vy = approach(l.vy, ty, 6, dt);
    const ox = l.x;
    const oy = l.y;
    let nx = clamp(l.x + l.vx * dt, EDGE, this.W - EDGE);
    let ny = clamp(l.y + l.vy * dt, EDGE, this.H - EDGE);
    // a corner of the meadow: it slips out along the fence
    if ((nx <= EDGE || nx >= this.W - EDGE) && (ny <= EDGE || ny >= this.H - EDGE)) {
      nx += (nx < this.W / 2 ? 1 : -1) * 60 * dt;
      ny += (ny < this.H / 2 ? 1 : -1) * 60 * dt;
    }
    // the fences of the pen: in only through the open side
    const inside = nx > p.x0 && nx < p.x1 && ny > p.y0 && ny < p.y1;
    if (inside) {
      const throughGate = this.tall ? oy <= p.y0 && ox > p.x0 && ox < p.x1 : ox <= p.x0 && oy > p.y0 && oy < p.y1;
      if (throughGate) {
        this.pen1(l);
      } else {
        // slide along the fence: keep only the move that does not go through it
        if (ox > p.x0 && ox < p.x1) ny = oy;
        else nx = ox;
      }
    }
    l.x = nx;
    l.y = ny;
  }

  /**
   * @private
   * @param {Lamb} l
   */
  newWander(l) {
    const a = Math.random() * TAU;
    l.wx = Math.cos(a) * WANDER;
    l.wy = Math.sin(a) * WANDER;
    l.turn = 1.5 + Math.random() * 2;
  }

  /**
   * A lamb is in the pen.
   * @private
   * @param {Lamb} l
   */
  pen1(l) {
    l.penned = true;
    l.t = 0;
    const q = this.toScreen(l.x, l.y);
    this.particles.burst(q.x, q.y, SPARKS, 14, 200);
    this.sound('collect', q.x);
    const n = this.lambs.filter(x => x.penned).length;
    this.ctx.hud.setCounter('🐑', n, this.lambs.length);
    if (n === this.lambs.length) this.finish();
  }

  /** @private */
  finish() {
    this.done = true;
    this.sound('sparkle');
    const t = this.elapsed;
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: t < 45 ? 3 : t < 90 ? 2 : 1,
      result: `Toți mieii sunt în țarc, în ${Math.round(t)} de secunde!`,
      delay: 1.4,
    });
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const f = this.fit;
    c.save();
    c.globalAlpha = this.fade;
    // the meadow in spring
    c.fillStyle = '#9ccc65';
    c.fillRect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
    c.fillStyle = '#8bc34a';
    c.fillRect(f.x, f.y, this.W * f.k, this.H * f.k);
    for (let i = 0; i < this.flowers.length; i++) {
      const q = this.toScreen(this.flowers[i][0] * this.W, this.flowers[i][1] * this.H);
      drawBlossom(c, q.x, q.y, 7 * f.k * 1.6, i % 3 ? '#ffffff' : '#fff176', '#fbc02d');
    }
    this.drawPen(c, f);
    // the lambs and the dog, the ones further up drawn first
    const k = f.k * 1.35;
    const all = [...this.lambs.map(l => ({ y: l.y, l })), { y: this.dog.y, l: null }].sort((a, b) => a.y - b.y);
    for (const { l } of all) {
      if (l) {
        const q = this.toScreen(l.x, l.y);
        const hop = l.penned && l.t < 0.8 ? Math.abs(Math.sin(l.t * 8)) * 18 * f.k : 0;
        const running = Math.hypot(l.vx, l.vy) > 90;
        drawLamb(c, q.x, q.y + 20 * k - hop, k, this.time + l.phase, { flip: l.vx > 5, running });
      } else {
        const q = this.toScreen(this.dog.x, this.dog.y);
        drawDog(c, q.x, q.y + 24 * k, k * 0.95, this.time, { flip: this.dog.flip, running: Math.hypot(this.dog.vx, this.dog.vy) > 60 });
      }
    }
    this.particles.draw(c);
    if (!this.touched) {
      const q = this.toScreen(this.dog.x, this.dog.y);
      drawTouchNote(c, stage, q.x, q.y - 30 * k, 'Câinele vine după degetul tău');
    }
    c.restore();
  }

  /**
   * The wooden pen, open on one side.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {{k: number, x: number, y: number}} f
   */
  drawPen(c, f) {
    const p = this.pen;
    const a = this.toScreen(p.x0, p.y0);
    const b = this.toScreen(p.x1, p.y1);
    c.fillStyle = 'rgba(121,85,72,0.18)';
    c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    c.strokeStyle = '#795548';
    c.lineWidth = Math.max(5, 9 * f.k);
    c.lineCap = 'round';
    c.beginPath();
    // three fenced sides; the open one faces the meadow
    if (this.tall) {
      c.moveTo(a.x, a.y);
      c.lineTo(a.x, b.y);
      c.lineTo(b.x, b.y);
      c.lineTo(b.x, a.y);
    } else {
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, a.y);
      c.lineTo(b.x, b.y);
      c.lineTo(a.x, b.y);
    }
    c.stroke();
    // the posts
    c.fillStyle = '#5d4037';
    const posts = this.tall
      ? [[a.x, a.y], [a.x, b.y], [b.x, b.y], [b.x, a.y], [(a.x + b.x) / 2, b.y]]
      : [[a.x, a.y], [b.x, a.y], [b.x, b.y], [a.x, b.y], [b.x, (a.y + b.y) / 2]];
    for (const [x, y] of posts) fillCircle(c, x, y, Math.max(6, 11 * f.k));
  }
}
