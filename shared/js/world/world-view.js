/**
 * @file Renders the world around the journey: sky, landscape, railway,
 * stations, the train with Bubu, and the weather.
 *
 * Drawing order (back to front):
 *
 *   sky → far layer → mid layer → near layer (+ railway, back features)
 *       → train → front features (tunnels) → train lights → snowfall
 *
 * Each landscape layer and the train are tinted by the time-of-day wash;
 * the lights are drawn after the tint so they glow at night.
 *
 * The world view only reads the journey; it never changes it.
 */

import { approach, clamp, smoothstep } from '../core/math.js';
import { BandCompositor } from '../gfx/compositor.js';
import { TrainRenderer } from '../train/train-renderer.js';
import { TRAINS } from '../train/specs.js';
import { seasonPalette } from './biomes/terrain.js';
import { TrackFeatures } from './features.js';
import { LAYERS, Landscape, tintOf } from './landscape.js';
import { lightAt } from './lighting.js';
import { Sky } from './sky.js';
import { TRACK_Y, WIRE_Y, drawCatenary, drawTrack } from './track.js';
import { Snowfall } from './weather.js';

/** Fewer flakes when the user prefers less motion. */
const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
/** Phones held sideways (as in the CSS): little height, the train sits low under a lot of sky. */
const LOW_SCREEN = window.matchMedia?.('(max-height: 520px) and (orientation: landscape)');
/** The most {@link WorldView#frameBand} raises the camera. */
const MAX_FRAME_LIFT = 320;

/** How quickly a limited pan gathers or loses speed (stage units/s²; see WorldView#panMax). */
const PAN_EASE = 320;
/**
 * How far ahead the landscape looks for a change of snow on the ground (stage
 * units, or seconds at the train's speed, whichever is farther): the tiles
 * of the new ground are painted in spare moments, not all in one frame.
 */
const COVER_AHEAD = 1500;
const COVER_AHEAD_SECONDS = 15;

export class WorldView {
  /**
   * @param {import('../core/stage.js').Stage} stage
   * @param {import('../journey/journey.js').Journey} journey
   */
  constructor(stage, journey) {
    this.stage = stage;
    this.journey = journey;
    const route = journey.route;
    this.compositor = new BandCompositor();
    this.sky = new Sky(stage);
    const palette = seasonPalette(route.season);
    this.landscape = new Landscape(stage, this.compositor, d => route.biomeAt(d), { palette });
    this.features = new TrackFeatures(route.features, palette);
    this.train = new TrainRenderer(stage, TRAINS[journey.trainId]);
    this.snow = new Snowfall(stage, REDUCED_MOTION ? 100 : 300);
    this.cameraY = 0;
    /** The camera rises at least this much (a mission that wants a valley seen early sets it). */
    this.minLift = 0;
    /**
     * The camera rises at most this much over a valley (a mission that needs
     * room above the train sets it; minLift still wins).
     */
    this.maxLift = Infinity;
    /** How far the view is panned forward (the whole world moves left), and where it is heading. */
    this.pan = 0;
    this.panTarget = 0;
    /** The fastest the view may pan (stage units/s), or 0 for no limit: a mission that wants a calm glide sets it. */
    this.panMax = 0;
    /** How fast the view pans now (stage units/s): with a limit, it also starts and stops gently. */
    this.panSpeed = 0;
    /**
     * The camera's zoom: how far it has moved in (0 = not at all, 1 = fully)
     * and what it shows close up (see {@link zoomOn}).
     * @type {{x: number, y: number, k: number}}
     */
    this.zoomFocus = { x: 0, y: 0, k: 1 };
    this.zoom = 0;
    this.zoomTarget = 0;

    this.time = 0;
    /** What the player changed in the world (set by the game, e.g. lit torches). */
    /** @type {ReadonlySet<string>} */
    this.flags = new Set();
    /** The light of the last drawn frame (missions use it to match the world). */
    this.light = lightAt(journey.clock, route.sky);
    /** Snow cover shown on screen (follows the journey smoothly). */
    this.cover = journey.weather.cover;
  }

