/**
 * @file Station mission "the lighthouse of Constanța".
 *
 * Evening falls over the harbour. Bubu is up in the lighthouse, and ships
 * come in from the open sea one by one. Each ship shows, in a bubble, the
 * light signal it asks for: short flashes (dots) and long flashes (lines).
 * The child answers with the lighthouse's lamp: a short press anywhere (or
 * the space bar) makes a short flash, a long press a long one. While the
 * finger is down, a mark under the bubble grows from a dot into a line, so
 * the difference is seen, not guessed. Every right flash lights its sign in
 * the bubble; a wrong one shakes the bubble and the ship asks again from
 * the start (a gentle mistake). When the signal is complete, the ship
 * blows its horn and sails into the harbour.
 *
 * Configuration (besides id/title/text/fact):
 *   signals    one per ship, written with '.' and '-', e.g. ['.-', '-..', '.-.-']
 *   doneText
 */

import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawLighthouse } from '../gfx/summer.js';
import { drawBubu } from '../train/bubu.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** A press longer than this (seconds) is a long flash. */
const LONG = 0.35;
/** Seconds a ship takes to come in, and to sail away into the harbour. */
const ARRIVE = 1.8;
const LEAVE = 2.2;
const HULLS = ['#c62828', '#1565c0', '#2e7d32', '#6a1b9a'];

/**
 * @typedef {import('./mission.js').MissionConfig & {signals: string[], doneText: string}} LighthouseConfig
 */

