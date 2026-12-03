/**
 * @file Travel mission "the kite over the Bărăgan".
 *
 * Bubu flies a kite from her window while the train crosses the plain. In
 * the sky there is a band of good wind (a light ribbon), slowly rising and
 * falling. Holding the finger down anywhere (or the space bar) pulls the
 * string and the kite climbs; letting go, it sinks. The kite is heavy and
 * light at once: it does not stop at once, so the child learns to let go a
 * little before. Every moment in the good wind fills the counter; when it
 * is full, the kite has flown enough and Bubu reels it in.
 *
 * Nothing is lost: the stars count the share of the time spent in the band,
 * and if the trip ends first the kite is reeled in with what was flown.
 *
 * Configuration (besides id/title/text/fact):
 *   seconds    how many seconds in the good wind fill the counter
 */

import { approach, clamp } from '../core/math.js';
import { drawTouchNote } from '../gfx/hints.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { drawKite } from '../gfx/summer.js';
import { Mission } from './mission.js';

/** How fast the kite climbs while held and sinks when let go (shares of the sky per second²). */
const PULL = 1.5;
const FALL = 0.9;
/** Top speed of the kite (shares of the sky per second). */
const MAX_V = 0.55;
/** Half the height of the band of good wind (share of the sky). */
const BAND = 0.11;

/**
 * @typedef {import('./mission.js').MissionConfig & {seconds: number}} KiteConfig
 */

