/**
 * @file The mission director: decides which mission runs when.
 *
 * The plan of a journey (see route-01/js/missions-data.js) lists the travel
 * missions of every segment and the mission of every station. The director
 * watches the journey and:
 *
 *   - when the train stops at a station, starts that station's mission and
 *     lets the train leave only after it is finished (stations without a
 *     mission get a short stop);
 *   - while the train runs, starts each travel mission when its window
 *     opens and asks it to wrap up when the window closes;
 *   - when a mission finishes, records its stars and shows its end (the
 *     stars and a real fact, the game waiting for "Mai departe"); the
 *     mission stays on screen behind it until then.
 *
 * Mission classes are looked up in a registry by type, so a journey's plan
 * is pure data and new kinds of missions can be added without touching the
 * director.
 *
 * When the train is ready to leave a station (its mission finished, or the
 * short stop over, and the messages on screen read), the director emits "ready" (station), the locomotive
 * whistles and the train moves off halfway through the whistle; at the last
 * station it emits "complete" (station) instead: the journey is over. If the `holdAt`
 * policy says so (e.g. at the end of a chapter), the train then waits until
 * {@link MissionDirector#release} is called.
 */

import { playSound, starSound, successSound } from '../audio/effects.js';
import { Emitter } from '../core/emitter.js';
import { starDelay } from '../ui/mission-hud.js';

/**
 * @typedef {object} TravelMissionPlan
 * @property {number} segment   index of the segment
 * @property {number} from      window start, fraction of the segment
 * @property {number} to        window end, fraction of the segment
 * @property {string} type      key in the registry
 * @property {import('./mission.js').MissionConfig & Record<string, unknown>} config
 *
 * @typedef {object} StationMissionPlan
 * @property {string} type
 * @property {import('./mission.js').MissionConfig & Record<string, unknown>} config
 * @property {string} [ambience]  the sound of the place (a key of the journey's places)
 * @property {Array<{type: string, config: import('./mission.js').MissionConfig & Record<string, unknown>}>} [then]
 *           more missions at the same station, played one after the other once
 *           this one is finished (the train waits for all of them)
 *
 * @typedef {object} Moment
 * @property {number} segment
 * @property {number} at       fraction of the segment
 * @property {string} kicker
 * @property {string} title
 * @property {string} text
 *
 * @typedef {object} MissionPlan
 * @property {TravelMissionPlan[]} travel
 * @property {Record<string, StationMissionPlan>} stations   by station id
 * @property {Moment[]} [moments]   short announcements during the journey (surprises)
 *
 * @typedef {new (ctx: import('./mission.js').MissionContext, config: any) => import('./mission.js').Mission} MissionClass
 */

/** Seconds a station without a mission keeps the train. */
const PLAIN_STOP = 4;
/** Seconds between the arrival and a station mission (time to see the station sign). */
const BEFORE_STATION_MISSION = 2;
/** Seconds between the end of a station mission and the next one at the same station. */
const BETWEEN_STATION_MISSIONS = 0.6;
/**
 * Seconds between closing the result of a station mission and the doors
 * closing (the child has just pressed "Mai departe": no need to wait long).
 */
const AFTER_RESULT = 0.5;

/** Seconds the doors take to close before the whistle. */
const DOORS_CLOSE = 1.1;
/** Part of the whistle heard before the train starts (it moves off slowly, still whistling). */
const WHISTLE_BEFORE_START = 0.5;

export class MissionDirector extends Emitter {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {MissionPlan} plan
   * @param {Record<string, MissionClass>} registry
   */
  constructor(ctx, plan, registry) {
    super();
    this.ctx = ctx;
    this.plan = plan;
    this.registry = registry;
    /** @type {import('./mission.js').Mission[]} */
    this.active = [];
    /** @type {import('./mission.js').Mission[]} finished missions still drawn behind their end */
    this.closing = [];
    /** Travel missions already started (by index in the plan). */
    this.started = new Set();
    /** Moments already announced (by index in the plan). */
    this.announced = new Set();
    /** Seconds until the train is ready to leave the station it waits at. */
    this.readyIn = Infinity;
    /** Seconds until the train leaves (while the locomotive whistles). */
    this.departIn = Infinity;
    /** The station mission holding the train, if any. */
    this.holding = false;
    /** True while the train waits for {@link release}. */
    this.held = false;
    /** @type {{entry: StationMissionPlan, wait: number} | null} station mission about to start */
    this.pending = null;
    /** @type {Array<{type: string, config: any}>} the missions still to play at this station, after the current one */
    this.stationQueue = [];
    /** @type {(station: import('../journey/route.js').Station) => boolean} */
    this.holdAt = () => false;
    /** Seconds until the whistle, once the doors have closed (game time, like the departure). */
    this.whistleIn = Infinity;

    ctx.journey.on('arrive', station => this.atStation(station));
  }

