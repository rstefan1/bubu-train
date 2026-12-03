/**
 * @file Travel mission "the train's whistle" (a short, cheerful one near the
 * end of the journey).
 *
 * On Christmas morning, groups of children wait by the line to see the
 * train. When the train passes a group, the child presses the big "Fluieră!"
 * button: the locomotive whistles ("Tuu-tuuu!" and a puff of steam) and the
 * children jump, wave and send little hearts. A whistle with nobody around
 * costs nothing. The train slows down while children are on screen, so
 * there is no hurry.
 *
 * Configuration (besides id/title/text):
 *   groups   how many groups of children wait along the line
 *   pace     {far, slow} speeds (see TrainPace)
 *   greeting what the children shout back (default "Crăciun fericit!")
 *   clothes  'summer' for T-shirts and shorts (spring, summer, early autumn);
 *            winter coats and caps otherwise
 */

import { Particles } from '../gfx/particles.js';
import { fillCircle, glow } from '../gfx/shapes.js';
import { TRACK_Y } from '../world/track.js';
import { el } from '../ui/dom.js';
import { Mission } from './mission.js';
import { TrainPace } from './pace.js';
import { leave } from '../ui/panel.js';
import { drawIcon } from '../ui/icons.js';

/** Distance from the start of the mission to the first group, and the most between two groups. */
const FIRST_GROUP = 2200;
const GROUP_SPACING = 2600;
/** The last group stands this far before the end of the mission's stretch of line, so the train reaches it. */
const LAST_BEFORE_END = 300;
/** Seconds the whistle lasts on screen. */
const WHISTLE_TIME = 1.4;
/** A group hears the whistle when it is this close to the locomotive (stage units). */
const HEAR_BEHIND = 650;
const HEAR_AHEAD = 420;
/** Where the children stand: in front of the track. */
const GROUND = TRACK_Y + 96;
const COATS = ['#e53935', '#1e88e5', '#43a047', '#8e44ad', '#fb8c00', '#ec407a'];

/**
 * @typedef {{worldX: number, kids: number, state: 'waiting' | 'cheered' | 'missed', t: number, seed: number}} Group
 * @typedef {import('./mission.js').MissionConfig & {groups: number, pace: import('./pace.js').PaceOptions, greeting?: string, clothes?: 'winter' | 'summer'}} WhistleConfig
 */

