/**
 * @file Travel mission "the viaduct inspector": while the train crosses each
 * viaduct of the line (slowly, the view rising over the valley), the child
 * counts its stone arches and picks the right number.
 *
 * The question appears as soon as the whole viaduct is on screen (every
 * arch whole, none cut by the edge of the screen), with three answers.
 * Everything moves evenly, so the child can count in peace: between the
 * viaducts the train goes at a calm speed, and it slows down gently as each
 * one comes into view, so it is slow when the question appears; once the
 * arches are counted (or the viaduct is left behind) it gently speeds up
 * again. The view is
 * raised once over the valleys and stays there, and it holds
 * each viaduct still while the train crosses it, then glides calmly (never
 * back, never fast) on to the next one, the locomotive always on screen.
 * The mission takes the
 * controls of the train and gives them back at the end. At the first
 * viaduct one arch is outlined, with a note "Aceasta e o arcadă", so every
 * child knows what to count. A right
 * answer numbers the arches one by one (1, 2, 3…), so the child sees the
 * count; a wrong one is a gentle mistake ("count again"), and so is a
 * viaduct left behind without an answer (the arches are numbered anyway).
 *
 * Configuration (besides id/title/text): none — every viaduct of the segment
 * gets its question.
 */

import { archLayout } from '../world/features.js';
import { drawTouchNote, touchNoteHeight } from '../gfx/hints.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { fillCircle } from '../gfx/shapes.js';
import { TRACK_Y } from '../world/track.js';
import { el } from '../ui/dom.js';
import { leave } from '../ui/panel.js';
import { Mission } from './mission.js';

/**
 * @typedef {object} Viaduct
 * @property {number} x0
 * @property {number} x1
 * @property {number} arches
 * @property {ReturnType<typeof archLayout>} layout  where its arches are
 * @property {number} depth   of its valley
 * @property {'ahead' | 'asked' | 'right' | 'missed'} state
 * @property {number} t    seconds since it was answered
 */

/** Where the front of the train stands on screen during the mission (share of the width). */
const LOOK_AHEAD = 0.35;
/** The question appears when the far end of the viaduct is this far inside the screen. */
const ASK_INSIDE = 40;
/** How much the view rises, per unit of the valley's depth (of the shallowest valley: the
 *  view stays at one height for all of them), so the piers are seen down to the valley's floor. */
const LIFT_PER_DEPTH = 0.8;
/** The question goes away unanswered once the train is this far past the viaduct. */
const PASS_AFTER = 200;
/** The speed of the train while the child counts the arches of a viaduct (stage units/s). */
const COUNT_SPEED = 130;
/** The train is already slow this far before the question of a viaduct appears (stage units). */
const SLOW_BEFORE_ASK = 150;
/** The speed between the viaducts: calmer than the usual one, so the landscape does not rush by
 *  between two slow crossings (stage units/s). */
const BETWEEN_SPEED = 400;
/** How gently the train slows down before a viaduct and speeds up after it (stage units/s²). */
const GENTLE_BRAKE = 150;
const GENTLE_ACCELERATION = 110;
/** The fastest the view glides from one viaduct to the next (stage units/s). */
const PAN_GLIDE = 180;
/** The front of the train never goes nearer the left edge of the screen than this (on a
 *  phone held upright a whole viaduct and the locomotive do not fit together: its nose is enough). */
const KEEP_LOCO = 40;
/** Seconds the arches take to be numbered, one after the other. */
const NUMBER_STEP = 0.18;

