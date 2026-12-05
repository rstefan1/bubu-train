/**
 * @file Station mission "the model of the old bridge" (Cernavodă Pod).
 *
 * Right after the train has crossed the Danube, next to Anghel Saligny's
 * old bridge, Bubu builds a model of it on a table by the station: the
 * Danube is painted on the table, its piers already stand in the water, and
 * the steel spans lie in front of it. The real bridge has five spans over
 * the river: four of 140 m and a longer one of 190 m in the middle, for the
 * ships. The spans are drawn at the same scale as the gaps, so the child can
 * see which goes where: dragged onto a gap of another length, a span jumps
 * back ("prea scurtă" / "prea lungă", a gentle mistake). When the bridge is
 * whole, a little steam train crosses it.
 *
 * Configuration (besides id/title/text/fact):
 *   spans      lengths of the spans over the river, from the left bank (metres)
 *   doneText
 */

import { drawLandscape } from '../gfx/scenes/scenery.js';
import { clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { drawTouchNote } from '../gfx/hints.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { drawBubu } from '../train/bubu.js';
import { fillTextIcons } from '../ui/icons.js';
import { SceneMission } from './scene-mission.js';
import { starsForMistakes } from './mission.js';

/** Length of each river bank on the model (metres at the model's scale). */
const BANK = 70;
/** Height of a span's truss (metres; the longest is higher above its piers). */
const TRUSS_H = 30;
/** Seconds a refused span takes to jump back, and the little train to cross. */
const BACK = 0.5;
const CROSS = 3.2;

/**
 * @typedef {object} Span
 * @property {number} length    metres
 * @property {number} slot      its place in front of the river
 * @property {number} placed    the gap it fills, or −1
 * @property {number} back      seconds since it was refused (∞: not refused)
 * @property {{x: number, y: number}} from  where it was refused (its middle)
 *
 * @typedef {import('./mission.js').MissionConfig & {spans: number[], doneText: string}} BridgeModelConfig
 */

export class BridgeModelMission extends SceneMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {BridgeModelConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    const order = config.spans.map((_, i) => i).sort(() => Math.random() - 0.5);
    /** @type {Span[]} */
    this.spans = order.map((i, slot) => ({ length: config.spans[i], slot, placed: -1, back: Infinity, from: { x: 0, y: 0 } }));
    /** Which span fills each gap (null: still open). @type {Array<Span | null>} */
    this.gaps = config.spans.map(() => null);
    /** @type {Span | null} */
    this.drag = null;
    /** Where the dragged span's middle is, and where the finger took it. */
    this.dragAt = { x: 0, y: 0 };
    this.grab = { x: 0, y: 0 };
    this.mistakes = 0;
    this.time = 0;
    /** Seconds since the last refusal, and what was wrong (for the bubble). */
    this.refusedT = 9;
    this.refusedText = '';
    /** Seconds since the little train started to cross (−1: not yet). */
    this.crossT = -1;
    this.done = false;
    this.touched = false;
    this.particles = new Particles();
  }

  start() {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
    this.ctx.hud.setCounter('🌉', 0, this.spans.length);
  }

  get layout() {
    const { stage, hud } = this.ctx;
    const card = hud.cardBottom;
    const top = Math.max(stage.viewTop + 90, stage.toStage(0, hud.controlsBottom + 12).y, card ? stage.toStage(0, card + 12).y : -Infinity);
    const bottom = stage.viewBottom - 20;
    const left = stage.viewLeft + 20;
    const right = stage.viewRight - 20;
    const W = right - left;
    const h = bottom - top;
    const total = this.config.spans.reduce((a, b) => a + b, 0);
    // as wide as the screen allows, and low enough for the bridge and two rows of spans
    const s = Math.min(W / (total + 2 * BANK), h / (TRUSS_H * 9));
    // the scale of heights: on a tall screen the bridge is narrow, so its spans are drawn
    // higher (their lengths stay at scale, to be compared with the gaps)
    const v = Math.min(s * 2.2, Math.max(s, h / (TRUSS_H * 14)));
    const x0 = left + (W - (total + 2 * BANK) * s) / 2 + BANK * s;
    // the bridge and the two rows of spans, in the middle of the free screen
    const deck = top + Math.max(0, (h - TRUSS_H * 9 * v) / 2) + TRUSS_H * 2 * v;
    const water = { top: deck + 12 * v, bottom: deck + 48 * v };
    /** @type {Array<{x: number, w: number}>} the gaps between the piers (left edge, width) */
    const gaps = [];
    let x = x0;
    for (const len of this.config.spans) {
      gaps.push({ x, w: len * s });
      x += len * s;
    }
    // the spans waiting in front of the river: two rows, centred
    const rowY = [water.bottom + TRUSS_H * 2.3 * v, water.bottom + TRUSS_H * 4.6 * v];
    const n = this.spans.length;
    const firstRow = Math.ceil(n / 2);
    /** @type {Array<{x: number, y: number}>} the middle of every slot (at deck height) */
    const slots = [];
    for (let r = 0; r < 2; r++) {
      const inRow = this.spans.filter(sp => (sp.slot < firstRow) === (r === 0)).sort((a, b) => a.slot - b.slot);
      const gap = 30 * s;
      const width = inRow.reduce((a, sp) => a + sp.length * s, 0) + gap * (inRow.length - 1);
      let cx = left + (W - width) / 2;
      for (const sp of inRow) {
        slots[sp.slot] = { x: cx + (sp.length * s) / 2, y: rowY[r] };
        cx += sp.length * s + gap;
      }
    }
    return { top, bottom, left, right, W, h, s, v, x0, x1: x, deck, water, gaps, slots };
  }

  /** Where a span is drawn now: its middle at deck height. */
  spanAt(/** @type {Span} */ sp) {
    const L = this.layout;
    if (sp === this.drag) return this.dragAt;
    if (sp.placed >= 0) {
      const g = L.gaps[sp.placed];
      return { x: g.x + g.w / 2, y: L.deck };
    }
    const q = L.slots[sp.slot];
    if (sp.back < BACK) {
      const u = sp.back / BACK;
      return { x: sp.from.x + (q.x - sp.from.x) * u, y: sp.from.y + (q.y - sp.from.y) * u - Math.sin(u * Math.PI) * 40 * L.s };
    }
    return q;
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.done) return;
    const L = this.layout;
    const pad = Math.max(10 * L.s, 14);
    const sp = this.spans.find(x => {
      if (x.placed >= 0 || x.back < BACK) return false;
      const q = this.spanAt(x);
      const w = x.length * L.s;
      return Math.abs(p.x - q.x) < w / 2 + pad && p.y < q.y + pad * 2 && p.y > q.y - TRUSS_H * 1.4 * L.v - pad;
    });
    if (!sp) return;
    const q = this.spanAt(sp);
    this.drag = sp;
    this.grab = { x: p.x - q.x, y: p.y - q.y };
    this.dragAt = { x: q.x, y: q.y };
    this.touched = true;
    this.sound('click', p.x);
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerMove(p) {
    if (this.drag) this.dragAt = { x: p.x - this.grab.x, y: p.y - this.grab.y };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {
    const sp = this.drag;
    if (!sp) return;
    this.drag = null;
    const i = this.gapUnder(this.dragAt);
    if (i < 0) return;   // not over an open gap: it goes back to its place
    const L = this.layout;
    const want = this.config.spans[i];
    if (want === sp.length) {
      sp.placed = i;
      this.gaps[i] = sp;
      const g = L.gaps[i];
      this.particles.burst(g.x + g.w / 2, L.deck, SPARKS, 12, 200);
      this.sound('hammer', g.x + g.w / 2);
      const n = this.gaps.filter(Boolean).length;
      this.ctx.hud.setCounter('🌉', n, this.spans.length);
      if (n === this.spans.length) this.finish();
    } else {
      sp.back = 0;
      sp.from = { ...this.dragAt };
      this.refusedT = 0;
      this.refusedText = sp.length < want ? 'E prea scurtă pentru golul ăsta!' : 'E prea lungă pentru golul ăsta!';
      this.mistakes += 1;
      this.oops();
    }
  }

  /**
   * The open gap under a dragged span's middle (generously), or −1.
   * @private
   * @param {{x: number, y: number}} q
   */
  gapUnder(q) {
    const L = this.layout;
    if (Math.abs(q.y - L.deck) > TRUSS_H * 2 * L.v + 30) return -1;
    let best = -1;
    let bestD = Infinity;
    L.gaps.forEach((g, i) => {
      if (this.gaps[i]) return;
      const d = Math.abs(q.x - (g.x + g.w / 2));
      if (d < g.w * 0.75 && d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  /** @private The bridge is whole: the little train crosses it. */
  finish() {
    this.done = true;
    this.later(() => {
      this.crossT = 0;
      this.ctx.audio?.play('whistle', 0.5);
    }, 500);
    this.later(() => this.sound('sparkle'), 500 + CROSS * 1000);
    this.ctx.world.train.react('joy');
    this.showEnding({
      doneText: this.config.doneText,
      fact: this.config.fact ?? '',
      stars: starsForMistakes(this.mistakes, 2, 0),
      result: this.mistakes ? 'Podul e întreg!' : 'Ai pus fiecare bucată la locul ei din prima!',
      delay: 0.9 + CROSS,
    });
  }

  /** @param {number} dt */
  update(dt) {
    this.updateFade(dt);
    this.time += dt;
    this.refusedT += dt;
    if (this.crossT >= 0) this.crossT += dt;
    this.particles.update(dt);
    for (const sp of this.spans) sp.back += dt;
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const L = this.layout;
    const s = L.s;
    const ui = stage.ui;
    const vw = stage.viewRight - stage.viewLeft;
    c.save();
    c.globalAlpha = this.fade;
    // the summer sky, and the table with the model
    drawLandscape(c, stage, 'summer', L.water.bottom, { flowers: false });
    const wood = c.createLinearGradient(0, L.water.bottom, 0, stage.viewBottom);
    wood.addColorStop(0, '#d6a86c');
    wood.addColorStop(1, '#b07c45');
    c.fillStyle = wood;
    c.fillRect(stage.viewLeft, L.water.bottom, vw, stage.viewBottom - L.water.bottom);
    c.fillStyle = 'rgba(90,55,25,0.18)';
    for (let y = L.water.bottom + 40; y < stage.viewBottom; y += 56) c.fillRect(stage.viewLeft, y, vw, 4);
    // the Danube and its two banks
    c.fillStyle = '#3f8fc4';
    c.fillRect(L.x0, L.water.top, L.x1 - L.x0, L.water.bottom - L.water.top);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 6; i++) {
      const wx = L.x0 + ((i * 0.17 + this.time * 0.02) % 1) * (L.x1 - L.x0);
      c.fillRect(wx, L.water.top + ((i * 7) % 3 + 1) * (L.water.bottom - L.water.top) / 4.5, 26 * s, 3);
    }
    c.fillStyle = '#7cb342';
    c.fillRect(L.x0 - BANK * s, L.deck, BANK * s, L.water.bottom - L.deck);
    c.fillRect(L.x1, L.deck, BANK * s, L.water.bottom - L.deck);
    c.fillStyle = '#8d6e63';
    c.fillRect(L.x0 - BANK * s, L.deck, BANK * s, 4 * s);
    c.fillRect(L.x1, L.deck, BANK * s, 4 * s);
    // the piers, standing in the water
    c.fillStyle = '#b0a089';
    for (let i = 0; i <= L.gaps.length; i++) {
      const px = i < L.gaps.length ? L.gaps[i].x : L.x1;
      c.fillRect(px - 6 * s, L.deck, 12 * s, L.water.bottom - L.deck);
    }
    // the open gaps: dashed outlines, the one under a dragged span lit
    const under = this.drag ? this.gapUnder(this.dragAt) : -1;
    L.gaps.forEach((g, i) => {
      if (this.gaps[i]) return;
      c.save();
      c.setLineDash([10 * s, 8 * s]);
      c.strokeStyle = i === under ? '#ffb300' : 'rgba(255,255,255,0.85)';
      c.lineWidth = i === under ? 6 : 3;
      const gh = this.trussH(this.config.spans[i]) * L.v;
      c.strokeRect(g.x + 8 * s, L.deck - gh, g.w - 16 * s, gh);
      c.restore();
    });
    // the spans: in place, waiting, then the one in the finger, above all
    for (const sp of this.spans) if (sp !== this.drag) this.drawSpan(c, sp, L);
    if (this.drag) this.drawSpan(c, this.drag, L, true);
    if (this.crossT >= 0) this.drawLittleTrain(c, L);
    const bubu = Math.max(54 * ui, 40 * s);
    drawBubu(c, L.x0 - BANK * s * 0.5, L.deck - bubu / 2, bubu);
    this.particles.draw(c);
    if (this.refusedT < 2.2 && this.refusedText) {
      c.globalAlpha = this.fade * clamp((2.2 - this.refusedT) * 2, 0, 1);
      c.font = `800 ${Math.round(24 * ui)}px "Baloo 2", system-ui, sans-serif`;
      const w = c.measureText(this.refusedText).width + 30 * ui;
      const y = L.deck - TRUSS_H * 1.9 * L.v;
      const cx = clamp((L.x0 + L.x1) / 2, L.left + w / 2, L.right - w / 2);
      fillRoundRect(c, cx - w / 2, y - 28 * ui, w, 40 * ui, 20 * ui, '#ffffff');
      c.textAlign = 'center';
      c.fillStyle = '#c62828';
      fillTextIcons(c, this.refusedText, cx, y);
      c.globalAlpha = this.fade;
    }
    if (!this.touched) {
      // under the last row of spans, where nothing else is
      const q = L.slots[L.slots.length - 1];
      drawTouchNote(c, stage, q.x, q.y + this.labelDrop(L) + 14, 'Trage fiecare bucată în golul ei', true);
    }
    c.restore();
  }

  /** How far under a waiting span its length is written. */
  labelDrop(/** @type {any} */ L) {
    return Math.max(20 * this.ctx.stage.ui, 18 * L.s);
  }

  /** Height of the truss of a span of this length (metres): the long one stands higher. */
  trussH(/** @type {number} */ length) {
    const shortest = Math.min(...this.config.spans);
    return length > shortest ? TRUSS_H * 1.35 : TRUSS_H;
  }

  /**
   * A steel span: a truss with a curved top chord; the long middle one is
   * higher above its piers, as on the real bridge.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Span} sp
   * @param {any} L
   * @param {boolean} [lifted]
   */
  drawSpan(c, sp, L, lifted = false) {
    const s = L.s;
    const q = this.spanAt(sp);
    const w = sp.length * s;
    const x0 = q.x - w / 2;
    const base = q.y;
    const long = sp.length > Math.min(...this.config.spans);
    const H = this.trussH(sp.length) * L.v;
    // the top chord: arched for the usual spans, high at the ends for the long one
    const topAt = (/** @type {number} */ u) => base - (long
      ? H * (0.55 + 0.45 * Math.abs(2 * u - 1) ** 1.6)
      : H * (0.5 + 0.5 * Math.sin(Math.PI * u)));
    if (lifted) {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(x0 + 10, base + 14, w, 6 * s);
    }
    const panels = Math.max(6, Math.round(sp.length / 20));
    c.strokeStyle = sp.back < BACK ? '#c62828' : '#4e6a5e';
    c.lineCap = 'round';
    c.lineWidth = Math.max(2, 3 * s);
    // diagonals and verticals
    c.beginPath();
    for (let k = 0; k <= panels; k++) {
      const u = k / panels;
      const x = x0 + w * u;
      c.moveTo(x, base);
      c.lineTo(x, topAt(u));
      if (k < panels) {
        const u2 = (k + 1) / panels;
        if (k % 2 === 0) {
          c.moveTo(x, base);
          c.lineTo(x0 + w * u2, topAt(u2));
        } else {
          c.moveTo(x, topAt(u));
          c.lineTo(x0 + w * u2, base);
        }
      }
    }
    c.stroke();
    // the chords, thicker
    c.lineWidth = Math.max(3, 5 * s);
    c.beginPath();
    c.moveTo(x0, base);
    c.lineTo(x0 + w, base);
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      if (k === 0) c.moveTo(x0, topAt(0));
      else c.lineTo(x0 + w * u, topAt(u));
    }
    c.stroke();
    // its length, written on it while it waits
    if (sp.placed < 0) {
      c.font = `800 ${Math.round(Math.max(18 * this.ctx.stage.ui, 15 * s))}px "Baloo 2", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#3e2723';
      fillTextIcons(c, `${sp.length} m`, q.x, base + this.labelDrop(L));
    }
  }

  /**
   * A little steam train (a locomotive and two coaches) crossing the model.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {any} L
   */
  drawLittleTrain(c, L) {
    const s = L.s;
    const from = L.x0 - BANK * s;
    const to = L.x1 + BANK * s;
    const u = clamp(this.crossT / CROSS, 0, 1);
    const ease = u * u * (3 - 2 * u);
    const len = 40 * s;
    const h = 14 * s;
    const front = from + (to - from + 3 * len) * ease;
    c.save();
    c.beginPath();
    c.rect(from, L.top - 200, to - from, L.water.bottom - L.top + 200);
    c.clip();
    for (let k = 0; k < 3; k++) {
      const x = front - (k + 1) * (len + 3 * s);
      const y = L.deck - 3 * s;
      fillRoundRect(c, x, y - h, len, h, 3 * s, k === 0 ? '#263238' : '#2e7d46');
      c.fillStyle = '#212121';
      fillCircle(c, x + len * 0.25, y, 3 * s);
      fillCircle(c, x + len * 0.75, y, 3 * s);
      if (k === 0) {
        c.fillStyle = '#263238';
        c.fillRect(x + len * 0.72, y - h - 7 * s, 5 * s, 7 * s);
        c.fillStyle = 'rgba(255,255,255,0.75)';
        fillCircle(c, x + len * 0.72 - 6 * s * (1 + (this.crossT % 0.6)), y - h - 12 * s, 5 * s);
      } else {
        c.fillStyle = '#fff3c4';
        for (let w = 0; w < 3; w++) c.fillRect(x + len * (0.14 + w * 0.28), y - h * 0.8, len * 0.16, h * 0.35);
      }
    }
    c.restore();
  }
}
