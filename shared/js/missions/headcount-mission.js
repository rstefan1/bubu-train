/**
 * @file Station mission "everyone on board?": the children get off for a
 * snowball fight by the snowmen of a forest station, and before the train
 * leaves, the conductor must know that all of them are back.
 *
 *   1. The children hop out of their windows, one after the other, and run
 *      to play in the snow by the snowmen; the camera moves in on them.
 *      Each one plays in its own way, changing every few seconds: throwing
 *      snowballs at a friend, running about, rolling a snowball that grows,
 *      waving at the train, jumping for joy, looking around.
 *   2. "Toți în tren!": they run back and hop up to their windows, all but
 *      one, who runs to hide behind a snowman (its hat peeks out).
 *   3. The child counts the faces at the windows and chooses the number.
 *      The list has one more name: someone is missing!
 *   4. One of the snowmen hides the missing child; the child touches the
 *      snowmen until it is found (a wrong one only wobbles; after a wrong
 *      one, a mitten peeks out from behind the right one). The little one
 *      laughs ("Aici sunt!"), runs to the train and hops up to its window.
 *
 * The snowmen and the children belong to the train's place (they are
 * placed in the train's coordinates), so they stay where they are while the
 * camera pans and moves in: on the players while they play and while the
 * hidden child is looked for, on the coaches while the children are counted.
 *
 * Configuration (besides id/title/text):
 *   children   [{look, seat}] — the children on the list (their look in CHILD_LOOKS), and their window seats
 *   hiding     index of the child who hides
 *   snowmen    how many snowmen stand in the snow
 *   hideIn     index of the snowman the child hides behind
 *   fact       shown at the end
 */

