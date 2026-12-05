/**
 * @file Travel mission "animals on the line": deep in the forest, animals
 * stand on the rails of a forest railway (a roe deer, a fox, wild boars…).
 * When one comes into view, the child presses "Fluieră!": the locomotive
 * whistles, a jet of steam shoots up, and the animal runs off into the
 * forest.
 *
 * If the child waits, the train simply stops before the animal (see
 * LineStopMission) and the button pulses until the whistle sends it away;
 * nothing is ever hurt. A whistle with no animal in sight only blows steam.
 * An animal sent away as soon as it is seen earns a star: before the train
 * stops, or in the first seconds after (on a narrow phone held upright the
 * animal comes into view only just before the train brakes).
 *
 * Configuration (besides id/title/text):
 *   animals   [{emoji, name, kind, count, at}] — in order along the line;
 *             count: a herd of that many (e.g. a flock of sheep), default 1;
 *             at: where it stands, as a fraction of the segment (to keep it
 *             off viaducts and out of tunnels); without it the animals are
 *             spread evenly ahead of the train
 *   speed     the train's pace between the animals (default 320)
 *   fact      shown after the last one
 */

import { el } from '../ui/dom.js';
import { leave } from '../ui/panel.js';
import { drawAnimal } from '../gfx/animals.js';
import { drawTouchNote } from '../gfx/hints.js';
import { TRACK_Y } from '../world/track.js';
import { LineStopMission } from './line-stop-mission.js';
import { fillTextIcons } from '../ui/icons.js';

/**
 * @typedef {{emoji: string, name: string, kind?: import('../gfx/animals.js').AnimalKind, count?: number, at?: number}} AnimalSpec
 *          kind: drawn as a picture (else the emoji is shown)
 * @typedef {import('./mission.js').MissionConfig & {animals: AnimalSpec[], speed?: number, fact: string}} AnimalsConfig
 */

/** Room an animal takes on the line (stage units). */
const ANIMAL_W = 110;
/** Size of an animal on screen. */
const SIZE = 84;
/** Width of a drawn animal (a deer stands taller than it is wide). */
const DRAWN = SIZE * 1.6;
/** Seconds an animal takes to run off. */
const RUN = 1.2;
/** In a herd: the distance between two animals (stage units), and the delay between their running off. */
const HERD_STEP = 74;
const HERD_DELAY = 0.12;
/** An animal whistled away within this many seconds of the train stopping before it still earns its star. */
const QUICK = 4;

