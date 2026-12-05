/**
 * @file Station mission "aim and throw" (the seaside: the lifebuoy at Eforie,
 * the frisbee at Costinești, the ball at sunset at Mangalia).
 *
 * Bubu stands on the beach (on the lifeguard's tower, for the lifebuoy). The
 * child presses anywhere, pulls back as with a slingshot and lets go: the
 * longer the pull, the further the throw, and the direction of the pull
 * sets the angle. While pulling, a dotted arc shows the first part of the
 * flight; the wind (an arrow at the top, from the second target on) bends
 * the rest a little. The thing flies in an arc and lands: near the target it
 * is caught (the swimmer holds the lifebuoy, the dog jumps for the frisbee,
 * a child catches the ball), else it lands in the water or the sand and the
 * child throws again. Nothing is lost: the stars count the misses.
 *
 * Configuration (besides id/title/text/fact):
 *   thing      'lifebuoy' | 'frisbee' | 'ball'
 *   targets    [{x: 0..1 across the beach, depth: 0..1 (0 = far, 1 = near, for the sea),
 *              wind: −1..1}] in order
 *   sunset     optional: the evening light (Mangalia)
 *   doneText
 */

import { drawSeaside } from '../gfx/scenes/scenery.js';
import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawDog } from '../gfx/spring.js';
import { drawBeachBall, drawBeachFoam, drawBeachKid, drawBeachWaves, drawFrisbee, drawLifebuoy, drawSwimmer } from '../gfx/summer.js';
import { drawBubu } from '../train/bubu.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/** Seconds of one loop of the animation that shows how to pull (until the first throw). */
const DEMO = 2.6;
/** The longest pull that counts (in widths of the beach). */
const MAX_PULL = 0.2;
/** The shortest it is made when the press starts near the left or bottom edge (widths of the beach). */
const MIN_PULL = 0.07;
/** The share of the flight the dotted arc shows. */
const PREVIEW = 0.55;
/** How far from the target a throw still counts (in widths of the beach). */
const CATCH = 0.06;
/** How hard the wind pushes the thing in flight (shares of gravity, at wind 1). */
const WIND = 0.14;
/** Seconds between a catch and the next target. */
const NEXT = 1.6;
const SUITS = ['#e53935', '#1e88e5', '#8e24aa', '#fb8c00'];
const HAIRS = ['#3e2723', '#d9a441', '#1d1d24', '#8d4a24'];

/**
 * @typedef {object} Target
 * @property {number} x       0..1
 * @property {number} depth   0..1
 * @property {number} wind    −1..1
 *
 * @typedef {import('./mission.js').MissionConfig & {
 *   thing: 'lifebuoy' | 'frisbee' | 'ball', targets: Target[], sunset?: boolean, doneText: string
 * }} ThrowConfig
 */