  /**
   * The train is stopped at a station: run its mission, or wait a little.
   * @param {import('../journey/route.js').Station} station
   * @param {{skipMission?: boolean, wait?: number}} [options]
   *        skipMission: the mission was already played (resuming a saved journey);
   *        wait: seconds before the train leaves (without a mission) or before
   *        the mission starts (e.g. while the chapter's title is shown)
   */
  atStation(station, options = {}) {
    const entry = this.plan.stations[station.id];
    if (!entry || options.skipMission) {
      this.readyIn = options.wait ?? PLAIN_STOP;
      return;
    }
    this.holding = true;
    this.stationQueue = [...(entry.then ?? [])];
    // the first station's mission starts at once (the train is already there)
    this.pending = { entry, wait: options.wait ?? (station.index === 0 ? 0 : BEFORE_STATION_MISSION) };
  }

  /** Lets a held train leave. */
  release() {
    if (!this.held) return;
    this.held = false;
    this.leave();
  }

  /**
   * The train leaves the station: the doors close, the whistle blows, and
   * then the train departs.
   * @private
   */
  leave() {
    const audio = this.ctx.audio;
    if (!audio?.ready) {
      this.departIn = 0;
      return;
    }
    playSound(audio, 'doorsClose');
    this.departIn = DOORS_CLOSE;
    if (audio.canPlay('whistle')) {
      this.whistleIn = DOORS_CLOSE;
      this.departIn += audio.duration('whistle') * WHISTLE_BEFORE_START;
    }
  }

  /** Stops every mission and timer (when a chapter is started again, for example). */
  reset() {
    for (const m of [...this.active, ...this.closing]) {
      m.clearTimers();
      m.dispose();
    }
    this.active = [];
    this.closing = [];
    this.ctx.hud.clearInstructions();
    this.started.clear();
    this.announced.clear();
    this.readyIn = Infinity;
    this.departIn = Infinity;
    this.whistleIn = Infinity;
    this.holding = false;
    this.held = false;
    this.pending = null;
    this.stationQueue = [];
    this.ctx.hud.hideCounter();
    this.ctx.hud.clearMessages();
    this.ctx.world.zoomOn(null);
  }

  /** @param {number} dt  game seconds */
  update(dt) {
    const j = this.ctx.journey;
    if (this.whistleIn !== Infinity && (this.whistleIn -= dt) <= 0) {
      this.whistleIn = Infinity;
      this.ctx.audio?.play('whistle');
    }
    if (this.departIn !== Infinity && (this.departIn -= dt) <= 0) {
      this.departIn = Infinity;
      j.depart();
    }
    if (this.readyIn !== Infinity) {
      this.readyIn -= dt;
      // the train (or the end of the journey) waits until the child has read the messages
      if (this.readyIn <= 0 && !this.ctx.hud.reading) {
        this.readyIn = Infinity;
        const station = j.station;
        if (j.state === 'finished') {
          this.emit('complete', station);
          return;
        }
        this.emit('ready', station);
        if (this.holdAt(station)) this.held = true;
        else this.leave();
      }
    }

    if (this.pending && (this.pending.wait -= dt) <= 0) {
      const { entry } = this.pending;
      this.pending = null;
      this.launch(entry.type, entry.config, {});
    }

    if (j.state === 'running') {
      const u = j.segmentProgress;
      this.plan.travel.forEach((t, i) => {
        if (t.segment !== j.segment.index || this.started.has(i) || u < t.from || u >= t.to) return;
        this.started.add(i);
        this.launch(t.type, t.config, { duration: (t.to - t.from) * j.segment.profile.duration, window: t });
      });
      (this.plan.moments || []).forEach((m, i) => {
        if (m.segment !== j.segment.index || this.announced.has(i) || u < m.at) return;
        this.announced.add(i);
        this.ctx.hud.announce(m.title, m.text, m.kicker);
      });
      for (const m of this.active) {
        const w = /** @type {TravelMissionPlan | undefined} */ (m.window);
        if (w && (j.segment.index !== w.segment || u >= w.to)) m.wrapUp();
      }
    }

    for (const m of this.active) m.update(dt);
    for (const m of this.active.filter(x => x.finished)) this.finish(m);
  }