export class AnimalsOnLineMission extends LineStopMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {AnimalsConfig} config
   */
  constructor(ctx, config) {
    // once the view has moved forward to the first animal, it stays there until the last one has run away
    super(ctx, config, { speed: config.speed ?? 320, firstAhead: 2600, spacing: 2600, stopBefore: 260, room: 200, holdView: true });
    this.config = config;
    this.quick = 0;
    /** @type {HTMLButtonElement | null} */
    this.button = null;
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
    this.button = /** @type {HTMLButtonElement} */ (el('button', { class: 'brake-btn is-stopped', type: 'button' }, ['📣 Fluieră!']));
    this.button.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.whistle();
    });
    this.button.addEventListener('click', e => { if (e.detail === 0) this.whistle(); });
    document.body.append(this.button);
    window.addEventListener('keydown', this.onKey);
    this.ctx.hud.setCounter('⭐', 0, this.config.animals.length);
  }

  /** @param {(i: number) => number} at */
  makePlaces(at) {
    const seg = this.ctx.journey.segment;
    return this.config.animals.map((a, i) => {
      const x = a.at === undefined ? at(i) : seg.start + a.at * seg.length;
      return this.place(x, ANIMAL_W + ((a.count ?? 1) - 1) * HERD_STEP, { animal: a, side: i % 2 ? 1 : -1 });
    });
  }

  /** The animal running away (kept on screen until it is gone), or else the next one. */
  focusPlace() {
    return this.places.find(p => p.done && this.time - p.doneAt < this.runTime(p) + 0.3) ?? this.next;
  }

  /**
   * Seconds until the whole herd of a place has run off.
   * @private
   * @param {import('./line-stop-mission.js').LinePlace} p
   */
  runTime(p) {
    const count = /** @type {{animal: AnimalSpec}} */ (/** @type {unknown} */ (p)).animal.count ?? 1;
    return RUN + (count - 1) * HERD_DELAY;
  }

  /** The animal on screen still standing on the line, if any. */
  inSight() {
    const p = this.next;
    if (!p) return null;
    const x = this.toScreen(p.worldX);
    return x < this.ctx.stage.viewRight - 30 ? p : null;
  }

  /** @private The locomotive whistles. */
  whistle() {
    if (this.phase === 'finished') return;
    if (this.ctx.audio?.canPlay('whistle')) this.ctx.audio.play('whistle', 0.6);
    // a jet of steam from the whistle on the roof of the cab
    const steam = /** @type {{steam?: import('../train/steam.js').SteamPlume}} */ (this.ctx).steam;
    const cab = this.ctx.world.train.locoParts.cab?.[0];
    if (steam && cab) {
      const top = this.ctx.world.trainToStage({ x: cab[0] + cab[2] - 18, y: cab[1] - 18 });
      steam.jet(top.x, top.y);
    }
    const p = this.inSight();
    if (!p) return;
    this.markDone(p);
    if (p.reachedAt < 0 || this.time - p.reachedAt <= QUICK) this.quick += 1;
    this.ctx.hud.setCounter('⭐', this.quick, this.places.length);
    this.sound('hop', this.toScreen(p.worldX));
    if (!this.next) this.doneTitle = 'Linia e liberă!';
  }

  /** @param {number} dt */
  update(dt) {
    super.update(dt);
    if (this.button) this.button.classList.toggle('is-urgent', !!this.inSight());
  }

  /** @returns {[number, string]} */
  result() {
    const n = this.places.length;
    return [this.quick >= n ? 3 : this.quick >= n - 1 ? 2 : 1, this.quick >= n
      ? 'Bravo! Ai fluierat la timp și animalele au fugit în pădure.'
      : 'Animalele s-au întors în pădure, iar noi mergem mai departe!'];
  }

  /**
   * @param {CanvasRenderingContext2D} c
   * @param {import('./line-stop-mission.js').LinePlace} place
   * @param {number} x0
   */
  drawPlace(c, place, x0) {
    const p = /** @type {import('./line-stop-mission.js').LinePlace & {animal: AnimalSpec, side: number}} */ (place);
    const count = p.animal.count ?? 1;
    // a herd: one after another along the rails, every other one a little behind
    // (drawn first) and smaller, so they read as a flock and not as a row
    for (let i = count - 1; i >= 0; i--) {
      if (i % 2 === 1) this.drawOne(c, p, x0 + i * HERD_STEP, i, 0.88, -14);
    }
    for (let i = count - 1; i >= 0; i--) {
      if (i % 2 === 0) this.drawOne(c, p, x0 + i * HERD_STEP, i, 1, 0);
    }
  }

  /**
   * One animal of a place.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {import('./line-stop-mission.js').LinePlace & {animal: AnimalSpec, side: number}} p
   * @param {number} x0      its left end on screen
   * @param {number} index   its place in the herd (it runs off a little after the one before)
   * @param {number} scale
   * @param {number} lift    how much higher it stands (further from the rails)
   */
  drawOne(c, p, x0, index, scale, lift) {
    let x = x0 + ANIMAL_W / 2;
    let y = TRACK_Y - SIZE * 0.42 + lift;
    let alpha = 1;
    let flip = 1;
    const phase = p.worldX + index * 37;
    if (p.done) {
      // it runs off, up into the forest, and is gone
      const k = (this.time - p.doneAt - index * HERD_DELAY) / RUN;
      if (k >= 1) return;
      if (k > 0) {
        x += k * 260;
        y -= k * 150 + Math.abs(Math.sin(k * Math.PI * 4)) * 24;
        alpha = 1 - k * k;
      }
    } else {
      // it stands and looks around, a little nervous
      y += Math.sin(this.time * 3 + phase) * 2;
      flip = Math.sin(this.time * 0.8 + phase) > 0 ? 1 : -1;
    }
    const running = p.done && this.time - p.doneAt >= index * HERD_DELAY;
    c.save();
    c.globalAlpha = alpha;
    if (p.animal.kind) {
      // the drawn animals look left too; feet on the rails
      c.translate(x, y + SIZE * 0.42 + 6);
      c.scale((running ? -1 : flip) * scale, scale);
      drawAnimal(c, p.animal.kind, 0, 0, DRAWN, this.time + phase * 0.01, running);
      c.restore();
      return;
    }
    c.translate(x, y);
    // emoji animals look left; the running ones turn towards the forest (right)
    c.scale(p.done ? -1 : flip, 1);
    c.font = `${SIZE}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    fillTextIcons(c, p.animal.emoji, 0, 0);
    c.restore();
  }

  /** @param {CanvasRenderingContext2D} c */
  drawOver(c) {
    const p = this.inSight();
    if (!p) return;
    // (over the middle of a herd)
    const x = this.toScreen(p.worldX) + p.width / 2;
    // (above the antlers of a drawn deer)
    const y = TRACK_Y - this.ctx.world.cameraY - (p.animal.kind ? DRAWN * 1.05 : SIZE);
    drawTouchNote(c, this.ctx.stage, x, y, `Fluieră! ${p.animal.name} e pe linie`);
  }

  dispose() {
    super.dispose();
    leave(this.button);
    window.removeEventListener('keydown', this.onKey);
  }
}
