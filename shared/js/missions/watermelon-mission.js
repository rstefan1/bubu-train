/**
 * @file Station mission "the ripe watermelon" (Medgidia).
 *
 * At a stall by the station a farmer sells the watermelons of Dobrogea. The
 * child knocks on a watermelon (a touch): a ripe one answers with a deep,
 * hollow "BUM", one that is not ripe yet with a short, high "toc". The sound
 * is also written above the watermelon, big or small, so the mission works
 * with the sound off too. Under the watermelon knocked last, a "Cumpăr"
 * button buys it: the farmer cuts it, red inside if it was ripe, pale if
 * not (a gentle mistake). Knocking costs nothing.
 *
 * Configuration (besides id/title/text/fact):
 *   melons     how many on the stall (about 6)
 *   ripe       how many of them are ripe (the child must find them all)
 *   doneText
 */

import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { drawWatermelon, drawWatermelonCut } from '../gfx/summer.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';
import { fillTextIcons } from '../ui/icons.js';

/**
 * @typedef {object} Melon
 * @property {boolean} ripe
 * @property {boolean} cut
 * @property {number} knock   seconds since it was last knocked (∞: never)
 * @property {number} size
 *
 * @typedef {import('./mission.js').MissionConfig & {melons: number, ripe: number, doneText: string}} WatermelonConfig
 */