  /** Where the front of the train normally is: near the right edge, room for the headlight. */
  get baseAnchorX() {
    const w = this.stage.width;
    const usual = w - Math.max(150, w * 0.18);
    const front = this.train.spec.front;
    return front ? Math.min(usual, w * front) : usual;
  }

  /**
   * Pans the view so the front of the train is at a given share of the
   * screen's width (missions use it to show more of what lies ahead);
   * null goes back to the usual place.
   * @param {number | null} share  e.g. 0.5 = the middle of the screen
   */
  lookAhead(share) {
    const stage = this.stage;
    this.panTarget = share === null ? 0 : Math.max(0, this.baseAnchorX - (stage.viewLeft + (stage.viewRight - stage.viewLeft) * share));
  }

  /**
   * Pans the view, only as much as needed, so that a stretch of the train
   * (in train coordinates: 0 is its front, the coaches are at negative x)
   * is all on screen, e.g. the coaches on a narrow phone held upright, where
   * the last ones are usually beyond the left edge; null goes back to the
   * usual place. A stretch wider than the screen is centred.
   * @param {{left: number, right: number} | null} span
   * @param {number} [keepFront]  the front of the train stays at least this far inside the
   *        left edge of the screen (a stretch far ahead is then reached as the train comes)
   */
  showSpan(span, keepFront) {
    if (!span) {
      this.panTarget = 0;
      return;
    }
    const stage = this.stage;
    const lo = stage.viewLeft - span.left;
    const hi = stage.viewRight - span.right;
    const base = this.baseAnchorX;
    let anchor = lo > hi ? (lo + hi) / 2 : clamp(base, lo, hi);
    if (keepFront !== undefined) anchor = clamp(anchor, stage.viewLeft + keepFront, stage.viewRight - 40);
    this.panTarget = base - anchor;
  }

  /**
   * Raises the camera so that a band of the world (in stage units, as drawn
   * without the camera: e.g. two trains on their tracks) sits in the middle
   * of the free part of the screen, between `free.top` and `free.bottom`
   * (stage units: below the HUD, above a button). Only on phones held
   * sideways, where the trains otherwise sit at the bottom, under the
   * buttons, with a lot of sky above them; on any screen with `anyScreen`.
   * null lets the camera come back.
   * @param {{top: number, bottom: number} | null} band
   * @param {{top: number, bottom: number}} [free]
   * @param {boolean} [anyScreen]
   */
  frameBand(band, free, anyScreen = false) {
    if (!band || !free || !(anyScreen || LOW_SCREEN?.matches)) {
      this.minLift = 0;
      return;
    }
    const lift = (band.top + band.bottom) / 2 - (free.top + free.bottom) / 2;
    this.minLift = clamp(lift, 0, MAX_FRAME_LIFT);
  }

  /**
   * Raises the camera just enough for the world to be seen down to `bottom`
   * (stage units, as drawn without the camera: e.g. the houses below the
   * track). Only on phones held sideways, where the bottom of the world is
   * cut off; on any screen with `anyScreen`. null lets the camera come back.
   * @param {number | null} bottom
   * @param {boolean} [anyScreen]
   */
  revealDown(bottom, anyScreen = false) {
    if (bottom === null || !(anyScreen || LOW_SCREEN?.matches)) {
      this.minLift = 0;
      return;
    }
    this.minLift = clamp(bottom - this.stage.viewBottom, 0, MAX_FRAME_LIFT);
  }

