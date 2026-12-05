/**
 * @file Station mission "the toaca of Cozia" (repeat a rhythm by ear).
 *
 * In the courtyard of Cozia monastery hangs the toaca: a long wooden board
 * that is struck with a mallet to call people to the service. The monk
 * plays a short rhythm: knocks with short and long pauses between them.
 * While he plays, a row of marks shows it (marks close together for a
 * short pause, far apart for a long one), lighting up with every knock.
 * Then it is the child's turn: touching anywhere (or the space bar) knocks
 * on the toaca. The first rhythm keeps its marks on screen while the child
 * repeats it; the next ones are repeated from memory, by ear (each knock
 * still shows as a dot, so the child sees how many). A wrong rhythm is
 * simply played again, and after two tries the marks stay on screen.
 *
 * The child's knocks are judged by the shape of the rhythm, not by its
 * speed: a slower or faster rhythm with the same short and long pauses is
 * right.
 *
 * Configuration (besides id/title/text/fact):
 *   rhythms    the pauses of every rhythm, 's' short and 'l' long, e.g. 'sls'
 *              (four knocks)
 *   doneText
 */

import { drawLandscape } from '../gfx/scenes/scenery.js';
import { clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawBubu } from '../train/bubu.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/** The monk's pauses (seconds). */
const SHORT = 0.38;
const LONG = 0.9;
/** Seconds of silence after which the child's rhythm is judged. */
const SETTLE = 1.6;

/**
 * @typedef {import('./mission.js').MissionConfig & {rhythms: string[], doneText: string}} ToacaConfig
 */

