/**
 * @file Travel mission "the dolphins of the Black Sea" (Agigea → Eforie,
 * where the sea comes in sight for the first time).
 *
 * The sea is in front of the train (the coast biome), and the dolphins swim
 * there alongside it, big and close: one at a time comes up and leaps out
 * of the water again and again at its place on the screen (it keeps pace
 * with the train), with a glow around it and a whistle. A touch on it
 * greets it: it leaps high, turning, with sparkles, and swims away ahead of
 * the train; then the next one comes up somewhere else. The train goes
 * slowly while one waits, and none comes up where the sea does not show.
 *
 * Configuration (besides id/title/text/fact):
 *   count      how many dolphins
 *   pace       optional PaceOptions (`far` is the speed while a dolphin waits)
 *   doneText
 */

import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { glow } from '../gfx/shapes.js';
import { drawDolphin } from '../gfx/summer.js';
import { LAYERS } from '../world/landscape.js';
import { TILE_WIDTH } from '../world/biomes/terrain.js';
import { Mission } from './mission.js';
import { TrainPace } from './pace.js';

/** Seconds of one leap, and the pause under water between two. */
const LEAP = 1.1;
const UNDER = 0.9;
/** Where the waves break, in the near layer (see coast.js), and how far out the dolphins swim at most. */
const SHORE = 872;
const OUT = 240;
/** How far from an edge where the coast ends the sea surely shows (the shore turns away there). */
const COAST_END = 700;
/** The places on screen where a dolphin may come up (shares of the view's width). */
const SPOTS = [0.2, 0.42, 0.64, 0.84];

