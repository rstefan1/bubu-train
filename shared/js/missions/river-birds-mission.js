/**
 * @file Travel mission "the birds of the Danube" (Fetești → Cernavodă,
 * over the Borcea, across the island between the arms and over the Danube).
 *
 * On the banks between the bridges stand the birds of the river, each in
 * its real size against the train: a grey heron and a white stork on their
 * long legs, a pelican, a swan at the water's edge, a cormorant drying its
 * wings, a mallard. Touching
 * one takes its photo: a white flash, and a snapshot of that moment of the
 * game lands in a little album in the corner. The birds stand on the land
 * between the bridges (never in the middle of a bridge), and the train waits
 * for each one (see RoadsideMission).
 *
 * Configuration (besides RoadsideMission's):
 *   birds      the birds in order (see drawRiverBird)
 */

import { fillRoundRect } from '../gfx/shapes.js';
import { drawRiverBird } from '../gfx/summer.js';
import { snapshot } from '../gfx/snapshot.js';
import { RoadsideMission } from './roadside-mission.js';

/** The snapshot taken around a bird (stage units), and its thumbnail (pixels). */
const SHOT_W = 300;
const SHOT_H = 210;
const THUMB_W = 150;
const THUMB_H = 105;
/** How high the middle of each bird is above its feet (at size 1). */
const MIDDLE = { heron: 58, stork: 58, pelican: 44, swan: 30, cormorant: 48, duck: 18 };

export class RiverBirdsMission extends RoadsideMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {import('./roadside-mission.js').RoadsideConfig & {birds: import('../gfx/summer.js').RiverBird[]}} config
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

  /** The birds stand on the banks, never on a bridge. */
  get onLand() {
    return true;
  }

  /** @param {number} index */
  makeThing(index) {
    return { kind: this.config.birds[index % this.config.birds.length] };
  }

  /**
   * How big the birds are drawn: the heron about half as tall as a coach
   * (a little bigger on phones, still smaller than the train).
   */
  get size() {
    return Math.max(0.85, this.ctx.stage.ui * 0.62);
  }

  /**
   * The birds stand a little out in the field, clear of the rails (but above
   * the bottom of a low screen).
   * @param {import('./roadside-mission.js').Thing} th
   */
  yOf(th) {
    return Math.min(super.yOf(th) + 50, this.ctx.stage.viewBottom - 30);
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - (MIDDLE[th.data.kind] ?? 40) * this.size };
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
    const thumb = snapshot(stage, q.x, q.y, SHOT_W, SHOT_H, THUMB_W, THUMB_H, (t, w, h) => {
      // (the screen could not be copied: the photo is drawn instead)
      t.fillStyle = '#9fd3ea';
      t.fillRect(0, 0, w, h);
      drawRiverBird(t, th.data.kind, w / 2, h * 0.9, h / 130, this.time + th.index);   // (a heron about two thirds of the photo)
    });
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
