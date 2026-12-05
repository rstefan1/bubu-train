/**
 * @file Travel mission "the flashlight in the tunnel".
 *
 * As the train goes into a tunnel, the screen shows the inside of the tunnel:
 * the old stone walls, the vault, the rails, and darkness everywhere except
 * where Bubu's flashlight shines. The finger (or the mouse) is the beam: the
 * child moves it over the walls and finds what hides in the dark. A thing
 * is found when the beam rests on it for a moment, or when it is touched in
 * the light.
 *
 * Two ways of going through the tunnel:
 *   crawl   the train goes slowly through the tunnel and the walls slide by;
 *           the walls stop while something still to find is on screen, so
 *           nothing can be missed (e.g. bats asleep on the vault, which wake
 *           and fly out of the tunnel when lit);
 *   stop    the train stops in the middle of the tunnel and everything to
 *           find is on one screen (e.g. lambs hiding in the niches of the
 *           wall, which hop into the train when found).
 *
 * Sounds: water drips now and then from the vault in the dark; a bat
 * squeaks as soon as the beam touches it, and flutters its wings when it
 * flies away.
 *
 * Help: the beam starts in the middle with a note "Mișcă lanterna"; if
 * nothing is found for a while, the nearest hidden thing shows itself a
 * little (two eyes glint, a bat squeaks): each such help costs a star, never
 * more than two.
 *
 * Configuration (besides id/title/text/fact):
 *   finds      'bats' | 'lambs' (what hides in the tunnel)
 *   count      how many (about 4)
 *   mode       'crawl' | 'stop'
 *   doneText   what was achieved
 */

import { approach, clamp } from '../core/math.js';
import { createOffscreen, releaseCanvas } from '../core/canvas-cache.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, glow } from '../gfx/shapes.js';
import { drawBat, drawLamb } from '../gfx/spring.js';
import { Mission } from './mission.js';
import { TrainPace } from './pace.js';

/** The scene starts this far into the tunnel (stage units past its mouth). */
const ENTER = 160;
/** Seconds of the fade between the world and the inside of the tunnel. */
const FADE = 0.6;
/** Seconds the beam must rest on a thing to find it. */
const DWELL = 0.45;
/** Seconds without a find before the nearest hidden thing shows itself. */
const HELP_AFTER = 11;
/** Speed of the walls sliding by while the train crawls (stage units/s). */
const CRAWL = 190;
/** Width of a stone of the wall, and of the repeating piece of wall. */
const STONE = 90;
const WALL_TILE = 720;
/** Seconds between two drops of water dripping in the tunnel (least, and random extra). */
const DRIP_EVERY = 2.5;
const DRIP_EXTRA = 3;
/** Size of the darkness picture, in pixels (blurry on purpose: it is a soft light). */
const DARK_PX = 128;

/**
 * @typedef {object} Hidden
 * @property {number} u        along the tunnel wall (stage units from its start)
 * @property {number} v        0..1, from the vault (0) to the floor (1)
 * @property {boolean} found
 * @property {number} dwell    seconds the beam has rested on it
 * @property {boolean} woken   the beam has touched it (a bat squeaks once)
 * @property {number} t        seconds since it was found
 * @property {number} phase
 *
 * @typedef {import('./mission.js').MissionConfig & {
 *   finds: 'bats' | 'lambs', count: number, mode: 'crawl' | 'stop', doneText: string
 * }} FlashlightConfig
 */

