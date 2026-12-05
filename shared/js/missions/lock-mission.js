/**
 * @file Station mission "the lock at Agigea".
 *
 * The Danube–Black Sea canal reaches the sea through a lock: a chamber of
 * water between two gates, filled or emptied so the boats climb or come
 * down between two levels. Seen from the side: the low canal on the left,
 * the chamber in the middle, the high canal on the right. A boat waits in
 * the chamber. Holding the big valve button (or the space bar) lets the
 * water in (or out, for a boat going down); the water level moves, and a
 * little more after letting go, as water does. A green band on the chamber
 * wall shows the level of the canal the boat goes to: the water must stop
 * in it. Stopped too low, the child simply fills more; too high, the water
 * spills over (a gentle mistake) and drains back below the band. When the
 * level is right, the gate opens and the boat sails out with a toot.
 *
 * Configuration (besides id/title/text/fact):
 *   boats      in order: 'up' | 'down'
 *   doneText
 */

import { drawLandscape } from '../gfx/scenes/scenery.js';
import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/** The water levels (0 = the bottom of the chamber, 1 = its top). */
const LOW = 0.25;
const HIGH = 0.75;
/** Half the height of the green band. */
const BAND = 0.06;
/** How fast the water moves while the valve is open (levels per second), and how fast it calms. */
const FLOW = 0.19;
const CALM = 4;
/** Seconds for the boat to sail in, and out through the open gate. */
const SAIL = 2;
const HULLS = ['#c62828', '#1565c0', '#2e7d32'];

/**
 * @typedef {import('./mission.js').MissionConfig & {boats: Array<'up' | 'down'>, doneText: string}} LockConfig
 */

