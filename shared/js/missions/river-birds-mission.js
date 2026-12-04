/**
 * @file Travel mission "the birds of the Danube" (Fetești → Cernavodă,
 * over the Borcea, across the island between the arms and over the Danube).
 *
 * On the banks between the bridges stand the birds of the river: a grey
 * heron on its long legs, a swan at the water's edge, a mallard. Touching
 * one takes its photo: a white flash, and a snapshot of that moment of the
 * game lands in a little album in the corner. The birds stand on the land
 * between the bridges (never in the middle of a bridge), and the train waits
 * for each one (see RoadsideMission).
 *
 * Configuration (besides RoadsideMission's):
 *   birds      the birds in order: 'heron' | 'swan' | 'duck'
 */

import { fillRoundRect } from '../gfx/shapes.js';
import { drawRiverBird } from '../gfx/summer.js';
import { RoadsideMission } from './roadside-mission.js';

/** The snapshot taken around a bird (stage units), and its thumbnail (pixels). */
const SHOT_W = 300;
const SHOT_H = 210;
const THUMB_W = 150;
const THUMB_H = 105;
/** A bird stands at least this far from the ends of a bridge. */
const OFF_BRIDGE = 260;

export class RiverBirdsMission extends RoadsideMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {import('./roadside-mission.js').RoadsideConfig & {birds: Array<'heron' | 'swan' | 'duck'>}} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {HTMLCanvasElement[]} */
    this.album = [];
    this.flash = 0;
    /** @type {import('./roadside-mission.js').Thing | null} a photo to take while drawing this frame */
    this.pending = null;
  }

  get icon() {
    return '📷';
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    // off the bridges: a bird on a bridge would stand in the air over the river
    const bridges = this.ctx.journey.route.features.filter(f => f.type === 'bridge' || f.type === 'viaduct');
    for (const th of this.things) {
      for (const f of bridges) {
        const b = /** @type {{x0: number, x1: number}} */ (/** @type {unknown} */ (f));
        if (th.worldX > b.x0 - OFF_BRIDGE && th.worldX < b.x1 + OFF_BRIDGE) th.worldX = b.x1 + OFF_BRIDGE;
      }
    }
    this.things.sort((a, b) => a.worldX - b.worldX);
  }

  /** @param {number} index */
  makeThing(index) {
    return { kind: this.config.birds[index % this.config.birds.length] };
  }

  /** How big the birds are drawn (bigger on phones). */
  get size() {
    return Math.max(1.6, this.ctx.stage.ui * 1.3);
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - (th.data.kind === 'heron' ? 60 : 30) * this.size };
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  markDone(th) {
    super.markDone(th);
    this.pending = th;
    this.sound('shutter', this.xOf(th));
  }

  /** @param {number} dt */
  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 4);
    super.update(dt);
  }

  /**
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {
    drawRiverBird(c, th.data.kind, x, y, this.size, this.time + th.index);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    super.draw(c);
    // the photo is taken from what is on screen right now
    if (this.pending) this.takePhoto(this.pending);
    const stage = this.ctx.stage;
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${this.flash * 0.8})`;
      c.fillRect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
    }
    this.drawAlbum(c);
  }

  /**
   * Copies the part of the screen around a bird into a thumbnail.
   * @private
   * @param {import('./roadside-mission.js').Thing} th
   */
  takePhoto(th) {
    this.pending = null;
    const stage = this.ctx.stage;
    const q = this.centerOf(th);
    const k = stage.scale * stage.dpr;
    const thumb = document.createElement('canvas');
    thumb.width = THUMB_W;
    thumb.height = THUMB_H;
    const t = /** @type {CanvasRenderingContext2D} */ (thumb.getContext('2d'));
    t.drawImage(stage.canvas, (q.x - SHOT_W / 2) * k + stage.offsetX * stage.dpr, (q.y - SHOT_H / 2) * k + stage.offsetY * stage.dpr, SHOT_W * k, SHOT_H * k, 0, 0, THUMB_W, THUMB_H);
    this.album.push(thumb);
    this.flash = 1;
  }

  /**
   * The album: small instant photos in the bottom-left corner.
   * @private
   * @param {CanvasRenderingContext2D} c
   */
  drawAlbum(c) {
    const stage = this.ctx.stage;
    const ui = stage.ui;
    const w = 100 * ui;
    const h = 70 * ui;
    this.album.forEach((thumb, i) => {
      const x = stage.viewLeft + 24 + i * (w + 16);
      const y = stage.viewBottom - h - 40;
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate((i % 2 ? 1 : -1) * 0.06);
      fillRoundRect(c, -w / 2 - 6, -h / 2 - 6, w + 12, h + 24, 4, '#ffffff');
      c.drawImage(thumb, -w / 2, -h / 2, w, h);
      c.restore();
    });
  }
}