/**
 * @typedef {{x: number, state: 'waiting' | 'greeted', t: number}} Dolphin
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
    /** Seconds until the next dolphin comes up. */
    this.nextIn = 0.8;
    /** @type {TrainPace | null} */
    this.pace = null;
    this.particles = new Particles();
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    this.pace = new TrainPace(this.ctx.journey, this.config.pace ?? { far: 260 });
    this.pace.cruise();
    // (on screens held sideways the camera rises, for the sea to be seen wide enough)
    this.ctx.world.revealDown(SHORE + 210, true);
    this.ctx.hud.setCounter('🐬', 0, this.config.count);
  }

  /** The near layer of the landscape (the sea in front of the track). */
  get near() {
    return LAYERS[LAYERS.length - 1];
  }

  /** The surface of the sea where they leap, on screen: out from the shore, but above the bottom of the screen. */
  get surface() {
    const shore = SHORE - this.ctx.world.cameraY;
    return clamp(this.ctx.stage.viewBottom - 34 * this.size, shore + 40, shore + OUT);
  }

  /** Dolphins are drawn bigger on phones. */
  get size() {
    return 1.4 * Math.max(1, this.ctx.stage.ui * 0.8);
  }

  /**
   * Whether the sea shows in front of the track at a place on screen.
   * @private
   * @param {number} x
   */
  seaAt(x) {
    const layer = this.near;
    const at = this.ctx.journey.distance * layer.speed + x;
    const i = Math.floor(at / TILE_WIDTH);
    const t = this.ctx.world.landscape.tileAt(layer, i);
    if (t.biome !== 'coast') return false;
    const inTile = at - i * TILE_WIDTH;
    return !((t.ends & 1 && inTile < COAST_END) || (t.ends & 2 && inTile > TILE_WIDTH - COAST_END));
  }

  /**
   * A place on screen where the next dolphin comes up: where the sea shows,
   * as far as possible from the last one, or null while only land shows.
   * @private
   */
  seaSpot() {
    const stage = this.ctx.stage;
    const w = stage.viewRight - stage.viewLeft;
    const last = this.dolphins[this.dolphins.length - 1];
    let best = null;
    let bestD = -1;
    for (const k of SPOTS) {
      const x = stage.viewLeft + w * k;
      if (!this.seaAt(x)) continue;
      const d = last ? Math.abs(x - last.x) : 1000 - Math.abs(k - 0.5) * w;
      if (d > bestD) {
        best = x;
        bestD = d;
      }
    }
    return best;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    const d = this.dolphins.find(x => x.state === 'waiting');
    if (!d) return;
    const s = this.size;
    const reach = Math.max(110 * this.ctx.stage.ui, 90 * s);
    const y = this.surface;
    if (Math.abs(p.x - d.x) < reach && p.y < y + 60 * s && p.y > y - 170 * s) {
      d.state = 'greeted';
      d.t = 0;
      this.greeted += 1;
      this.particles.burst(d.x, y - 80 * s, SPARKS, 22, 260);
      this.sound('sparkle', d.x);
      this.sound('dolphin', d.x);
      this.ctx.hud.setCounter('🐬', this.greeted, this.config.count);
      this.nextIn = 1.4;
    }
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    for (const d of this.dolphins) {
      const before = d.t;
      d.t += dt;
      // each leap ends with a splash
      const cycle = d.state === 'greeted' ? LEAP + 0.25 : LEAP + UNDER;
      const a = before % cycle;
      const b = d.t % cycle;
      if (a < LEAP && (b >= LEAP || b < a) && (d.state === 'waiting' || d.t < 2 * cycle)) this.sound('splash', d.x);
      // a greeted dolphin swims away ahead of the train
      if (d.state === 'greeted' && d.t > LEAP + 0.25) d.x += 260 * dt;
    }
    const waiting = this.dolphins.some(x => x.state === 'waiting');
    if (!waiting && this.greeted < this.config.count) {
      this.nextIn -= dt;
      if (this.nextIn <= 0) {
        // (if the sea does not show for a while, the dolphin comes up on the right anyway,
        // never making the child wait)
        let x = this.seaSpot();
        if (x === null && this.nextIn < -2.5) x = this.ctx.stage.viewRight - 160;
        if (x !== null) {
          this.dolphins.push({ x, state: 'waiting', t: 0 });
          this.sound('dolphin', x);
        }
      }
    }
    // (the ones gone off screen are forgotten)
    if (this.dolphins.length > 3 && this.dolphins[0].state === 'greeted') this.dolphins.shift();
    const done = this.greeted >= this.config.count && this.dolphins.every(x => x.t > 1.6);
    if (done || this.phase === 'wrapping') this.finishMission();
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    this.pace?.release();
    this.ctx.world.revealDown(null);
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
    const right = this.ctx.stage.viewRight + 100 * s;
    for (const d of this.dolphins) {
      const happy = d.state === 'greeted';
      if (d.x > right) continue;
      const cycle = happy ? LEAP + 0.25 : LEAP + UNDER;
      const u = (d.t % cycle) / LEAP;
      if (!happy) {
        // the glow that says "here!", and the ring of water where it dives
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
        glow(c, d.x, y - 50 * s, 150 * s, `rgba(255,236,150,${0.32 + 0.15 * pulse})`, 'rgba(255,236,150,0)');
      }
      const wide = u > 1 ? Math.min(1, (u - 1) * 2) : 0;
      c.strokeStyle = `rgba(255,255,255,${0.9 - wide * 0.6})`;
      c.lineWidth = 3 * s;
      c.beginPath();
      c.ellipse(d.x, y, 46 * s * (1 + wide * 0.7), 9 * s, 0, 0, TAU);
      c.stroke();
      if (u <= 1) {
        // a greeted dolphin leaps higher and turns right over
        const high = happy && d.t < cycle;
        const px = d.x + (u - 0.5) * 120 * s;
        // (an ordinary leap stays over the water)
        const top = high ? 190 * s : Math.min(105 * s, y - (SHORE - this.ctx.world.cameraY) - 4);
        const py = y - Math.sin(u * Math.PI) * top;
        const angle = high ? -u * TAU : (u - 0.5) * 1.5;
        drawDolphin(c, px, py, s, angle);
        // the spray where it leaves the water and where it dives back
        const spray = u < 0.18 ? 1 - u / 0.18 : u > 0.82 ? (u - 0.82) / 0.18 : 0;
        if (spray > 0) {
          const sx = u < 0.5 ? d.x - 60 * s : d.x + 60 * s;
          c.fillStyle = `rgba(255,255,255,${0.9 * spray})`;
          for (let k = -2; k <= 2; k++) {
            c.beginPath();
            c.arc(sx + k * 10 * s, y - (8 + (2 - Math.abs(k)) * 9) * s * spray, 4 * s, 0, TAU);
            c.fill();
          }
        }
      }
    }
    this.particles.draw(c);
  }

  dispose() {
    this.pace?.release();
    this.ctx.world.revealDown(null);
  }
}