  /**
   * Moves the camera in, smoothly, so that a region of the stage fills the
   * middle of the screen (a mission that wants something seen close up, like
   * the parts of the locomotive); null moves it back out.
   * @param {{left: number, right: number, top: number, bottom: number} | null} region  in stage units
   */
  zoomOn(region) {
    if (!region) {
      this.zoomTarget = 0;
      return;
    }
    const stage = this.stage;
    const k = Math.max(1, Math.min(
      (stage.viewRight - stage.viewLeft) / (region.right - region.left),
      (stage.viewBottom - stage.viewTop) / (region.bottom - region.top),
    ));
    this.zoomFocus = { x: (region.left + region.right) / 2, y: (region.top + region.bottom) / 2, k };
    this.zoomTarget = 1;
  }

  /**
   * The camera's zoom now, as a scale and an offset: a point p of the stage
   * is seen at p·k + (ox, oy).
   * @returns {{k: number, ox: number, oy: number}}
   */
  get zoomTransform() {
    const f = this.zoomFocus;
    const z = smoothstep(0, 1, this.zoom);
    const k = 1 + (f.k - 1) * z;
    const stage = this.stage;
    // the focus moves to the middle of the screen as the camera moves in
    const cx = f.x + ((stage.viewLeft + stage.viewRight) / 2 - f.x) * z;
    const cy = f.y + ((stage.viewTop + stage.viewBottom) / 2 - f.y) * z;
    // but never past the edges of the world drawn on screen (beyond them is nothing)
    const ox = clamp(cx - f.x * k, stage.viewRight * (1 - k), stage.viewLeft * (1 - k));
    const oy = clamp(cy - f.y * k, stage.viewBottom * (1 - k), stage.viewTop * (1 - k));
    return { k, ox, oy };
  }

  /**
   * Sets a context to draw through the camera's zoom (the world and the
   * missions are drawn through it).
   * @param {CanvasRenderingContext2D} c
   */
  applyZoom(c) {
    if (this.zoom <= 0) return;
    const { k, ox, oy } = this.zoomTransform;
    c.translate(ox, oy);
    c.scale(k, k);
  }

  /**
   * While the camera moves in, the train asks for a sharp copy of the cars
   * that will fill the screen (painted once, ahead, outside the frame); it
   * is freed once the camera is fully back out.
   * @private
   */
  sharpenCloseUp() {
    const f = this.zoomFocus;
    if (this.zoomTarget > 0 && f.k > 1.2) {
      // what the camera shows once fully in: the focus, as wide as the screen seen through the zoom
      const half = (this.stage.viewRight - this.stage.viewLeft) / f.k / 2 + 40;
      this.train.closeUp({ left: f.x - half - this.anchorX, right: f.x + half - this.anchorX }, f.k);
    } else if (this.zoom === 0) {
      this.train.closeUp(null);
    }
  }

  /**
   * Converts a point seen on screen (stage units) to the stage point under
   * it, through the camera's zoom (for what the child touches).
   * @template {{x: number, y: number}} P
   * @param {P} p
   * @returns {P}
   */
  unzoom(p) {
    if (this.zoom <= 0) return p;
    const { k, ox, oy } = this.zoomTransform;
    return { ...p, x: (p.x - ox) / k, y: (p.y - oy) / k };
  }

  /** Screen x of the front of the train (missions may pan the view to show what is ahead). */
  get anchorX() {
    return this.baseAnchorX - this.pan;
  }

  /**
   * Jumps to the journey's current situation without transitions (after
   * placing the train somewhere else, e.g. at the start of a chapter).
   */
  snap() {
    const j = this.journey;
    this.train.setSpec(TRAINS[j.trainId]);
    this.train.passengers = [];
    this.cover = j.weather.cover;
    this.cameraY = this.liftNow();
  }

  /**
   * How much the camera rises on screens that show the stage no taller than
   * it is (laptops, phones and tablets held sideways): the train would sit
   * low, under a lot of sky; raised a little, it stands about two thirds of
   * the way down the screen, with some ground below it. Screens held
   * upright already show ground below the track: nothing there.
   */
  get baseLift() {
    const tall = this.stage.viewBottom - this.stage.viewTop;
    // (none while the camera has moved in on something: the close-up frames it)
    return clamp((1050 - tall) * 0.5, 0, 75) * (1 - smoothstep(0, 1, this.zoom));
  }

