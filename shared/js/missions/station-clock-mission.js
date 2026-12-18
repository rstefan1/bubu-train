/**
 * @file Station mission "the station clock" (Sibiu, before the harvest
 * train leaves).
 *
 * First the letter that starts the journey (what the fair at the end of
 * the line needs), then the big clock of the station. The waybill lists
 * the times of the journey, one at a time ("Plecarea din Sibiu — 8:30"):
 * the child turns the minute hand around the clock with a finger (the hour
 * hand follows, as on a real clock: a whole turn of the minute hand moves it
 * on by an hour) and presses "Gata!". The hand settles on the nearest five
 * minutes. A wrong time is a gentle mistake ("Mai uită-te o dată").
 *
 * Configuration (besides id/title/text/fact):
 *   letter     {from, lines, needs: [{icon, label}], sign} (optional: the story before the clock)
 *   start      the time on the clock at first, in minutes after midnight
 *   times      [{label, minutes}] to set, in order
 *   doneText
 */

import { TAU, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawBubu } from '../train/bubu.js';
import { el, layoutRect } from '../ui/dom.js';
import { fillTextIcons } from '../ui/icons.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/**
 * @typedef {{label: string, minutes: number}} ClockTime
 * @typedef {import('./mission.js').MissionConfig & {
 *   letter?: {from: string, lines: string[], needs: Array<{icon: string, label: string}>, sign: string},
 *   start: number, times: ClockTime[], doneText: string}} StationClockConfig
 */

/** "8:30" from minutes after midnight. */
const clockText = (/** @type {number} */ m) => `${Math.floor(m / 60) % 24}:${String(Math.round(m) % 60).padStart(2, '0')}`;

