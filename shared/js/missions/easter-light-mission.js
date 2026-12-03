/**
 * @file Station mission "the light of the Resurrection" (Anina, Easter night).
 *
 * The afternoon and the evening fly by; at midnight the bell rings and the
 * priest comes out of the church with the only lit candle: "Veniți de luați
 * lumină!". In front of the church the people of the town wait, each with
 * an unlit candle. The child carries the flame from a lit candle to an unlit
 * one (drags it with the finger), and so the light goes from candle to
 * candle until everyone's is lit and the church's windows glow.
 *
 * The mission moves the journey's clock itself (the time flies to
 * midnight), so that after it the station is in the Easter night.
 *
 * Configuration (besides id/title/text/fact):
 *   people     how many people wait with a candle (about 6)
 *   midnight   the journey's clock at midnight (minutes since the first day)
 *   doneText
 */

import { TAU, smoothstep } from '../core/math.js';
import { mixHex as mix } from '../gfx/color.js';
import { Particles } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, glow } from '../gfx/shapes.js';
import { drawCandle } from '../gfx/spring.js';
import { SceneMission } from './scene-mission.js';

/** Seconds the time takes to fly to midnight. */
const TIME_FLIES = 3.2;
/** The colours of the people's coats and hair. */
const COATS = ['#5d4037', '#1565c0', '#6a1b9a', '#2e7d32', '#ad1457', '#37474f', '#ef6c00', '#00838f'];
const HAIR = ['#3e2723', '#d9a441', '#1d1d24', '#8d4a24', '#6b3e1f', '#bdbdbd', '#2b1d14', '#b5651d'];
/** Warm light of the flames. */
const FLAME = ['#fff59d', '#ffcc80', '#ffe082'];

/**
 * @typedef {import('./mission.js').MissionConfig & {people: number, midnight: number, doneText: string}} EasterLightConfig
 */