  /** @private Where the camera wants to be now. */
  liftNow() {
    const natural = this.baseLift + this.features.cameraLift(this.journey.distance, this.train.length);
    return Math.max(this.minLift, Math.min(this.maxLift, natural));
  }

  /**
   * Converts train coordinates to stage coordinates (camera included).
   * @param {{x: number, y: number}} p
   * @returns {{x: number, y: number}}
   */
  trainToStage(p) {
    return { x: this.anchorX + p.x, y: TRACK_Y + p.y - this.cameraY };
  }

  /**
   * Whether a point of the stage (already without the camera's zoom, see
   * {@link unzoom}) is on Bubu, at her window.
   * @param {{x: number, y: number}} p
   * @returns {boolean}
   */
  bubuAtStage(p) {
    return this.train.bubuAt(p.x - this.anchorX, p.y - TRACK_Y + this.cameraY);
  }

  /**
   * The car under a point of the stage, if any.
   * @param {number} x
   * @param {number} y
   * @returns {import('../train/specs.js').CarSpec | null}
   */
  carAtStage(x, y) {
    return this.train.carAt(x - this.anchorX, y - TRACK_Y + this.cameraY);
  }

  /**
   * Lets a mission draw something that belongs to the world (houses, people
   * next to the track): it is drawn with the camera of the near layer and
   * tinted by the time of day like the rest of the world.
   * @param {CanvasRenderingContext2D} c
   * @param {number} top     band to tint, in stage units
   * @param {number} bottom
   * @param {(c: CanvasRenderingContext2D) => void} paint
   */
  drawTinted(c, top, bottom, paint) {
    c.save();
    c.translate(0, -this.cameraY);
    this.compositor.draw(c, top, bottom, paint, [this.light.wash]);
    c.restore();
  }

  /** How strongly lamps and windows glow now (0 by day, 1 at night). */
  get glowStrength() {
    return smoothstep(0.25, 0.8, this.light.night);
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    const j = this.journey;
    if (TRAINS[j.trainId] !== this.train.spec) this.train.setSpec(TRAINS[j.trainId]);
    this.train.update(dt, j.speed, j.distance);
    this.cameraY = approach(this.cameraY, this.liftNow(), 1.6, dt);
    const pan = approach(this.pan, this.panTarget, 1.6, dt);
    if (this.panMax > 0 && dt > 0) {
      // a calm glide: never faster than the limit, and gathering or losing speed gently
      // (a glide that starts at full speed all at once looks like a jolt)
      // (and no faster near the target than it can stop from: it never overshoots)
      const max = Math.min(this.panMax, Math.sqrt(2 * PAN_EASE * Math.abs(this.panTarget - this.pan)));
      const want = clamp((pan - this.pan) / dt, -max, max);
      this.panSpeed += clamp(want - this.panSpeed, -PAN_EASE * dt, PAN_EASE * dt);
      this.pan += this.panSpeed * dt;
    } else {
      this.panSpeed = dt > 0 ? (pan - this.pan) / dt : 0;
      this.pan = pan;
    }
    this.zoom = approach(this.zoom, this.zoomTarget, 2.2, dt);
    if (Math.abs(this.zoom - this.zoomTarget) < 0.002) this.zoom = this.zoomTarget;
    this.stage.zoom = this.zoomTransform.k;
    this.sharpenCloseUp();
    const w = j.weather;
    this.cover = approach(this.cover, w.cover, 3, dt);
    this.snow.update(dt, w.snowfall, j.speed, this.time);
  }

