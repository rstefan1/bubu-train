/**
 * @file Travel mission "the boats of the canal" (Medgidia → Constanța,
 * along the Danube–Black Sea Canal, which is in front of the train: see the
 * canal biome).
 *
 * Small boats go up and down the canal: sailing boats, motorboats, rowing
 * boats and fishing boats, each with its hull in a colour. A card in the
 * corner shows which one to find (its shape and its colour: "the yellow
 * motorboat"), and the child touches it. The others look alike on purpose:
 * of the same shape in another colour, or of the same colour and another
 * shape. A wrong boat is a gentle mistake that names the boat touched.
 *
 * There is no waiting: boats are on the water from the first second, a new
 * one comes every couple of seconds, and the boat asked for is always among
 * them or the next to come. The train goes slowly meanwhile.
 *
 * Configuration (besides id/title/text/fact):
 *   targets   the boats to find, in order: [{shape, color}]
 *   doneText
 */

import { Particles, SPARKS } from '../gfx/particles.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawBoat } from '../gfx/summer.js';
import { zoomed } from '../gfx/ui-style.js';
import { CANAL_TOP } from '../world/biomes/canal.js';
import { LAYERS } from '../world/landscape.js';
import { TILE_WIDTH } from '../world/biomes/terrain.js';
import { Mission } from './mission.js';

/** @typedef {import('../gfx/summer.js').BoatShape} BoatShape */
/** @typedef {'red' | 'blue' | 'yellow' | 'green'} BoatColor */
/**
 * @typedef {{shape: BoatShape, color: BoatColor}} BoatKind
 * @typedef {BoatKind & {x: number, lane: number, vx: number, found: boolean, t: number}} Boat
 * @typedef {import('./mission.js').MissionConfig & {targets: BoatKind[], doneText: string}} BoatsConfig
 */

const SHAPES = /** @type {BoatShape[]} */ (['sail', 'motor', 'row', 'fishing']);
const COLORS = /** @type {BoatColor[]} */ (['red', 'blue', 'yellow', 'green']);
const PAINT = { red: '#e53935', blue: '#1e6fd0', yellow: '#fbc02d', green: '#2e9d57' };
/** What each boat is called (all are feminine in Romanian), and its colour. */
const NAMES = { sail: 'barca cu pânze', motor: 'șalupa', row: 'barca cu vâsle', fishing: 'barca de pescari' };
const COLOR_NAMES = { red: 'roșie', blue: 'albastră', yellow: 'galbenă', green: 'verde' };

/** The train's speed during the mission (stage units/s). */
const OUR_SPEED = 85;
/** Where the boats float: from just off the far bank, at most this far out (stage units, without the camera). */
const LANE_FROM = CANAL_TOP + 46;
const LANE_SPAN = 240;
/** Most boats on screen at once, and the seconds between two new ones. */
const MOST = 5;
const EVERY = 1.9;
/** Seconds after the last boat is found until the mission ends. */
const END = 1.2;
/** The card that shows what to find: its height, and its distance below the HUD. */
const CARD_H = 96;
const CARD_TOP = 24;

/** @param {BoatKind} b */
const nameOf = b => `${NAMES[b.shape]} ${COLOR_NAMES[b.color]}`;
/** @param {string} s */
const capital = s => s[0].toUpperCase() + s.slice(1);