export class ThrowMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {ThrowConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.index = 0;
    /** @type {'aim' | 'fly' | 'caught' | 'missed' | 'done'} */
    this.step = 'aim';
    this.stepT = 0;
    this.time = 0;
    this.misses = 0;
    /** @type {{x: number, y: number} | null} where the pull started, and where it is now */
    this.pullFrom = null;
    /** @type {{x: number, y: number}} */
    this.pullTo = { x: 0, y: 0 };
    /** The longest pull that counts for the press now (stage units; see pointerDown). */
    this.pullMax = 0;
    /** The thing in flight (in units of the beach's width, from Bubu's hand). */
    this.fly = { x: 0, y: 0, vx: 0, vy: 0, spin: 0 };
    this.touched = false;
    /** Whether a throw has left Bubu's hand yet (until then an animation shows how to pull). */
    this.thrown = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter(this.icon, 0, this.config.targets.length);
  }

  /** @private */
  get icon() {
    return { lifebuoy: '🛟', frisbee: '🐕', ball: '⛱' }[this.config.thing];
  }

  /** @returns {Target} */
  get target() {
    return this.config.targets[Math.min(this.index, this.config.targets.length - 1)];
  }

  // ------------------------------------------------------------ layout

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    const tall = h > W;
    const sea = top + h * (this.config.thing === 'lifebuoy' ? (tall ? 0.4 : 0.28) : (tall ? 0.26 : 0.24));
    const shore = top + h * (this.config.thing === 'lifebuoy' ? (tall ? 0.78 : 0.72) : (tall ? 0.42 : 0.42));
    const s = Math.min(h * 0.07, W * (tall ? 0.065 : 0.04)) * Math.min(1.4, stage.ui);
    // Bubu's hand (where the thing leaves from)
    const tower = this.config.thing === 'lifebuoy';
    const hand = { x: left + W * 0.1, y: tower ? shore - h * 0.18 : bottom - h * 0.22 };
    return { top, bottom, left, W, h, sea, shore, s, hand, tower, right: stage.viewRight };
  }

  /**
   * Where a target stands (its feet, or the water line of a swimmer) in stage units.
   * @param {Target} t
   */
  targetAt(t) {
    const L = this.layout;
    const y = this.config.thing === 'lifebuoy'
      ? L.sea + (L.shore - L.sea) * (0.25 + t.depth * 0.6)
      : L.shore + (L.bottom - L.shore) * (0.2 + t.depth * 0.6);
    return { x: L.left + L.W * t.x, y };
  }

  /** How big a target looks (further away = smaller). */
  targetSize(/** @type {Target} */ t) {
    return this.layout.s * (0.65 + t.depth * 0.45);
  }

  /**
   * Gravity, and the speed of the longest pull, in stage units. (The longest
   * pull throws well past the farthest target, even against the wind: on a
   * phone held upright the farthest ones were only just in reach, with a
   * perfect throw.)
   */
  get physics() {
    const W = this.layout.W;
    return { g: W * 1.3, vmax: Math.sqrt(W * 1.3 * W * 1.3) };
  }

  /**
   * The launch speed for the current pull (stage units/s).
   * @private
   */
  launch() {
    const L = this.layout;
    const from = /** @type {{x: number, y: number}} */ (this.pullFrom);
    let dx = from.x - this.pullTo.x;
    let dy = from.y - this.pullTo.y;
    const len = Math.hypot(dx, dy);
    const max = this.pullMax || L.W * MAX_PULL;
    if (len > max) {
      dx *= max / len;
      dy *= max / len;
    }
    const v = this.physics.vmax / max;
    return { vx: Math.max(0, dx * v), vy: Math.min(0, dy * v), power: Math.min(1, len / max) };
  }

  // ------------------------------------------------------------ input

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step !== 'aim') return;
    this.pullFrom = { x: p.x, y: p.y };
    this.pullTo = { x: p.x, y: p.y };
    // pressed near the left or bottom edge, there is little room to pull back (a mouse
    // stops at the edge of the screen): a shorter pull then throws just as far
    const stage = this.ctx.stage;
    const W = this.layout.W;
    const room = Math.min(p.x - stage.viewLeft, (stage.viewBottom - p.y) * 1.5) - 10;
    this.pullMax = clamp(room, W * MIN_PULL, W * MAX_PULL);
    this.touched = true;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (!this.pullFrom) return;
    this.pullTo = { x: p.x, y: p.y };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    if (!this.pullFrom || this.step !== 'aim') return;
    this.pullTo = { x: p.x, y: p.y };
    const { vx, vy, power } = this.launch();
    this.pullFrom = null;
    if (power < 0.08) return;   // a tap, not a throw
    const L = this.layout;
    this.fly = { x: L.hand.x, y: L.hand.y, vx, vy, spin: 0 };
    this.thrown = true;
    this.step = 'fly';
    this.stepT = 0;
    this.sound('whoosh', L.hand.x);
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.particles.update(dt);
    if (this.step === 'fly') this.flyStep(dt);
    else if (this.step === 'missed' && this.stepT > 1) this.aimAgain();
    else if (this.step === 'caught' && this.stepT > NEXT) this.nextTarget();
  }

  /**
   * @private
   * @param {number} dt
   */
  flyStep(dt) {
    const { g } = this.physics;
    const f = this.fly;
    const wind = this.target.wind * g * WIND;
    f.vx += wind * dt;
    f.vy += g * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.spin += dt * 8;
    const L = this.layout;
    const t = this.targetAt(this.target);
    // it comes down to the target's level (or flies off the side)
    const catchY = t.y - this.targetSize(this.target) * (this.config.thing === 'lifebuoy' ? 0.4 : 2.6);
    if (f.vy > 0 && f.y >= catchY) {
      if (Math.abs(f.x - t.x) < L.W * CATCH + this.targetSize(this.target)) this.caught(t);
      else this.missed();
    } else if (f.x > L.right + 100 || f.y > L.bottom) {
      this.missed();
    }
  }

  /**
   * @private
   * @param {{x: number, y: number}} t
   */
  caught(t) {
    this.step = 'caught';
    this.stepT = 0;
    this.particles.burst(t.x, t.y - this.layout.s, SPARKS, 18, 240);
    this.sound('collect', t.x);
    this.ctx.world.train.react('joy');
    this.ctx.hud.setCounter(this.icon, this.index + 1, this.config.targets.length);
  }

  /** @private */
  missed() {
    this.step = 'missed';
    this.stepT = 0;
    this.misses += 1;
    const f = this.fly;
    if (this.config.thing === 'lifebuoy') this.particles.burst(f.x, f.y, ['#ffffff', '#b3e5fc'], 14, 200);
    this.sound(this.config.thing === 'lifebuoy' ? 'snowPlop' : 'thud', f.x);
  }

  /** @private */
  aimAgain() {
    this.step = 'aim';
    this.stepT = 0;
  }

  /** @private */
  nextTarget() {
    this.index += 1;
    if (this.index < this.config.targets.length) {
      this.step = 'aim';
      this.stepT = 0;
      return;
    }
    this.step = 'done';
    const what = { lifebuoy: 'Toți înotătorii sunt în siguranță!', frisbee: 'Câinele a prins toate frisbee-urile!', ball: 'Toți copiii au prins mingea!' }[this.config.thing];
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.misses, 5, 2),
      result: what,
      delay: 0.3,
    });
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    drawSeaside(c, stage, L.sea, L.shore, this.config.sunset ? 1 : 0);
    drawBeachWaves(c, L, L.sea, L.shore, this.time);
    drawBeachFoam(c, L, L.shore, this.time);
    this.drawThrower(c, L);
    this.drawTarget(c, L);
    if (this.step === 'aim' && this.pullFrom) this.drawAim(c, L);
    if (this.step === 'fly' || this.step === 'missed') this.drawThing(c, this.fly.x, this.fly.y, this.fly.spin, this.step === 'missed' ? Math.max(0, 1 - this.stepT) : 1);
    if (this.index > 0 && this.step !== 'done') this.drawWind(c, L);
    this.particles.draw(c);
    if (!this.thrown && this.step === 'aim' && !this.pullFrom) this.drawDemo(c, L);
    if (!this.touched) {
      const t = this.targetAt(this.target);
      drawTouchNote(c, stage, (L.hand.x + t.x) / 2, L.hand.y - L.s * 2, 'Trage înapoi, apoi dă drumul');
    }
    c.restore();
  }

  /**
   * How far the animation that shows how to throw has pulled back (0..1);
   * Bubu's thing is pulled back with it. 0 once the child has thrown.
   * @private
   */
  demoPull() {
    if (this.thrown || this.step !== 'aim') return 0;
    const u = (this.time % DEMO) / DEMO;
    if (u >= 0.6) return 0;
    const pull = clamp((u - 0.15) / 0.45, 0, 1);
    return pull * pull * (3 - 2 * pull);
  }

  /**
   * How to throw, shown until the first throw: a finger presses in the
   * open beach, pulls back (away from the target, down and to the left)
   * while a line follows it, and lets go; the dotted arc of the throw
   * then shoots towards the target.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawDemo(c, L) {
    const u = (this.time % DEMO) / DEMO;
    // in the open, below Bubu's hand and well to her right (away from the target, and
    // the pull back ends before reaching her), never past the bottom of the screen
    const r = Math.max(16, L.s * 0.5);
    const dy = Math.min(L.W * 0.08, (L.bottom - L.hand.y) * 0.45);
    const from = { x: L.hand.x + L.W * 0.13 + L.s * 2.5, y: Math.min(L.hand.y + (L.bottom - L.hand.y) * 0.3, L.bottom - dy - r * 1.8) };
    const back = { x: from.x - L.W * 0.13, y: from.y + dy };
    // 0–0.15 press, 0.15–0.6 pull, 0.6–0.85 let go and the arc, then a pause
    const ease = this.demoPull();
    const at = { x: from.x + (back.x - from.x) * ease, y: from.y + (back.y - from.y) * ease };
    const alpha = c.globalAlpha;
    if (u < 0.6) {
      // the line of the pull, and the finger
      c.strokeStyle = 'rgba(255,255,255,0.8)';
      c.lineWidth = 5;
      c.setLineDash([10, 8]);
      c.beginPath();
      c.moveTo(from.x, from.y);
      c.lineTo(at.x, at.y);
      c.stroke();
      c.setLineDash([]);
      const press = clamp(u / 0.15, 0, 1);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      fillCircle(c, at.x, at.y, r * (1.6 - 0.6 * press));
      c.fillStyle = '#ffcf3f';
      fillCircle(c, at.x, at.y, r * 0.55);
    } else if (u < 0.85) {
      // let go: a ring where the finger was, and the arc towards the sea
      const k = (u - 0.6) / 0.25;
      c.globalAlpha = alpha * (1 - k);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(back.x, back.y, r * (1 + k * 1.5), 0, TAU);
      c.stroke();
      const t = this.targetAt(this.target);
      const n = 12;
      c.fillStyle = 'rgba(255,255,255,0.95)';
      for (let i = 1; i <= Math.round(n * Math.min(1, k * 1.6)); i++) {
        const v = i / n;
        const x = L.hand.x + (t.x - L.hand.x) * v * 0.7;
        const y = L.hand.y + (t.y - L.hand.y) * v * 0.7 - Math.sin(v * Math.PI * 0.7) * L.h * 0.25;
        fillCircle(c, x, y, Math.max(3, L.s * 0.12));
      }
      c.globalAlpha = alpha;
    }
  }

  /**
   * Bubu (on the lifeguard's tower for the lifebuoy), with the thing in her hand while aiming.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawThrower(c, L) {
    if (L.tower) {
      c.strokeStyle = '#8d6e63';
      c.lineWidth = L.s * 0.25;
      c.beginPath();
      c.moveTo(L.hand.x - L.s * 1.4, L.shore + L.h * 0.2);
      c.lineTo(L.hand.x - L.s * 0.8, L.hand.y + L.s * 1.1);
      c.moveTo(L.hand.x + L.s * 1.4, L.shore + L.h * 0.2);
      c.lineTo(L.hand.x + L.s * 0.8, L.hand.y + L.s * 1.1);
      c.stroke();
      fillRoundRect(c, L.hand.x - L.s * 1.3, L.hand.y + L.s * 0.9, L.s * 2.6, L.s * 0.4, L.s * 0.1, '#a1887f');
      c.fillStyle = '#e53935';
      c.beginPath();
      c.moveTo(L.hand.x - L.s * 1.5, L.hand.y - L.s * 1.6);
      c.lineTo(L.hand.x, L.hand.y - L.s * 2.4);
      c.lineTo(L.hand.x + L.s * 1.5, L.hand.y - L.s * 1.6);
      c.closePath();
      c.fill();
    }
    drawBubu(c, L.hand.x, L.hand.y + L.s * 0.2, L.s * 2);
    if (this.step === 'aim' || this.step === 'caught') {
      const pull = this.pullFrom ? this.launch() : { vx: 0, vy: 0, power: this.demoPull() };
      const back = pull.power * L.s * 0.8;
      if (this.step === 'aim') this.drawThing(c, L.hand.x + L.s * 0.9 - back, L.hand.y - L.s * 0.4 + back * 0.5, 0, 1);
    }
  }

  /**
   * The thing being thrown.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} y
   * @param {number} spin
   * @param {number} alpha
   */
  drawThing(c, x, y, spin, alpha) {
    const s = this.layout.s;
    c.save();
    c.globalAlpha *= alpha;
    if (this.config.thing === 'lifebuoy') drawLifebuoy(c, x, y, s * 0.8, spin);
    else if (this.config.thing === 'frisbee') drawFrisbee(c, x, y, s * 0.7);
    else drawBeachBall(c, x, y, s * 0.6, spin);
    c.restore();
  }

  /**
   * The target: a swimmer waving, the dog waiting, a child with raised arms.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawTarget(c, L) {
    if (this.step === 'done') return;
    const t = this.target;
    const q = this.targetAt(t);
    const s = this.targetSize(t);
    const caught = this.step === 'caught';
    // the goal ring: where to aim
    if (!caught) {
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 3;
      c.setLineDash([10, 8]);
      c.beginPath();
      c.ellipse(q.x, q.y, L.W * CATCH + s, (L.W * CATCH + s) * 0.3, 0, 0, TAU);
      c.stroke();
      c.setLineDash([]);
    }
    if (this.config.thing === 'lifebuoy') {
      drawSwimmer(c, q.x, q.y, s, this.time, { saved: caught, cap: SUITS[this.index % SUITS.length] });
      if (caught) drawLifebuoy(c, q.x, q.y, s * 1.1, 0);
      if (!caught) {
        c.font = `800 ${Math.round(22 * this.ctx.stage.ui)}px "Baloo 2", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.fillStyle = '#ffffff';
        fillTextIcons(c, 'Ajutor!', q.x, q.y - s * 2.3);
      }
    } else if (this.config.thing === 'frisbee') {
      const jump = caught ? Math.max(0, Math.sin(Math.min(1, this.stepT * 2) * Math.PI)) * s * 2 : 0;
      drawDog(c, q.x, q.y - jump, s / 30, this.time, { running: caught });
      if (caught) drawFrisbee(c, q.x - s * 1.1, q.y - jump - s * 1.3, s * 0.6);
    } else {
      drawBeachKid(c, q.x, q.y, s, SUITS[this.index % SUITS.length], HAIRS[this.index % HAIRS.length], this.time, !caught || this.stepT < 0.6);
      if (caught) drawBeachBall(c, q.x, q.y - s * 3.6, s * 0.6, 0);
    }
  }

  /**
   * The dotted arc of the first part of the flight, while pulling.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawAim(c, L) {
    const { vx, vy, power } = this.launch();
    if (power < 0.08) return;
    const { g } = this.physics;
    const wind = this.target.wind * g * WIND;
    // the time of the whole flight down to the hand's level, then the share shown
    const total = (-2 * vy) / g + 0.3;
    const n = 14;
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * total * PREVIEW;
      const x = L.hand.x + vx * t + 0.5 * wind * t * t;
      const y = L.hand.y + vy * t + 0.5 * g * t * t;
      fillCircle(c, x, y, Math.max(3, L.s * 0.12) * (1 - i / (n * 1.6)));
    }
    // the pull itself: a line from where the finger started
    const from = /** @type {{x: number, y: number}} */ (this.pullFrom);
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(this.pullTo.x, this.pullTo.y);
    c.stroke();
  }

  /**
   * The wind arrow at the top of the beach.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawWind(c, L) {
    const w = this.target.wind;
    if (!w) return;
    const x = L.left + L.W * 0.5;
    const y = L.top + L.h * 0.1;
    const len = L.W * 0.05 + Math.abs(w) * L.W * 0.08;
    const dir = Math.sign(w);
    const ui = this.ctx.stage.ui;
    c.font = `800 ${Math.round(22 * ui)}px "Baloo 2", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    fillTextIcons(c, 'Vânt', x, y - 16 * ui);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - (dir * len) / 2, y);
    c.lineTo(x + (dir * len) / 2, y);
    c.moveTo(x + (dir * len) / 2, y);
    c.lineTo(x + (dir * len) / 2 - dir * 16, y - 12);
    c.moveTo(x + (dir * len) / 2, y);
    c.lineTo(x + (dir * len) / 2 - dir * 16, y + 12);
    c.stroke();
  }
}
