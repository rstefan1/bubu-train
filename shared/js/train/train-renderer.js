/**
 * @file Draws a train with Bubu at her window.
 *
 * The static body of the whole train (all cars, windows, emblems,
 * pantograph) is painted once into an offscreen canvas. Every frame only
 * this image is copied, and the parts that move or glow are drawn on top:
 * the turning wheels, Bubu (who sways gently with the train), the lit
 * windows and the headlight.
 *
 * Train coordinates: x = 0 at the front of the train, negative towards the
 * back; y = 0 on the rail top. The renderer is told where the front of the
 * train is on screen.
 *
 * Decorations. Baubles caught during the journey hang from fir garlands
 * along the roof edges, from the locomotive backwards. A car gets its
 * garland when its first bauble arrives. A string of coloured lights runs
 * along the cars under the windows; it lights up bit by bit (front to back)
 * and twinkles, brightest at night.
 *
 * The locomotive comes as the child decorated it in the depot (its colours,
 * pattern, name plate, stickers, flag and bow: shared/js/depot/style.js).
 */

import { createOffscreen, releaseCanvas, sharpEnough } from '../core/canvas-cache.js';
import { TAU, approach, clamp } from '../core/math.js';
import { drawBauble, drawGarland } from '../gfx/ornaments.js';
import { fillCircle, glow } from '../gfx/shapes.js';
import { drawBubuHat } from '../gfx/hats.js';
import { firScaleOf } from '../gfx/fir-sprites.js';
import { closeTints } from '../world/landscape.js';
import { drawBubu } from './bubu.js';
import { CAR_PAINTERS, WHEEL_R } from './cars.js';
import { paintDecor } from './loco-decor.js';
import { paintedCar, styleOfCar } from '../depot/style.js';
import { drawAnimalIcon } from '../gfx/animals.js';
import { TREE_WAGON } from './specs.js';

/** Vertical extent of the painted train, relative to the rail. */
const TOP = -262;
const BOTTOM = 6;
/**
 * The sharpest a close-up of the train is painted (device pixels per stage
 * unit): sharper is hardly seen, and the copy of a locomotive stays a few MB.
 */
const MAX_NEAR_RATIO = 4;
/** While the light changes only a little, the tinted body is washed again at most this often (frames). */
const REWASH_FRAMES = 8;
/**
 * Frames the train is drawn without its tinted copies (by day) before they
 * are freed (about ten seconds, as BandCompositor does with its scratch
 * canvases): the copy of the body is as large as the body itself.
 */
const TINT_IDLE_FRAMES = 600;
/** Bubu's size on screen (her window is a normal one; she leans out of it). */
const BUBU_SIZE = 80;
/** Distance between two garland hooks. */
const HOOK_SPACING = 58;
/** How far the garland hangs between hooks. */
const GARLAND_SAG = 7;
/** Radius of a bauble hanging on the train. */
export const HANGING_BAUBLE_R = 11;

/**
 * @typedef {object} LaidOutCar
 * @property {import('./specs.js').CarSpec} spec
 * @property {number} left   train x of the rear end
 * @property {import('./cars.js').CarGeometry} geo  in car coordinates
 * @property {import('../depot/style.js').LocoStyle | null} style  how the child decorated it (a locomotive of the depot)
 */

/**
 * @typedef {object} TrainFrame
 * @property {number} frontX     screen x of the front of the train
 * @property {number} railY      screen y of the rail
 * @property {number} distance   travelled distance (turns the wheels)
 * @property {number} speed      current speed (Bubu sways more when fast)
 * @property {number} time       seconds
 * @property {number} lights     0..1, how strongly the windows glow
 * @property {number} headlight  0..1
 */

/** Seconds a passenger needs to get off and walk away. */
const PASSENGER_LEAVE = 2.6;
/** How big an animal passenger is drawn at its window. */
const PASSENGER_SIZE = 66;

/*
 * The train has weight: its body rides on springs above the wheels. Every
 * rail joint gives it a small knock (it dips and settles), and when the
 * train brakes or sets off the body leans forward or back a little before
 * the springs bring it back. Only the body moves; the wheels stay on the rail.
 */
/** Distance between two rail joints (stage units). */
const RAIL_JOINT = 180;
/** Spring stiffness and damping of the suspension. */
const SPRING = 160;
const DAMPING = 11;
/** Knock of a rail joint at full speed (units/s pushed into the spring). */
const JOINT_KNOCK = 22;
/** How far the body leans per unit of acceleration, and at most (stage units). */
const LEAN = 0.012;
const LEAN_MAX = 3;

/*
 * Bubu is alive at her window: she breathes, looks where the child touches,
 * hops for joy when a mission is won and droops a little after a mistake.
 */
/** Seconds Bubu's joy and her sadness last, and how long she keeps looking at a touch. */
const JOY_TIME = 1.1;
const SAD_TIME = 1.2;
const LOOK_TIME = 1.6;

/*
 * A tap on Bubu makes her spin, as on the home page of the class site: a little
 * jump, three turns, a squashy landing (1.4 s). With "reduce motion" turned on
 * she only wiggles. It costs nothing: the train is drawn every frame anyway,
 * the spin only rotates the picture.
 */
const SPIN_TIME = 1.4;
const WIGGLE_TIME = 0.6;
const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** @param {number} t 0..1 */
const ease = t => t * t * (3 - 2 * t);

/**
 * Bubu's spin at a moment, like the "bubu-spin" keyframes of the class site.
 * @param {number} t  seconds since the tap
 * @returns {{lift: number, turn: number, sx: number, sy: number}}
 */
