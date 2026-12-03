/**
 * @file Station mission "fishing on the Borcea" (Fetești).
 *
 * Bubu sits on the bank of the Borcea arm of the Danube with a fishing rod.
 * The child touches the water to cast; the float bobs and, after a little
 * while, a fish bites: the float goes under, with rings on the water and a
 * big "!" (it stays under for a good while: no hurry). A touch hooks it.
 * Then the child reels it in by holding the finger down: the line tightens
 * while reeling and slackens when let go, and the fish pulls now and then.
 * The tension must stay out of the red: in the red the reel stops (the line
 * would break) and it counts as a mistake. Letting go for a moment is
 * always safe. Each fish is shown, then gently let back into the water.
 *
 * Configuration (besides id/title/text/fact):
 *   fish       the fish to catch, in order: [{name, color, size: 0.6..1.4}]
 *   doneText
 */

import { TAU, approach, clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawFish } from '../gfx/summer.js';
import { drawBubu } from '../train/bubu.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/** Seconds before a fish bites (a range), and how long the float stays under. */
const BITE = [2.2, 4];
const UNDER = 3.5;
/** How fast the tension rises while reeling and falls when let go (per second). */
const TIGHTEN = 0.55;
const SLACKEN = 0.9;
/** The red part of the tension gauge. */
const RED = 0.8;
/** How fast the fish comes closer while reeling (share of the way per second). */
const REEL = 0.3;

/**
 * @typedef {{name: string, color: string, size: number}} FishSpec
 * @typedef {import('./mission.js').MissionConfig & {fish: FishSpec[], doneText: string}} FishingConfig
 */