  /** True while a mission's picture covers the whole screen: the world behind it need not be drawn. */
  get coversWorld() {
    return this.active.some(m => m.coversWorld);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    // the missions are seen through the camera's zoom, like the world
    c.save();
    this.ctx.world.applyZoom(c);
    for (const m of this.closing) m.draw(c);
    for (const m of this.active) m.draw(c);
    c.restore();
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    // the most recent mission gets the input
    const m = this.active[this.active.length - 1];
    if (m) m.pointerDown(this.ctx.world.unzoom(p));
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    const m = this.active[this.active.length - 1];
    if (m) m.pointerMove(this.ctx.world.unzoom(p));
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    const m = this.active[this.active.length - 1];
    if (m) m.pointerUp(this.ctx.world.unzoom(p));
  }

  /**
   * Are there travel missions still running or still to start on the current trip?
   * @private
   */
  missionsLeftOnSegment() {
    const j = this.ctx.journey;
    if (this.active.some(x => x.window)) return true;
    return this.plan.travel.some((t, i) => t.segment === j.segment.index && !this.started.has(i));
  }

  /** True when a mission wants the pointer (the canvas then shows a hand cursor). */
  get wantsPointer() {
    return this.active.length > 0;
  }

  /**
   * @private
   * @param {string} type
   * @param {any} config
   * @param {{duration?: number, window?: TravelMissionPlan}} hints
   * @returns {import('./mission.js').Mission & {window?: TravelMissionPlan}}
   */
  launch(type, config, hints) {
    const Class = this.registry[type];
    if (!Class) throw new Error(`Unknown mission type "${type}"`);
    /** @type {import('./mission.js').Mission & {window?: TravelMissionPlan}} */
    const m = new Class(this.ctx, config);
    m.window = hints.window;
    this.active.push(m);
    m.start(hints);
    return m;
  }

  /**
   * @private
   * @param {import('./mission.js').Mission & {window?: TravelMissionPlan}} m
   */
  finish(m) {
    this.active.splice(this.active.indexOf(m), 1);
    this.closing.push(m);
    if (!this.active.length) this.ctx.hud.clearInstructions();
    this.ctx.state.awardStars(m.id, m.stars);
    // the game waits on the end; the mission stays on screen behind it until "Mai departe"
    this.ctx.hud.showResult(m.stars, m.resultText, { title: m.doneTitle, fact: m.fact }, () => {
      const i = this.closing.indexOf(m);
      if (i < 0) return;
      this.closing.splice(i, 1);
      m.clearTimers();
      m.dispose();
      if (!this.active.length) this.ctx.world.zoomOn(null);
    });
    successSound(this.ctx.audio);
    this.ctx.world.train.react('joy');
    for (let i = 1; i <= m.stars; i++) setTimeout(() => starSound(this.ctx.audio, i - 1), starDelay(i) * 1000);
    // a travel mission finished early: if nothing else is left on this trip,
    // the train hurries to the next station instead of making the child wait
    if (m.window && this.ctx.journey.state === 'running' && !this.missionsLeftOnSegment()) this.ctx.journey.hurry();
    if (!m.window && this.holding && this.stationQueue.length) {
      // the next mission of this station, once the end of this one has been read
      this.pending = { entry: /** @type {StationMissionPlan} */ (this.stationQueue.shift()), wait: BETWEEN_STATION_MISSIONS };
    } else if (!m.window && this.holding) {
      this.holding = false;
      this.readyIn = AFTER_RESULT;
    }
  }
}