export class ToacaMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {ToacaConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.index = 0;
    /** @type {'pause' | 'listen' | 'repeat' | 'right' | 'wrong' | 'done'} */
    this.step = 'pause';
    this.stepT = 0;
    this.time = 0;
    /** The monk's knocks of this rhythm: when each one falls (seconds from the start of listening). */
    this.beats = this.beatsOf(config.rhythms[0]);
    /** How many of the monk's knocks were heard so far. */
    this.heard = 0;
    /** @type {number[]} when the child knocked (seconds from the start of the turn) */
    this.taps = [];
    this.tries = 0;
    this.mistakes = 0;
    /** Seconds since the last knock (the board swings). */
    this.knock = 9;
    this.touched = false;
    this.particles = new Particles();
    this.onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      if (e.type === 'keydown') this.tap();
    };
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🔔', 0, this.config.rhythms.length);
    window.addEventListener('keydown', this.onKey);
  }

  /**
   * The times of the knocks of a rhythm.
   * @param {string} rhythm
   */
  beatsOf(rhythm) {
    const t = [0];
    for (const g of rhythm) t.push(t[t.length - 1] + (g === 'l' ? LONG : SHORT));
    return t;
  }

  /** Whether the marks are shown while the child repeats. */
  get helper() {
    return this.index === 0 || this.tries >= 2;
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    const bw = Math.min(W * 0.7, h * 1.1);
    const board = { x: left + (W - bw) / 2, y: top + h * 0.3, w: bw, h: Math.max(30, bw * 0.08) };
    const marks = { x: left + W * 0.5, y: top + h * 0.12, w: Math.min(W * 0.8, 640) };
    const s = Math.min(h * 0.12, W * (h > W ? 0.2 : 0.12));
    return { top, bottom, left, W, h, board, marks, s, right: stage.viewRight };
  }

  pointerDown() {
    this.tap();
  }

  /** @private */
  tap() {
    if (this.step !== 'repeat') return;
    this.touched = true;
    this.taps.push(this.stepT);
    this.strike(true);
  }

  /**
   * A knock on the board.
   * @private
   * @param {boolean} child
   */
  strike(child) {
    this.knock = 0;
    const b = this.layout.board;
    this.sound('tock', b.x + b.w / 2);
    if (child) this.particles.burst(b.x + b.w / 2, b.y + b.h / 2, ['#ffe082', '#ffffff'], 4, 100);
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.knock += dt;
    this.particles.update(dt);
    if (this.step === 'pause' && this.stepT > 1.2) this.toStep('listen');
    else if (this.step === 'listen') {
      while (this.heard < this.beats.length && this.stepT >= this.beats[this.heard]) {
        this.heard += 1;
        this.strike(false);
      }
      if (this.heard >= this.beats.length && this.stepT > this.beats[this.beats.length - 1] + 0.8) {
        this.taps = [];
        this.toStep('repeat');
      }
    } else if (this.step === 'repeat') {
      const last = this.taps[this.taps.length - 1];
      if (this.taps.length >= this.beats.length || (last !== undefined && this.stepT - last > SETTLE)) {
        if (this.taps.length >= this.beats.length && this.stepT - last < 0.5) return;   // let the last knock ring
        this.judge();
      }
    } else if (this.step === 'right' && this.stepT > 1.6) this.next();
    else if (this.step === 'wrong' && this.stepT > 1.6) {
      this.heard = 0;
      this.toStep('listen');
    }
  }

  /**
   * Compares the child's knocks with the rhythm, by their shape.
   * @private
   */
  judge() {
    const rhythm = this.config.rhythms[this.index];
    const gaps = this.taps.slice(1).map((t, i) => t - this.taps[i]);
    let ok = gaps.length === rhythm.length;
    if (ok) {
      const hasLong = rhythm.includes('l');
      const hasShort = rhythm.includes('s');
      const min = Math.min(...gaps);
      const max = Math.max(...gaps);
      // with both kinds, the middle between the child's own shortest and longest pause
      // tells them apart; with one kind only, all the pauses must be alike
      if (hasLong && hasShort) {
        const cut = (min + max) / 2;
        ok = max > min * 1.4 && [...rhythm].every((g, i) => (g === 'l') === (gaps[i] > cut));
      } else {
        ok = max < min * 1.6;
      }
    }
    if (ok) {
      this.toStep('right');
      this.particles.burst(this.layout.board.x + this.layout.board.w / 2, this.layout.board.y, SPARKS, 22, 260);
      this.sound('collect');
      this.ctx.hud.setCounter('🔔', this.index + 1, this.config.rhythms.length);
    } else {
      this.toStep('wrong');
      this.tries += 1;
      this.mistakes += 1;
      this.oops();
    }
  }

  /** @private */
  next() {
    this.index += 1;
    this.tries = 0;
    if (this.index < this.config.rhythms.length) {
      this.beats = this.beatsOf(this.config.rhythms[this.index]);
      this.heard = 0;
      this.taps = [];
      this.toStep('pause');
      return;
    }
    this.toStep('done');
    this.later(() => this.sound('churchBell'), 200);
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 2, 0),
      result: 'Ai bătut toaca la fel ca un călugăr!',
      delay: 0.8,
    });
  }

  /**
   * @private
   * @param {'pause' | 'listen' | 'repeat' | 'right' | 'wrong' | 'done'} step
   */
  toStep(step) {
    this.step = step;
    this.stepT = 0;
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const ui = stage.ui;
    c.save();
    c.globalAlpha = this.fade;
    // the monastery's courtyard: stone wall with arches, the autumn sky
    const wallTop = L.top + L.h * 0.45;
    drawLandscape(c, stage, 'autumn', wallTop, { flowers: false, sunX: 0.15 });
    const wall = c.createLinearGradient(0, wallTop, 0, stage.viewBottom);
    wall.addColorStop(0, '#efe4cf');
    wall.addColorStop(1, '#dccbaa');
    c.fillStyle = wall;
    c.fillRect(L.left, wallTop, L.W, stage.viewBottom - wallTop);
    // the stones of the wall
    c.fillStyle = 'rgba(120,95,60,0.13)';
    for (let y = wallTop + 34, row = 0; y < stage.viewBottom; y += 34, row++) {
      c.fillRect(L.left, y, L.W, 2);
      for (let x = L.left + (row % 2) * 45; x < L.right; x += 90) c.fillRect(x, y - 34, 2, 34);
    }
    c.fillStyle = '#b9a88a';
    for (let x = L.left + 40; x < L.right; x += 150) {
      c.beginPath();
      c.moveTo(x, L.bottom);
      c.lineTo(x, L.top + L.h * 0.7);
      c.arc(x + 45, L.top + L.h * 0.7, 45, Math.PI, 0);
      c.lineTo(x + 90, L.bottom);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#a1887f';
    c.fillRect(L.left, L.top + L.h * 0.45, L.W, 10);
    this.drawBoard(c, L);
    this.drawPeople(c, L);
    this.drawMarks(c, L, ui);
    this.particles.draw(c);
    // what happens now, said plainly
    const say = {
      pause: 'Ascultă!',
      listen: 'Ascultă!',
      repeat: 'Acum tu! Atinge ecranul',
      right: 'Exact așa!',
      wrong: 'Mai ascultă o dată',
      done: '',
    }[this.step];
    if (say) {
      c.font = `800 ${Math.round(30 * ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = this.step === 'wrong' ? '#bf360c' : '#3e2723';
      fillTextIcons(c, say, L.left + L.W / 2, L.board.y + L.board.h + L.s * 2.1 + 40 * ui);
    }
    if (!this.touched && this.step === 'repeat') drawTouchNote(c, stage, L.left + L.W / 2, L.board.y - 16, 'Bate la fel: atinge oriunde');
    c.restore();
  }

  /**
   * The toaca: a long board hanging on two chains; it swings after a knock.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawBoard(c, L) {
    const b = L.board;
    const swing = this.knock < 0.5 ? Math.sin(this.knock * 30) * 4 * (1 - this.knock / 0.5) : 0;
    c.strokeStyle = '#616161';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(b.x + b.w * 0.15, L.top + 6);
    c.lineTo(b.x + b.w * 0.15 + swing, b.y);
    c.moveTo(b.x + b.w * 0.85, L.top + 6);
    c.lineTo(b.x + b.w * 0.85 + swing, b.y);
    c.stroke();
    fillRoundRect(c, b.x + swing, b.y, b.w, b.h, b.h * 0.3, this.knock < 0.15 ? '#a1673a' : '#8d5a2b');
    c.strokeStyle = 'rgba(60,30,10,0.35)';
    c.lineWidth = 2;
    for (const k of [0.35, 0.65]) {
      c.beginPath();
      c.moveTo(b.x + swing + 10, b.y + b.h * k);
      c.lineTo(b.x + swing + b.w - 10, b.y + b.h * k);
      c.stroke();
    }
  }

  /**
   * The monk (while he plays) or Bubu (on her turn), with the mallet.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawPeople(c, L) {
    const b = L.board;
    const s = L.s;
    const monk = this.step === 'listen' || this.step === 'pause' || this.step === 'wrong';
    const hit = this.knock < 0.12;
    // the monk: black robe and tall hat
    const mx = b.x + b.w * 0.25;
    const my = b.y + b.h + s * 1.9;
    c.fillStyle = '#212121';
    c.beginPath();
    c.moveTo(mx - s * 0.5, my);
    c.lineTo(mx - s * 0.3, my - s * 1.3);
    c.lineTo(mx + s * 0.3, my - s * 1.3);
    c.lineTo(mx + s * 0.5, my);
    c.closePath();
    c.fill();
    c.fillStyle = '#f1c7a3';
    fillCircle(c, mx, my - s * 1.5, s * 0.28);
    c.fillStyle = '#5d4037';
    c.beginPath();
    c.ellipse(mx, my - s * 1.3, s * 0.24, s * 0.3, 0, 0, Math.PI);
    c.fill();
    c.fillStyle = '#212121';
    c.fillRect(mx - s * 0.25, my - s * 2.1, s * 0.5, s * 0.45);
    // Bubu on the other side
    const bx = b.x + b.w * 0.75;
    drawBubu(c, bx, b.y + b.h + s * 1.1, s * 1.5);
    // the mallet, in the hand of whoever plays
    const hx = monk ? mx + s * 0.4 : bx - s * 0.6;
    const hy = monk ? my - s * 1 : b.y + b.h + s * 0.6;
    const tx = b.x + b.w * (monk ? 0.42 : 0.58);
    const ty = b.y + b.h * (hit ? 0.5 : -1.2);
    c.strokeStyle = '#6d4c41';
    c.lineWidth = s * 0.1;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(tx, ty);
    c.stroke();
    c.fillStyle = '#4e342e';
    fillCircle(c, tx, ty, s * 0.16);
  }

  /**
   * The rhythm's marks: dots spaced like the pauses; the heard (or knocked) ones are lit.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   * @param {number} ui
   */
  drawMarks(c, L, ui) {
    const listening = this.step === 'listen' || this.step === 'pause';
    const show = listening || this.step === 'wrong' || this.step === 'right' || (this.step === 'repeat' && this.helper);
    const total = this.beats[this.beats.length - 1];
    const x0 = L.marks.x - L.marks.w / 2;
    const r = 14 * Math.min(1.4, ui);
    fillRoundRect(c, x0 - r * 2, L.marks.y - r * 2, L.marks.w + r * 4, r * 4, r * 2, 'rgba(255,255,255,0.75)');
    if (show) {
      this.beats.forEach((t, i) => {
        const lit = listening ? i < this.heard : this.step === 'right' || i < this.taps.length;
        c.fillStyle = lit ? '#ff8f00' : '#bcaaa4';
        fillCircle(c, x0 + (t / total) * L.marks.w, L.marks.y, r * (lit ? 1.15 : 1));
      });
      return;
    }
    // from memory: only the knocks made so far, one dot each, from the left
    const n = this.beats.length;
    for (let i = 0; i < this.taps.length && i < n; i++) {
      c.fillStyle = '#ff8f00';
      fillCircle(c, x0 + (i / Math.max(1, n - 1)) * L.marks.w * clamp(this.taps.length / n, 0.2, 1), L.marks.y, r);
    }
    if (!this.taps.length) {
      c.font = `700 ${Math.round(20 * ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#6d4c41';
      c.fillText('Din memorie!', L.marks.x, L.marks.y + 7 * ui);
    }
  }

  dispose() {
    super.dispose();
    window.removeEventListener('keydown', this.onKey);
  }
}