export class BoatsMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {BoatsConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Boat[]} */
    this.boats = [];
    this.got = 0;
    this.mistakes = 0;
    this.time = 0;
    this.spawnIn = EVERY;
    this.endT = 0;
    /** @type {import('../journey/journey.js').Controls | null} */
    this.controls = null;
    this.particles = new Particles();
  }

  /** @returns {BoatKind | null} the boat to find now */
  get want() {
    return this.config.targets[this.got] ?? null;
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    this.controls = this.ctx.journey.takeControl();
    if (this.controls) this.controls.target = OUR_SPEED;
    this.ctx.hud.setCounter('⛵', 0, this.config.targets.length);
    // (on screens held sideways the camera rises, for the canal to be seen wide enough)
    this.ctx.world.revealDown(LANE_FROM + LANE_SPAN + 60, true);
    // boats on the water from the first second, the one asked for among them
    const stage = this.ctx.stage;
    const w = stage.viewRight - stage.viewLeft;
    [0.3, 0.55, 0.8].forEach((k, i) => {
      const x = stage.viewLeft + w * k;
      if (this.canalAt(x)) this.boats.push(this.makeBoat(x, i === 2 ? this.want : this.lookalike()));
    });
  }

  /**
   * Whether the canal is in front of the track at a place on screen.
   * @private
   * @param {number} x
   */
  canalAt(x) {
    const layer = LAYERS[LAYERS.length - 1];
    const at = this.ctx.journey.distance * layer.speed + x;
    const i = Math.floor(at / TILE_WIDTH);
    const t = this.ctx.world.landscape.tileAt(layer, i);
    if (t.biome !== 'canal') return false;
    const inTile = at - i * TILE_WIDTH;
    return !((t.ends & 1 && inTile < 650) || (t.ends & 2 && inTile > TILE_WIDTH - 650));
  }

  /**
   * A boat like the one asked for, but not it: of the same shape in another
   * colour, of the same colour and another shape, or now and then any other.
   * @private
   * @returns {BoatKind}
   */
  lookalike() {
    const want = this.want;
    const pick = (/** @type {any[]} */ list) => list[Math.floor(Math.random() * list.length)];
    if (!want) return { shape: pick(SHAPES), color: pick(COLORS) };
    const r = Math.random();
    if (r < 0.45) return { shape: want.shape, color: pick(COLORS.filter(x => x !== want.color)) };
    if (r < 0.85) return { shape: pick(SHAPES.filter(x => x !== want.shape)), color: want.color };
    return { shape: pick(SHAPES.filter(x => x !== want.shape)), color: pick(COLORS.filter(x => x !== want.color)) };
  }

  /**
   * @private
   * @param {number} x
   * @param {BoatKind | null} kind
   * @returns {Boat}
   */
  makeBoat(x, kind) {
    const k = kind ?? this.lookalike();
    // (in a lane away from the boats near it, so they do not overlap)
    const near = this.boats.filter(b => Math.abs(b.x - x) < 260).map(b => b.lane);
    let lane = Math.random();
    for (let i = 0; i < 6 && near.some(l => Math.abs(l - lane) < 0.35); i++) lane = Math.random();
    // some boats go the train's way (they cross the screen slower), some the other way
    const own = Math.random() < 0.5 ? 6 + Math.random() * 12 : -(16 + Math.random() * 14);
    return { shape: k.shape, color: k.color, x, lane, vx: own, found: false, t: Math.random() * 5 };
  }

  /** Screen y of a boat's waterline. */
  yOf(/** @type {Boat} */ b) {
    const bottom = this.ctx.stage.viewBottom + this.ctx.world.cameraY - 34;
    const span = Math.max(40, Math.min(LANE_SPAN, bottom - LANE_FROM));
    return LANE_FROM + b.lane * span - this.ctx.world.cameraY;
  }

  /** How big a boat is drawn: further out (lower) a little bigger, and bigger on phones. */
  sizeOf(/** @type {Boat} */ b) {
    return Math.max(1.25, this.ctx.stage.ui * 0.95) * (0.9 + b.lane * 0.2);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    const want = this.want;
    if (!want) return;
    let best = null;
    let bestD = Infinity;
    for (const b of this.boats) {
      const k = this.sizeOf(b);
      const y = this.yOf(b);
      const dx = Math.abs(p.x - b.x);
      if (dx > 62 * k || p.y < y - (b.shape === 'sail' ? 110 : 60) * k || p.y > y + 24 * k) continue;
      if (dx < bestD) {
        best = b;
        bestD = dx;
      }
    }
    if (!best || best.found) return;
    if (best.shape === want.shape && best.color === want.color) {
      best.found = true;
      this.got += 1;
      this.particles.burst(best.x, this.yOf(best) - 40 * this.sizeOf(best), SPARKS, 18, 220);
      this.sound('ding', best.x);
      this.ctx.hud.setCounter('⛵', this.got, this.config.targets.length);
      // the next one asked for comes soon
      this.spawnIn = Math.min(this.spawnIn, 0.8);
      return;
    }
    this.mistakes += 1;
    this.oops();
    this.ctx.hud.announce('Ce barcă e?', `Aceasta e ${nameOf(best)}. Caută ${nameOf(want)}!`, 'Misiune', 3);
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    const stage = this.ctx.stage;
    const speed = this.ctx.journey.speed;
    for (const b of this.boats) {
      b.t += dt;
      b.x += (b.vx - speed) * dt;
    }
    this.boats = this.boats.filter(b => b.x > stage.viewLeft - 160 && b.x < stage.viewRight + 400);
    const want = this.want;
    if (want) {
      this.spawnIn -= dt;
      const right = stage.viewRight + 110;
      // the boat asked for comes next if it is not on the water ahead already (even when
      // the canal is full of boats: the child never waits for it)
      const ahead = this.boats.some(b => !b.found && b.shape === want.shape && b.color === want.color && b.x > stage.viewLeft + 220);
      if (this.spawnIn <= 0 && (this.boats.length < MOST || !ahead) && this.canalAt(right)) {
        this.boats.push(this.makeBoat(right, ahead ? null : want));
        this.spawnIn = EVERY * (0.8 + Math.random() * 0.4);
      }
    } else this.endT += dt;
    if (this.endT > END || this.phase === 'wrapping') this.finishMission();
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    this.release();
    this.ctx.hud.hideCounter();
    const total = this.config.targets.length;
    const stars = this.got >= total ? (this.mistakes <= 1 ? 3 : 2) : this.got >= total - 1 ? 2 : 1;
    this.complete(stars, this.got >= total ? this.config.doneText : `Ai găsit ${this.got} bărci din ${total}.`);
  }

  /** @private Gives the train and the camera back. */
  release() {
    this.ctx.world.revealDown(null);
    if (this.controls) {
      this.controls = null;
      this.ctx.journey.releaseControl();
    }
  }

  dispose() {
    this.release();
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    // the far ones first
    const order = [...this.boats].sort((a, b) => a.lane - b.lane);
    for (const b of order) {
      const k = this.sizeOf(b);
      const y = this.yOf(b);
      drawBoat(c, b.shape, PAINT[b.color], b.x, y, k, b.t, b.vx > 0);
      if (b.found) {
        const cy = y - (b.shape === 'sail' ? 118 : 66) * k;
        c.fillStyle = '#2e9d57';
        fillCircle(c, b.x, cy, 15);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(b.x - 6, cy);
        c.lineTo(b.x - 1, cy + 5);
        c.lineTo(b.x + 7, cy - 5);
        c.stroke();
      }
    }
    this.particles.draw(c);
    this.drawWantCard(c);
  }

  /**
   * The card high up on the right: the boat to find, named and drawn.
   * @private
   * @param {CanvasRenderingContext2D} c
   */
  drawWantCard(c) {
    const want = this.want;
    if (!want) return;
    const stage = this.ctx.stage;
    const right = stage.viewRight - 20;
    const top = stage.toStage(0, this.ctx.hud.hudBottom).y + CARD_TOP;
    zoomed(c, stage.ui, right, top, () => {
      // (low and wide, not to hide the train on a phone held sideways): the name on the
      // left, its colour written in that colour; the boat on the right, on a strip of water
      const w = 300;
      const h = CARD_H;
      fillRoundRect(c, right - w, top, w, h, 18, '#fffaf0');
      const tx = right - w + 18;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = '#1f4f9c';
      c.font = '800 15px "Baloo 2", system-ui, sans-serif';
      c.fillText('Găsește:', tx, top + 20);
      c.fillStyle = '#1b2440';
      c.font = '800 19px "Baloo 2", system-ui, sans-serif';
      c.fillText(capital(NAMES[want.shape]), tx, top + 45);
      // the colour on a badge of that colour
      c.font = '800 18px "Baloo 2", system-ui, sans-serif';
      const label = COLOR_NAMES[want.color];
      const lw = c.measureText(label).width + 22;
      fillRoundRect(c, tx, top + 60, lw, 26, 13, PAINT[want.color]);
      c.fillStyle = want.color === 'yellow' ? '#3a2f00' : '#ffffff';
      c.fillText(label, tx + 11, top + 74);
      const bx = right - 62;
      fillRoundRect(c, bx - 48, top + h - 30, 96, 18, 9, '#8cc4ea');
      drawBoat(c, want.shape, PAINT[want.color], bx, top + h - 20, want.shape === 'sail' ? 0.62 : 0.8, this.time);
    });
  }
}