import { approach } from '../core/math.js';
import { CHILD_LOOKS, drawChild } from '../gfx/children.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle } from '../gfx/shapes.js';
import { Walker } from '../gfx/walker.js';
import { TRACK_Y } from '../world/track.js';
import { el } from '../ui/dom.js';
import { leave } from '../ui/panel.js';
import { Mission, starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/**
 * @typedef {{look: number, seat: number}} ListedChild
 * @typedef {import('./mission.js').MissionConfig & {
 *   children: ListedChild[], hiding: number, snowmen: number, hideIn: number, fact: string,
 * }} HeadcountConfig
 * @typedef {{index: number, walker: Walker, aboard: boolean, playing: boolean}} Kid
 */

/** In the train's coordinates (x: 0 is the front of the locomotive, the coaches are behind it;
 *  y: 0 is the rail): the ground where the children play, in front of the coaches… */
const GROUND = 112;
/** …the stretch of it with the snowmen, and the rows the children play on. */
const PLAY_LEFT = -560;
const PLAY_RIGHT = -110;
const ROWS = [96, 132];
/** The height the camera keeps in view around them (train y): from above the snowmen's
 *  hats (and the children's jumps) down to below the feet of the front row. */
const PLAY_TOP = -80;
const PLAY_BOTTOM = 175;
/** Size of the snowmen (1 = 226 stage units tall). */
const SNOWMAN = 0.74;
/** Size of the head of a child playing in the snow (stage units). */
const KID = 24;
/** The feet of a child at its window (it hops from there), below the window's middle. */
const AT_WINDOW = KID * 2.2 - 10;
/** Seconds between two children getting off (or on), and the seconds they play before the call. */
const ONE_BY_ONE = 0.22;
const PLAY = 4;
/** What the children do while they play (each one goes through them in its own order). */
const GAMES = /** @type {const} */ (['throw', 'run', 'roll', 'wave', 'jump', 'look']);
/** Seconds a child keeps at one game before the next. */
const GAME_SECONDS = 3.6;
/** The camera never moves in more than this on the players. */
const MAX_CLOSE = 2.2;
/** Screens held sideways (laptops, phones turned): there the close-up on the players
 *  looks this much higher (stage units), so that Bubu at her window is in sight above
 *  them too. */
const SIDEWAYS = window.matchMedia?.('(orientation: landscape)');
const SIDEWAYS_UP = 55;
/** Phones held sideways, whose HUD takes more of the short screen: higher still. */
const SHORT = window.matchMedia?.('(orientation: landscape) and (max-height: 520px)');
const SHORT_UP = 85;
/** Phones held upright: the close-up looks this much higher, so that the players, small
 *  on the narrow screen, stand lower, nearer the middle of the tall screen. */
const UPRIGHT = window.matchMedia?.('(orientation: portrait)');
const UPRIGHT_UP = 120;
const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

export class HeadcountMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {HeadcountConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {'out' | 'play' | 'call' | 'board' | 'count' | 'find' | 'found' | 'done'} */
    this.step = 'out';
    this.mistakes = 0;
    this.time = 0;
    this.stepT = 0;
    /** @type {Kid[]} every child on the list */
    this.kids = [];
    /** A snowman wobbling after a wrong touch: its index and when. */
    this.wobble = { index: -1, t: -9 };
    this.peek = false;
    /** @type {HTMLButtonElement | null} */
    this.button = null;
    /** @type {HTMLElement | null} */
    this.bar = null;
    /** What the camera shows (x in the train's coordinates, y on the stage); it slides to each new view. */
    this.view = /** @type {{left: number, right: number, top: number, bottom: number} | null} */ (null);
    /** Seconds since everybody has reached their place after the call. */
    this.settleT = 0;
  }

  start() {
    super.start();
    // everybody out, one after the other, to play in the snow
    this.kids = this.config.children.map((c, i) => {
      const w = this.seatPoint(c.seat);
      const walker = new Walker(w.x, w.y);
      const spot = this.spot(i);
      walker.wait(i * ONE_BY_ONE).hop(w.x + 30, GROUND).run(spot.x, spot.y);
      return { index: i, walker, aboard: true, playing: false };
    });
  }

  /**
   * Where the child sitting at a window hops from (train coordinates).
   * @private
   * @param {number} seat
   */
  seatPoint(seat) {
    const w = this.ctx.world.train.passengerWindows[seat];
    return { x: w?.x ?? -400, y: (w?.y ?? -120) + AT_WINDOW };
  }

  /**
   * Where a child plays (train coordinates).
   * @private
   * @param {number} i  index in the list
   */
  spot(i) {
    const n = this.config.children.length;
    return { x: PLAY_LEFT + 20 + ((PLAY_RIGHT - PLAY_LEFT - 40) * i) / Math.max(1, n - 1), y: ROWS[i % 2] };
  }

  /** Train x of a snowman. */
  snowmanX(/** @type {number} */ i) {
    return PLAY_LEFT + 70 + ((PLAY_RIGHT - PLAY_LEFT - 140) * i) / Math.max(1, this.config.snowmen - 1);
  }

  /**
   * A point of the train's coordinates on the stage.
   * @private
   * @param {number} x
   * @param {number} y
   */
  at(x, y) {
    return this.ctx.world.trainToStage({ x, y });
  }

  /** @private The bell: everybody back on the train (the one who hides runs behind a snowman). */
  call() {
    if (this.step !== 'call') return;
    leave(this.button);
    this.button = null;
    this.step = 'board';
    this.stepT = 0;
    this.sound('ding');
    let k = 0;
    for (const kid of this.kids) {
      const w = kid.walker;
      w.moves = [];
      kid.playing = false;
      if (kid.index === this.config.hiding) {
        // behind the snowman, a little to its right: only the hat and a shoulder show
        w.run(this.snowmanX(this.config.hideIn) + 28, GROUND - 8);
        continue;
      }
      const win = this.seatPoint(this.config.children[kid.index].seat);
      w.wait(k++ * ONE_BY_ONE).run(win.x + 30, GROUND).hop(win.x, win.y);
    }
  }

  /** @private Asks how many children are at the windows. */
  ask() {
    this.step = 'count';
    const n = this.config.children.length - 1;
    const answers = [n - 1, n, n + 1].sort(() => Math.random() - 0.5);
    const buttons = answers.map(a => {
      const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'signal-btn', type: 'button' }, [String(a)]));
      b.addEventListener('click', () => this.answer(a, b));
      return b;
    });
    this.bar = el('div', { class: 'signal-controls arches-controls', role: 'group', 'aria-label': 'Câți copii sunt la geamuri?' }, [
      el('span', { class: 'arches-question' }, ['Câți copii sunt la geamuri?']),
      ...buttons,
    ]);
    document.body.append(this.bar);
  }

  /**
   * @private
   * @param {number} a
   * @param {HTMLButtonElement} button
   */
  answer(a, button) {
    if (this.step !== 'count') return;
    const n = this.config.children.length - 1;
    if (a !== n) {
      this.mistakes += 1;
      this.oops();
      button.disabled = true;
      this.ctx.hud.announce('Mai numără o dată', 'Numără copiii de la geamurile vagoanelor, unul câte unul.', 'Misiune', 3);
      return;
    }
    leave(this.bar);
    this.bar = null;
    this.sound('ding');
    this.step = 'find';
    this.ctx.hud.announce('Lipsește un copil!', `Sunt ${n} copii la geamuri, dar pe listă sunt ${n + 1}. Unde s-a ascuns? Atinge oamenii de zăpadă!`, 'Misiune', 4.5);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step !== 'find') return;
    // the touch in the train's coordinates
    const o = this.at(0, 0);
    const tx = p.x - o.x;
    const ty = p.y - o.y;
    for (let i = 0; i < this.config.snowmen; i++) {
      const x = this.snowmanX(i);
      if (Math.abs(tx - x) > 70 || ty < GROUND - 200 || ty > GROUND + 30) continue;
      if (i !== this.config.hideIn) {
        this.mistakes += 1;
        this.oops();
        this.wobble = { index: i, t: this.time };
        this.peek = true;
        return;
      }
      this.step = 'found';
      this.stepT = 0;
      this.sound('hop', p.x);
      // out from behind the snowman, a little jump of joy, then back to the train
      const kid = this.kids[this.config.hiding];
      const win = this.seatPoint(this.config.children[kid.index].seat);
      kid.walker.hop(x + 60, GROUND, 40).wait(0.9).run(win.x + 30, GROUND).hop(win.x, win.y);
      return;
    }
  }

  /**
   * The camera: on the children playing (and on the snowmen while the hidden
   * child is looked for), moved in as far as fits; on the coaches' windows
   * while the children climb back in and are counted (on a phone held
   * upright the view slides back so the last coach is not beyond the left
   * edge). It slides from one view to the other.
   * @private
   * @param {number} dt
   */
  frameView(dt) {
    const world = this.ctx.world;
    const stage = this.ctx.stage;
    const rail = TRACK_Y - world.cameraY;
    const windows = world.train.passengerWindows;
    /** @type {{left: number, right: number, top: number, bottom: number}} */
    let want;
    if ((this.step === 'board' || this.step === 'count') && windows.length) {
      const xs = windows.map(w => w.x);
      const top = rail + Math.min(...windows.map(w => w.y));
      want = { left: Math.min(...xs) - 70, right: Math.max(...xs) + 70, top: top - 170, bottom: rail + (this.step === 'board' ? GROUND + 40 : 20) };
      world.showSpan({ left: want.left, right: want.right });
      world.revealDown(null);
    } else {
      // the players, as big as the screen allows (never too close): all of them in
      // the frame, from the snowmen's hats to the feet of the front row, also on a
      // phone held sideways, where the screen is short
      const k = Math.min(
        MAX_CLOSE,
        (stage.viewRight - stage.viewLeft) / (PLAY_RIGHT - PLAY_LEFT + 30),
        (stage.viewBottom - stage.viewTop) / (PLAY_BOTTOM - PLAY_TOP),
      );
      const cx = (PLAY_LEFT + PLAY_RIGHT) / 2;
      const down = -(SHORT?.matches ? SHORT_UP : SIDEWAYS?.matches ? SIDEWAYS_UP : UPRIGHT?.matches ? UPRIGHT_UP : 0);
      const cy = rail + (PLAY_TOP + PLAY_BOTTOM) / 2 + down;
      const hw = (stage.viewRight - stage.viewLeft) / k / 2;
      const hh = (stage.viewBottom - stage.viewTop) / k / 2;
      want = { left: cx - hw, right: cx + hw, top: cy - hh, bottom: cy + hh };
      world.showSpan({ left: PLAY_LEFT - 40, right: PLAY_RIGHT + 40 });
      // the close-up cannot go past the bottom edge of the world drawn on screen, so on
      // short screens (phones held sideways, laptops) it would stop too high, cutting
      // off the front row: the world rises until the players can sit in its middle
      world.revealDown(TRACK_Y + Math.max(PLAY_BOTTOM + 10, (PLAY_TOP + PLAY_BOTTOM) / 2 + down + hh), true);
    }
    const v = this.view ?? { ...want };
    for (const key of /** @type {const} */ (['left', 'right', 'top', 'bottom'])) v[key] = approach(v[key], want[key], 2.5, dt);
    this.view = v;
    const o = this.at(0, 0);
    world.zoomOn({ left: o.x + v.left, right: o.x + v.right, top: v.top, bottom: v.bottom });
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.stepT += dt;
    this.frameView(dt);
    const train = this.ctx.world.train;
    for (const kid of this.kids) {
      const w = kid.walker;
      const wasBusy = w.busy;
      // a child leaves its window as it hops off
      if (kid.aboard && w.move?.kind === 'hop' && this.step === 'out') {
        kid.aboard = false;
        const seat = this.config.children[kid.index].seat;
        train.passengers = train.passengers.filter(p => p.seat !== seat);
      }
      const was = w.move;
      w.update(dt);
      // a hop out of a window ends in the snow, with a crunch; running children crunch along
      if (was?.kind === 'hop' && w.move !== was && w.y > 0) this.sound('snowStep', this.at(w.x, w.y).x);
      else if (w.move?.kind === 'run' && Math.random() < dt * 3) this.sound('snowStep', this.at(w.x, w.y).x);
      if (!wasBusy || w.busy) continue;
      if (this.step === 'out') {
        kid.playing = true;
      } else if (!kid.aboard && (this.step === 'board' || this.step === 'found') && kid.index !== this.config.hiding) {
        // back at the window: the journey draws the child there from now on
        kid.aboard = true;
        train.addPassenger('', this.config.children[kid.index].seat);
        this.sound('hop');
      } else if (this.step === 'found' && kid.index === this.config.hiding) {
        kid.aboard = true;
        train.addPassenger('', this.config.children[kid.index].seat);
        this.sound('collect');
        this.step = 'done';
        this.stepT = 0;
        this.doneTitle = 'Toți sunt în tren!';
      }
    }
    // the snowballs hit with a soft crunch now and then
    if ((this.step === 'play' || this.step === 'call') && Math.random() < dt * 1.5) this.sound('crunch');
    if (this.step === 'out' && this.kids.every(k => k.playing)) {
      this.step = 'play';
      this.stepT = 0;
    } else if (this.step === 'play' && this.stepT > PLAY) {
      this.step = 'call';
      this.button = /** @type {HTMLButtonElement} */ (el('button', { class: 'brake-btn is-stopped is-urgent', type: 'button' }, ['🔔 Toți în tren!']));
      this.button.addEventListener('click', () => this.call());
      document.body.append(this.button);
    } else if (this.step === 'board') {
      // a moment after the last one is in (and the one who hides is behind the snowman), the question
      const settled = this.kids.every(k => k.aboard || !k.walker.busy);
      this.settleT = settled ? (this.settleT ?? 0) + dt : 0;
      if (this.settleT > 0.8) this.ask();
    } else if (this.step === 'done' && this.stepT > 2.5 && this.phase !== 'finished') {
      this.complete(starsForMistakes(this.mistakes, 1, 0), this.mistakes === 0
        ? 'Perfect! Ai numărat bine și ai găsit copilul ascuns.'
        : 'Bravo! Nimeni nu rămâne în urmă: toți copiii sunt în tren.');
    }
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const s = this.ctx.stage;
    const hider = this.kids[this.config.hiding];
    const hidden = hider && (this.step === 'count' || this.step === 'find' || (this.step === 'board' && !hider.walker.busy));
    // the hidden child, behind its snowman: its hat peeks out
    if (hidden) {
      const p = this.at(hider.walker.x, hider.walker.y);
      const bob = this.step === 'find' ? Math.abs(Math.sin(this.time * 2.5)) * 5 : 0;
      drawChild(c, p.x, p.y - KID * 2.2 - bob, KID, CHILD_LOOKS[this.config.children[hider.index].look], { full: true, face: -1 });
    }
    // the snowmen
    for (let i = 0; i < this.config.snowmen; i++) {
      const p = this.at(this.snowmanX(i), GROUND);
      const since = this.time - this.wobble.t;
      const tilt = this.wobble.index === i && since < 0.6 ? Math.sin(since * 30) * 0.12 * (1 - since / 0.6) : 0;
      if (i === this.config.hideIn && this.peek && this.step === 'find') {
        // a mitten peeks out from behind
        c.font = `34px ${EMOJI_FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        fillTextIcons(c, '🧤', p.x + 44 + Math.sin(this.time * 4) * 4, p.y - 60);
      }
      drawSnowman(c, p.x, p.y, tilt, SNOWMAN);
      if (this.step === 'find') {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 6 + i);
        c.strokeStyle = `rgba(255,214,90,${0.35 + 0.45 * pulse})`;
        c.lineWidth = 4;
        c.beginPath();
        c.ellipse(p.x, p.y - 84, 56 + pulse * 4, 96 + pulse * 4, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
    // the children in the snow: getting off, playing, getting back on
    for (const kid of this.kids) {
      if (kid.aboard || (kid === hider && hidden)) continue;
      const w = kid.walker;
      const p = this.at(w.x, w.y);
      const play = kid.playing && (this.step === 'play' || this.step === 'call');
      const cheer = kid === hider && this.step === 'found';
      const g = play ? playPose(kid.index, this.time) : { dx: 0, lift: w.lift, wave: cheer ? 1 : 0, face: w.face };
      const x = p.x + g.dx;
      if (g.roll) {
        // the snowball being rolled, on the ground in front of the child
        c.fillStyle = '#ffffff';
        fillCircle(c, x + g.face * (KID + g.roll), p.y - g.roll, g.roll);
        c.fillStyle = 'rgba(150,170,200,0.35)';
        fillCircle(c, x + g.face * (KID + g.roll) + g.roll * 0.3, p.y - g.roll * 0.7, g.roll * 0.55);
      }
      drawChild(c, x, p.y - KID * 2.2 - g.lift, KID, CHILD_LOOKS[this.config.children[kid.index].look], { full: true, wave: g.wave, face: g.face });
      if (g.ball) {
        // a snowball flying to a friend
        c.fillStyle = '#ffffff';
        fillCircle(c, x + g.face * g.ball.u * 110, p.y - 56 - Math.sin(g.ball.u * Math.PI) * 50, 8);
      }
    }
    // the hidden child laughs: big words, like in a comic
    if (this.step === 'found' && this.stepT < 2.4) {
      const p = this.at(this.snowmanX(this.config.hideIn) + 60, GROUND);
      drawTouchNote(c, s, p.x, p.y - KID * 4.2, 'Aici sunt! Hi-hi!', false, { fill: '#ffffff', size: 1.3 });
    }
    if (this.step === 'find' && this.mistakes === 0) {
      const p = this.at(this.snowmanX(0), GROUND);
      drawTouchNote(c, s, p.x, p.y - 190, 'Cine se ascunde?');
    }
  }

  dispose() {
    this.ctx.world.showSpan(null);
    this.ctx.world.zoomOn(null);
    this.ctx.world.revealDown(null);
    leave(this.button);
    leave(this.bar);
  }
}

/**
 * A snowman with a hat, coal eyes and a carrot nose.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} groundY
 * @param {number} tilt
 * @param {number} size  1 = 226 stage units tall
 */
function drawSnowman(c, x, groundY, tilt, size) {
  c.save();
  c.translate(x, groundY);
  c.rotate(tilt);
  c.scale(size, size);
  c.fillStyle = 'rgba(80,100,140,0.18)';
  c.beginPath();
  c.ellipse(0, 0, 60, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f7faff';
  fillCircle(c, 0, -46, 50);
  fillCircle(c, 0, -118, 36);
  fillCircle(c, 0, -170, 26);
  c.fillStyle = 'rgba(150,175,210,0.35)';
  fillCircle(c, 14, -40, 34);
  // eyes, buttons and the carrot
  c.fillStyle = '#1d1d24';
  fillCircle(c, -9, -176, 4);
  fillCircle(c, 9, -176, 4);
  fillCircle(c, 0, -122, 4.5);
  fillCircle(c, 0, -104, 4.5);
  c.fillStyle = '#ff8f1f';
  c.beginPath();
  c.moveTo(0, -168);
  c.lineTo(26, -164);
  c.lineTo(0, -160);
  c.closePath();
  c.fill();
  // the hat
  c.fillStyle = '#2b2f38';
  c.fillRect(-28, -196, 56, 8);
  c.fillRect(-18, -226, 36, 32);
  c.fillStyle = '#c62828';
  c.fillRect(-18, -202, 36, 6);
  c.restore();
}

/**
 * How a child playing in the snow moves now: each child goes through the
 * games in its own order and at its own moment, so they never all do the
 * same thing at once.
 * @param {number} index  the child
 * @param {number} time   seconds
 * @returns {{dx: number, lift: number, wave: number, face: number, ball?: {u: number}, roll?: number}}
 *   dx: a step aside from its place; lift: off the ground; wave: the arm raised (0..1);
 *   face: 1 right, −1 left; ball: a snowball thrown (u: how far it has flown, 0..1);
 *   roll: the radius of the snowball it rolls
 */
function playPose(index, time) {
  const t = time + index * 1.37;
  const round = Math.floor(t / GAME_SECONDS);
  const lt = t - round * GAME_SECONDS;
  const game = GAMES[(round + index * 2) % GAMES.length];
  const side = index % 2 ? -1 : 1;
  switch (game) {
    case 'throw': {
      // the arm goes up, then the snowball flies to a friend
      const k = (lt * 0.8) % 1;
      return { dx: 0, lift: 0, wave: k < 0.5 ? k * 2 : 0, face: side, ...(k >= 0.5 ? { ball: { u: (k - 0.5) * 2 } } : {}) };
    }
    case 'run': {
      const a = lt * 1.7;
      return { dx: Math.sin(a) * 42 * side, lift: Math.abs(Math.sin(lt * 9)) * 6, wave: 0, face: Math.cos(a) * side >= 0 ? 1 : -1 };
    }
    case 'roll':
      // pushing a snowball that grows as it rolls
      return { dx: side * (lt * 10 - 18), lift: Math.abs(Math.sin(lt * 5)) * 2, wave: 0, face: side, roll: Math.min(20, 6 + lt * 4.5) };
    case 'wave':
      return { dx: 0, lift: 0, wave: 0.55 + 0.45 * Math.sin(lt * 9), face: -side };
    case 'jump': {
      const h = Math.abs(Math.sin(lt * 3.6));
      return { dx: 0, lift: h * 26, wave: h, face: side };
    }
    default:
      // looking around: one way, then the other
      return { dx: 0, lift: 0, wave: 0, face: Math.sin(lt * 1.8 + index) >= 0 ? 1 : -1 };
  }
}
