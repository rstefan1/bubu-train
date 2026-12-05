/**
 * @file Station mission "the swallows' nest" (Ciudanovița).
 *
 * Under the eave of the station a pair of swallows has come back from the
 * warm countries and wants to build its nest on a little ledge. The child
 * takes lumps of wet mud from the puddle and drops them on the nest: each
 * lump falls and sticks where it lands, row on row, the nest growing wider
 * as a cup. A lump stays only where the mud under it holds it (the rings
 * that glow); one dropped where nothing holds it falls down with a plop
 * (a gentle mistake) and the child just takes another. When the cup is
 * built, the swallows fly in.
 *
 * Configuration (besides id/title/text/fact):
 *   rows       how many lumps in every row, from the ledge up (e.g. [2, 3, 4])
 *   doneText
 */

import { TAU, approach, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawSwallow } from '../gfx/spring.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** How fast a lump falls (stage units/s²). */
const GRAVITY = 2200;

/**
 * @typedef {object} Slot
 * @property {number} row
 * @property {number} u        −1..1 across the nest
 * @property {boolean} filled
 * @property {number} t        seconds since it was filled
 *
 * @typedef {object} Lump
 * @property {number} x
 * @property {number} y
 * @property {number} vy
 * @property {Slot | null} to  where it will stick (null: it falls down)
 * @property {number} spin
 *
 * @typedef {import('./mission.js').MissionConfig & {rows: number[], doneText: string}} NestConfig
 */