  /** @param {CanvasRenderingContext2D} c  in stage units */
  draw(c) {
    const j = this.journey;
    const light = lightAt(j.clock, j.route.sky);
    this.light = light;
    const stage = this.stage;
    this.compositor.resize(stage.canvas);
    c.save();
    this.applyZoom(c);

    this.sky.draw(c, light, this.time);

    // the snow a few seconds ahead: the tiles for it are painted before it shows
    const ahead = j.distance + Math.max(COVER_AHEAD, j.speed * COVER_AHEAD_SECONDS);
    const view = {
      distance: j.distance + this.pan,
      cameraY: this.cameraY,
      cover: this.cover,
      coverSoon: j.route.coverAt(ahead),
      light,
      viewBottom: stage.viewBottom,
    };
    const fview = {
      distance: j.distance,
      anchorX: this.anchorX,
      cover: this.cover,
      left: stage.viewLeft,
      right: stage.viewRight,
      bottom: stage.viewBottom + this.cameraY,
      bubuOffset: this.train.bubuOffset,
      time: this.time,
      flags: this.flags,
      colors: this.features.colors,
    };
    const electric = this.train.spec.electric;

    this.landscape.drawLayer(c, LAYERS[0], view);
    this.landscape.drawLayer(c, LAYERS[1], view);
    this.landscape.drawLayer(c, LAYERS[2], view, {
      bandTop: 120,
      extra: b => {
        this.features.drawBack(b, fview);
        drawTrack(b, fview);
        if (electric) drawCatenary(b, fview, x => this.features.blocksMast(x, fview.bubuOffset));
      },
      extraLights: l => {
        if (light.night > 0.02) {
          l.globalAlpha = Math.min(1, light.night * 1.1);
          this.features.drawLights(l, fview);
          l.globalAlpha = 1;
        }
      },
      clip: b => this.features.addHoles(b, fview),
      // the rows of the extras when they reach no higher than a station and no lower than the track
      narrow: () => {
        const top = this.features.backTop(fview);
        return top === null ? null : [Math.min(top, electric ? WIRE_Y - 44 : TRACK_Y - 6), TRACK_Y + 28];
      },
    });

    // the train and what passes in front of it share the camera of the near layer
    c.save();
    c.translate(0, -this.cameraY);
    const tunnel = this.features.tunnelState(j.distance, this.train.length);
    const frame = {
      frontX: this.anchorX,
      railY: TRACK_Y,
      distance: j.distance,
      speed: j.speed,
      time: this.time,
      lights: smoothstep(0.25, 0.8, light.night),
      headlight: Math.max(smoothstep(0.3, 0.8, light.night), tunnel.front),
    };
    // the train and what passes in front of it (a tunnel's mountain, a bridge's
    // truss) are tinted together, in one pass; the band is as tall as the
    // screen only while something is in front of the train
    const front = this.features.hasFront(fview);
    // (at dusk and at night, without anything in front: the train from its tinted
    // copies, and only its small moving parts tinted on the screen)
    const tint = front ? null : tintOf([light.wash]);
    const drawn = tint && this.train.drawBodyTinted(c, frame, tint, (top, bottom, left, right, paint) => {
      this.compositor.draw(c, top, bottom, paint, [light.wash], left, right);
    });
    if (!drawn) {
      this.compositor.draw(c, front ? 0 : TRACK_Y - 280, front ? stage.viewBottom + this.cameraY : TRACK_Y + 30, b => {
        this.train.drawBody(b, frame);
        if (front) this.features.drawFront(b, fview);
      }, [light.wash]);
    }
    if (tunnel.any) {
      // the part of the train inside a mountain stays hidden, lights included
      c.save();
      c.beginPath();
      c.rect(stage.viewLeft, stage.viewTop + this.cameraY - 10, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop + 20);
      for (const [x, y, w, h] of this.features.tubes(fview)) c.rect(x, y, w, h);
      c.clip('evenodd');
      this.train.drawLights(c, frame);
      c.restore();
    } else {
      this.train.drawLights(c, frame);
    }
    c.restore();

    this.snow.draw(c);
    c.restore();
  }
}