export class ArchesMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {import('./mission.js').MissionConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    /** @type {Viaduct[]} */
    this.viaducts = [];
    this.right = 0;
    this.mistakes = 0;
    this.time = 0;
    this.particles = new Particles();
    /** @type {HTMLElement | null} */
    this.bar = null;
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    const j = this.ctx.journey;
    const seg = j.segment;
    this.viaducts = j.route.features
      .filter(f => f.type === 'viaduct' && f.x0 >= seg.start && f.x1 <= seg.start + seg.length)
      .map(f => {
        const v = /** @type {import('../world/features.js').SpanFeature} */ (f);
        const layout = archLayout(v.x0, v.x1);
        return { x0: v.x0, x1: v.x1, depth: v.depth, arches: layout.count, layout, state: /** @type {const} */ ('ahead'), t: 0 };
      });
    this.ctx.world.lookAhead(LOOK_AHEAD);
    this.ctx.world.panMax = PAN_GLIDE;
    /** The one height of the view over the valleys. */
    this.lift = this.viaducts.length ? Math.min(...this.viaducts.map(v => v.depth)) * LIFT_PER_DEPTH : 0;
    /** @type {import('../journey/journey.js').Controls | null} */
    this.controls = this.ctx.journey.takeControl();
    this.ctx.hud.setCounter('🌉', 0, this.viaducts.length);
  }

  /** The viaduct being asked about, if any. */
  get asked() {
    return this.viaducts.find(v => v.state === 'asked') ?? null;
  }

  /**
   * @private
   * @param {Viaduct} v
   */
  ask(v) {
    v.state = 'asked';
    const n = v.arches;
    const answers = [n, n - 1, n + 2].sort(() => Math.random() - 0.5);
    const buttons = answers.map(a => {
      const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'signal-btn', type: 'button' }, [String(a)]));
      b.addEventListener('click', () => this.answer(v, a, b));
      return b;
    });
    this.bar = el('div', { class: 'signal-controls arches-controls', role: 'group', 'aria-label': 'Câte arcade are viaductul?' }, [
      el('span', { class: 'arches-question' }, ['Câte arcade are viaductul?']),
      ...buttons,
    ]);
    document.body.append(this.bar);
  }

  /**
   * @private
   * @param {Viaduct} v
   * @param {number} a
   * @param {HTMLButtonElement} button
   */
  answer(v, a, button) {
    if (v.state !== 'asked') return;
    if (a !== v.arches) {
      this.mistakes += 1;
      this.oops();
      button.disabled = true;
      this.ctx.hud.announce('Inspectorul de viaducte', 'Mai numără o dată! O arcadă e un gol rotunjit sus, ca o poartă, între doi stâlpi ai viaductului.', 'Misiune', 3);
      return;
    }
    this.right += 1;
    this.close(v, 'right');
    this.sound('ding');
    this.particles.burst(this.toScreen((v.x0 + v.x1) / 2), TRACK_Y + 40 - this.ctx.world.cameraY, SPARKS, 24, 240);
    this.ctx.hud.setCounter('🌉', this.right, this.viaducts.length);
  }

  /**
   * @private
   * @param {Viaduct} v
   * @param {'right' | 'missed'} state
   */
  close(v, state) {
    v.state = state;
    v.t = 0;
    leave(this.bar);
    this.bar = null;
  }

  /** Screen x of a world position. */
  toScreen(/** @type {number} */ x) {
    return x - this.ctx.journey.distance + this.ctx.world.anchorX;
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    const d = this.ctx.journey.distance;
    const open = (/** @type {Viaduct} */ v) => v.state === 'ahead' || v.state === 'asked';
    const numbered = (/** @type {Viaduct} */ v) => !open(v) && v.t > v.arches * NUMBER_STEP + 1;
    const last = this.viaducts[this.viaducts.length - 1];
    const crossed = !last || d > last.x1 + PASS_AFTER;
    // the viaduct in view: the first one not yet counted and numbered (the last one until it is crossed)
    const focus = this.viaducts.find(v => !numbered(v)) ?? (crossed ? null : last);
    // one height over all the valleys, until the last viaduct is done
    this.ctx.world.minLift = focus ? this.lift : 0;
    // slow while the child counts the arches of a viaduct, the usual speed between them
    if (this.controls) {
      // (speeding up gently: the target rises a little every frame)
      const want = this.speedFor(d);
      const now = this.controls.target;
      this.controls.target = want > now ? Math.min(want, Math.max(now, this.ctx.journey.speed) + GENTLE_ACCELERATION * dt) : want;
      this.controls.stopIn = undefined;
    }
    // the view holds the viaduct in view still (the train crosses it), and goes on
    // to the next one once its arches are numbered, reaching it as the train comes
    if (focus) this.ctx.world.showSpan({ left: focus.x0 - d - 20, right: focus.x1 - d + 20 }, KEEP_LOCO);
    else this.ctx.world.lookAhead(LOOK_AHEAD);
    const stage = this.ctx.stage;
    for (const v of this.viaducts) {
      v.t += dt;
      // asked once the whole viaduct is on screen (or, when it is wider than the screen, once it fills it)
      const whole = this.toScreen(v.x1) < stage.viewRight - ASK_INSIDE && this.toScreen(v.x0) > stage.viewLeft;
      const fills = v.x1 - v.x0 > stage.viewRight - stage.viewLeft && this.toScreen(v.x0) < stage.viewLeft + ASK_INSIDE;
      if (v.state === 'ahead' && focus === v && (whole || fills) && !this.asked && this.phase === 'running') this.ask(v);
      // the train is past the viaduct without an answer
      if (v.state === 'asked' && d > v.x1 + PASS_AFTER) {
        this.close(v, 'missed');
        this.ctx.hud.announce('Inspectorul de viaducte', `Viaductul avea ${v.arches} arcade.`, 'Misiune', 2.5);
      }
    }
    // over once every viaduct is numbered and the train has crossed the last one
    if (!focus || (this.phase === 'wrapping' && !this.asked)) this.finishMission();
  }

  /**
   * The speed the train should go at now: slow from a little before the
   * question of the next viaduct appears until it is answered (or the
   * viaduct is left behind), a calm speed between the viaducts. It brakes
   * gently and just in time, so on a narrow screen (a phone held upright)
   * it does not crawl before the viaduct is even in view.
   * @private
   * @param {number} d  the front of the train
   */
  speedFor(d) {
    const v = this.viaducts.find(x => x.state === 'ahead' || x.state === 'asked');
    if (!v) return BETWEEN_SPEED;
    if (v.state === 'asked' || d > v.x0) return COUNT_SPEED;
    // how far the train still goes before the question appears (on screen
    // as it is now: once the whole viaduct is in view, or fills the screen)
    const stage = this.ctx.stage;
    let gap = this.toScreen(v.x1) - (stage.viewRight - ASK_INSIDE);
    if (v.x1 - v.x0 > stage.viewRight - stage.viewLeft) gap = Math.min(gap, this.toScreen(v.x0) - stage.viewLeft - ASK_INSIDE);
    // the fastest from which a gentle braking still ends at the slow speed in time
    const room = Math.max(0, gap - SLOW_BEFORE_ASK);
    return Math.min(BETWEEN_SPEED, Math.sqrt(COUNT_SPEED * COUNT_SPEED + 2 * GENTLE_BRAKE * room));
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    if (this.controls) {
      this.controls = null;
      this.ctx.journey.releaseControl();
    }
    this.ctx.hud.hideCounter();
    const total = this.viaducts.length;
    const stars = this.right >= total && this.mistakes === 0 ? 3 : this.right >= total - 1 ? 2 : 1;
    this.complete(stars, stars === 3
      ? 'Ai numărat corect arcadele tuturor viaductelor!'
      : `Ai numărat corect ${this.right} viaducte din ${total}.`);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const cam = this.ctx.world.cameraY;
    // at the first viaduct, one arch is shown: this is what to count
    const first = this.viaducts[0];
    if (first && first.state === 'asked') this.drawArchExample(c, first, cam);
    for (const v of this.viaducts) {
      if (v.state !== 'right' && v.state !== 'missed') continue;
      // the arches numbered one after the other
      const { left, span } = v.layout;
      const shown = Math.min(v.arches, Math.floor(v.t / NUMBER_STEP) + 1);
      for (let i = 0; i < shown; i++) {
        const x = this.toScreen(left + (i + 0.5) * span);
        const y = TRACK_Y + 70 - cam;
        c.fillStyle = v.state === 'right' ? '#2e9d57' : '#1f4f9c';
        fillCircle(c, x, y, 17);
        c.fillStyle = '#ffffff';
        c.font = '800 20px "Baloo 2", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(i + 1), x, y + 1);
      }
    }
    this.particles.draw(c);
  }

  /**
   * Outlines one arch of a viaduct (the second one, well inside it), with a
   * note: "Aceasta e o arcadă".
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Viaduct} v
   * @param {number} cam
   */
  drawArchExample(c, v, cam) {
    const { left, span, pier, deckTop } = v.layout;
    const i = Math.min(1, v.arches - 1);
    const x0 = this.toScreen(left + i * span + pier / 2);
    const x1 = this.toScreen(left + (i + 1) * span - pier / 2);
    const r = (x1 - x0) / 2;
    const spring = deckTop + 34 + r - cam;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    c.save();
    c.strokeStyle = `rgba(255,214,90,${0.6 + 0.4 * pulse})`;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x0, spring + 90);
    c.lineTo(x0, spring);
    c.arc(x0 + r, spring, r, Math.PI, 0);
    c.lineTo(x1, spring + 90);
    c.stroke();
    c.restore();
    // above the arch, or, where the question would hide it there (phones held
    // sideways, with little room above the track), under the top of the arch,
    // inside it, pointing up at it
    const stage = this.ctx.stage;
    const box = this.bar?.getBoundingClientRect();
    const boxBottom = box && box.height ? stage.toStage(0, box.bottom).y : -Infinity;
    const above = spring - r - 4;
    const below = above - touchNoteHeight(stage) < boxBottom + 8;
    drawTouchNote(c, stage, x0 + r, below ? spring - r + 12 : above, 'Aceasta e o arcadă', below);
  }

  dispose() {
    if (this.controls) this.ctx.journey.releaseControl();
    this.ctx.world.minLift = 0;
    this.ctx.world.panMax = 0;
    this.ctx.world.showSpan(null);
    this.ctx.world.lookAhead(null);
    this.ctx.hud.hideCounter();
    leave(this.bar);
  }
}