export class LockMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {LockConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.index = 0;
    /** @type {'in' | 'fill' | 'spill' | 'out' | 'done'} */
    this.step = 'in';
    this.stepT = 0;
    this.time = 0;
    this.level = this.dir === 'up' ? LOW : HIGH;
    /** The speed of the water now (levels per second, signed). */
    this.flow = 0;
    this.holding = false;
    this.mistakes = 0;
    this.touched = false;
    this.particles = new Particles();
    this.onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      this.holding = e.type === 'keydown' && this.step === 'fill';
      if (this.holding) this.touched = true;
    };
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('⚓', 0, this.config.boats.length);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  /** Where the current boat goes. */
  get dir() {
    return this.config.boats[Math.min(this.index, this.config.boats.length - 1)];
  }

  /** The level the boat must reach. */
  get goal() {
    return this.dir === 'up' ? HIGH : LOW;
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    const tall = h > W;
    const ui = this.ctx.stage.ui;
    const btnR = 62 * ui;
    // the chamber
    const ch = { x0: left + W * (tall ? 0.18 : 0.3), x1: left + W * (tall ? 0.82 : 0.7), top: top + h * (tall ? 0.18 : 0.12), bottom: bottom - h * (tall ? 0.38 : 0.22) };
    const btn = tall
      ? { x: left + W * 0.5, y: bottom - h * 0.19, r: btnR }
      : { x: stage.viewRight - Math.max(btnR + 20, W * 0.09), y: bottom - btnR - 52 * ui, r: btnR };
    return { top, bottom, left, W, h, ch, btn, ui, right: stage.viewRight };
  }

  /** The y of a water level. */
  levelY(/** @type {number} */ v) {
    const ch = this.layout.ch;
    return ch.bottom - (ch.bottom - ch.top) * v;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step !== 'fill') return;
    const b = this.layout.btn;
    if (Math.hypot(p.x - b.x, p.y - b.y) > b.r * 1.3) return;
    this.holding = true;
    this.touched = true;
  }

  pointerUp() {
    this.holding = false;
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.particles.update(dt);
    const sign = this.dir === 'up' ? 1 : -1;
    // the water speeds up while the valve is open and calms when it is shut
    const want = this.holding ? FLOW * sign : 0;
    this.flow += (want - this.flow) * Math.min(1, dt * CALM);
    if (this.step === 'spill') {
      // the extra water goes back, just short of the band
      const back = this.goal - sign * (BAND + 0.04);
      this.level += (back - this.level) * Math.min(1, dt * 3);
      this.flow = 0;
      if (this.stepT > 1.2) this.toStep('fill');
    } else {
      this.level = clamp(this.level + this.flow * dt, 0.05, 0.98);
    }
    if (this.step === 'in' && this.stepT >= SAIL) this.toStep('fill');
    else if (this.step === 'fill') this.checkLevel(sign);
    else if (this.step === 'out' && this.stepT >= SAIL) this.nextBoat();
  }

  /**
   * @private
   * @param {number} sign
   */
  checkLevel(sign) {
    const past = (this.level - this.goal) * sign;
    if (past > BAND) {
      this.toStep('spill');
      this.holding = false;
      this.mistakes += 1;
      const L = this.layout;
      const x = sign > 0 ? L.ch.x1 : L.ch.x0;
      this.particles.burst(x, this.levelY(this.level), ['#ffffff', '#81d4fa', '#4fc3f7'], 18, 220);
      this.sound('snowPlop', x);
      return;
    }
    if (!this.holding && Math.abs(this.flow) < 0.01 && Math.abs(past) <= BAND) {
      this.toStep('out');
      const L = this.layout;
      this.particles.burst((L.ch.x0 + L.ch.x1) / 2, this.levelY(this.level) - 60, SPARKS, 16, 220);
      this.sound('collect');
      this.later(() => this.sound('refereeWhistle'), 300);
      this.ctx.hud.setCounter('⚓', this.index + 1, this.config.boats.length);
    }
  }

  /**
   * @private
   * @param {'in' | 'fill' | 'spill' | 'out' | 'done'} step
   */
  toStep(step) {
    this.step = step;
    this.stepT = 0;
  }

  /** @private */
  nextBoat() {
    this.index += 1;
    if (this.index < this.config.boats.length) {
      this.level = this.dir === 'up' ? LOW : HIGH;
      this.flow = 0;
      this.toStep('in');
      return;
    }
    this.toStep('done');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 3, 0),
      result: 'Toate bărcile au trecut prin ecluză!',
      delay: 0.2,
    });
  }

  // ------------------------------------------------------------ drawing

  /** Where the boat is (x of its middle; it floats on the water it is in). */
  boatAt() {
    const L = this.layout;
    const mid = (L.ch.x0 + L.ch.x1) / 2;
    const up = this.dir === 'up';
    const enter = up ? L.left - 120 : L.right + 120;
    const leave = up ? L.right + 160 : L.left - 160;
    if (this.step === 'in') {
      const u = clamp(this.stepT / SAIL, 0, 1);
      const e = 1 - (1 - u) * (1 - u);
      return { x: enter + (mid - enter) * e, level: up ? LOW : HIGH };
    }
    if (this.step === 'out') {
      const u = clamp(this.stepT / SAIL, 0, 1);
      return { x: mid + (leave - mid) * u * u, level: this.goal };
    }
    return { x: mid, level: this.level };
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const ch = L.ch;
    c.save();
    c.globalAlpha = this.fade;
    // the sky and the stone banks
    drawLandscape(c, stage, 'summer', ch.top - 18, { flowers: false });
    const stone = '#9e9e9e';
    const lowY = this.levelY(LOW);
    const highY = this.levelY(HIGH);
    const ground = ch.bottom + 30;
    // the far stone walls of the canal and the chamber, in blocks
    c.fillStyle = '#bdb3a0';
    c.fillRect(L.left, ch.top - 2, L.W, ground - ch.top);
    c.fillStyle = 'rgba(70,55,40,0.12)';
    c.fillRect(ch.x0, ch.top - 2, ch.x1 - ch.x0, ground - ch.top);
    c.fillStyle = 'rgba(90,75,55,0.22)';
    for (let y = ch.top + 26, row = 0; y < ground; y += 28, row++) {
      c.fillRect(L.left, y, L.W, 2);
      for (let x = L.left + (row % 2) * 40; x < L.right; x += 80) c.fillRect(x, y - 26, 2, 26);
    }
    // the low canal (left), the high canal (right), the chamber
    c.fillStyle = '#4fa3d9';
    c.fillRect(L.left, lowY, ch.x0 - L.left, ground - lowY);
    c.fillRect(ch.x1, highY, L.right - ch.x1, ground - highY);
    const quay = c.createLinearGradient(0, ground, 0, stage.viewBottom);
    quay.addColorStop(0, '#a8a8a8');
    quay.addColorStop(1, '#8a8a8a');
    c.fillStyle = quay;
    c.fillRect(L.left, ground, L.W, stage.viewBottom - ground);
    c.fillStyle = stone;
    c.fillRect(ch.x1, highY + (ground - highY) * 0.6, L.right - ch.x1, ground);
    c.fillStyle = '#7cb342';
    c.fillRect(L.left, ch.top - 18, ch.x0 - L.left - 14, 18);
    c.fillRect(ch.x1 + 14, ch.top - 18, L.right - ch.x1 - 14, 18);
    // the chamber's water
    const wy = this.levelY(this.level);
    c.fillStyle = '#4fa3d9';
    c.fillRect(ch.x0, wy, ch.x1 - ch.x0, ground - wy);
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 3;
    c.beginPath();
    for (let x = ch.x0; x <= ch.x1; x += 12) {
      const y = wy + Math.sin(x * 0.05 + this.time * 3) * (2 + Math.abs(this.flow) * 30);
      if (x === ch.x0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    // the walls and the gates
    c.fillStyle = '#757575';
    c.fillRect(ch.x0 - 14, ch.top - 20, 14, ground - ch.top + 20);
    c.fillRect(ch.x1, ch.top - 20, 14, ground - ch.top + 20);
    this.drawGate(c, ch.x0 - 14, ch.top - 20, ground, this.step === 'out' && this.dir === 'down');
    this.drawGate(c, ch.x1, ch.top - 20, ground, this.step === 'out' && this.dir === 'up');
    // the green band of the goal, on both walls of the chamber
    if (this.step === 'fill' || this.step === 'spill') {
      const gy = this.levelY(this.goal);
      const bh = (ch.bottom - ch.top) * BAND;
      c.fillStyle = 'rgba(102,187,106,0.55)';
      c.fillRect(ch.x0, gy - bh, ch.x1 - ch.x0, bh * 2);
      c.strokeStyle = '#2e7d32';
      c.lineWidth = 4;
      c.setLineDash([14, 10]);
      c.beginPath();
      c.moveTo(ch.x0, gy);
      c.lineTo(ch.x1, gy);
      c.stroke();
      c.setLineDash([]);
    }
    this.drawBoat(c, L);
    this.drawButton(c, L);
    this.particles.draw(c);
    if (!this.touched && this.step === 'fill') drawTouchNote(c, stage, L.btn.x, L.btn.y - L.btn.r - 10, this.dir === 'up' ? 'Ține apăsat ca să umpli' : 'Ține apăsat ca să golești');
    c.restore();
  }

  /**
   * A gate: shut (a dark plank across the wall) or lifted (open).
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x
   * @param {number} top
   * @param {number} ground
   * @param {boolean} open
   */
  drawGate(c, x, top, ground, open) {
    const lift = open ? clamp(this.stepT * 2, 0, 1) * (ground - top) * 0.9 : 0;
    fillRoundRect(c, x - 4, top - lift, 22, ground - top, 4, '#5d4037');
    c.fillStyle = '#3e2723';
    for (let y = top - lift + 30; y < ground - lift; y += 40) c.fillRect(x - 4, y, 22, 4);
  }

  /**
   * The boat, floating on its water.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawBoat(c, L) {
    if (this.step === 'done') return;
    const b = this.boatAt();
    const s = (L.ch.x1 - L.ch.x0) * 0.16;
    const y = this.levelY(b.level) + s * 0.25 + Math.sin(this.time * 2) * 2;
    const flip = this.dir === 'up' ? 1 : -1;
    c.save();
    c.translate(b.x, y);
    c.scale(flip, 1);
    c.fillStyle = HULLS[this.index % HULLS.length];
    c.beginPath();
    c.moveTo(-s * 2, -s * 0.6);
    c.lineTo(s * 2.2, -s * 0.6);
    c.lineTo(s * 1.6, 0);
    c.lineTo(-s * 1.8, 0);
    c.closePath();
    c.fill();
    fillRoundRect(c, -s * 1.5, -s * 1.4, s * 1.4, s * 0.8, s * 0.12, '#eceff1');
    c.fillStyle = '#4fc3f7';
    c.fillRect(-s * 1.3, -s * 1.2, s * 0.35, s * 0.3);
    c.fillRect(-s * 0.8, -s * 1.2, s * 0.35, s * 0.3);
    c.fillStyle = '#ffca28';
    c.fillRect(s * 0.2, -s * 1.1, s * 1.4, s * 0.5);
    c.fillStyle = '#37474f';
    c.fillRect(-s * 1.1, -s * 2, s * 0.18, s * 0.6);
    c.restore();
  }

  /**
   * The valve button: a round wheel that turns while held.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawButton(c, L) {
    const b = L.btn;
    const ready = this.step === 'fill';
    c.save();
    c.globalAlpha *= ready ? 1 : 0.45;
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.arc(b.x, b.y + 5, b.r, 0, TAU);
    c.fill();
    c.fillStyle = this.holding ? '#ffb300' : '#ffd54f';
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, TAU);
    c.fill();
    // the wheel's spokes
    const turn = this.time * (this.holding ? 4 : 0.3);
    c.strokeStyle = '#6d4c41';
    c.lineWidth = b.r * 0.12;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(b.x, b.y, b.r * 0.62, 0, TAU);
    for (let i = 0; i < 4; i++) {
      const a = turn + (i * Math.PI) / 2;
      c.moveTo(b.x, b.y);
      c.lineTo(b.x + Math.cos(a) * b.r * 0.62, b.y + Math.sin(a) * b.r * 0.62);
    }
    c.stroke();
    c.font = `800 ${Math.round(22 * L.ui)}px "Baloo 2", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = '#263238';
    fillTextIcons(c, this.dir === 'up' ? 'Umple' : 'Golește', b.x, b.y + b.r + 28 * L.ui);
    c.restore();
  }

  dispose() {
    super.dispose();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
  }
}