export class EasterLightMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {EasterLightConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {'flies' | 'bell' | 'light' | 'done'} */
    this.step = 'flies';
    this.stepT = 0;
    this.time = 0;
    this.startClock = ctx.journey.clock;
    /** Which candles burn: 0 is the priest's. */
    this.lit = Array.from({ length: config.people + 1 }, (_, i) => i === 0);
    /** @type {{x: number, y: number, from: number} | null} the flame in the finger */
    this.carry = null;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.quietMusic = true;
  }

  // ------------------------------------------------------------ layout

  /** The church, the ground and where every candle is. */
  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 100, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const w = stage.viewRight - stage.viewLeft;
    const h = bottom - top;
    const ground = top + h * 0.62;
    const s = Math.min(h * 0.11, w / (this.config.people + 2) / 1.6);
    const cx = (stage.viewLeft + stage.viewRight) / 2;
    const church = { x: cx, y: ground, w: Math.min(w * 0.42, h * 0.55), h: h * 0.42 };
    /** @type {Array<{x: number, y: number, flame: {x: number, y: number}}>} */
    const people = [];
    // the priest at the door, then the people in a row in front of the church
    people.push({ x: cx, y: ground + s * 0.2, flame: { x: cx + s * 0.55, y: ground + s * 0.2 - s * 1.6 } });
    const n = this.config.people;
    for (let i = 0; i < n; i++) {
      const x = stage.viewLeft + (w * (i + 0.5)) / n;
      const y = ground + h * 0.27;
      people.push({ x, y, flame: { x: x + s * 0.55, y: y - s * 1.6 } });
    }
    return { top, bottom, ground, s, church, people, left: stage.viewLeft, w };
  }

  // ------------------------------------------------------------ input

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.step !== 'light') return;
    const L = this.layout;
    const i = this.candleAt(p, L);
    if (i >= 0 && this.lit[i]) this.carry = { x: p.x, y: p.y, from: i };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (!this.carry) return;
    this.carry.x = p.x;
    this.carry.y = p.y;
    // the flame lights a candle as soon as it touches it (no need to let go exactly)
    const i = this.candleAt(p, this.layout);
    if (i >= 0 && !this.lit[i]) this.light(i);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    if (!this.carry) return;
    const i = this.candleAt(p, this.layout);
    if (i >= 0 && !this.lit[i]) this.light(i);
    this.carry = null;
  }

  /**
   * The candle near a point (or −1).
   * @private
   * @param {{x: number, y: number}} p
   * @param {any} L
   */
  candleAt(p, L) {
    const reach = Math.max(L.s * 0.9, 40 * this.ctx.stage.ui);
    let best = -1;
    let bestD = reach;
    L.people.forEach((/** @type {{flame: {x: number, y: number}}} */ q, i) => {
      const d = Math.hypot(q.flame.x - p.x, q.flame.y + L.s * 0.6 - p.y);
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  /**
   * @private
   * @param {number} i
   */
  light(i) {
    this.lit[i] = true;
    const q = this.layout.people[i].flame;
    this.particles.burst(q.x, q.y, FLAME, 12, 140);
    this.sound('flame', q.x);
    const n = this.lit.filter(Boolean).length - 1;
    this.ctx.hud.setCounter('🕯️', n, this.config.people);
    if (n === this.config.people) this.finish();
  }

  /** @private */
  finish() {
    this.step = 'done';
    this.stepT = 0;
    this.carry = null;
    this.sound('churchBell');
    this.ctx.world.train.react('joy');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: 3,
      result: 'Lumina a ajuns la toată lumea. Hristos a înviat!',
      delay: 2.2,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.stepT += dt;
    this.particles.update(dt);
    const j = this.ctx.journey;
    if (this.step === 'flies') {
      // (the time flies only once the child has read the instructions)
      const k = smoothstep(0, 1, Math.min(1, this.stepT / TIME_FLIES));
      j.clock = this.startClock + (this.config.midnight - this.startClock) * k;
      if (this.stepT >= TIME_FLIES) {
        this.step = 'bell';
        this.stepT = 0;
        this.sound('churchBell');
      }
    } else if (this.step === 'bell' && this.stepT > 1.6) {
      this.step = 'light';
      this.stepT = 0;
      this.ctx.hud.setCounter('🕯️', 0, this.config.people);
      this.ctx.hud.announce('Veniți de luați lumină!', 'Trage flacăra de la o lumânare aprinsă la una stinsă.', 'Hristos a înviat!');
    } else if (this.step !== 'flies') {
      j.clock = this.config.midnight + Math.min(30, this.stepT / 6);
    }
  }

  // ------------------------------------------------------------ drawing

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const night = this.step === 'flies' ? smoothstep(0, 1, Math.min(1, this.stepT / TIME_FLIES)) : 1;
    c.save();
    c.globalAlpha = this.fade;
    // the sky goes from the spring afternoon to the night
    const g = c.createLinearGradient(0, stage.viewTop, 0, L.ground);
    g.addColorStop(0, mix('#7fb6e8', '#0b1430', night));
    g.addColorStop(1, mix('#f6c89a', '#24345e', night));
    c.fillStyle = g;
    c.fillRect(L.left, stage.viewTop, L.w, L.ground - stage.viewTop);
    if (night > 0.6) {
      c.fillStyle = `rgba(255,255,255,${(night - 0.6) * 2})`;
      for (let i = 0; i < 50; i++) fillCircle(c, L.left + ((i * 0.618034) % 1) * L.w, stage.viewTop + ((i * 0.7548) % 1) * (L.ground - stage.viewTop) * 0.8, (i % 3) * 0.6 + 0.8);
    }
    c.fillStyle = mix('#7cb342', '#1e2b22', night);
    c.fillRect(L.left, L.ground, L.w, stage.viewBottom - L.ground);
    this.drawChurch(c, L, night);
    // the warm light around the lit candles
    const glowing = this.lit.filter(Boolean).length;
    if (this.step !== 'flies') glow(c, L.church.x, L.ground + L.s, L.w * 0.12 * glowing, 'rgba(255,214,120,0.14)', 'rgba(255,214,120,0)');
    L.people.forEach((/** @type {{x: number, y: number, flame: {x: number, y: number}}} */ q, i) => {
      if (i === 0 && this.step === 'flies') return;   // the priest comes out at midnight
      drawPerson(c, q.x, q.y, L.s, COATS[i % COATS.length], HAIR[i % HAIR.length], i === 0, this.time + i);
      drawCandle(c, q.flame.x, q.flame.y + L.s * 1.1, L.s / 55, this.lit[i] && this.step !== 'flies', this.time + i);
      if (this.lit[i] && this.step !== 'flies') glow(c, q.flame.x, q.flame.y - L.s * 0.1, L.s * 0.9, 'rgba(255,220,130,0.35)', 'rgba(255,220,130,0)');
    });
    if (this.carry) {
      glow(c, this.carry.x, this.carry.y, L.s, 'rgba(255,220,130,0.6)', 'rgba(255,220,130,0)');
      c.fillStyle = '#ffb300';
      c.beginPath();
      c.ellipse(this.carry.x, this.carry.y, L.s * 0.12, L.s * 0.25, 0, 0, TAU);
      c.fill();
    }
    this.particles.draw(c);
    if (this.step === 'light' && this.lit.filter(Boolean).length === 1 && !this.carry) {
      const q = L.people[0].flame;
      drawTouchNote(c, stage, q.x, q.y - L.s * 0.4, 'Ia lumină de aici');
    }
    c.restore();
  }

  /**
   * The white church with its tower; its windows glow when the light is passed on.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   * @param {number} night
   */
  drawChurch(c, L, night) {
    const { x, y, w, h } = L.church;
    const wall = mix('#f5efe2', '#9aa3b8', night);
    c.fillStyle = wall;
    c.fillRect(x - w / 2, y - h * 0.55, w, h * 0.55);
    // the roof and the tower with its cross
    c.fillStyle = mix('#8d3a2a', '#3a2428', night);
    c.beginPath();
    c.moveTo(x - w * 0.56, y - h * 0.55);
    c.lineTo(x, y - h * 0.8);
    c.lineTo(x + w * 0.56, y - h * 0.55);
    c.closePath();
    c.fill();
    c.fillStyle = wall;
    c.fillRect(x - w * 0.09, y - h * 1.0, w * 0.18, h * 0.3);
    c.fillStyle = mix('#8d3a2a', '#3a2428', night);
    c.beginPath();
    c.moveTo(x - w * 0.12, y - h * 1.0);
    c.lineTo(x, y - h * 1.18);
    c.lineTo(x + w * 0.12, y - h * 1.0);
    c.closePath();
    c.fill();
    c.fillStyle = '#e0b84a';
    c.fillRect(x - 3, y - h * 1.3, 6, h * 0.12);
    c.fillRect(x - h * 0.035, y - h * 1.27, h * 0.07, 5);
    // the windows (lit from the inside once everyone has light), and the open door
    const lit = this.step === 'done' ? 1 : this.step === 'flies' ? 0 : 0.35;
    c.fillStyle = lit ? `rgba(255,214,120,${0.4 + lit * 0.6})` : mix('#5d7aa0', '#2c3550', night);
    for (const u of [-0.32, 0.32]) {
      c.beginPath();
      c.moveTo(x + u * w - w * 0.05, y - h * 0.18);
      c.lineTo(x + u * w - w * 0.05, y - h * 0.36);
      c.arc(x + u * w, y - h * 0.36, w * 0.05, Math.PI, 0);
      c.lineTo(x + u * w + w * 0.05, y - h * 0.18);
      c.fill();
    }
    c.fillStyle = this.step === 'flies' ? mix('#5b3a22', '#2a1c14', night) : 'rgba(255,200,110,0.9)';
    c.beginPath();
    c.moveTo(x - w * 0.09, y);
    c.lineTo(x - w * 0.09, y - h * 0.26);
    c.arc(x, y - h * 0.26, w * 0.09, Math.PI, 0);
    c.lineTo(x + w * 0.09, y);
    c.fill();
  }
}

/**
 * A person seen from the front, holding a candle in the right hand. (x, y)
 * is where the feet are; `s` is the size of the head (the whole person is
 * about 3.4 s tall).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s
 * @param {string} coat
 * @param {string} hair
 * @param {boolean} priest  in the black robe, with a beard
 * @param {number} t
 */
function drawPerson(c, x, y, s, coat, hair, priest, t) {
  const sway = Math.sin(t * 1.3) * s * 0.03;
  c.save();
  c.translate(x + sway, y);
  // the body
  c.fillStyle = priest ? '#1d1d24' : coat;
  c.beginPath();
  c.moveTo(-s * 0.6, 0);
  c.lineTo(-s * 0.48, -s * 1.9);
  c.quadraticCurveTo(0, -s * 2.2, s * 0.48, -s * 1.9);
  c.lineTo(s * 0.6, 0);
  c.closePath();
  c.fill();
  // the arm holding the candle up
  c.strokeStyle = priest ? '#1d1d24' : coat;
  c.lineWidth = s * 0.26;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(s * 0.38, -s * 1.7);
  c.lineTo(s * 0.55, -s * 1.1);
  c.stroke();
  c.fillStyle = '#f1c7a3';
  fillCircle(c, s * 0.55, -s * 1.05, s * 0.14);
  // the head and the hair
  fillCircle(c, 0, -s * 2.55, s * 0.5);
  c.fillStyle = priest ? '#4e4e4e' : hair;
  c.beginPath();
  c.arc(0, -s * 2.6, s * 0.52, Math.PI * 1.05, Math.PI * 1.95);
  c.fill();
  if (priest) {
    // the beard and the black hat
    c.fillStyle = '#5f5f5f';
    c.beginPath();
    c.ellipse(0, -s * 2.2, s * 0.32, s * 0.36, 0, 0, Math.PI);
    c.fill();
    c.fillStyle = '#1d1d24';
    c.fillRect(-s * 0.42, -s * 3.35, s * 0.84, s * 0.55);
  }
  c.fillStyle = '#2b1d14';
  fillCircle(c, -s * 0.17, -s * 2.55, s * 0.06);
  fillCircle(c, s * 0.17, -s * 2.55, s * 0.06);
  c.restore();
}