export class NestMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {NestConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Slot[]} */
    this.slots = [];
    config.rows.forEach((n, row) => {
      for (let i = 0; i < n; i++) this.slots.push({ row, u: n > 1 ? (i / (n - 1)) * 2 - 1 : 0, filled: false, t: 0 });
    });
    /** @type {{x: number, y: number} | null} the lump in the finger */
    this.held = null;
    /** @type {Lump[]} lumps falling */
    this.falling = [];
    this.mistakes = 0;
    this.time = 0;
    this.done = false;
    /** Seconds since the swallows started flying in (−1: not yet). */
    this.arrive = -1;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🪺', 0, this.slots.length);
  }

  // ------------------------------------------------------------ layout

  /** Where everything is: the eave, the ledge, the size of a lump, the puddle. */
  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 100, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const w = stage.viewRight - stage.viewLeft;
    const h = bottom - top;
    const tall = h > w;
    const rows = this.config.rows.length;
    const widest = Math.max(...this.config.rows);
    const eave = top + h * 0.08;
    const r = Math.min((tall ? w * 0.7 : w * 0.45) / (widest * 1.9), (h * 0.62) / (rows * 1.7 + 1.6));
    const cx = tall ? (stage.viewLeft + stage.viewRight) / 2 : stage.viewLeft + w * 0.42;
    const ledge = eave + r * (rows * 1.7 + 1.2);
    const puddle = tall ? { x: cx, y: bottom - h * 0.13 } : { x: stage.viewLeft + w * 0.82, y: bottom - h * 0.2 };
    return { top, bottom, cx, eave, ledge, r, puddle, ground: bottom - h * 0.06 };
  }

  /**
   * Middle of a slot.
   * @param {Slot} s
   */
  slotAt(s) {
    const L = this.layout;
    const n = this.config.rows[s.row];
    const half = (n - 1) * L.r * 0.95;
    return { x: L.cx + s.u * half, y: L.ledge - L.r - s.row * L.r * 1.7 };
  }

  /**
   * Is a slot held up by the mud under it (or by the ledge)?
   * @param {Slot} s
   */
  supported(s) {
    if (s.filled) return false;
    if (s.row === 0) return true;
    const q = this.slotAt(s);
    const r = this.layout.r;
    return this.slots.some(o => o.filled && o.row === s.row - 1 && Math.abs(this.slotAt(o).x - q.x) < r * 1.6);
  }

  // ------------------------------------------------------------ input

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done || this.held) return;
    const L = this.layout;
    if (Math.hypot(p.x - L.puddle.x, p.y - L.puddle.y) < L.r * 3) {
      this.held = { x: p.x, y: p.y };
      this.sound('crunch', p.x);
    }
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.held) {
      this.held.x = p.x;
      this.held.y = p.y;
    }
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    if (!this.held) return;
    const L = this.layout;
    const x = p.x;
    this.held = null;
    // back on the puddle: nothing happens
    if (Math.hypot(p.x - L.puddle.x, p.y - L.puddle.y) < L.r * 2) return;
    // it falls straight down: the first ring that holds it, under the place it was let go
    const under = this.slots
      .filter(s => this.supported(s) && Math.abs(this.slotAt(s).x - x) < L.r * 1.3 && this.slotAt(s).y > p.y - L.r * 1.5)
      .sort((a, b) => Math.abs(this.slotAt(a).x - x) - Math.abs(this.slotAt(b).x - x));
    this.falling.push({ x, y: p.y, vy: 0, to: under[0] ?? null, spin: 0 });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    for (const s of this.slots) if (s.filled) s.t += dt;
    const L = this.layout;
    for (const f of [...this.falling]) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.to) {
        const q = this.slotAt(f.to);
        f.x = approach(f.x, q.x, 14, dt);
        if (f.y >= q.y) this.stick(f, f.to);
      } else {
        f.spin += dt * 6;
        if (f.y >= L.ground) this.drop(f);
      }
    }
    if (this.arrive >= 0) this.arrive += dt;
  }

  /**
   * A lump sticks in its ring.
   * @private
   * @param {Lump} f
   * @param {Slot} s
   */
  stick(f, s) {
    this.falling.splice(this.falling.indexOf(f), 1);
    if (s.filled) {
      // (another lump got there first) it falls on
      this.falling.push({ ...f, to: null });
      return;
    }
    s.filled = true;
    s.t = 0;
    const q = this.slotAt(s);
    this.particles.burst(q.x, q.y, ['#8d6e63', '#a1887f', '#6d4c41'], 8, 120);
    this.sound('thud', q.x);
    const n = this.slots.filter(x => x.filled).length;
    this.ctx.hud.setCounter('🪺', n, this.slots.length);
    if (n === this.slots.length) this.finish();
  }

  /**
   * A lump with nothing to hold it lands on the ground.
   * @private
   * @param {Lump} f
   */
  drop(f) {
    this.falling.splice(this.falling.indexOf(f), 1);
    this.mistakes += 1;
    this.particles.burst(f.x, this.layout.ground, ['#8d6e63', '#6d4c41'], 10, 160);
    this.sound('snowPlop', f.x);
    this.ctx.world.train.react('sad');
  }

  /** @private */
  finish() {
    this.done = true;
    this.arrive = 0;
    this.later(() => this.sound('chirp'), 900);
    this.later(() => this.sound('chirp'), 1400);
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 4, 1),
      result: 'Cuibul e gata, iar rândunelele s-au mutat în el!',
      delay: 2.4,
    });
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    this.drawWall(c, stage, L);
    // the rings still free (the ones that would hold a lump glow)
    for (const s of this.slots) {
      const q = this.slotAt(s);
      if (s.filled) {
        const k = Math.min(1, 0.6 + s.t * 3);
        drawLump(c, q.x, q.y, L.r * k, s.row + s.u);
        continue;
      }
      const ok = this.supported(s);
      c.strokeStyle = ok ? 'rgba(255,241,118,0.95)' : 'rgba(93,64,55,0.35)';
      c.lineWidth = ok ? 5 : 3;
      c.setLineDash(ok ? [] : [8, 8]);
      c.beginPath();
      c.arc(q.x, q.y, L.r * 0.9 * (ok ? 1 + Math.sin(this.time * 5) * 0.05 : 1), 0, TAU);
      c.stroke();
      c.setLineDash([]);
    }
    for (const f of this.falling) drawLump(c, f.x, f.y, L.r, f.spin);
    this.drawSwallows(c, L);
    // the puddle of mud, and the lump in the finger
    c.fillStyle = '#6d4c41';
    c.beginPath();
    c.ellipse(L.puddle.x, L.puddle.y + L.r * 0.6, L.r * 2.6, L.r * 0.9, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#8d6e63';
    c.beginPath();
    c.ellipse(L.puddle.x, L.puddle.y + L.r * 0.4, L.r * 2.1, L.r * 0.6, 0, 0, TAU);
    c.fill();
    if (!this.held) drawLump(c, L.puddle.x, L.puddle.y, L.r * 0.9, 0);
    if (this.held) drawLump(c, this.held.x, this.held.y, L.r, 0);
    this.particles.draw(c);
    if (!this.done && !this.held && this.slots.every(s => !s.filled) && !this.falling.length) {
      drawTouchNote(c, stage, L.puddle.x, L.puddle.y - L.r, 'Ia noroi de aici');
    }
    c.restore();
  }

  /**
   * The wall of the station, its eave and the ledge.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {import('../core/stage.js').Stage} stage
   * @param {any} L
   */
  drawWall(c, stage, L) {
    const left = stage.viewLeft;
    const w = stage.viewRight - left;
    // the warm plaster of the station house, a little uneven, a few bricks showing
    const plaster = c.createLinearGradient(0, L.eave, 0, L.ground);
    plaster.addColorStop(0, '#f7e2b8');
    plaster.addColorStop(1, '#ecc98f');
    c.fillStyle = plaster;
    c.fillRect(left, stage.viewTop, w, stage.viewBottom - stage.viewTop);
    c.fillStyle = 'rgba(160,120,80,0.12)';
    for (let y = L.eave + 40; y < L.ground; y += 46) c.fillRect(left, y, w, 3);
    for (const [u, v] of [[0.12, 0.55], [0.84, 0.3], [0.7, 0.78]]) {
      const bx = left + w * u;
      const by = L.eave + (L.ground - L.eave) * v;
      for (let i = 0; i < 3; i++) fillRoundRect(c, bx + (i % 2) * 22, by + i * 16, 40, 12, 3, 'rgba(176,84,58,0.55)');
    }
    // the eave: the roof boards over the nest
    c.fillStyle = '#8d3a2a';
    c.fillRect(left, stage.viewTop, w, L.eave - stage.viewTop);
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = left + 30; x < left + w; x += 60) c.fillRect(x, stage.viewTop, 3, L.eave - stage.viewTop);
    c.fillStyle = '#6d2a1e';
    c.fillRect(left, L.eave - 12, w, 12);
    // the ledge the nest stands on
    const lw = L.r * Math.max(...this.config.rows) * 2.4;
    c.fillStyle = '#795548';
    c.fillRect(L.cx - lw / 2, L.ledge, lw, L.r * 0.45);
    c.fillStyle = '#5d4037';
    c.fillRect(L.cx - lw / 2, L.ledge + L.r * 0.45, lw, L.r * 0.15);
    // the platform at the bottom
    const platform = c.createLinearGradient(0, L.ground, 0, stage.viewBottom);
    platform.addColorStop(0, '#b0b0b0');
    platform.addColorStop(1, '#8f8f8f');
    c.fillStyle = platform;
    c.fillRect(left, L.ground, w, stage.viewBottom - L.ground);
    c.fillStyle = '#fdd835';
    c.fillRect(left, L.ground + 18, w, 6);
  }

  /**
   * The two swallows: waiting on the eave's edge, then flying into the nest.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawSwallows(c, L) {
    const s = L.r / 30;
    const flap = 0.5 + Math.sin(this.time * 18) * 0.5;
    const top = this.slotAt(this.slots[this.slots.length - 1]);
    for (const side of [-1, 1]) {
      if (this.arrive < 0) {
        // they circle near the eave while the child works
        const a = this.time * 1.4 + (side > 0 ? Math.PI : 0);
        drawSwallow(c, L.cx + Math.cos(a) * L.r * 5.5, L.eave + L.r * 0.5 + Math.sin(a * 2) * L.r * 0.2, s * 1.1, flap, Math.sin(a) < 0);
        continue;
      }
      const t = clamp(this.arrive / 1.2, 0, 1);
      const x = L.cx + side * L.r * (6 - 5.3 * t);
      const y = top.y - L.r * 0.9 - (1 - t) * L.r * 2;
      drawSwallow(c, x, y, s * 1.3, t < 1 ? flap : 0.4, side > 0);
    }
  }
}

/**
 * A lump of wet mud.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} seed  (its shape varies a little)
 */
function drawLump(c, x, y, r, seed) {
  c.fillStyle = '#6d4c41';
  fillCircle(c, x, y + r * 0.08, r);
  c.fillStyle = '#8d6e63';
  fillCircle(c, x - r * 0.1, y - r * 0.05, r * 0.86);
  c.fillStyle = 'rgba(255,255,255,0.18)';
  fillCircle(c, x - r * 0.35 + Math.sin(seed * 3) * r * 0.1, y - r * 0.35, r * 0.25);
}