export class FlashlightMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {FlashlightConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {'approach' | 'inside' | 'leaving' | 'done'} */
    this.step = 'approach';
    this.fade = 0;
    this.time = 0;
    /** Seconds since the last find (for the help). */
    this.idle = 0;
    this.helps = 0;
    /** @type {Hidden | null} the thing showing itself now */
    this.helping = null;
    /** How far the walls have slid by (crawl). */
    this.offset = 0;
    /** How fast the walls slide by now (crawl). */
    this.speed = 0;
    /** Where the beam is (stage units), and whether the child has moved it yet. */
    this.beam = { x: 0, y: 0 };
    this.moved = false;
    /** @type {Hidden[]} */
    this.hidden = [];
    /** @type {number[]} where the niches of the wall are (stop), 0..1 across the screen */
    this.niches = [];
    this.particles = new Particles();
    /** Seconds until the next drop of water drips. */
    this.dripIn = 1.5;
    /** @type {{x0: number, x1: number} | null} */
    this.tunnel = null;
    /** @type {TrainPace | null} */
    this.pace = null;
    /** @type {HTMLCanvasElement | null} the darkness with its soft hole */
    this.dark = null;
    /** @type {HTMLCanvasElement | null} the piece of wall drawn once */
    this.wall = null;
    this.wallRatio = 0;
  }

  /** @param {{duration?: number}} hints */
  start(hints) {
    super.start(hints);
    const d = this.ctx.journey.distance;
    const t = this.ctx.world.features.features.find(f => f.type === 'tunnel' && f.x1 > d + ENTER + 50);
    this.tunnel = t ? { x0: t.x0, x1: t.x1 } : null;
    this.pace = new TrainPace(this.ctx.journey, { far: 560 });
    const n = this.config.count;
    const crawl = this.config.mode === 'crawl';
    // crawl: one every screen width or so, hanging from the vault; stop: in some of the
    // niches of one screen (the others are empty, so the child has to look)
    const slots = Array.from({ length: n + 2 }, (_, i) => (i + 0.5) / (n + 2));
    this.niches = crawl ? [] : slots;
    const taken = slots.slice().sort(() => Math.random() - 0.5).slice(0, n).sort((a, b) => a - b);
    for (let i = 0; i < n; i++) {
      this.hidden.push({
        u: crawl ? 900 + i * 820 + (i % 2) * 140 : taken[i],
        v: crawl ? 0.06 : 0.72,
        found: false, dwell: 0, woken: false, t: 0, phase: i * 1.7,
      });
    }
    this.ctx.hud.setCounter(this.icon, 0, n);
  }

  /** @private */
  get icon() {
    return this.config.finds === 'bats' ? '🦇' : '🐑';
  }

  /** @private */
  get foundCount() {
    return this.hidden.filter(h => h.found).length;
  }

  /** The free part of the screen, where the tunnel's wall is drawn (stage units). */
  get area() {
    const { stage, hud } = this.ctx;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y);
    const bottom = stage.viewBottom - 20;
    return { left: stage.viewLeft, right: stage.viewRight, top, bottom, h: bottom - top };
  }

  /**
   * Screen position of a hidden thing.
   * @param {Hidden} h
   */
  at(h) {
    const a = this.area;
    const w = a.right - a.left;
    const x = this.config.mode === 'crawl' ? a.left + h.u - this.offset : this.slotX(h.u);
    // the vault is lower at the sides of the screen: the bats hang right under it
    return { x, y: a.top + a.h * (h.v === 0.06 ? 0.13 : 0.86) - (h.v === 0.06 ? 0 : 40 * Math.min(1.5, this.ctx.stage.ui)) };
  }

  /**
   * Screen x of a niche (stop): spread over the width, a little in from the sides.
   * @param {number} u  0..1
   */
  slotX(u) {
    const a = this.area;
    return a.left + (a.right - a.left) * (0.06 + u * 0.88);
  }

  /** Radius of the beam (stage units): bigger on phones. */
  get beamR() {
    return 150 * Math.min(1.5, this.ctx.stage.ui);
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    const j = this.ctx.journey;
    if (this.step === 'approach') {
      if (!this.tunnel) {
        this.finish();
        return;
      }
      this.pace?.cruise();
      if (j.distance >= this.tunnel.x0 + ENTER) this.enter();
      return;
    }
    // the train waits in the tunnel, a little in (the scene covers it)
    if (this.tunnel && this.step === 'inside') this.pace?.stopAt(this.tunnel.x0 + ENTER + 120 - j.distance);
    this.fade = approach(this.fade, this.step === 'leaving' ? 0 : 1, 3 / FADE, dt);
    if (this.step === 'leaving') {
      if (this.fade < 0.02) this.finish();
      return;
    }
    for (const h of this.hidden) if (h.found) h.t += dt;
    this.drip(dt);
    if (this.config.mode === 'crawl') this.slide(dt);
    this.look(dt);
  }

  /** @private */
  enter() {
    this.step = 'inside';
    const a = this.area;
    this.beam = { x: (a.left + a.right) / 2, y: a.top + a.h * 0.45 };
    this.sound('whoosh');
  }

  /**
   * Water drips from the vault now and then, somewhere in the dark.
   * @private
   * @param {number} dt
   */
  drip(dt) {
    this.dripIn -= dt;
    if (this.dripIn > 0) return;
    this.dripIn = DRIP_EVERY + Math.random() * DRIP_EXTRA;
    const a = this.area;
    this.sound('drip', a.left + Math.random() * (a.right - a.left));
  }

  /**
   * The walls slide by, but stop while something still to find is on screen.
   * @private
   * @param {number} dt
   */
  slide(dt) {
    const a = this.area;
    const w = a.right - a.left;
    const waiting = this.hidden.some(h => !h.found && this.at(h).x < a.left + w * 0.82);
    const all = this.foundCount === this.hidden.length;
    this.speed = approach(this.speed, waiting ? 0 : all ? CRAWL * 2.5 : CRAWL, 3, dt);
    this.offset += this.speed * dt;
    // past the last bat: the light at the end of the tunnel, and out
    const last = this.hidden[this.hidden.length - 1];
    if (all && this.offset > last.u + 200) this.leave();
  }

  /**
   * The beam rests on things: they are found; and the help, if it is long.
   * @private
   * @param {number} dt
   */
  look(dt) {
    if (this.foundCount === this.hidden.length) return;
    this.idle += dt;
    const reach = this.beamR * 0.55;
    for (const h of this.hidden) {
      if (h.found) continue;
      const q = this.at(h);
      const lit = Math.hypot(q.x - this.beam.x, q.y - this.beam.y) < reach;
      h.dwell = lit ? h.dwell + dt : Math.max(0, h.dwell - dt * 2);
      // a bat in the light wakes up with a squeak (once), before it is found
      if (lit && !h.woken) {
        h.woken = true;
        if (this.config.finds === 'bats') this.sound('batSqueak', q.x);
      }
      if (h.dwell >= DWELL) this.found(h);
    }
    if (this.idle > HELP_AFTER && !this.helping) {
      const a = this.area;
      const onScreen = this.hidden.filter(h => !h.found && this.at(h).x > a.left && this.at(h).x < a.right);
      if (onScreen.length) {
        this.helping = onScreen[0];
        this.helps += 1;
        this.idle = 0;
        this.sound(this.config.finds === 'bats' ? 'batSqueak' : 'chirp', this.at(this.helping).x);
      }
    }
  }

  /**
   * @private
   * @param {Hidden} h
   */
  found(h) {
    h.found = true;
    h.t = 0;
    this.idle = 0;
    if (this.helping === h) this.helping = null;
    const q = this.at(h);
    this.particles.burst(q.x, q.y, SPARKS, 16, 220);
    this.sound(this.config.finds === 'bats' ? 'batWings' : 'hop', q.x);
    this.sound('collect', q.x);
    const n = this.foundCount;
    this.ctx.hud.setCounter(this.icon, n, this.hidden.length);
    // stop: when the last lamb is in the train, out of the tunnel
    if (n === this.hidden.length && this.config.mode === 'stop') this.later(() => this.leave(), 1600);
  }

  /** @private */
  leave() {
    if (this.step !== 'inside') return;
    this.step = 'leaving';
    this.pace?.release();
    this.pace = null;
  }

  /** @private */
  finish() {
    if (this.step === 'done') return;
    this.step = 'done';
    this.pace?.release();
    this.pace = null;
    this.doneTitle = this.config.doneText;
    const n = this.foundCount;
    const all = n === this.hidden.length;
    const name = this.config.finds === 'bats' ? 'liliecii' : 'mielușeii';
    this.complete(all ? 3 - Math.min(2, this.helps) : 1, all ? `Ai găsit toți ${name} cu lanterna!` : `Ai găsit ${n} din ${this.hidden.length}.`);
  }

  wrapUp() {
    super.wrapUp();
    // the trip is ending (it should not, the scene holds the train): finish with what was found
    if (this.step === 'approach') this.finish();
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step !== 'inside') return;
    this.moveBeam(p);
    // a touch in the light finds at once
    const reach = Math.max(70, this.beamR * 0.5);
    for (const h of this.hidden) {
      if (h.found) continue;
      const q = this.at(h);
      if (Math.hypot(q.x - p.x, q.y - p.y) < reach && Math.hypot(q.x - this.beam.x, q.y - this.beam.y) < this.beamR) {
        this.found(h);
        return;
      }
    }
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.step === 'inside') this.moveBeam(p);
  }

  /**
   * @private
   * @param {{x: number, y: number}} p
   */
  moveBeam(p) {
    const a = this.area;
    this.beam.x = clamp(p.x, a.left, a.right);
    this.beam.y = clamp(p.y, a.top, a.bottom);
    this.moved = true;
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    if (this.fade <= 0.01 || this.step === 'approach') return;
    const stage = this.ctx.stage;
    const a = this.area;
    c.save();
    c.globalAlpha = this.fade > 0.95 ? 1 : this.fade;
    c.fillStyle = '#0a0a12';
    c.fillRect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
    this.drawWall(c, a);
    for (const h of this.hidden) this.drawHidden(c, h);
    this.drawDarkness(c, stage);
    // what shows itself while helping, and what was found, over the dark
    for (const h of this.hidden) {
      if (h === this.helping && !h.found) this.drawGlint(c, h);
      if (h.found && this.config.finds === 'bats') this.drawHidden(c, h);
    }
    this.particles.draw(c);
    if (!this.moved && this.step === 'inside') {
      drawTouchNote(c, stage, this.beam.x, this.beam.y - this.beamR * 0.35, 'Mișcă lanterna! 🔦');
    }
    c.restore();
  }

  /**
   * The stone wall of the tunnel, its vault and its floor with the rails.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {{left: number, right: number, top: number, bottom: number, h: number}} a
   */
  drawWall(c, a) {
    const stage = this.ctx.stage;
    const ratio = Math.min(1, stage.pixelRatio);
    if (!this.wall || this.wallRatio !== ratio || this.wall.height !== Math.ceil(a.h * ratio)) {
      releaseCanvas(this.wall);
      this.wall = paintWall(a.h, ratio);
      this.wallRatio = ratio;
    }
    const crawl = this.config.mode === 'crawl';
    const shift = crawl ? this.offset % WALL_TILE : 0;
    for (let x = a.left - shift; x < a.right; x += WALL_TILE) c.drawImage(this.wall, x, a.top, WALL_TILE, a.h);
    // the niches where the line's workers once stepped aside from the trains
    const k = Math.min(1.5, stage.ui);
    const floor = a.top + a.h * 0.86;
    c.fillStyle = '#2e2722';
    for (const u of this.niches) {
      const nx = this.slotX(u);
      const half = 85 * k;
      const top = floor - 230 * k;
      c.beginPath();
      c.moveTo(nx - half, floor);
      c.lineTo(nx - half, top + half);
      c.arc(nx, top + half, half, Math.PI, 0);
      c.lineTo(nx + half, floor);
      c.closePath();
      c.fill();
    }
    // the light at the end of the tunnel (crawl), once the last bat is behind
    if (crawl) {
      const last = this.hidden[this.hidden.length - 1];
      const ex = a.left + last.u + 900 - this.offset;
      if (ex < a.right + 400) {
        glow(c, ex, a.top + a.h * 0.5, a.h * 0.6, 'rgba(255,250,220,0.9)', 'rgba(255,250,220,0)');
      }
    }
  }

  /**
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Hidden} h
   */
  drawHidden(c, h) {
    const q = this.at(h);
    const k = Math.min(1.5, this.ctx.stage.ui);
    if (this.config.finds === 'bats') {
      if (!h.found) {
        drawBat(c, q.x, q.y + 30 * k, 2.2 * k, 0, false);
        return;
      }
      // it flies off, out of the tunnel, flapping
      const t = h.t;
      if (t > 3) return;
      drawBat(c, q.x - t * 260, q.y + 30 * k - Math.sin(t * 3) * 40 - t * 30, 2.2 * k, 0.5 + Math.sin(t * 25) * 0.5, true);
      return;
    }
    // a lamb in its niche; found, it hops away towards the train (out of the picture)
    if (h.found) {
      if (h.t > 1.4) return;
      const hop = Math.abs(Math.sin(h.t * 7)) * 30;
      drawLamb(c, q.x, q.y + 40 * k - hop + h.t * 120, 1.5 * k, this.time, { running: true });
      return;
    }
    drawLamb(c, q.x, q.y + 40 * k, 1.5 * k, this.time + h.phase, { flip: h.u > 0.5 });
  }

  /**
   * Two eyes glinting in the dark: the help.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Hidden} h
   */
  drawGlint(c, h) {
    const q = this.at(h);
    const k = Math.min(1.5, this.ctx.stage.ui);
    if (Math.sin(this.time * 4) < -0.4) return;
    const y = this.config.finds === 'bats' ? q.y + 52 * k : q.y - 7 * k;
    const x = this.config.finds === 'bats' ? q.x : q.x + (h.u > 0.5 ? 36 : -36) * k;
    c.fillStyle = '#fff59d';
    fillCircle(c, x - 6 * k, y, 3.5 * k);
    fillCircle(c, x + 6 * k, y, 3.5 * k);
  }

  /**
   * The darkness everywhere but in the beam: one small soft picture, made
   * once and drawn big, and plain dark around it.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {import('../core/stage.js').Stage} stage
   */
  drawDarkness(c, stage) {
    if (!this.dark) this.dark = paintDarkness();
    const r = this.beamR;
    const { x, y } = this.beam;
    const L = stage.viewLeft - 10;
    const R = stage.viewRight + 10;
    const T = stage.viewTop - 10;
    const B = stage.viewBottom + 10;
    c.fillStyle = DARK;
    c.fillRect(L, T, R - L, y - r - T);
    c.fillRect(L, y + r, R - L, B - y - r);
    c.fillRect(L, y - r, x - r - L, 2 * r);
    c.fillRect(x + r, y - r, R - x - r, 2 * r);
    c.drawImage(this.dark, x - r, y - r, 2 * r, 2 * r);
  }

  dispose() {
    this.pace?.release();
    this.ctx.hud.hideCounter();
    releaseCanvas(this.dark);
    releaseCanvas(this.wall);
    this.dark = null;
    this.wall = null;
  }
}

