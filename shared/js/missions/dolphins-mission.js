/**
 * @file Travel mission "the dolphins of the Black Sea" (Agigea → Eforie,
 * where the sea comes in sight for the first time).
 *
 * Far out at sea, above the roofs of the coaches, a dolphin leaps out of
 * the water again and again at its own place. A touch on it (or on the ring
 * of water where it dives) greets it: it leaps high, with sparkles, and the
 * next dolphin comes up somewhere else. There is no hurry: the dolphins are
 * as far away as the sea (they hardly move on screen, like the far layer of
 * the landscape), they wait until greeted, and the train goes slowly while
 * one waits. They only come up where the sea shows between the capes of
 * the coast.
 *
 * Configuration (besides id/title/text/fact):
 *   count      how many dolphins
 *   pace       optional PaceOptions (`far` is the speed while a dolphin waits)
 *   doneText
 */

import { TAU } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { glow } from '../gfx/shapes.js';
import { drawDolphin } from '../gfx/summer.js';
import { LAYERS } from '../world/landscape.js';
import { TILE_WIDTH } from '../world/biomes/terrain.js';
import { Mission } from './mission.js';
import { TrainPace } from './pace.js';

/** Seconds of one leap, and the pause under water between two. */
const LEAP = 1.3;
const UNDER = 0.8;
/** The surface of the sea where they leap (far layer, without the camera): just below the horizon. */
const SURFACE = 505;
/** Where the open sea is in a coast tile of the far layer (between the feet of its capes). */
const SEA_FROM = 470;
const SEA_TO = TILE_WIDTH - 470;

/**
 * @typedef {{farX: number, state: 'waiting' | 'greeted', t: number}} Dolphin
 * @typedef {import('./mission.js').MissionConfig & {count: number, pace?: import('./pace.js').PaceOptions, doneText: string}} DolphinsConfig
 */

export class DolphinsMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {DolphinsConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Dolphin[]} the dolphins already up (the last one waits to be greeted) */
    this.dolphins = [];
    this.greeted = 0;
    this.time = 0;
    /** Seconds until the next dolphin comes up (∞: one is waiting). */
    this.nextIn = 0.6;
    /** @type {TrainPace | null} */
    this.pace = null;
    this.particles = new Particles();
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    this.pace = new TrainPace(this.ctx.journey, this.config.pace ?? { far: 300 });
    this.pace.cruise();
    this.ctx.hud.setCounter('🐟', 0, this.config.count);
  }

  /** The far layer of the landscape. */
  get far() {
    return LAYERS[0];
  }

  /** Screen x of a place of the far layer. */
  xOf(/** @type {number} */ farX) {
    return farX - this.ctx.journey.distance * this.far.speed;
  }

  /** The surface of the sea on screen (the far layer follows the camera only a little). */
  get surface() {
    return SURFACE - this.ctx.world.cameraY * this.far.parallaxY;
  }

  /** Dolphins are drawn bigger on phones. */
  get size() {
    return Math.max(1, this.ctx.stage.ui * 0.9);
  }

  /**
   * A place of open sea on screen, as far as possible from the last
   * dolphin, or null while only land shows.
   * @private
   */
  seaSpot() {
    const stage = this.ctx.stage;
    const land = this.ctx.world.landscape;
    const offset = this.ctx.journey.distance * this.far.speed;
    const left = stage.viewLeft + 90;
    const right = stage.viewRight - 90;
    /** @type {Array<[number, number]>} stretches of open sea on screen, in far-layer x */
    const seas = [];
    for (let i = Math.floor((offset + left) / TILE_WIDTH); i <= Math.floor((offset + right) / TILE_WIDTH); i++) {
      if (land.tileAt(this.far, i).biome !== 'coast') continue;
      const a = Math.max(i * TILE_WIDTH + SEA_FROM, offset + left);
      const b = Math.min(i * TILE_WIDTH + SEA_TO, offset + right);
      if (b > a) seas.push([a, b]);
    }
    if (!seas.length) return null;
    const last = this.dolphins[this.dolphins.length - 1];
    let best = null;
    let bestD = -1;
    for (const [a, b] of seas) {
      for (const x of [a, (a + b) / 2, b]) {
        const d = last ? Math.abs(x - last.farX) : Math.abs(x - (offset + (left + right) / 2));
        if (d > bestD || (!last && d < bestD)) {
          best = x;
          bestD = d;
        }
      }
    }
    return best;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    const d = this.dolphins.find(x => x.state === 'waiting');
    if (!d) return;
    const s = this.size;
    const x = this.xOf(d.farX);
    const reach = Math.max(90 * this.ctx.stage.ui, 70);
    if (Math.abs(p.x - x) < reach && p.y < this.surface + 40 * s && p.y > this.surface - 140 * s) {
      d.state = 'greeted';
      d.t = 0;
      this.greeted += 1;
      this.particles.burst(x, this.surface - 60 * s, SPARKS, 18, 230);
      this.sound('sparkle', x);
      this.ctx.hud.setCounter('🐟', this.greeted, this.config.count);
      this.nextIn = this.greeted < this.config.count ? 1.2 : Infinity;
    }
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    for (const d of this.dolphins) d.t += dt;
    const waiting = this.dolphins.some(x => x.state === 'waiting');
    if (!waiting && this.dolphins.length < this.config.count) {
      this.nextIn -= dt;
      if (this.nextIn <= 0) {
        // (on a narrow screen the sea may not show between the capes: after a moment the
        // dolphin comes up on the right of the screen anyway, never making the child wait)
        let x = this.seaSpot();
        if (x === null && this.nextIn < -1.5) x = this.ctx.stage.viewRight - 140 + this.ctx.journey.distance * this.far.speed;
        if (x !== null) this.dolphins.push({ farX: x, state: 'waiting', t: 0 });
      }
    }
    const done = this.greeted >= this.config.count && this.dolphins.every(x => x.t > 1.5);
    if (done || this.phase === 'wrapping') this.finishMission();
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    this.pace?.release();
    this.ctx.hud.hideCounter();
    const n = this.greeted;
    const total = this.config.count;
    this.complete(n >= total ? 3 : n >= total - 1 ? 2 : 1,
      n >= total ? this.config.doneText : `Ai salutat ${n} delfini din ${total}.`);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const s = this.size;
    const y = this.surface;
    for (const d of this.dolphins) {
      const x = this.xOf(d.farX);
      const happy = d.state === 'greeted';
      // a greeted dolphin leaps twice more, high, then swims away
      if (happy && d.t > 2 * (LEAP + 0.3)) continue;
      const cycle = happy ? LEAP + 0.3 : LEAP + UNDER;
      const u = (d.t % cycle) / LEAP;
      if (!happy) glow(c, x, y - 40 * s, 110 * this.ctx.stage.ui, `rgba(255,236,150,${0.25 + 0.12 * Math.sin(this.time * 5)})`, 'rgba(255,236,150,0)');
      c.strokeStyle = 'rgba(255,255,255,0.8)';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(x, y, 32 * s * (1 + (u > 1 ? (u - 1) * 0.8 : 0)), 6 * s, 0, 0, TAU);
      c.stroke();
      if (u <= 1) {
        const px = x + (u - 0.5) * 90 * s;
        const py = y - Math.sin(u * Math.PI) * (happy ? 120 : 75) * s;
        drawDolphin(c, px, py, s * 0.85, (u - 0.5) * 1.6);
      }
    }
    this.particles.draw(c);
  }

  dispose() {
    this.pace?.release();
  }
}