export class WhistleMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {WhistleConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Group[]} */
    this.groups = [];
    this.cheered = 0;
    this.time = 0;
    /** Seconds since the last whistle (large = silent). */
    this.whistleT = 9;
    /** @type {TrainPace | null} */
    this.pace = null;
    /** @type {HTMLButtonElement | null} */
    this.button = null;
    this.particles = new Particles();
    /** @type {(e: KeyboardEvent) => void} */
    this.onKey = e => {
      if (e.code !== 'Space' || this.ctx.hud.paused) return;
      e.preventDefault();
      this.whistle();
    };
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    const j = this.ctx.journey;
    const n = this.config.groups;
    // every group stands where the train passes while the mission lasts (before its window
    // closes): evenly spread, never further apart than GROUP_SPACING
    const seg = j.segment;
    const end = hints?.window ? seg.start + hints.window.to * seg.length - LAST_BEFORE_END : Infinity;
    const first = Math.min(j.distance + FIRST_GROUP, end);
    const spacing = n > 1 ? Math.min(GROUP_SPACING, (end - first) / (n - 1)) : 0;
    this.groups = Array.from({ length: n }, (_, i) => ({
      worldX: first + i * spacing,
      kids: 2 + (i % 2),
      state: 'waiting',
      t: 0,
      seed: i * 3,
    }));
    this.pace = new TrainPace(j, this.config.pace);
    this.button = /** @type {HTMLButtonElement} */ (el('button', { class: 'brake-btn is-stopped', type: 'button' }, ['📣 Fluieră!']));
    this.button.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.whistle();
    });
    document.body.append(this.button);
    window.addEventListener('keydown', this.onKey);
    this.ctx.hud.setCounter('🎉', 0, this.groups.length);
  }

  /** Screen x of a world position. */
  toScreen(/** @type {number} */ x) {
    return x - this.ctx.journey.distance + this.ctx.world.anchorX;
  }

  /** Is a group close enough to the locomotive to hear the whistle? */
  inRange(/** @type {Group} */ g) {
    const d = this.toScreen(g.worldX) - this.ctx.world.anchorX;
    return d > -HEAR_BEHIND && d < HEAR_AHEAD;
  }

  /** @private The locomotive whistles. */
  whistle() {
    if (this.phase !== 'running' || this.whistleT < 0.4) return;
    this.whistleT = 0;
    this.ctx.audio?.play('whistle');
    const w = this.ctx.world;
    // a puff of steam from the locomotive's roof
    this.particles.burst(w.anchorX - 60, TRACK_Y - 290 - w.cameraY, ['#ffffff', '#e8eef8'], 14, 120);
    for (const g of this.groups) {
      if (g.state !== 'waiting' || !this.inRange(g)) continue;
      g.state = 'cheered';
      g.t = 0;
      this.cheered += 1;
      this.particles.burst(this.toScreen(g.worldX), GROUND - 90 - w.cameraY, ['#ff8a80', '#ff5252', '#ffd23f'], 24, 220);
      this.sound('sparkle', this.toScreen(g.worldX));
      this.ctx.hud.setCounter('🎉', this.cheered, this.groups.length);
    }
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.whistleT += dt;
    this.particles.update(dt);
    const stage = this.ctx.stage;
    this.pace?.slowNear(this.groups.filter(g => g.state === 'waiting').map(g => this.toScreen(g.worldX)), { left: stage.viewLeft, right: stage.viewRight, front: this.ctx.world.anchorX });
    for (const g of this.groups) {
      g.t += dt;
      if (g.state === 'waiting' && this.toScreen(g.worldX) - this.ctx.world.anchorX < -HEAR_BEHIND) {
        g.state = 'missed';
        g.t = 0;
      }
    }
    const urgent = this.groups.some(g => g.state === 'waiting' && this.inRange(g));
    this.button?.classList.toggle('is-urgent', urgent);
    const over = this.groups.every(g => g.state !== 'waiting') && this.whistleT > 1.5;
    if (over || this.phase === 'wrapping') this.finishMission();
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    this.pace?.release();
    this.ctx.hud.hideCounter();
    const n = this.cheered;
    const total = this.groups.length;
    this.complete(n >= total ? 3 : n >= total - 1 ? 2 : 1,
      n >= total ? 'Toți copiii au auzit fluierul trenului lui Bubu!' : `${n} grupuri de copii din ${total} au auzit fluierul.`);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const w = this.ctx.world;
    const cam = w.cameraY;
    for (const g of this.groups) {
      const x = this.toScreen(g.worldX);
      if (x < stage.viewLeft - 200 || x > stage.viewRight + 200) continue;
      if (g.state === 'waiting' && this.inRange(g)) glow(c, x, GROUND - 60 - cam, 120, `rgba(255,230,140,${0.3 + 0.15 * Math.sin(this.time * 6)})`, 'rgba(255,230,140,0)');
      for (let k = 0; k < g.kids; k++) {
        const kx = x + (k - (g.kids - 1) / 2) * 52;
        const happy = g.state === 'cheered';
        const jump = happy ? Math.abs(Math.sin(g.t * 7 + k)) * 26 : 0;
        drawKid(c, kx, GROUND - cam - jump, COATS[(g.seed + k) % COATS.length], this.time + k, happy, this.config.clothes === 'summer');
      }
      if (g.state === 'cheered' && g.t < 2.5) {
        c.save();
        c.globalAlpha = Math.min(1, 2.5 - g.t);
        c.font = '800 26px "Baloo 2", system-ui, sans-serif';
        c.textAlign = 'center';
        // a white outline: the words stay readable over the train behind them
        const words = this.config.greeting ?? 'Crăciun fericit!';
        const y = GROUND - 150 - cam - g.t * 20;
        c.lineWidth = 6;
        c.lineJoin = 'round';
        c.strokeStyle = '#ffffff';
        c.strokeText(words, x, y);
        c.fillStyle = '#e53935';
        c.fillText(words, x, y);
        // a heart on each side, drawn (an emoji may be missing on some systems)
        const side = c.measureText(words).width / 2 + 22;
        drawIcon(c, '❤', x - side, y - 9, 30);
        drawIcon(c, '❤', x + side, y - 9, 30);
        c.restore();
      }
    }
    // the whistle: rings of sound and the words over the locomotive
    if (this.whistleT < WHISTLE_TIME) {
      const k = this.whistleT / WHISTLE_TIME;
      const x = w.anchorX - 60;
      const y = TRACK_Y - 300 - cam;
      c.save();
      c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
      c.lineWidth = 5;
      for (let r = 0; r < 3; r++) {
        c.beginPath();
        c.arc(x, y, 30 + (k * 120 + r * 30), -Math.PI * 0.85, -Math.PI * 0.15);
        c.stroke();
      }
      c.globalAlpha = 1 - k * 0.6;
      c.font = '800 34px "Baloo 2", system-ui, sans-serif';
      c.textAlign = 'center';
      c.lineWidth = 7;
      c.strokeStyle = 'rgba(27,36,64,0.85)';
      c.strokeText('Tuu-tuuu!', x, y - 60 - k * 30);
      c.fillStyle = '#ffffff';
      c.fillText('Tuu-tuuu!', x, y - 60 - k * 30);
      c.restore();
    }
    this.particles.draw(c);
  }

  dispose() {
    this.pace?.release();
    leave(this.button);
    window.removeEventListener('keydown', this.onKey);
  }
}