export class KiteMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {KiteConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.time = 0;
    /** Height of the kite: 0 = the top of the sky, 1 = just above the train. */
    this.h = 0.7;
    this.v = 0;
    this.holding = false;
    this.touched = false;
    /** Seconds in the good wind, and seconds flown since the first touch. */
    this.inside = 0;
    this.flown = 0;
    this.done = false;
    /** Seconds since the kite is being reeled in (−1: not yet). */
    this.reel = -1;
    this.particles = new Particles();
    this.sparkleIn = 0;
    /** The whole seconds last shown in the counter. */
    this.lastShown = 0;
    this.onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      this.holding = e.type === 'keydown';
      if (this.holding) this.touched = true;
    };
  }

  /** @param {{duration?: number}} hints */
  start(hints) {
    super.start(hints);
    this.ctx.hud.setCounter('🪁', 0, this.config.seconds);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  /** The sky the kite flies in (stage units), above the train. */
  get sky() {
    const { stage, hud, world } = this.ctx;
    const top = Math.max(stage.viewTop + 60, stage.toStage(0, hud.controlsBottom + 20).y);
    const roof = world.trainToStage({ x: 0, y: -200 }).y;
    return { top, bottom: Math.max(top + 200, roof - 40) };
  }

  /** Middle of the band of good wind now (0..1 of the sky). */
  get bandMid() {
    return 0.45 + Math.sin(this.time * 0.45) * 0.22 + Math.sin(this.time * 1.1) * 0.06;
  }

  pointerDown() {
    if (this.done) return;
    this.holding = true;
    this.touched = true;
  }

  pointerUp() {
    this.holding = false;
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    if (this.reel >= 0) {
      this.reel += dt;
      this.h = approach(this.h, 1.1, 2, dt);
      if (this.reel > 1.4 && this.phase !== 'finished') this.finish();
      return;
    }
    // the string pulls up while held, gravity brings it down; the air slows it
    this.v += (this.holding ? -PULL : FALL) * dt;
    this.v = clamp(this.v * (1 - 1.2 * dt), -MAX_V, MAX_V);
    this.h += this.v * dt;
    if (this.h < 0) {
      this.h = 0;
      this.v = Math.max(0, this.v);
    }
    if (this.h > 1) {
      this.h = 1;
      this.v = Math.min(0, this.v);
    }
    if (!this.touched) return;
    this.flown += dt;
    if (Math.abs(this.h - this.bandMid) < BAND) {
      this.inside += dt;
      const shown = Math.floor(this.inside);
      if (shown !== this.lastShown) {
        this.lastShown = shown;
        this.ctx.hud.setCounter('🪁', Math.min(shown, this.config.seconds), this.config.seconds);
      }
      if ((this.sparkleIn -= dt) <= 0) {
        this.sparkleIn = 0.35;
        const k = this.kiteAt();
        this.particles.burst(k.x, k.y, SPARKS, 3, 90);
      }
      if (this.inside >= this.config.seconds) this.reelIn();
    }
    if (this.phase === 'wrapping') this.reelIn();
  }

  /** Where the kite is (stage units). */
  kiteAt() {
    const { stage } = this.ctx;
    const s = this.sky;
    const w = stage.viewRight - stage.viewLeft;
    return { x: stage.viewLeft + w * 0.5 + Math.sin(this.time * 0.8) * w * 0.03, y: s.top + (s.bottom - s.top) * this.h };
  }

  /** @private */
  reelIn() {
    if (this.reel >= 0) return;
    this.reel = 0;
    this.holding = false;
    this.done = true;
    this.sound('sparkle');
  }

  /** @private */
  finish() {
    const share = this.flown > 0 ? this.inside / this.flown : 0;
    const full = this.inside >= this.config.seconds;
    this.complete(full ? (share > 0.6 ? 3 : share > 0.4 ? 2 : 1) : 1,
      full ? 'Zmeul a zburat sus, în vântul bun!' : `Zmeul a zburat ${Math.round(this.inside)} secunde în vântul bun.`);
  }

  wrapUp() {
    super.wrapUp();
    this.reelIn();
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const { stage, world } = this.ctx;
    const s = this.sky;
    const w = stage.viewRight - stage.viewLeft;
    // the band of good wind: a light ribbon with little lines that blow
    if (this.reel < 0) {
      const mid = s.top + (s.bottom - s.top) * this.bandMid;
      const half = (s.bottom - s.top) * BAND;
      const inside = Math.abs(this.h - this.bandMid) < BAND;
      c.fillStyle = inside ? 'rgba(200,255,210,0.38)' : 'rgba(255,255,255,0.3)';
      c.fillRect(stage.viewLeft, mid - half, w, half * 2);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.fillRect(stage.viewLeft, mid - half, w, 3);
      c.fillRect(stage.viewLeft, mid + half - 3, w, 3);
      c.strokeStyle = 'rgba(255,255,255,0.6)';
      c.lineWidth = 3;
      c.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const x = stage.viewRight - ((this.time * 260 + i * w / 8) % (w + 100));
        const y = mid + Math.sin(i * 2.1) * half * 0.6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 50, y);
        c.stroke();
      }
    }
    // the string from Bubu's window, and the kite
    const b = world.trainToStage(world.train.bubuPosition);
    const k = this.kiteAt();
    c.strokeStyle = 'rgba(80,60,40,0.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(b.x, b.y);
    c.quadraticCurveTo((b.x + k.x) / 2 - 40, (b.y + k.y) / 2 + 60, k.x, k.y + 20);
    c.stroke();
    const ui = Math.min(1.6, stage.ui);
    drawKite(c, k.x, k.y, 0.9 * ui, this.time, clamp(this.v * 0.8, -0.35, 0.35));
    this.particles.draw(c);
    // a little gauge at the side: how full the counter is
    const fill = clamp(this.inside / this.config.seconds, 0, 1);
    const gx = stage.viewRight - 40 * ui;
    fillRoundRect(c, gx - 10 * ui, s.top, 20 * ui, (s.bottom - s.top), 10 * ui, 'rgba(255,255,255,0.5)');
    fillRoundRect(c, gx - 7 * ui, s.bottom - (s.bottom - s.top) * fill, 14 * ui, (s.bottom - s.top) * fill, 7 * ui, '#66bb6a');
    if (!this.touched) drawTouchNote(c, stage, k.x, k.y - 50 * ui, 'Ține apăsat: zmeul urcă');
  }

  dispose() {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    this.ctx.hud.hideCounter();
  }
}