function spinPose(t) {
  if (REDUCED_MOTION) {
    // a small wiggle: left, right, back
    const k = Math.min(1, t / WIGGLE_TIME);
    return { lift: 0, turn: Math.sin(k * TAU) * -0.14, sx: 1, sy: 1 };
  }
  const k = Math.min(1, t / SPIN_TIME);
  const DEG = Math.PI / 180;
  if (k < 0.15) {
    // up she goes, starting to turn
    const e = ease(k / 0.15);
    const s = 1 + 0.12 * e;
    return { lift: -18 * e, turn: 60 * DEG * e, sx: s, sy: s };
  }
  if (k < 0.8) {
    // three turns in the air
    const e = ease((k - 0.15) / 0.65);
    return { lift: -18, turn: (60 + 1020 * e) * DEG, sx: 1.12, sy: 1.12 };
  }
  if (k < 0.9) {
    // she lands, a little squashed
    const e = ease((k - 0.8) / 0.1);
    return { lift: -18 + 22 * e, turn: 0, sx: 1.12 - 0.17 * e, sy: 1.12 - 0.07 * e };
  }
  const e = ease((k - 0.9) / 0.1);
  return { lift: 4 - 4 * e, turn: 0, sx: 0.95 + 0.05 * e, sy: 1.05 - 0.05 * e };
}

export class TrainRenderer {
  /**
   * @param {import('../core/stage.js').Stage} stage
   * @param {import('./specs.js').TrainSpec} spec
   */
  constructor(stage, spec) {
    this.stage = stage;
    /** @type {HTMLCanvasElement | null} */
    this.body = null;
    /** The density the body is painted at. */
    this.bodyRatio = 0;
    /**
     * A sharper copy of the cars the camera has moved in on (see closeUp):
     * the body is painted for the screen as it is, and seen up close it
     * would be blurred. Painted once, when the browser has time, and freed
     * as soon as the camera is back.
     * @type {{canvas: HTMLCanvasElement, x0: number, x1: number, ratio: number} | null}
     */
    this.near = null;
    /** @type {{x0: number, x1: number, ratio: number} | null} the close-up wanted now */
    this.nearWanted = null;
    /** True while a close-up is waiting to be painted. */
    this.nearQueued = false;
    /**
     * The body washed with the light of the moment (dusk, night): copied as
     * it is in every frame, instead of tinting the whole band of the train
     * on the screen in every frame (see drawBodyTinted).
     * @type {{canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, key: string, tint: import('../world/landscape.js').Tint | null, washedIn: number} | null}
     */
    this.bodyTint = null;
    /** Frames drawn (for how often the tinted body is washed again, and when it is freed). */
    this.frameNo = 0;
    /** The last frame drawn from the tinted copies (see drawBodyTinted). */
    this.tintedIn = 0;
    /** @type {string[]} colours of the baubles hanging on the train */
    this.baubles = [];
    /** How much of the string of lights is lit (0..1). */
    this.lightBulbs = 0;
    /** The hat Bubu wears at her window (index in HATS, −1 = none). */
    this.hat = -1;
    /**
     * Passengers a mission brought on board (animals of the forest), sitting
     * at windows; when they leave, they hop out and walk away.
     * @type {Array<{animal: import('../gfx/animals.js').AnimalKind | '', seat: number, leaving: number}>}
     */
    this.passengers = [];
    this.time = 0;
    /** @type {Array<string | null>} the loads of the flat wagons of a freight train, front to back */
    this.cargo = [];
    /** A second locomotive pulls too, right behind the first (on a steep mountain line). */
    this.helper = false;
    /** The train carries the flat wagon with the Christmas tree (after Vatra Dornei). */
    this.treeWagon = false;
    /** How far Bubu has appeared at her window (0 = not on the train yet). */
    this.bubuShown = 1;
    this.bubuTarget = 1;
    /** The body on its springs: height (dy, with its speed vy) and lean (dx), in stage units. */
    this.ride = { dy: 0, vy: 0, dx: 0, joint: 0, speed: 0 };
    /** @type {{kind: 'joy' | 'sad' | null, t: number}} Bubu's feeling of the moment */
    this.mood = { kind: null, t: 0 };
    /** Where Bubu looks (screen x) and for how long already. */
    this.look = { x: 0, t: Infinity };
    /** Seconds since Bubu was tapped and started spinning. */
    this.spinT = Infinity;
    this.setSpec(spec);
    // painted again only at a clearly different density (see sharpEnough)
    stage.on('resize', () => {
      if (!sharpEnough([this.bodyRatio], [stage.pixelRatio])) this.dropBody();
    });
  }

  /**
   * Changes the composition (e.g. after changing trains in Suceava).
   * @param {import('./specs.js').TrainSpec} spec
   */
  setSpec(spec) {
    this.spec = spec;
    /** @type {LaidOutCar[]} */
    this.cars = [];
    let cursor = 0;
    // the tree wagon goes right behind a locomotive (a long train: there it is on
    // screen); a short railcar train, which stands further left, pulls it at the end
    const loco = spec.cars[0].kind === 'electricLoco';
    const cars = !this.treeWagon ? [...spec.cars] : loco ? [spec.cars[0], TREE_WAGON, ...spec.cars.slice(1)] : [...spec.cars, TREE_WAGON];
    // the second locomotive: the same as the leading one, right behind it
    if (this.helper && spec.cars[0].kind === 'dieselLoco') cars.splice(1, 0, { ...spec.cars[0], helper: true });
    cars.forEach((car) => {
      const left = cursor - car.length;
      this.cars.push({ spec: car, left, geo: /** @type {any} */ (null), style: styleOfCar(car) });
      cursor = left - spec.gap;
    });
    /** Train x of the rear end. */
    this.rearX = cursor + spec.gap;
    this.dropBody();
  }

