/**
 * @file Travel mission "the greedy seagulls" (Constanța → Agigea, out of
 * the port city and over the Danube–Black Sea Canal).
 *
 * Bubu eats a sandwich at her window, and the seagulls of the port want
 * it. One at a time, a seagull glides in from the sky, slowly, towards
 * Bubu's window. A touch on it shoos it away (it flies off, squawking). One
 * that reaches the window snatches a bite (a gentle mistake: Bubu is sad
 * for a moment) and flies away too. Nothing is a test of speed: a seagull
 * takes several seconds to come.
 *
 * Configuration (besides id/title/text/fact):
 *   count      how many seagulls come
 *   doneText
 */

import { clamp } from '../core/math.js';
import { Particles } from '../gfx/particles.js';
import { fillRoundRect, glow } from '../gfx/shapes.js';
import { drawSeagull } from '../gfx/summer.js';
import { TRACK_Y } from '../world/track.js';
import { fillTextIcons } from '../ui/icons.js';
import { Mission, starsForMistakes } from './mission.js';

/** Seconds a seagull takes from the edge of the sky to Bubu's window, and to fly away. */
const COME = 6.5;
const GO = 1.2;
/** Seconds between a seagull leaving and the next coming. */
const BETWEEN = 1.4;

/**
 * @typedef {{from: {x: number, y: number}, t: number, state: 'coming' | 'shooed' | 'snatched', leftAt: {x: number, y: number}, goneT: number}} Gull
 * @typedef {import('./mission.js').MissionConfig & {count: number, doneText: string}} SeagullsConfig
 */

export class SeagullsMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {SeagullsConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Gull | null} */
    this.gull = null;
    this.came = 0;
    this.shooed = 0;
    this.mistakes = 0;
    this.nextIn = 1;
    this.time = 0;
    /** Seconds since a bite was snatched (for the "Hap!"). */
    this.biteT = 9;
    this.particles = new Particles();
  }

  start(hints) {
    super.start(hints);
    this.ctx.hud.setCounter('🐦', 0, this.config.count);
  }

  /** Bubu's window on the stage. */
  get bubu() {
    const w = this.ctx.world;
    const b = w.train.bubuPosition;
    return { x: w.anchorX + b.x, y: TRACK_Y - w.cameraY + b.y };
  }

  /** How big the seagulls are drawn (bigger on phones). */
  get size() {
    return Math.max(2, this.ctx.stage.ui * 1.6);
  }

  /**
   * Where a seagull is now.
   * @param {Gull} g
   */
  at(g) {
    const b = this.bubu;
    if (g.state !== 'coming') {
      // away, up and to the right
      const u = g.goneT / GO;
      return { x: g.leftAt.x + u * 500, y: g.leftAt.y - u * 420 };
    }
    const u = clamp(g.t / COME, 0, 1);
    // along a gentle curve, with a little rise and fall of the glide
    const x = g.from.x + (b.x + 30 - g.from.x) * u;
    const y = g.from.y + (b.y - 60 - g.from.y) * (u * u) + Math.sin(g.t * 2.2) * 18;
    return { x, y };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    const g = this.gull;
    if (!g || g.state !== 'coming') return;
    const q = this.at(g);
    if (Math.hypot(p.x - q.x, p.y - q.y) > Math.max(90 * this.ctx.stage.ui, 80)) return;
    g.state = 'shooed';
    g.leftAt = q;
    g.goneT = 0;
    this.shooed += 1;
    this.particles.burst(q.x, q.y, ['#ffffff', '#eceff1', '#b0bec5'], 12, 200);
    this.sound('chirp', q.x);
    this.sound('whoosh', q.x);
    this.ctx.hud.setCounter('🐦', this.shooed, this.config.count);
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.biteT += dt;
    this.particles.update(dt);
    const stage = this.ctx.stage;
    const g = this.gull;
    if (g) {
      if (g.state === 'coming') {
        g.t += dt;
        if (g.t >= COME) {
          // it reached the window: a bite of the sandwich
          g.state = 'snatched';
          g.leftAt = this.at({ ...g, state: 'coming' });
          g.goneT = 0;
          this.mistakes += 1;
          this.biteT = 0;
          this.oops();
        }
      } else {
        g.goneT += dt;
        if (g.goneT >= GO) {
          this.gull = null;
          this.nextIn = BETWEEN;
        }
      }
    } else if (this.came < this.config.count && this.phase === 'running') {
      this.nextIn -= dt;
      if (this.nextIn <= 0) {
        this.came += 1;
        const top = stage.toStage(0, this.ctx.hud.hudBottom).y + 80;
        this.gull = { from: { x: stage.viewRight + 60, y: Math.max(top, this.bubu.y - 380) }, t: 0, state: 'coming', leftAt: { x: 0, y: 0 }, goneT: 0 };
      }
    }
    const over = !this.gull && this.came >= this.config.count;
    if (over || (this.phase === 'wrapping' && (!this.gull || this.gull.state !== 'coming'))) this.finishMission();
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    this.ctx.hud.hideCounter();
    const all = this.shooed >= this.config.count;
    this.complete(starsForMistakes(this.mistakes + (this.config.count - this.came), 1, 0),
      all ? this.config.doneText : `Ai alungat ${this.shooed} pescăruși din ${this.config.count}.`);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const ui = this.ctx.stage.ui;
    const g = this.gull;
    if (g) {
      const q = this.at(g);
      if (g.state === 'coming') glow(c, q.x, q.y, 90 * ui, `rgba(255,236,150,${0.3 + 0.15 * Math.sin(this.time * 6)})`, 'rgba(255,236,150,0)');
      drawSeagull(c, q.x, q.y, this.size, (Math.sin(this.time * (g.state === 'coming' ? 5 : 12)) + 1) / 2, true);
    }
    this.particles.draw(c);
    if (this.biteT < 1.6) {
      const b = this.bubu;
      c.save();
      c.globalAlpha = Math.min(1, (1.6 - this.biteT) * 2);
      c.font = `800 ${Math.round(24 * ui)}px "Baloo 2", system-ui, sans-serif`;
      const text = 'Hap! O bucățică!';
      const w = c.measureText(text).width + 28 * ui;
      fillRoundRect(c, b.x - w / 2, b.y - 150 * ui, w, 40 * ui, 20 * ui, '#ffffff');
      c.textAlign = 'center';
      c.fillStyle = '#1565c0';
      fillTextIcons(c, text, b.x, b.y - 122 * ui);
      c.restore();
    }
  }
}