export class WatermelonMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {WatermelonConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    const ripe = Array.from({ length: config.melons }, (_, i) => i < config.ripe).sort(() => Math.random() - 0.5);
    /** @type {Melon[]} */
    this.melons = ripe.map((r, i) => ({ ripe: r, cut: false, knock: Infinity, size: 0.9 + ((i * 0.37) % 0.25) }));
    /** The melon knocked last (its button is shown), or −1. */
    this.chosen = -1;
    this.found = 0;
    this.mistakes = 0;
    this.time = 0;
    this.done = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🍉', 0, this.config.ripe);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom;
    const left = stage.viewLeft;
    const W = stage.viewRight - left;
    const h = bottom - top;
    const n = this.melons.length;
    const tall = h > W * 1.1;
    const cols = tall ? 2 : Math.ceil(n / 2);
    const rows = Math.ceil(n / cols);
    const table = top + h * (tall ? 0.22 : 0.3);
    const row = (bottom - table - 20) / rows;
    const r = Math.min(W / cols / 2.6, row / 2.6);
    /** @type {Array<{x: number, y: number}>} where every melon lies (its bottom) */
    const spots = this.melons.map((_, i) => ({
      x: left + W * ((i % cols) + 0.5) / cols,
      y: table + row * (Math.floor(i / cols) + 0.62),
    }));
    return { top, bottom, left, W, h, r, table, spots };
  }

  /**
   * The "Cumpăr" button under a melon.
   * @param {number} i
   */
  buttonAt(i) {
    const L = this.layout;
    const q = L.spots[i];
    const ui = this.ctx.stage.ui;
    const w = 160 * ui;
    const h = 54 * ui;
    return { x: q.x - w / 2, y: q.y + L.r * 0.25, w, h };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    if (this.chosen >= 0) {
      const b = this.buttonAt(this.chosen);
      if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
        this.buy(this.chosen);
        return;
      }
    }
    const i = L.spots.findIndex((q, k) => !this.melons[k].cut && Math.abs(q.x - p.x) < L.r * 1.15 && p.y < q.y + L.r * 0.1 && p.y > q.y - L.r * 1.6);
    if (i < 0) return;
    const m = this.melons[i];
    m.knock = 0;
    this.chosen = i;
    // a ripe one sounds deep and hollow, the other short and high
    this.sound(m.ripe ? 'drum' : 'tock', L.spots[i].x);
    if (m.ripe) this.later(() => this.sound('drum', L.spots[i].x), 160);
  }

  /**
   * The farmer cuts the melon.
   * @private
   * @param {number} i
   */
  buy(i) {
    const m = this.melons[i];
    m.cut = true;
    this.chosen = -1;
    const q = this.layout.spots[i];
    if (m.ripe) {
      this.found += 1;
      this.particles.burst(q.x, q.y - this.layout.r, SPARKS, 16, 220);
      this.sound('collect', q.x);
      this.ctx.hud.setCounter('🍉', this.found, this.config.ripe);
      if (this.found === this.config.ripe) this.finish();
    } else {
      this.mistakes += 1;
      this.oops();
    }
  }

  /** @private */
  finish() {
    this.done = true;
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 2, 0),
      result: this.mistakes ? `Ai găsit pepenii copți (și ${this.mistakes} necopți).` : 'Ai ales numai pepeni copți!',
      delay: 1.4,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.particles.update(dt);
    for (const m of this.melons) m.knock += dt;
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const ui = stage.ui;
    c.save();
    c.globalAlpha = this.fade;
    // the summer sky of Dobrogea, the stall's striped awning, the wooden table
    c.fillStyle = '#9fd8f5';
    c.fillRect(L.left, stage.viewTop, L.W, L.table - stage.viewTop);
    c.fillStyle = '#e6c27a';
    c.fillRect(L.left, L.table, L.W, stage.viewBottom - L.table);
    c.fillStyle = 'rgba(120,80,40,0.15)';
    for (let y = L.table + 30; y < stage.viewBottom; y += 50) c.fillRect(L.left, y, L.W, 4);
    const aw = L.top + (L.table - L.top) * 0.25;
    for (let x = L.left, i = 0; x < stage.viewRight; x += 80, i++) {
      c.fillStyle = i % 2 ? '#ffffff' : '#43a047';
      c.fillRect(x, stage.viewTop, 80, aw - stage.viewTop);
      c.beginPath();
      c.arc(x + 40, aw, 40, 0, Math.PI);
      c.fill();
    }
    // the melons
    this.melons.forEach((m, i) => {
      const q = L.spots[i];
      const shake = m.knock < 0.3 ? Math.sin(m.knock * 60) * 3 : 0;
      if (m.cut) drawWatermelonCut(c, q.x, q.y, L.r * m.size, m.ripe);
      else drawWatermelon(c, q.x + shake, q.y, L.r * m.size, i % 2);
      // the knock's answer, written: big for ripe, small for not
      if (m.knock < 1.6 && !m.cut) {
        const a = Math.max(0, 1 - m.knock / 1.6);
        c.globalAlpha = this.fade * a;
        c.textAlign = 'center';
        c.font = `900 ${Math.round((m.ripe ? 44 : 24) * ui)}px "Baloo 2", system-ui, sans-serif`;
        c.fillStyle = m.ripe ? '#2e7d32' : '#795548';
        fillTextIcons(c, m.ripe ? 'BUM!' : 'toc', q.x, q.y - L.r * 1.7 - m.knock * 20);
        if (m.ripe) {
          c.strokeStyle = '#2e7d32';
          c.lineWidth = 4;
          for (const k of [1, 1.4]) {
            c.beginPath();
            c.arc(q.x, q.y - L.r * 0.7, L.r * k * (1 + m.knock), -0.6, 0.6);
            c.stroke();
            c.beginPath();
            c.arc(q.x, q.y - L.r * 0.7, L.r * k * (1 + m.knock), Math.PI - 0.6, Math.PI + 0.6);
            c.stroke();
          }
        }
        c.globalAlpha = this.fade;
      }
    });
    if (this.chosen >= 0) {
      // drawn like the game's big buttons (white rim, a darker edge under it, a basket on
      // it) and breathing a little, so it reads as a button and not as something said
      const b = this.buttonAt(this.chosen);
      const k = 1 + Math.sin(this.time * 5) * 0.035;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      c.save();
      c.translate(cx, cy);
      c.scale(k, k);
      c.translate(-cx, -cy);
      const rim = 4 * ui;
      fillRoundRect(c, b.x - rim, b.y - rim + 5 * ui, b.w + 2 * rim, b.h + 2 * rim, b.h / 2 + rim, 'rgba(0,0,0,0.25)');
      fillRoundRect(c, b.x - rim, b.y - rim, b.w + 2 * rim, b.h + 2 * rim, b.h / 2 + rim, '#ffffff');
      fillRoundRect(c, b.x, b.y + 4 * ui, b.w, b.h - 4 * ui, (b.h - 4 * ui) / 2, '#1b5e20');
      fillRoundRect(c, b.x, b.y, b.w, b.h - 5 * ui, (b.h - 5 * ui) / 2, '#43a047');
      c.font = `800 ${Math.round(24 * ui)}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#ffffff';
      fillTextIcons(c, '🧺 Cumpăr', cx, b.y + b.h * 0.64);
      c.restore();
    }
    this.particles.draw(c);
    if (this.melons.every(m => m.knock === Infinity)) {
      const q = L.spots[0];
      drawTouchNote(c, stage, q.x, q.y - L.r * 1.5, 'Bate în pepene');
    }
    c.restore();
  }
}