  /**
   * Forgets the painted body (it is painted again when next drawn), giving
   * its memory back at once.
   */
  dropBody() {
    releaseCanvas(this.body);
    this.body = null;
    releaseCanvas(this.bodyTint?.canvas);
    this.bodyTint = null;
    // (the close-up shows the same body: it is painted again too, if still wanted)
    releaseCanvas(this.near?.canvas);
    this.near = null;
    if (this.nearWanted) this.queueNear();
  }

  /**
   * The camera is moving in on part of the train (or back, with null): the
   * cars in `span` get a copy painted as sharp as they are seen, so that
   * close up they are not blurred. Cheap to call every frame: it paints
   * only when the wanted copy changes, and then outside the frame.
   * @param {{left: number, right: number} | null} span  train x
   * @param {number} [k]  how much the camera enlarges
   */
  closeUp(span, k = 1) {
    const ratio = Math.min(MAX_NEAR_RATIO, this.stage.pixelRatio * k);
    if (!span || ratio < this.stage.pixelRatio * 1.2) {
      this.nearWanted = null;
      releaseCanvas(this.near?.canvas);
      this.near = null;
      return;
    }
    // whole cars: the camera hopping from one part of the locomotive to another paints nothing new
    let x0 = Infinity;
    let x1 = -Infinity;
    for (const car of this.cars) {
      if (car.left > span.right || car.left + car.spec.length < span.left) continue;
      x0 = Math.min(x0, car.left - 20);
      x1 = Math.max(x1, car.left + car.spec.length + 20);
    }
    x0 = Math.max(x0, this.rearX - 20);
    x1 = Math.min(x1, 20);
    if (!(x1 > x0)) return;
    const has = this.nearWanted ?? this.near;
    // (a copy a little less sharp than wanted is kept: painting again would cost more than it shows)
    if (has && has.x0 <= x0 && has.x1 >= x1 && has.ratio >= ratio * 0.85) return;
    this.nearWanted = { x0, x1, ratio };
    this.queueNear();
  }