/** The colours of the children's hair, in light clothes. */
const HAIR = ['#3e2723', '#d9a441', '#1d1d24', '#8d4a24'];

/**
 * A child waving: in a winter coat and a cap with a pompom or, in the warm
 * seasons, in a T-shirt and shorts, bareheaded.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} feet
 * @param {string} coat    the colour of the coat (or of the T-shirt)
 * @param {number} t
 * @param {boolean} happy  waves with both arms
 * @param {boolean} [light]  summer clothes
 */
function drawKid(c, x, feet, coat, t, happy, light = false) {
  const s = 70;
  const skin = '#f6d1b3';
  // legs (bare under the shorts, in summer)
  c.fillStyle = light ? skin : '#37474f';
  c.fillRect(x - s * 0.14, feet - s * 0.2, s * 0.1, s * 0.2);
  c.fillRect(x + s * 0.04, feet - s * 0.2, s * 0.1, s * 0.2);
  if (light) {
    c.fillStyle = '#1565c0';
    c.fillRect(x - s * 0.17, feet - s * 0.32, s * 0.34, s * 0.16);
  }
  c.fillStyle = coat;
  c.beginPath();
  c.moveTo(x - s * (light ? 0.17 : 0.22), feet - s * (light ? 0.3 : 0.18));
  c.lineTo(x - s * 0.16, feet - s * 0.62);
  c.lineTo(x + s * 0.16, feet - s * 0.62);
  c.lineTo(x + s * (light ? 0.17 : 0.22), feet - s * (light ? 0.3 : 0.18));
  c.closePath();
  c.fill();
  // arms: one waves, both when happy (bare arms with short sleeves in summer)
  c.lineWidth = s * 0.09;
  c.lineCap = 'round';
  for (const side of happy ? [-1, 1] : [1]) {
    const a = -Math.PI / 2 + side * (0.5 + Math.sin(t * 8) * 0.35);
    const sx = x + side * s * 0.14;
    const sy = feet - s * 0.55;
    c.strokeStyle = light ? skin : coat;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + Math.cos(a) * s * 0.3, sy + Math.sin(a) * s * 0.3);
    c.stroke();
    if (light) {
      c.strokeStyle = coat;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + Math.cos(a) * s * 0.1, sy + Math.sin(a) * s * 0.1);
      c.stroke();
    }
  }
  c.fillStyle = skin;
  fillCircle(c, x, feet - s * 0.76, s * 0.15);
  c.fillStyle = '#3b4250';
  fillCircle(c, x - s * 0.05, feet - s * 0.77, s * 0.022);
  fillCircle(c, x + s * 0.05, feet - s * 0.77, s * 0.022);
  c.strokeStyle = '#b23b3b';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, feet - s * 0.72, s * (happy ? 0.06 : 0.04), 0.2, Math.PI - 0.2);
  c.stroke();
  if (light) {
    // hair
    c.fillStyle = HAIR[coat.charCodeAt(2) % HAIR.length];
    c.beginPath();
    c.ellipse(x, feet - s * 0.83, s * 0.16, s * 0.1, 0, Math.PI, 0);
    c.fill();
    return;
  }
  // cap with a pompom
  c.fillStyle = coat === '#e53935' ? '#1e88e5' : '#e53935';
  c.beginPath();
  c.ellipse(x, feet - s * 0.86, s * 0.16, s * 0.1, 0, Math.PI, 0);
  c.fill();
  c.fillStyle = '#ffffff';
  c.fillRect(x - s * 0.17, feet - s * 0.88, s * 0.34, s * 0.05);
  fillCircle(c, x, feet - s * 0.98, s * 0.05);
}