export class FishingMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {FishingConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    this.index = 0;
    /** @type {'cast' | 'wait' | 'bite' | 'reel' | 'show' | 'done'} */
    this.step = 'cast';
    this.stepT = 0;
    this.time = 0;
    /** Where the float is, 0..1 across the water (0 = at the bank). */
    this.floatU = 0.7;
    this.biteIn = 0;
    this.holding = false;
    this.tension = 0;
    /** How far the fish still is (1 = at the float, 0 = at the bank). */
    this.dist = 1;
    /** Seconds until the fish pulls again, and how hard it pulls now. */
    this.pullIn = 1;
    this.pull = 0;
    this.mistakes = 0;
    /** True while the tension is in the red (counted once each time). */
    this.inRed = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🐟', 0, this.config.fish.length);
  }

  /** @returns {FishSpec} */
  get fish() {
    return this.config.fish[Math.min(this.index, this.config.fish.length - 1)];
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
    const water = top + h * (tall ? 0.45 : 0.35);
    const bank = top + h * (tall ? 0.85 : 0.78);
    const s = Math.min(h * 0.09, W * 0.06) * Math.min(1.4, stage.ui);
    const bubu = { x: left + W * 0.12, y: bank - s * 0.6 };
    const tip = { x: bubu.x + s * 3.2, y: bubu.y - s * 2.6 };
    const gauge = { x: stage.viewRight - Math.max(60, W * 0.06), y: top + h * 0.08, w: 30 * stage.ui, h: h * 0.5 };
    return { top, bottom, left, W, h, water, bank, s, bubu, tip, gauge, right: stage.viewRight };
  }

  /** Where the float is (or the fish, while reeling). */
  floatAt() {
    const L = this.layout;
    const u = this.step === 'reel' ? this.floatU * this.dist : this.floatU;
    const x = L.tip.x + (L.right - L.W * 0.08 - L.tip.x) * u;
    const y = L.water + (L.bank - L.water) * (0.75 - u * 0.5);
    return { x, y };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    const L = this.layout;
    if (this.step === 'cast') {
      if (p.y < L.water || p.y > L.bank) return;
      this.floatU = clamp((p.x - L.tip.x) / (L.right - L.W * 0.08 - L.tip.x), 0.3, 1);
      this.step = 'wait';
      this.stepT = 0;
      this.biteIn = BITE[0] + Math.random() * (BITE[1] - BITE[0]);
      this.sound('whoosh', p.x);
      this.later(() => this.sound('snowPlop', this.floatAt().x), 400);
      return;
    }
    if (this.step === 'bite') {
      this.step = 'reel';
      this.stepT = 0;
      this.dist = 1;
      this.tension = 0.3;
      this.pullIn = 0.8;
      this.holding = true;
      this.sound('ding');
      return;
    }
    if (this.step === 'reel') this.holding = true;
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
    if (this.step === 'wait' && this.stepT >= this.biteIn) {
      this.step = 'bite';
      this.stepT = 0;
      const f = this.floatAt();
      this.particles.burst(f.x, f.y, ['#ffffff', '#b3e5fc'], 10, 120);
      this.sound('snowPlop', f.x);
    } else if (this.step === 'bite' && this.stepT >= UNDER) {
      // it let go of the hook: it bites again in a moment
      this.step = 'wait';
      this.stepT = 0;
      this.biteIn = 1.5;
    } else if (this.step === 'reel') {
      this.reelStep(dt);
    } else if (this.step === 'show' && this.stepT > 2.2) {
      this.nextFish();
    }
  }

  /**
   * @private
   * @param {number} dt
   */
  reelStep(dt) {
    // the fish pulls now and then, the bigger the harder
    if ((this.pullIn -= dt) <= 0) {
      this.pull = 0.35 + this.fish.size * 0.25;
      this.pullIn = 1.4 + Math.random() * 1.4;
    }
    this.pull = approach(this.pull, 0, 2.5, dt);
    const target = this.holding ? TIGHTEN : -SLACKEN;
    this.tension = clamp(this.tension + (target + this.pull) * dt, 0, 1);
    const red = this.tension > RED;
    if (red && !this.inRed) {
      this.mistakes += 1;
      this.sound('oops');
    }
    this.inRed = red;
    if (this.holding && !red) this.dist = Math.max(0, this.dist - (REEL / this.fish.size) * dt);
    if (this.dist <= 0) this.caught();
  }

  /** @private */
  caught() {
    this.step = 'show';
    this.stepT = 0;
    this.holding = false;
    const L = this.layout;
    this.particles.burst(L.tip.x, L.tip.y + L.s, SPARKS, 20, 240);
    this.sound('collect');
    this.ctx.world.train.react('joy');
    this.ctx.hud.setCounter('🐟', this.index + 1, this.config.fish.length);
  }

  /** @private */
  nextFish() {
    this.index += 1;
    this.tension = 0;
    if (this.index < this.config.fish.length) {
      this.step = 'cast';
      this.stepT = 0;
      return;
    }
    this.step = 'done';
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 4, 1),
      result: `Ai prins ${this.config.fish.length} pești și le-ai dat drumul înapoi în apă!`,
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
    // the summer sky, the far bank with its willows, the wide water, our bank
    c.fillStyle = '#8fd0f2';
    c.fillRect(L.left, stage.viewTop, L.W, L.water - stage.viewTop);
    c.fillStyle = '#6a9f4a';
    c.fillRect(L.left, L.water - L.h * 0.04, L.W, L.h * 0.04);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? '#7cb342' : '#558b2f';
      const x = L.left + ((i + 0.5) / 9) * L.W;
      c.beginPath();
      c.ellipse(x, L.water - L.h * 0.07, L.W * 0.05, L.h * 0.07, 0, 0, TAU);
      c.fill();
    }
    const g = c.createLinearGradient(0, L.water, 0, L.bank);
    g.addColorStop(0, '#5f9ea0');
    g.addColorStop(1, '#4b8b8b');
    c.fillStyle = g;
    c.fillRect(L.left, L.water, L.W, L.bank - L.water);
    c.strokeStyle = 'rgba(255,255,255,0.3)';
    c.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const y = L.water + (L.bank - L.water) * ((i + 0.5) / 8);
      const x = L.left + ((this.time * 30 + i * 137) % L.W);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 40, y);
      c.stroke();
    }
    c.fillStyle = '#9ccc65';
    c.fillRect(L.left, L.bank, L.W, stage.viewBottom - L.bank);
    c.fillStyle = '#8bc34a';
    c.beginPath();
    c.ellipse(L.bubu.x, L.bank + 6, L.s * 3, L.s * 0.6, 0, 0, TAU);
    c.fill();
    this.drawRod(c, L);
    drawBubu(c, L.bubu.x, L.bubu.y, L.s * 2.2);
    if (this.step === 'reel') this.drawGauge(c, L);
    this.particles.draw(c);
    this.drawHints(c, L, stage);
    c.restore();
  }

  /**
   * The rod, the line, the float (or the fish on the hook).
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawRod(c, L) {
    const bend = this.step === 'reel' ? this.tension * L.s * 0.8 : 0;
    c.strokeStyle = '#6d4c41';
    c.lineWidth = L.s * 0.14;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(L.bubu.x + L.s * 0.6, L.bubu.y + L.s * 0.3);
    c.quadraticCurveTo(L.bubu.x + L.s * 2, L.tip.y - L.s * 0.2 + bend, L.tip.x, L.tip.y + bend);
    c.stroke();
    if (this.step === 'cast') return;
    const tip = { x: L.tip.x, y: L.tip.y + bend };
    if (this.step === 'show') {
      // the fish hangs from the line, wriggling, then goes back into the water
      const fy = tip.y + L.s * 1.6;
      c.strokeStyle = 'rgba(40,40,40,0.7)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(tip.x, tip.y);
      c.lineTo(tip.x, fy - L.s * 0.4);
      c.stroke();
      c.save();
      c.translate(tip.x, fy);
      c.rotate(Math.PI / 2 + Math.sin(this.time * 12) * 0.25);
      drawFish(c, 0, 0, (L.s / 40) * this.fish.size, this.fish.color, this.time);
      c.restore();
      c.font = `800 ${Math.round(26 * this.ctx.stage.ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#ffffff';
      fillTextIcons(c, this.fish.name, tip.x, tip.y - L.s * 0.6);
      return;
    }
    const f = this.floatAt();
    const under = this.step === 'bite';
    // the line: slack (sagging) or tight
    const sag = this.step === 'reel' ? (1 - this.tension) * L.s : L.s * 1.2;
    c.strokeStyle = 'rgba(40,40,40,0.7)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(tip.x, tip.y);
    c.quadraticCurveTo((tip.x + f.x) / 2, (tip.y + f.y) / 2 + sag, f.x, f.y);
    c.stroke();
    // rings on the water
    const ring = (this.time * 1.2) % 1;
    c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - ring)})`;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(f.x, f.y, L.s * (0.3 + ring * (under ? 1.4 : 0.6)), L.s * (0.1 + ring * (under ? 0.4 : 0.2)), 0, 0, TAU);
    c.stroke();
    if (this.step === 'reel') {
      // the fish's back shows now and then as it comes closer
      drawFish(c, f.x, f.y + L.s * 0.2, (L.s / 50) * this.fish.size, this.fish.color, this.time, true);
      return;
    }
    const bob = under ? L.s * 0.35 : Math.sin(this.time * 3) * L.s * 0.05;
    c.save();
    c.beginPath();
    c.rect(f.x - L.s, f.y - L.s * 2, L.s * 2, L.s * 2);   // only what is above the water
    c.clip();
    c.fillStyle = '#e53935';
    fillCircle(c, f.x, f.y - L.s * 0.25 + bob, L.s * 0.3);
    c.fillStyle = '#ffffff';
    fillCircle(c, f.x, f.y - L.s * 0.05 + bob, L.s * 0.24);
    c.fillStyle = '#e53935';
    c.fillRect(f.x - L.s * 0.04, f.y - L.s * 0.85 + bob, L.s * 0.08, L.s * 0.35);
    c.restore();
  }

  /**
   * The tension of the line: green, then red at the top.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawGauge(c, L) {
    const g = L.gauge;
    fillRoundRect(c, g.x - g.w / 2 - 5, g.y - 5, g.w + 10, g.h + 10, g.w / 2, 'rgba(255,255,255,0.85)');
    fillRoundRect(c, g.x - g.w / 2, g.y, g.w, g.h, g.w / 2 - 2, '#a5d6a7');
    c.fillStyle = '#ef5350';
    c.fillRect(g.x - g.w / 2, g.y, g.w, g.h * (1 - RED));
    const y = g.y + g.h * (1 - this.tension);
    c.fillStyle = '#263238';
    c.fillRect(g.x - g.w / 2 - 6, y - 3, g.w + 12, 6);
    c.font = `800 ${Math.round(18 * this.ctx.stage.ui)}px "Baloo 2", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    fillTextIcons(c, 'Fir', g.x, g.y + g.h + 26 * this.ctx.stage.ui);
  }

  /**
   * What to do now, said where it happens.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   * @param {import('../core/stage.js').Stage} stage
   */
  drawHints(c, L, stage) {
    const f = this.floatAt();
    if (this.step === 'cast' && this.index === 0) drawTouchNote(c, stage, L.left + L.W * 0.6, (L.water + L.bank) / 2, 'Atinge apa ca să arunci');
    if (this.step === 'bite') {
      c.font = `900 ${Math.round(60 * stage.ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#ffeb3b';
      fillTextIcons(c, '!', f.x, f.y - L.s * 1.2 + Math.sin(this.time * 10) * 4);
      drawTouchNote(c, stage, f.x, f.y - L.s * 2.2, 'A mușcat! Atinge!');
    }
    if (this.step === 'reel' && this.index === 0 && this.stepT < 4) {
      drawTouchNote(c, stage, L.tip.x, L.tip.y - L.s * 0.4, this.tension > RED ? 'Dă drumul puțin!' : 'Ține apăsat ca să tragi');
    } else if (this.step === 'reel' && this.tension > RED) {
      drawTouchNote(c, stage, L.tip.x, L.tip.y - L.s * 0.4, 'Dă drumul puțin!');
    }
  }
}