  /** @private Paints the wanted close-up when the browser has a moment (never inside a frame). */
  queueNear() {
    if (this.nearQueued) return;
    this.nearQueued = true;
    const run = () => {
      this.nearQueued = false;
      const want = this.nearWanted;
      if (!want) return;
      this.ensureBody();
      const { canvas, ctx } = createOffscreen({ x: want.x0, y: TOP, width: want.x1 - want.x0, height: BOTTOM - TOP, ratio: want.ratio });
      this.paintCars(ctx, want);
      releaseCanvas(this.near?.canvas);
      this.near = { canvas, ...want };
    };
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 250 });
    else setTimeout(run, 0);
  }

  /**
   * Adds (or removes) the flat wagon with the Christmas tree, right behind
   * the locomotive.
   * @param {boolean} on
   */
  setTreeWagon(on) {
    if (on === this.treeWagon) return;
    this.treeWagon = on;
    this.setSpec(this.spec);
  }

  /**
   * Adds (or removes) the second locomotive of a freight train, pulling
   * right behind the first.
   * @param {boolean} on
   */
  setHelper(on) {
    if (on === this.helper) return;
    this.helper = on;
    this.setSpec(this.spec);
  }

  /**
   * Puts loads on the flat wagons of a freight train (or takes them off).
   * @param {Array<string | null>} cargo  one per wagon, front to back (a key of LOADS, or null)
   */
  setCargo(cargo) {
    if (cargo.length === this.cargo.length && cargo.every((x, i) => x === this.cargo[i])) return;
    this.cargo = cargo.slice();
    this.dropBody();
  }

  /**
   * Shows or hides Bubu at her window; she pops up (or ducks down) smoothly.
   * @param {boolean} visible
   * @param {boolean} [instant=false]
   */
  setBubuVisible(visible, instant = false) {
    this.bubuTarget = visible ? 1 : 0;
    if (instant) this.bubuShown = this.bubuTarget;
  }

  /**
   * @param {number} dt
   * @param {number} [speed=0]     of the train (for the suspension)
   * @param {number} [distance=0]  travelled (for the rail joints)
   */
  update(dt, speed = 0, distance = 0) {
    this.time += dt;
    this.bubuShown = approach(this.bubuShown, this.bubuTarget, 7, dt);
    this.updateRide(dt, speed, distance);
    this.mood.t += dt;
    this.look.t += dt;
    this.spinT += dt;
    for (const p of this.passengers) if (p.leaving >= 0) p.leaving += dt;
    this.passengers = this.passengers.filter(p => p.leaving < PASSENGER_LEAVE);
  }

  /**
   * @private
   * @param {number} dt
   * @param {number} speed
   * @param {number} distance
   */
  updateRide(dt, speed, distance) {
    const r = this.ride;
    if (dt <= 0) return;
    // a knock at every rail joint, stronger the faster the train goes
    const joint = Math.floor(distance / RAIL_JOINT);
    if (joint !== r.joint) {
      r.joint = joint;
      r.vy += JOINT_KNOCK * clamp(speed / 500, 0, 1);
    }
    // the spring pulls the body back, the damper calms it
    r.vy += (-SPRING * r.dy - DAMPING * r.vy) * dt;
    r.dy += r.vy * dt;
    // braking leans the body forward (+x), setting off leans it back
    const accel = (speed - r.speed) / dt;
    r.speed = speed;
    r.dx = approach(r.dx, clamp(-accel * LEAN, -LEAN_MAX, LEAN_MAX), 4, dt);
  }

  /**
   * Bubu shows a feeling: joy (she hops) or sadness (she droops a little).
   * @param {'joy' | 'sad'} kind
   */
  react(kind) {
    this.mood = { kind, t: 0 };
  }

  /**
   * Bubu turns towards something the child touched.
   * @param {number} x  screen x
   */
  lookAt(x) {
    this.look = { x, t: 0 };
  }

  /**
   * Bubu spins (she was tapped). A tap while she spins is ignored: she
   * finishes her turns first.
   * @returns {boolean} whether she started spinning (then her spin sound plays)
   */
  spin() {
    if (this.spinning) return false;
    this.spinT = 0;
    return true;
  }

  /** Bubu is in the middle of her spin. */
  get spinning() {
    return this.spinT < (REDUCED_MOTION ? WIGGLE_TIME : SPIN_TIME);
  }

  /**
   * Whether a point (train coordinates) is on Bubu, at her window.
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  bubuAt(x, y) {
    if (this.bubuShown < 0.5) return false;
    this.ensureBody();
    for (const car of this.cars) {
      const r = car.geo.bubuWindow;
      if (!r) continue;
      const cx = car.left + r[0] + r[2] / 2;
      const cy = r[1] + r[3] - BUBU_SIZE * 0.38 + (1 - this.bubuShown) * BUBU_SIZE * 0.9;
      // a little bigger than Bubu herself, for small fingers
      return Math.hypot(x - cx, y - cy) < BUBU_SIZE * 0.65;
    }
    return false;
  }

  /**
   * A passenger sits down at a window.
   * @param {import('../gfx/animals.js').AnimalKind | ''} animal  the animal seen at the window ('' : the
   *        seat is only taken, the mission draws who sits there)
   * @param {number} seat  index in passengerWindows
   */
  addPassenger(animal, seat) {
    this.passengers.push({ animal, seat, leaving: -1 });
  }

  /** All passengers get off together and walk away. */
  leaveAll() {
    for (const p of this.passengers) if (p.leaving < 0) p.leaving = 0;
  }

  /**
   * The passengers at their windows, or hopping out onto the platform.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawPassengers(c, f) {
    if (!this.passengers.length) return;
    const windows = this.passengerWindows;
    for (const p of this.passengers) {
      const w = windows[Math.min(p.seat, windows.length - 1)];
      if (!w || !p.animal) continue;
      const sx = f.frontX + w.x;
      const sy = f.railY + w.y;
      const t = Math.max(0, p.leaving);
      if (p.leaving < 0) {
        drawAnimalIcon(c, p.animal, sx, sy + Math.sin(this.time * 3 + p.seat) * 2, PASSENGER_SIZE, this.time + p.seat);
        continue;
      }
      // hop down in front of the train, then walk off to the right and fade
      const hop = Math.min(1, t / 0.8);
      const x = sx + hop * 60 + Math.max(0, t - 0.8) * 120;
      const y = sy + (f.railY + 70 - sy) * hop - Math.sin(hop * Math.PI) * 90;
      c.save();
      c.globalAlpha = Math.max(0, Math.min(1, (PASSENGER_LEAVE - t) / 0.6));
      // (walking off to the right: turned round)
      drawAnimalIcon(c, p.animal, x, y, PASSENGER_SIZE, this.time + p.seat, { flip: true, running: hop >= 1 });
      c.restore();
    }
  }

  /**
   * Where the baubles hang, front to back, in train coordinates.
   * @returns {Array<{x: number, y: number, car: number}>}
   */
  get baubleSlots() {
    this.ensureBody();
    return /** @type {Array<{x: number, y: number, car: number}>} */ (this.slots);
  }

  /**
   * Train coordinates of Bubu (centre of her window).
   * @returns {{x: number, y: number}}
   */
  get bubuPosition() {
    this.ensureBody();
    for (const car of this.cars) {
      const r = car.geo.bubuWindow;
      if (r) return { x: car.left + r[0] + r[2] / 2, y: r[1] + r[3] * 0.4 };
    }
    return { x: 0, y: -120 };
  }

  /**
   * Centres of the passenger windows (Bubu's excepted), back of the train
   * first, in train coordinates: where passengers a mission brings can sit.
   * @returns {Array<{x: number, y: number}>}
   */
  get passengerWindows() {
    this.ensureBody();
    const out = [];
    for (const car of this.cars) {
      if (car.spec.kind === 'electricLoco' || car.spec.kind === 'flatcar') continue;
      const b = car.geo.bubuWindow;
      for (const r of car.geo.windows) {
        if (b && r[0] === b[0] && r[1] === b[1]) continue;
        out.push({ x: car.left + r[0] + r[2] / 2, y: r[1] + r[3] * 0.55 });
      }
    }
    return out.sort((a, b) => a.x - b.x);
  }

  /**
   * Where the parts of the locomotive are (the driver checks them before
   * leaving), in train coordinates; empty if the locomotive has none to show.
   * @returns {Partial<Record<import('./cars.js').LocoPart, import('./cars.js').Rect[]>>}
   */
  get locoParts() {
    this.ensureBody();
    for (const car of this.cars) {
      const parts = car.geo.parts;
      if (!parts) continue;
      /** @type {Partial<Record<import('./cars.js').LocoPart, import('./cars.js').Rect[]>>} */
      const out = {};
      for (const [name, rects] of Object.entries(parts)) {
        out[/** @type {import('./cars.js').LocoPart} */ (name)] = rects.map(([x, y, w, h]) => /** @type {import('./cars.js').Rect} */ ([car.left + x, y, w, h]));
      }
      return out;
    }
    return {};
  }

  /**
   * Which car is at a point (train coordinates), if any.
   * @param {number} x
   * @param {number} y
   * @returns {import('./specs.js').CarSpec | null}
   */
  carAt(x, y) {
    if (y < -200 || y > 0) return null;
    for (const car of this.cars) {
      if (x >= car.left && x <= car.left + car.spec.length) return car.spec;
    }
    return null;
  }

  /** Total length of the train. */
  get length() {
    return -this.rearX;
  }

  /**
   * Train x of the centre of Bubu's window (negative: behind the front).
   * Stations use it to stop with Bubu in front of the station building.
   */
  get bubuOffset() {
    this.ensureBody();
    for (const car of this.cars) {
      const r = car.geo.bubuWindow;
      if (r) return car.left + r[0] + r[2] / 2;
    }
    return 0;
  }

  /** @private Paints the static body (and computes the geometry). */
  ensureBody() {
    if (this.body) return;
    const ratio = this.stage.pixelRatio;
    this.bodyRatio = ratio;
    const { canvas, ctx } = createOffscreen({
      x: this.rearX - 20, y: TOP, width: -this.rearX + 40, height: BOTTOM - TOP, ratio,
    });
    this.paintCars(ctx, null);
    this.body = canvas;
    this.layoutDecorations();
  }

  /**
   * Paints the cars (all of them, computing their geometry; or only those in
   * `only`, for a close-up).
   * @private
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x0: number, x1: number} | null} only
   */
  paintCars(ctx, only) {
    const last = this.cars.length - 1;
    let wagon = 0;
    this.cars.forEach((car, i) => {
      let spec = paintedCar(car.spec, car.style);
      if (car.spec.kind === 'platform') {
        const cargo = this.cargo[wagon++];
        if (cargo) spec = { ...spec, cargo };
      }
      if (only && (car.left > only.x1 || car.left + car.spec.length < only.x0)) return;
      ctx.save();
      ctx.translate(car.left, 0);
      if (car.spec.helper) {
        // without Bubu (she drives the front one), and without lamps in the middle of the train
        const geo = CAR_PAINTERS[car.spec.kind](ctx, spec, { leading: false, trailing: false });
        if (!only) car.geo = { ...geo, bubuWindow: null, parts: undefined };
      } else {
        const geo = CAR_PAINTERS[car.spec.kind](ctx, spec, { leading: i === 0, trailing: i === last });
        if (!only) car.geo = geo;
      }
      paintDecor(ctx, spec, car.style);
      ctx.restore();
    });
  }

  /** @private Computes the garland hooks, the bauble slots and the light bulbs of every car. */
  layoutDecorations() {
    /** @type {Array<{x: number, y: number, car: number}>} */
    this.slots = [];
    /** @type {Array<{x: number, y: number}>} bulbs of the string of lights, front to back */
    this.bulbs = [];
    for (const car of this.cars) {
      const L = car.spec.length;
      const y = car.spec.kind === 'electricLoco' ? -92 : -86;
      for (let x = L - 14; x > 10; x -= 28) this.bulbs.push({ x: car.left + x, y: y + (Math.round(x / 28) % 2) * 5 });
    }
    this.cars.forEach((car, index) => {
      const L = car.spec.length;
      const n = Math.max(2, Math.round((L - 30) / HOOK_SPACING) + 1);
      const step = (L - 30) / (n - 1);
      const y = car.geo.roofY + 6;
      car.hooks = Array.from({ length: n }, (_, i) => ({ x: car.left + 15 + i * step, y }));
      const bubu = car.geo.bubuWindow;
      // front to back: from the right end of the car to the left
      for (let i = n - 2; i >= 0; i--) {
        const x = car.hooks[i].x + step / 2;
        if (bubu && x > car.left + bubu[0] - 14 && x < car.left + bubu[0] + bubu[2] + 14) continue;
        this.slots.push({ x, y: y + GARLAND_SAG + 13, car: index });
      }
    });
  }

  /**
   * Draws the parts of the train that are tinted by the time of day: body,
   * wheels and Bubu.
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawBody(c, f) {
    this.ensureBody();
    if (++this.frameNo - this.tintedIn > TINT_IDLE_FRAMES) this.dropTinted();
    this.drawWheels(c, f);
    c.save();
    c.translate(this.ride.dx, this.ride.dy);
    this.drawBodyImage(c, f);
    this.drawDecorations(c, f);
    this.drawBubu(c, f);
    this.drawPassengers(c, f);
    c.restore();
  }

  /**
   * The same as drawBody tinted by the light of the moment (dusk, night),
   * without tinting the whole band of the train on the screen in every
   * frame: the body and the wheels come from copies washed with the light
   * (washed again only when it has changed), and only the small parts that
   * move (Bubu at her window, the garlands) are tinted on the screen, each
   * in its own small box (`box`, see BandCompositor#draw).
   * Returns false when it cannot (passengers walking about, a close-up):
   * the caller then tints the whole band.
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   * @param {import('../world/landscape.js').Tint} tint
   * @param {(top: number, bottom: number, left: number, right: number, paint: (b: CanvasRenderingContext2D) => void) => void} box
   * @returns {boolean}
   */
  drawBodyTinted(c, f, tint, box) {
    if (this.passengers.length || (this.near && this.stage.zoom > 1.01)) return false;
    this.ensureBody();
    this.tintedIn = ++this.frameNo;
    this.drawWheels(c, f, tint);
    c.save();
    c.translate(this.ride.dx, this.ride.dy);
    c.drawImage(this.tintedBody(tint), f.frontX + this.rearX - 20, f.railY + TOP, -this.rearX + 40, BOTTOM - TOP);
    const rows = this.decorRows();
    if (rows) box(f.railY + rows[0], f.railY + rows[1], f.frontX + this.rearX - 20, f.frontX + 20, b => this.drawDecorations(b, f));
    if (this.bubuShown >= 0.01) {
      for (const car of this.cars) {
        const r = car.geo.bubuWindow;
        if (!r) continue;
        const cx = f.frontX + car.left + r[0] + r[2] / 2;
        const sill = f.railY + r[1] + r[3];
        // (the box of drawBubu's clip, and a little more)
        box(sill - BUBU_SIZE * 1.5 - 24, sill + 4, cx - BUBU_SIZE - 4, cx + BUBU_SIZE + 4, b => this.drawBubu(b, f));
        break;   // (drawBubu draws her at every window she has: one box holds them all when there is one)
      }
    }
    c.restore();
    return true;
  }

  /**
   * Frees the copies washed with the light (the body's, the wheels'): the
   * train has been drawn without them for a while (it is day again).
   * @private
   */
  dropTinted() {
    // (once: nothing is left to free until they are drawn again)
    this.tintedIn = Infinity;
    if (this.bodyTint) {
      releaseCanvas(this.bodyTint.canvas);
      this.bodyTint = null;
    }
    for (const frames of wheelSprites.values()) {
      for (const sprite of frames) {
        if (!sprite?.tinted) continue;
        releaseCanvas(sprite.tinted.canvas);
        sprite.tinted = undefined;
      }
    }
  }

  /**
   * The rows of the garlands, the baubles and the string of lights (train y), or null if there are none.
   * @private
   * @returns {[number, number] | null}
   */
  decorRows() {
    const bulbs = Math.round((this.bulbs?.length ?? 0) * this.lightBulbs) > 0;
    const baubles = Math.min(this.baubles.length, this.baubleSlots?.length ?? 0) > 0;
    if (!bulbs && !baubles) return null;
    let top = Infinity;
    let bottom = -Infinity;
    for (const car of this.cars) top = Math.min(top, car.geo.roofY);
    for (const b of this.bulbs ?? []) {
      top = Math.min(top, b.y - 6);
      bottom = Math.max(bottom, b.y + 6);
    }
    for (const s of this.slots ?? []) bottom = Math.max(bottom, s.y + HANGING_BAUBLE_R * 2);
    return [top - 12, bottom + 12];
  }

  /**
   * The body washed with a tint: washed again when the tint changes (when it
   * changes only a little, at most every few frames).
   * @private
   * @param {import('../world/landscape.js').Tint} tint
   * @returns {HTMLCanvasElement}
   */
  tintedBody(tint) {
    const body = /** @type {HTMLCanvasElement} */ (this.body);
    let copy = this.bodyTint;
    if (!copy || copy.canvas.width !== body.width || copy.canvas.height !== body.height) {
      releaseCanvas(copy?.canvas);
      const canvas = document.createElement('canvas');
      canvas.width = body.width;
      canvas.height = body.height;
      copy = this.bodyTint = { canvas, ctx: /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), key: '', tint: null, washedIn: -Infinity };
    }
    if (copy.key !== tint.key && (!closeTints(copy.tint, tint) || this.frameNo - copy.washedIn >= REWASH_FRAMES)) {
      washInto(copy.ctx, body, tint);
      copy.key = tint.key;
      copy.tint = tint;
      copy.washedIn = this.frameNo;
    }
    return copy.canvas;
  }

  /**
   * The painted body: the whole of it, or, while the camera is close, the
   * sharp copy of the cars seen up close and the body only on either side.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawBodyImage(c, f) {
    const body = /** @type {HTMLCanvasElement} */ (this.body);
    const b0 = this.rearX - 20;
    const y = f.railY + TOP;
    const h = BOTTOM - TOP;
    const near = this.stage.zoom > 1.01 ? this.near : null;
    if (!near) {
      c.drawImage(body, f.frontX + b0, y, -this.rearX + 40, h);
      return;
    }
    const r = body.width / (-this.rearX + 40);
    if (near.x0 > b0) c.drawImage(body, 0, 0, (near.x0 - b0) * r, body.height, f.frontX + b0, y, near.x0 - b0, h);
    if (near.x1 < 20) c.drawImage(body, (near.x1 - b0) * r, 0, (20 - near.x1) * r, body.height, f.frontX + near.x1, y, 20 - near.x1, h);
    c.drawImage(near.canvas, f.frontX + near.x0, y, near.x1 - near.x0, h);
  }

  /**
   * Garlands and baubles.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawDecorations(c, f) {
    this.drawBulbs(c, f, false);
    this.drawBaubles(c, f);
  }

  /**
   * The garlands and the baubles hanging on them.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawBaubles(c, f) {
    const count = Math.min(this.baubles.length, this.baubleSlots.length);
    if (count === 0) return;
    const decorated = new Set();
    for (let i = 0; i < count; i++) decorated.add(this.baubleSlots[i].car);
    c.save();
    c.translate(f.frontX, f.railY);
    for (const index of decorated) drawGarland(c, this.cars[index].hooks, GARLAND_SAG);
    for (let i = 0; i < count; i++) {
      const s = this.baubleSlots[i];
      const swing = Math.sin(f.time * 2.2 + i * 1.3) * 1.5;
      c.strokeStyle = '#c9a227';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(s.x, s.y - 14);
      c.lineTo(s.x + swing, s.y - HANGING_BAUBLE_R);
      c.stroke();
      drawBauble(c, s.x + swing, s.y, HANGING_BAUBLE_R, this.baubles[i], false);
    }
    c.restore();
  }

  /**
   * The string of lights: the wire and dark bulbs in the tinted pass, the
   * glow of the lit bulbs in the lights pass.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   * @param {boolean} glowing
   */
  drawBulbs(c, f, glowing) {
    const bulbs = /** @type {Array<{x: number, y: number}>} */ (this.bulbs);
    const lit = Math.round(bulbs.length * this.lightBulbs);
    if (lit === 0) return;
    const colors = ['#ff5252', '#ffd740', '#40c4ff', '#69f0ae'];
    c.save();
    c.translate(f.frontX, f.railY);
    if (!glowing) {
      c.strokeStyle = '#2d3a2f';
      c.lineWidth = 1.5;
      c.beginPath();
      bulbs.slice(0, lit).forEach((b, i) => (i ? c.lineTo(b.x, b.y) : c.moveTo(b.x, b.y)));
      c.stroke();
    }
    for (let i = 0; i < lit; i++) {
      const b = bulbs[i];
      const color = colors[i % colors.length];
      const on = 0.6 + 0.4 * Math.sin(f.time * 3 + i * 1.7);
      if (glowing) {
        c.globalAlpha = on;
        glow(c, b.x, b.y, 14, 'rgba(255,240,180,0.55)', 'rgba(255,240,180,0)');
        c.fillStyle = color;
        fillCircle(c, b.x, b.y, 4);
        c.globalAlpha = 1;
      } else {
        c.fillStyle = color;
        fillCircle(c, b.x, b.y, 4);
      }
    }
    c.restore();
  }

  /**
   * Draws the glowing parts, on top of the tint: windows, Bubu's lamp-lit
   * face, the headlight beam and the tail light.
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawLights(c, f) {
    this.ensureBody();
    c.save();
    c.translate(this.ride.dx, this.ride.dy);
    this.drawLightsOnBody(c, f);
    c.restore();
  }

  /**
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawLightsOnBody(c, f) {
    if (f.lights > 0.02) {
      c.globalAlpha = f.lights;
      for (const car of this.cars) {
        const ox = f.frontX + car.left;
        for (const [x, y, w, h] of car.geo.windows) {
          glow(c, ox + x + w / 2, f.railY + y + h / 2, w * 1.1, 'rgba(255,214,120,0.35)', 'rgba(255,214,120,0)');
          c.fillStyle = '#ffe39a';
          c.fillRect(ox + x, f.railY + y, w, h);
        }
        const b = car.geo.bubuWindow;
        if (b) {
          // the warm lamp inside (as in the other windows), then Bubu in front of it, fully opaque
          glow(c, ox + b[0] + b[2] / 2, f.railY + b[1] + b[3] / 2, b[2] * 1.1, 'rgba(255,214,120,0.35)', 'rgba(255,214,120,0)');
          c.fillStyle = '#ffe39a';
          c.fillRect(ox + b[0], f.railY + b[1], b[2], b[3]);
          c.globalAlpha = 1;
          this.drawBubu(c, f);
          c.globalAlpha = f.lights;
        }
      }
      c.globalAlpha = 1;
      this.drawPassengers(c, f);
      // the baubles hang in front of the windows: lit by the warm light, never hidden by it
      c.globalAlpha = Math.min(1, f.lights * 1.2);
      this.drawBaubles(c, f);
      c.globalAlpha = 1;
    }
    if (this.lightBulbs > 0) {
      c.globalAlpha = 0.35 + 0.65 * Math.max(f.lights, 0.2);
      this.drawBulbs(c, f, true);
      c.globalAlpha = 1;
    }
    for (const car of this.cars) {
      const ox = f.frontX + car.left;
      const t = car.geo.taillight;
      if (t && f.lights > 0.05) {
        glow(c, ox + t.x, f.railY + t.y, 26, `rgba(255,60,60,${0.6 * f.lights})`, 'rgba(255,60,60,0)');
      }
      const h = car.geo.headlight;
      if (h && f.headlight > 0.02) {
        const hx = ox + h.x;
        const hy = f.railY + h.y;
        // beam along the track
        const g = c.createLinearGradient(hx, 0, hx + 520, 0);
        g.addColorStop(0, `rgba(255,244,200,${0.45 * f.headlight})`);
        g.addColorStop(1, 'rgba(255,244,200,0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(hx, hy - 6);
        c.lineTo(hx + 520, hy - 70);
        c.lineTo(hx + 520, hy + 60);
        c.lineTo(hx, hy + 6);
        c.closePath();
        c.fill();
        glow(c, hx, hy, 34, `rgba(255,250,220,${0.9 * f.headlight})`, 'rgba(255,250,220,0)');
      }
    }
  }

  /**
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawWheels(c, f, tint = null) {
    const angle = f.distance / WHEEL_R;
    const y = f.railY - WHEEL_R;
    const sprite = wheelSprite(firScaleOf(c), angle);
    const k = 1 / sprite.ratio;
    const w = sprite.canvas.width * k;
    const h = sprite.canvas.height * k;
    const picture = tint ? tintedWheel(sprite, tint) : sprite.canvas;
    for (const car of this.cars) {
      const ox = f.frontX + car.left;
      for (const wx of car.geo.wheels) c.drawImage(picture, ox + wx - WHEEL_HALF, y - WHEEL_HALF, w, h);
    }
  }

  /**
   * Bubu at her open window, leaning out a little: her lower part is hidden
   * behind the wall under the window sill.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {TrainFrame} f
   */
  drawBubu(c, f) {
    if (this.bubuShown < 0.01) return;
    const hidden = (1 - this.bubuShown) * BUBU_SIZE * 0.9;
    for (const car of this.cars) {
      const r = car.geo.bubuWindow;
      if (!r) continue;
      const cx = f.frontX + car.left + r[0] + r[2] / 2;
      const sill = f.railY + r[1] + r[3];
      const sway = clamp(f.speed / 500, 0, 1);
      let bob = Math.sin(f.time * 7) * 1.5 * sway + Math.sin(f.time * 1.3) * 1.2;
      let tilt = Math.sin(f.time * 2.1) * 0.05 * (0.3 + sway);
      // she breathes: a slow, tiny swell
      let squash = Math.sin(f.time * 2.4) * 0.012;
      // she looks towards what the child touched, then back
      if (this.look.t < LOOK_TIME) {
        const k = Math.sin(Math.min(1, this.look.t / LOOK_TIME) * Math.PI);
        tilt += clamp((this.look.x - cx) / 500, -1, 1) * 0.16 * k;
      }
      const m = this.mood;
      if (m.kind === 'joy' && m.t < JOY_TIME) {
        // two happy hops, squashing as she lands
        const hop = Math.abs(Math.sin((m.t / JOY_TIME) * Math.PI * 2));
        const fade = 1 - m.t / JOY_TIME;
        bob -= hop * 14 * fade;
        squash += (0.5 - hop) * 0.12 * fade;
      } else if (m.kind === 'sad' && m.t < SAD_TIME) {
        // she sinks a little and leans her head
        const k = Math.sin((m.t / SAD_TIME) * Math.PI);
        bob += 6 * k;
        tilt -= 0.14 * k;
      }
      const y = sill - BUBU_SIZE * 0.38 + bob + hidden;
      c.save();
      c.beginPath();
      c.rect(cx - BUBU_SIZE, sill - BUBU_SIZE * 1.5 - 20, BUBU_SIZE * 2, BUBU_SIZE * 1.5 + 20);
      c.clip();
      // spinning after a tap: turned (with her hat) around her middle
      c.translate(cx, y);
      if (this.spinning) {
        const s = spinPose(this.spinT);
        c.translate(0, s.lift);
        c.rotate(s.turn);
        c.scale(s.sx, s.sy);
      }
      drawBubu(c, 0, 0, BUBU_SIZE, tilt, squash);
      drawBubuHat(c, this.hat, 0, -BUBU_SIZE * squash * 0.5, BUBU_SIZE);
      c.restore();
    }
  }
}