/** The colour of the dark of the tunnel. */
const DARK = 'rgba(4,4,10,0.985)';

/** The soft hole of the beam, in a small square picture. */
function paintDarkness() {
  const cv = document.createElement('canvas');
  cv.width = DARK_PX;
  cv.height = DARK_PX;
  const c = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
  const h = DARK_PX / 2;
  const g = c.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(4,4,10,0)');
  g.addColorStop(0.55, 'rgba(4,4,10,0.05)');
  g.addColorStop(0.8, 'rgba(4,4,10,0.6)');
  g.addColorStop(1, DARK);
  c.fillStyle = g;
  c.fillRect(0, 0, DARK_PX, DARK_PX);
  // the warm light of the lamp in the middle
  const w = c.createRadialGradient(h, h, 0, h, h, h * 0.6);
  w.addColorStop(0, 'rgba(255,240,190,0.18)');
  w.addColorStop(1, 'rgba(255,240,190,0)');
  c.fillStyle = w;
  c.fillRect(0, 0, DARK_PX, DARK_PX);
  return cv;
}

/**
 * A piece of the tunnel's wall, WALL_TILE wide and `h` tall, that repeats:
 * stone blocks under the vault, the floor and the rails.
 * @param {number} h
 * @param {number} ratio
 */
function paintWall(h, ratio) {
  const { canvas, ctx: c } = createOffscreen({ x: 0, y: 0, width: WALL_TILE, height: h, ratio });
  const floor = h * 0.86;
  // the vault (top band, darker as it curves away)
  const g = c.createLinearGradient(0, 0, 0, floor);
  g.addColorStop(0, '#3b342e');
  g.addColorStop(0.25, '#6b5d50');
  g.addColorStop(1, '#7d6e5f');
  c.fillStyle = g;
  c.fillRect(0, 0, WALL_TILE, floor);
  // the stone blocks, in rows, every other row shifted
  c.strokeStyle = 'rgba(30,24,20,0.55)';
  c.lineWidth = 3;
  const rowH = STONE * 0.55;
  for (let row = 0, y = h * 0.1; y < floor; row++, y += rowH) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(WALL_TILE, y);
    for (let x = (row % 2) * STONE / 2; x <= WALL_TILE; x += STONE) {
      c.moveTo(x, y);
      c.lineTo(x, Math.min(floor, y + rowH));
    }
    c.stroke();
  }
  // a few lighter and darker stones
  for (let i = 0; i < 18; i++) {
    const x = ((i * 397) % WALL_TILE);
    const y = h * 0.1 + ((i * 211) % Math.max(1, floor - h * 0.15));
    c.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    c.fillRect(x, y, STONE * 0.9, rowH * 0.85);
  }
  // the edge of the vault
  c.fillStyle = '#2b2520';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(WALL_TILE, 0);
  c.lineTo(WALL_TILE, h * 0.07);
  c.quadraticCurveTo(WALL_TILE / 2, h * 0.12, 0, h * 0.07);
  c.closePath();
  c.fill();
  // water dripping down the wall, and moss
  c.fillStyle = 'rgba(90,130,90,0.35)';
  for (let i = 0; i < 5; i++) c.fillRect((i * 151 + 40) % WALL_TILE, h * 0.25, 8, h * 0.3);
  // the floor: ballast, a sleeper every so often, the rail
  c.fillStyle = '#3a3530';
  c.fillRect(0, floor, WALL_TILE, h - floor);
  c.fillStyle = '#4f3a28';
  for (let x = 10; x < WALL_TILE; x += 60) c.fillRect(x, floor + (h - floor) * 0.35, 34, (h - floor) * 0.3);
  c.fillStyle = '#9aa0a6';
  c.fillRect(0, floor + (h - floor) * 0.3, WALL_TILE, 7);
  return canvas;
}