export class LighthouseMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {LighthouseConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.index = 0;
    /** @type {'arrive' | 'ask' | 'leave' | 'done'} */
    this.step = 'arrive';
    this.stepT = 0;
    this.time = 0;
    /** How many signs of the current signal were answered right. */
    this.got = 0;
    /** Seconds the lamp has been held (−1: not held). */
    this.held = -1;
    /** Seconds since the last flash ended (for its afterglow), and the bubble's shake. */
    this.glow = 9;
    this.shake = 0;
    this.mistakes = 0;
    this.touched = false;
    this.particles = new Particles();
    this.onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      if (e.type === 'keydown') this.press();
      else this.release();
    };
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('⚓', 0, this.config.signals.length);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  /** The signal the current ship asks for. */
  get signal() {
    return this.config.signals[Math.min(this.index, this.config.signals.length - 1)];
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
    const sea = top + h * (tall ? 0.5 : 0.45);
    const lh = Math.min(h * 0.62, W * (tall ? 0.7 : 0.4));
    const house = { x: left + W * (tall ? 0.2 : 0.16), y: bottom - h * 0.06, h: lh };
    const ship = { x: left + W * (tall ? 0.66 : 0.68), y: sea + (bottom - sea) * 0.55, s: Math.min(W * (tall ? 0.17 : 0.12), h * 0.14) };
    return { top, bottom, left, W, h, sea, house, ship, tall, right: stage.viewRight };
  }

  /** Where the lamp is. */
  lampAt() {
    const H = this.layout.house;
    return { x: H.x, y: H.y - H.h * 0.86 };
  }

  pointerDown() {
    this.press();
  }

  pointerUp() {
    this.release();
  }

  /** @private */
  press() {
    if (this.step !== 'ask' || this.held >= 0) return;
    this.held = 0;
    this.touched = true;
  }

  /** @private */
  release() {
    if (this.held < 0) return;
    const sign = this.held >= LONG ? '-' : '.';
    this.held = -1;
    this.glow = 0;
    if (this.step !== 'ask') return;
    if (sign === this.signal[this.got]) {
      this.got += 1;
      this.sound('ding');
      if (this.got === this.signal.length) this.answered();
    } else {
      this.got = 0;
      this.mistakes += 1;
      this.shake = 0.5;
      this.sound('oops');
    }
  }

  /** @private */
  answered() {
    this.step = 'leave';
    this.stepT = 0;
    const L = this.layout;
    this.particles.burst(L.ship.x, L.ship.y - L.ship.s, SPARKS, 18, 240);
    this.later(() => this.sound('refereeWhistle', L.ship.x), 250);
    this.ctx.hud.setCounter('⚓', this.index + 1, this.config.signals.length);
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.glow += dt;
    this.shake = Math.max(0, this.shake - dt);
    if (this.held >= 0) this.held += dt;
    this.particles.update(dt);
    if (this.step === 'arrive' && this.stepT >= ARRIVE) {
      this.step = 'ask';
      this.stepT = 0;
      this.got = 0;
    } else if (this.step === 'leave' && this.stepT >= LEAVE) {
      this.index += 1;
      this.stepT = 0;
      if (this.index < this.config.signals.length) {
        this.step = 'arrive';
        return;
      }
      this.step = 'done';
      this.showEnding({
        doneText: this.config.doneText,
        fact: this.config.fact ?? '',
        stars: starsForMistakes(this.mistakes, 4, 1),
        result: 'Toate navele au intrat în port!',
        delay: 0.2,
      });
    }
  }

  /** How much the lamp shines now (0..1). */
  get light() {
    return this.held >= 0 ? 1 : clamp(1 - this.glow / 0.25, 0, 1);
  }

  /** Where the ship is now (it comes from the right, it leaves to the left, into the harbour). */
  shipAt() {
    const L = this.layout;
    const far = L.right + L.ship.s * 3;
    if (this.step === 'arrive') {
      const u = clamp(this.stepT / ARRIVE, 0, 1);
      return { x: far + (L.ship.x - far) * (1 - (1 - u) * (1 - u)), y: L.ship.y };
    }
    if (this.step === 'leave') {
      const u = clamp(this.stepT / LEAVE, 0, 1);
      return { x: L.ship.x - u * u * (L.ship.x - L.house.x - L.ship.s * 2), y: L.ship.y - u * (L.ship.y - L.sea) * 0.5, scale: 1 - u * 0.5 };
    }
    return { x: L.ship.x, y: L.ship.y };
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    c.save();
    c.globalAlpha = this.fade;
    // the evening sky, the dark sea, the harbour's lights far away
    const g = c.createLinearGradient(0, stage.viewTop, 0, L.sea);
    g.addColorStop(0, '#1a237e');
    g.addColorStop(1, '#f57c00');
    c.fillStyle = g;
    c.fillRect(L.left, stage.viewTop, L.W, L.sea - stage.viewTop);
    c.fillStyle = '#0d3b66';
    c.fillRect(L.left, L.sea, L.W, stage.viewBottom - L.sea);
    c.fillStyle = 'rgba(255,224,130,0.8)';
    for (let i = 0; i < 12; i++) fillCircle(c, L.left + L.W * (0.3 + i * 0.05), L.sea - 3, 2.5);
    c.strokeStyle = 'rgba(255,255,255,0.15)';
    c.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = L.sea + (stage.viewBottom - L.sea) * ((i + 0.5) / 10);
      const x = L.left + ((this.time * 20 + i * 173) % L.W);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 50, y);
      c.stroke();
    }
    // the rocks and the lighthouse, Bubu on its gallery
    const H = L.house;
    c.fillStyle = '#455a64';
    c.beginPath();
    c.ellipse(H.x, H.y + 10, H.h * 0.35, H.h * 0.08, 0, Math.PI, TAU);
    c.fill();
    this.drawBeam(c, L);
    drawLighthouse(c, H.x, H.y, H.h, this.light);
    drawBubu(c, H.x + H.h * 0.22, H.y - H.h * 0.82, H.h * 0.17);
    if (this.step !== 'done') this.drawShip(c, L);
    if (this.step === 'ask') this.drawBubble(c, L);
    this.particles.draw(c);
    if (!this.touched && this.step === 'ask') {
      const lamp = this.lampAt();
      drawTouchNote(c, stage, lamp.x + H.h * 0.15, lamp.y - H.h * 0.12, 'Apasă scurt sau ține apăsat');
    }
    c.restore();
  }

  /**
   * The beam of light towards the ship, while the lamp shines.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawBeam(c, L) {
    const a = this.light;
    if (a <= 0) return;
    const lamp = this.lampAt();
    const s = this.shipAt();
    c.save();
    c.globalAlpha *= a * 0.55;
    c.fillStyle = '#fff59d';
    c.beginPath();
    c.moveTo(lamp.x, lamp.y - 6);
    c.lineTo(s.x, s.y - L.ship.s * 1.8);
    c.lineTo(s.x, s.y + L.ship.s * 0.2);
    c.lineTo(lamp.x, lamp.y + 6);
    c.closePath();
    c.fill();
    c.restore();
  }

  /**
   * A small cargo ship.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawShip(c, L) {
    const p = this.shipAt();
    const s = L.ship.s * (p.scale ?? 1);
    const bob = Math.sin(this.time * 2) * s * 0.04;
    const x = p.x;
    const y = p.y + bob;
    const flip = this.step === 'leave' ? -1 : 1;
    c.save();
    c.translate(x, y);
    c.scale(flip, 1);
    c.fillStyle = HULLS[this.index % HULLS.length];
    c.beginPath();
    c.moveTo(-s * 1.4, -s * 0.5);
    c.lineTo(s * 1.6, -s * 0.5);
    c.lineTo(s * 1.2, 0);
    c.lineTo(-s * 1.2, 0);
    c.closePath();
    c.fill();
    c.fillStyle = '#eceff1';
    c.fillRect(-s * 1.2, -s * 1.1, s * 0.8, s * 0.6);
    c.fillStyle = '#ffd54f';
    for (let i = 0; i < 3; i++) c.fillRect(-s * 1.1 + i * s * 0.25, -s * 0.95, s * 0.14, s * 0.14);
    const boxes = ['#ff7043', '#42a5f5', '#66bb6a', '#ffca28'];
    for (let i = 0; i < 4; i++) {
      c.fillStyle = boxes[(i + this.index) % 4];
      c.fillRect(-s * 0.3 + i * s * 0.42, -s * 0.85, s * 0.38, s * 0.35);
    }
    c.fillStyle = '#37474f';
    c.fillRect(-s * 0.95, -s * 1.5, s * 0.14, s * 0.4);
    c.restore();
  }

  /**
   * The signal the ship asks for, in a bubble above it: lit signs are answered.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawBubble(c, L) {
    const p = this.shipAt();
    const sig = this.signal;
    const unit = Math.max(26, L.ship.s * 0.42) * Math.min(1.3, this.ctx.stage.ui);
    const w = sig.length * unit * 1.6 + unit;
    const h = unit * 1.7;
    const shake = this.shake > 0 ? Math.sin(this.shake * 50) * 8 : 0;
    const x = clamp(p.x - w / 2, L.left + 10, L.right - w - 10) + shake;
    const y = p.y - L.ship.s * 1.7 - h - unit;
    fillRoundRect(c, x, y, w, h, h * 0.35, 'rgba(255,255,255,0.95)');
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.beginPath();
    c.moveTo(p.x - unit * 0.4, y + h - 1);
    c.lineTo(p.x, y + h + unit * 0.5);
    c.lineTo(p.x + unit * 0.4, y + h - 1);
    c.fill();
    for (let i = 0; i < sig.length; i++) {
      const cx = x + unit * 0.5 + unit * 1.6 * i + unit * 0.8;
      const cy = y + h / 2;
      const on = i < this.got;
      const next = i === this.got;
      const color = on ? '#ffb300' : next ? '#263238' : '#90a4ae';
      if (sig[i] === '.') {
        c.fillStyle = color;
        fillCircle(c, cx, cy, unit * 0.28);
      } else {
        fillRoundRect(c, cx - unit * 0.7, cy - unit * 0.2, unit * 1.4, unit * 0.4, unit * 0.2, color);
      }
      if (on) {
        c.fillStyle = 'rgba(255,214,0,0.35)';
        fillCircle(c, cx, cy, unit * 0.6);
      }
    }
    // the press being made: a dot that grows into a line
    if (this.held >= 0) {
      const u = clamp(this.held / LONG, 0, 1);
      const len = unit * 0.56 + u * unit * 0.84;
      const long = this.held >= LONG;
      const cx = x + w / 2;
      const cy = y - unit * 0.9;
      fillRoundRect(c, cx - len / 2 - 6, cy - unit * 0.3, len + 12, unit * 0.6, unit * 0.3, 'rgba(0,0,0,0.35)');
      fillRoundRect(c, cx - len / 2, cy - unit * 0.24, len, unit * 0.48, unit * 0.24, long ? '#ffb300' : '#fff59d');
    }
  }

  dispose() {
    super.dispose();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
  }
}