// ------------------------------------------------------------------ wheels

/** Pictures of a wheel per turn of its spokes (three spokes: a third of a turn). */
const WHEEL_FRAMES = 40;
/** Half the side of a wheel's picture (stage units): the wheel and a margin for its edge. */
const WHEEL_HALF = WHEEL_R + 2;

/**
 * The pictures of a wheel already painted, by density: a wheel is copied
 * in one call instead of being drawn in a dozen (a long train has dozens
 * of wheels, in every frame).
 * @type {Map<number, Array<{canvas: HTMLCanvasElement, ratio: number} | undefined>>}
 */
const wheelSprites = new Map();

/**
 * The picture of a wheel turned by `angle`, painted at a density.
 * @param {number} ratio  device pixels per stage unit (see firScaleOf)
 * @param {number} angle  radians
 */
function wheelSprite(ratio, angle) {
  let frames = wheelSprites.get(ratio);
  if (!frames) wheelSprites.set(ratio, (frames = []));
  const third = TAU / 3;
  const i = Math.round((((angle % third) + third) % third) / third * WHEEL_FRAMES) % WHEEL_FRAMES;
  let sprite = frames[i];
  if (!sprite) {
    const painted = createOffscreen({ x: -WHEEL_HALF, y: -WHEEL_HALF, width: 2 * WHEEL_HALF, height: 2 * WHEEL_HALF, ratio });
    paintWheel(painted.ctx, (i / WHEEL_FRAMES) * third);
    sprite = frames[i] = { canvas: painted.canvas, ratio };
  }
  return sprite;
}