export class StationClockMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {StationClockConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** The time the hands show, in minutes after midnight (not rounded while turning). */
    this.minutes = config.start;
    this.index = 0;
    this.mistakes = 0;
    this.time = 0;
    /** The angle of the finger around the clock last frame (null: not turning). @type {number | null} */
    this.grab = null;
    /** Seconds since the last check (and whether it was right), for the bubble. */
    this.checkT = 9;
    this.checkRight = false;
    this.turned = false;
    this.done = false;
    /** 'letter' while the story is read, then 'clock'. */
    this.step = config.letter ? 'letter' : 'clock';
    /** @type {HTMLElement | null} the "Gata!" button (the clock stays above it) */
    this.okButton = null;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    if (this.config.letter) this.showLetter();
    else this.startClock();
  }

  /** @private The letter that starts the journey. */
  showLetter() {
    const l = /** @type {NonNullable<StationClockConfig['letter']>} */ (this.config.letter);
    const go = el('button', { class: 'big-btn', type: 'button' }, ['Îi ajutăm! ▶']);
    go.addEventListener('click', () => this.startClock());
    this.setPanel(el('div', { class: 'panel panel--wide letter-panel' }, [
      el('p', { class: 'panel-kicker' }, ['Misiune']),
      el('h2', { class: 'panel-title' }, [this.config.title]),
      el('div', { class: 'letter' }, [
        el('p', { class: 'letter-from' }, [`✉️ ${l.from}`]),
        ...l.lines.map(line => el('p', { class: 'letter-line' }, [line])),
        el('ul', { class: 'letter-needs' }, l.needs.map(n => el('li', {}, [el('span', { 'aria-hidden': 'true' }, [n.icon]), ` ${n.label}`]))),
        el('p', { class: 'letter-sign' }, [l.sign]),
      ]),
      go,
    ]), false);
  }

  /** @private The clock, and the button that checks the time. */
  startClock() {
    this.step = 'clock';
    const ok = el('button', { class: 'big-btn', type: 'button' }, ['Gata! ✔']);
    ok.addEventListener('click', () => this.check());
    this.okButton = ok;
    this.setPanel(ok);
    this.ctx.hud.instruct('Ceasul gării', this.config.text);
    this.ctx.hud.setCounter('🚂', 0, this.config.times.length);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const panel = (this.okButton && layoutRect(this.okButton)) ?? { height: 0, top: 0 };
    // above the "Gata!" button (never squeezed to nothing, e.g. while a briefing is read)
    const bottom = Math.max(top + 260, Math.min(stage.viewBottom - 20, panel.height ? stage.toStage(0, panel.top).y - 16 : Infinity));
    const left = stage.viewLeft + 20;
    const right = stage.viewRight - 20;
    const W = right - left;
    const h = bottom - top;
    const wide = W > h * 1.3;
    // wide: the waybill on the left, the clock on the right; tall: the waybill above
    const r = Math.max(60, wide ? Math.min(h * 0.44, W * 0.27) : Math.min(W * 0.42, (h - 150 * stage.ui) * 0.42));
    const clock = wide ? { x: left + W * 0.64, y: top + h / 2 } : { x: left + W / 2, y: bottom - r - 16 };
    const sheet = wide
      ? { x: left + W * 0.05, y: top + h / 2 - 90 * stage.ui, w: W * 0.3, h: 180 * stage.ui }
      : { x: left + W * 0.08, y: top + 8, w: W * 0.84, h: Math.min(140 * stage.ui, clock.y - r - top - 24) };
    return { top, bottom, left, right, W, h, r, clock, sheet };
  }

  /** The angle of a point around the clock's centre (0 = twelve o'clock, clockwise). */
  angleOf(/** @type {{x: number, y: number}} */ p) {
    const c = this.layout.clock;
    return Math.atan2(p.x - c.x, -(p.y - c.y));
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step !== 'clock' || this.done) return;
    const L = this.layout;
    if (Math.hypot(p.x - L.clock.x, p.y - L.clock.y) > L.r * 1.3) return;
    this.grab = this.angleOf(p);
    this.turned = true;
    this.sound('click', p.x);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.grab === null) return;
    const a = this.angleOf(p);
    // the change since the last move, the short way round (a turn past twelve goes on smoothly)
    let d = a - this.grab;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    this.grab = a;
    const before = Math.floor(this.minutes / 5);
    this.minutes = clamp(this.minutes + (d / TAU) * 60, 0, 24 * 60 - 1);
    if (Math.floor(this.minutes / 5) !== before) this.sound('tock', this.layout.clock.x);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    if (this.grab === null) return;
    this.grab = null;
    // the hand settles on the nearest five minutes
    this.minutes = Math.round(this.minutes / 5) * 5;
  }

  /** @private "Gata!": is it the time of the waybill? */
  check() {
    if (this.step !== 'clock' || this.done || this.grab !== null) return;
    const want = this.config.times[this.index];
    this.checkT = 0;
    if (Math.round(this.minutes) % (12 * 60) === want.minutes % (12 * 60)) {
      this.checkRight = true;
      this.index += 1;
      const L = this.layout;
      this.particles.burst(L.clock.x, L.clock.y - L.r * 0.5, SPARKS, 18, 240);
      this.sound('ding', L.clock.x);
      this.ctx.hud.setCounter('🚂', this.index, this.config.times.length);
      if (this.index === this.config.times.length) this.finish();
    } else {
      this.checkRight = false;
      this.mistakes += 1;
      this.oops();
    }
  }

  /** @private */
  finish() {
    this.done = true;
    this.ctx.world.train.react('joy');
    this.later(() => this.ctx.audio?.play('whistle', 0.5), 700);
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 2, 0),
      result: this.mistakes ? 'Ai potrivit toate orele de pe foaia de parcurs!' : 'Toate orele, din prima!',
      delay: 1.4,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.checkT += dt;
    this.particles.update(dt);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    if (this.step === 'letter') return;
    const stage = this.ctx.stage;
    const L = this.layout;
    const ui = stage.ui;
    const vw = stage.viewRight - stage.viewLeft;
    c.save();
    c.globalAlpha = this.fade;
    this.drawStation(c, L, vw);
    this.drawSheet(c, L);
    this.drawClock(c, L);
    drawBubu(c, L.clock.x + L.r * 0.95, L.clock.y + L.r * 0.75, Math.max(60 * ui, L.r * 0.42));
    this.particles.draw(c);
    if (this.checkT < 1.8) {
      c.globalAlpha = this.fade * clamp((1.8 - this.checkT) * 2, 0, 1);
      c.font = `800 ${Math.round(24 * ui)}px "Baloo 2", system-ui, sans-serif`;
      const text = this.checkRight ? 'Exact!' : 'Mai uită-te o dată';
      const w = c.measureText(text).width + 30 * ui;
      fillRoundRect(c, L.clock.x - w / 2, L.clock.y - L.r - 54 * ui, w, 40 * ui, 20 * ui, '#ffffff');
      c.textAlign = 'center';
      c.fillStyle = this.checkRight ? '#2e7d32' : '#c62828';
      fillTextIcons(c, text, L.clock.x, L.clock.y - L.r - 26 * ui);
      c.globalAlpha = this.fade;
    }
    if (!this.turned) drawTouchNote(c, stage, L.clock.x + L.r * 0.7, L.clock.y - L.r * 0.7, 'Rotește acul cel mare');
    c.restore();
  }

  /**
   * The hall of the station: a warm plaster wall with tall arched windows
   * (the autumn sky and trees behind them), a stone plinth and a tiled floor.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   * @param {number} vw
   */
  drawStation(c, L, vw) {
    const stage = this.ctx.stage;
    const floor = stage.viewTop + (stage.viewBottom - stage.viewTop) * 0.82;
    const wall = c.createLinearGradient(0, stage.viewTop, 0, floor);
    wall.addColorStop(0, '#f6d9a8');
    wall.addColorStop(1, '#eab676');
    c.fillStyle = wall;
    c.fillRect(stage.viewLeft, stage.viewTop, vw, floor - stage.viewTop);
    // the arched windows, with the autumn outside
    const ww = 150;
    const wh = Math.min(380, (floor - stage.viewTop) * 0.6);
    const wy = floor - wh - 70;
    for (let x = stage.viewLeft + 60; x < stage.viewRight; x += ww * 2) {
      c.save();
      c.beginPath();
      c.moveTo(x, wy + wh);
      c.lineTo(x, wy + ww / 2);
      c.arc(x + ww / 2, wy + ww / 2, ww / 2, Math.PI, TAU);
      c.lineTo(x + ww, wy + wh);
      c.closePath();
      c.fillStyle = '#8b5a2b';
      c.fill();
      c.clip();
      const sky = c.createLinearGradient(0, wy, 0, wy + wh);
      sky.addColorStop(0, '#9fd3f2');
      sky.addColorStop(1, '#fde7c2');
      c.fillStyle = sky;
      c.fillRect(x + 8, wy + 8, ww - 16, wh - 8);
      for (let k = 0; k < 3; k++) {
        c.fillStyle = ['#e67e22', '#d35400', '#f1c40f'][(k + Math.round(x)) % 3];
        fillCircle(c, x + 30 + k * 45, wy + wh - 40 - (k % 2) * 25, 34);
      }
      c.restore();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x + ww / 2, wy + 10);
      c.lineTo(x + ww / 2, wy + wh);
      c.moveTo(x + 8, wy + wh * 0.55);
      c.lineTo(x + ww - 8, wy + wh * 0.55);
      c.stroke();
    }
    // the plinth and the floor of red and cream tiles
    c.fillStyle = '#b58b5a';
    c.fillRect(stage.viewLeft, floor - 30, vw, 30);
    for (let x = stage.viewLeft, i = 0; x < stage.viewRight; x += 60, i++) {
      for (let y = floor, j = 0; y < stage.viewBottom; y += 40, j++) {
        c.fillStyle = (i + j) % 2 ? '#c0503a' : '#f3e2c7';
        c.fillRect(x, y, 60, 40);
      }
    }
  }

  /**
   * The waybill: the times still to set, the current one in bold.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawSheet(c, L) {
    const S = L.sheet;
    // the writing grows with the sheet
    const ui = Math.max(this.ctx.stage.ui, Math.min(S.w / 300, S.h / 150));
    if (S.h < 50) return;
    fillRoundRect(c, S.x + 6, S.y + 8, S.w, S.h, 14 * ui, 'rgba(0,0,0,0.18)');
    fillRoundRect(c, S.x, S.y, S.w, S.h, 14 * ui, '#fffdf6');
    c.textAlign = 'left';
    c.fillStyle = '#8d6e63';
    c.font = `800 ${Math.round(16 * ui)}px "Baloo 2", system-ui, sans-serif`;
    fillTextIcons(c, 'FOAIA DE PARCURS', S.x + 18 * ui, S.y + 28 * ui);
    const t = this.config.times[Math.min(this.index, this.config.times.length - 1)];
    c.fillStyle = '#1e3a6e';
    c.font = `700 ${Math.round(20 * ui)}px "Baloo 2", system-ui, sans-serif`;
    fillTextIcons(c, t.label, S.x + 18 * ui, S.y + S.h * 0.5 + 4 * ui);
    c.font = `900 ${Math.round(46 * ui)}px "Baloo 2", system-ui, sans-serif`;
    c.fillStyle = '#c0392b';
    c.textAlign = 'right';
    fillTextIcons(c, clockText(t.minutes), S.x + S.w - 18 * ui, S.y + S.h - 18 * ui);
  }

  /**
   * The clock: a white face in a green iron frame, the numbers, the
   * minute marks, and the two hands.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawClock(c, L) {
    const { x, y } = L.clock;
    const r = L.r;
    c.fillStyle = 'rgba(0,0,0,0.2)';
    fillCircle(c, x + 8, y + 10, r * 1.08);
    c.fillStyle = '#2e6b4f';
    fillCircle(c, x, y, r * 1.08);
    c.fillStyle = '#d9b44a';
    fillCircle(c, x, y, r * 1.0);
    c.fillStyle = '#fffaf0';
    fillCircle(c, x, y, r * 0.95);
    c.strokeStyle = '#3e2723';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      const long = i % 5 === 0;
      c.lineWidth = long ? r * 0.025 : r * 0.01;
      c.beginPath();
      c.moveTo(x + Math.sin(a) * r * (long ? 0.8 : 0.86), y - Math.cos(a) * r * (long ? 0.8 : 0.86));
      c.lineTo(x + Math.sin(a) * r * 0.92, y - Math.cos(a) * r * 0.92);
      c.stroke();
    }
    c.fillStyle = '#3e2723';
    c.textAlign = 'center';
    c.font = `800 ${Math.round(r * 0.17)}px "Baloo 2", system-ui, sans-serif`;
    for (let n = 1; n <= 12; n++) {
      const a = (n / 12) * TAU;
      fillTextIcons(c, String(n), x + Math.sin(a) * r * 0.66, y - Math.cos(a) * r * 0.66 + r * 0.06);
    }
    const m = this.minutes;
    const hourA = ((m / 60) % 12) / 12 * TAU;
    const minA = (m % 60) / 60 * TAU;
    c.lineCap = 'round';
    c.strokeStyle = '#263238';
    c.lineWidth = r * 0.07;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.sin(hourA) * r * 0.48, y - Math.cos(hourA) * r * 0.48);
    c.stroke();
    c.strokeStyle = this.grab !== null ? '#c0392b' : '#263238';
    c.lineWidth = r * 0.045;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.sin(minA) * r * 0.82, y - Math.cos(minA) * r * 0.82);
    c.stroke();
    c.fillStyle = '#c0392b';
    fillCircle(c, x + Math.sin(minA) * r * 0.82, y - Math.cos(minA) * r * 0.82, r * 0.05);
    c.fillStyle = '#263238';
    fillCircle(c, x, y, r * 0.06);
  }
}