/**
 * A wheel's picture washed with a tint (one copy per picture, washed again
 * when the tint changes; only the picture of the turn shown is washed).
 * @param {{canvas: HTMLCanvasElement, ratio: number, tinted?: {canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, key: string}}} sprite
 * @param {import('../world/landscape.js').Tint} tint
 */
function tintedWheel(sprite, tint) {
  let copy = sprite.tinted;
  if (!copy) {
    const canvas = document.createElement('canvas');
    canvas.width = sprite.canvas.width;
    canvas.height = sprite.canvas.height;
    copy = sprite.tinted = { canvas, ctx: /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), key: '' };
  }
  if (copy.key !== tint.key) {
    washInto(copy.ctx, sprite.canvas, tint);
    copy.key = tint.key;
  }
  return copy.canvas;
}

/**
 * Copies a picture into a canvas of its size and washes it with a tint (as
 * BandCompositor does on the screen: only where the picture is painted).
 * @param {CanvasRenderingContext2D} x
 * @param {HTMLCanvasElement} picture
 * @param {import('../world/landscape.js').Tint} tint
 */
function washInto(x, picture, tint) {
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'copy';
  x.globalAlpha = 1;
  x.drawImage(picture, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.globalAlpha = tint.alpha;
  x.fillStyle = tint.color;
  x.fillRect(0, 0, x.canvas.width, x.canvas.height);
  x.globalCompositeOperation = 'source-over';
  x.globalAlpha = 1;
}

/**
 * A wheel at (0, 0): the tyre, the disc, three spokes and the hub.
 * @param {CanvasRenderingContext2D} c
 * @param {number} angle
 */
function paintWheel(c, angle) {
  c.fillStyle = '#2b2f38';
  fillCircle(c, 0, 0, WHEEL_R);
  c.fillStyle = '#8b95a5';
  fillCircle(c, 0, 0, WHEEL_R - 4);
  // spokes turn with the distance travelled
  c.strokeStyle = '#4a5160';
  c.lineWidth = 3;
  c.beginPath();
  for (let k = 0; k < 3; k++) {
    const a = angle + (k * TAU) / 3;
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * (WHEEL_R - 4), Math.sin(a) * (WHEEL_R - 4));
  }
  c.stroke();
  c.fillStyle = '#2b2f38';
  fillCircle(c, 0, 0, 3.5);
}
