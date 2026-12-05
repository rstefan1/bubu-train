/**
 * @file Travel mission "the storks fly south" (Tălmaciu → Podu Olt, through
 * the orchards and over the Olt).
 *
 * In autumn the storks gather before their long journey to Africa. They
 * stand in the fields by the line; a touch sends one up into the sky, where
 * it flies to its place in the flock, a V that grows high above the train
 * as the storks join it. The train waits for each stork (RoadsideMission).
 *
 * Configuration: see RoadsideMission (count, pace, doneText).
 */

import { clamp } from '../core/math.js';
import { fillCircle } from '../gfx/shapes.js';
import { RoadsideMission } from './roadside-mission.js';

/** Seconds a stork takes from the field to its place in the V. */
const RISE = 1.6;

/**
 * A white stork, its feet on (x, y) standing, or centred on (x, y) flying
 * (from the side, neck stretched forward, its wing beating), facing left.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s      1 ≈ 100 units tall standing
 * @param {boolean} flying
 * @param {number} flap   0..1
 */
export function drawStork(c, x, y, s, flying, flap) {
  c.lineCap = 'round';
  if (!flying) {
    c.strokeStyle = '#e53935';
    c.lineWidth = 3 * s;
    c.beginPath();
    c.moveTo(x - 4 * s, y);
    c.lineTo(x - 2 * s, y - 42 * s);
    c.moveTo(x + 6 * s, y);
    c.lineTo(x + 3 * s, y - 42 * s);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(x + 2 * s, y - 56 * s, 22 * s, 13 * s, -0.15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#212121';
    c.beginPath();
    c.ellipse(x + 12 * s, y - 52 * s, 16 * s, 7 * s, -0.25, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 7 * s;
    c.beginPath();
    c.moveTo(x - 14 * s, y - 62 * s);
    c.lineTo(x - 18 * s, y - 84 * s);
    c.stroke();
    c.fillStyle = '#ffffff';
    fillCircle(c, x - 18 * s, y - 88 * s, 6 * s);
    c.strokeStyle = '#e53935';
    c.lineWidth = 3 * s;
    c.beginPath();
    c.moveTo(x - 22 * s, y - 88 * s);
    c.lineTo(x - 40 * s, y - 82 * s);
    c.stroke();
    return;
  }
  // seen from the side: the body, the neck stretched forward, the legs trailing behind
  c.strokeStyle = '#e53935';
  c.lineWidth = 3 * s;
  c.beginPath();
  c.moveTo(x + 16 * s, y + 2 * s);
  c.lineTo(x + 46 * s, y + 6 * s);
  c.moveTo(x - 38 * s, y - 3 * s);
  c.lineTo(x - 56 * s, y);
  c.stroke();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 6 * s;
  c.beginPath();
  c.moveTo(x - 10 * s, y);
  c.lineTo(x - 36 * s, y - 3 * s);
  c.stroke();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.ellipse(x, y, 20 * s, 8 * s, 0, 0, Math.PI * 2);
  c.fill();
  fillCircle(c, x - 37 * s, y - 3 * s, 5 * s);
  // the wing, beating: up at flap 1, down at 0; white, with black flight feathers
  const tip = (flap - 0.5) * 2;
  const wx = x + 4 * s;
  const wy = y - 3 * s;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(wx - 12 * s, wy);
  c.quadraticCurveTo(wx - 4 * s, wy - 26 * s * tip, wx + 6 * s, wy - 44 * s * tip);
  c.lineTo(wx + 16 * s, wy - 40 * s * tip);
  c.quadraticCurveTo(wx + 12 * s, wy - 18 * s * tip, wx + 12 * s, wy);
  c.closePath();
  c.fill();
  c.fillStyle = '#212121';
  c.beginPath();
  c.moveTo(wx + 1 * s, wy - 34 * s * tip);
  c.lineTo(wx + 6 * s, wy - 44 * s * tip);
  c.lineTo(wx + 16 * s, wy - 40 * s * tip);
  c.lineTo(wx + 13 * s, wy - 28 * s * tip);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.15)';
  c.lineWidth = 1.5 * s;
  c.beginPath();
  c.ellipse(x, y, 20 * s, 8 * s, 0, 0, Math.PI * 2);
  c.stroke();
}

export class StorksMission extends RoadsideMission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {import('./roadside-mission.js').RoadsideConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    /** The height of the V's tip on the stage (NaN until the first frame). */
    this.vTop = NaN;
  }

  get icon() {
    return '🐦';
  }

  /** The storks stand in the fields, never on the bridge over the Olt. */
  get onLand() {
    return true;
  }

  /** How big the storks are drawn (bigger on phones). */
  get size() {
    return Math.max(1.2, this.ctx.stage.ui * 1.1);
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - 55 * this.size };
  }

  /**
   * Where the V should fly: under the HUD, and under an announcement while
   * one is shown (it glides there, never jumps).
   * @private
   */
  get vTarget() {
    const { stage, hud } = this.ctx;
    return stage.toStage(0, Math.max(hud.hudBottom, hud.cardBottom || 0)).y + 70 * this.size;
  }

  /** @param {number} dt */
  update(dt) {
    super.update(dt);
    const want = this.vTarget;
    this.vTop = Number.isFinite(this.vTop) ? this.vTop + (want - this.vTop) * Math.min(1, dt * 3) : want;
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  markDone(th) {
    super.markDone(th);
    th.data.from = this.centerOf(th);
    th.data.slot = this.found - 1;
    this.sound('whoosh', th.data.from.x);
  }

  /**
   * The place of a stork in the V, high in the sky (the V flies to the left,
   * its tip first, with a gentle rise and fall).
   * @param {number} slot
   */
  slotAt(slot) {
    const { stage } = this.ctx;
    const s = this.size;
    const top = this.vTop;
    // the V points the way the train goes (to the right): its tip ahead, the rows trailing behind
    const tipX = stage.viewLeft + (stage.viewRight - stage.viewLeft) * 0.62;
    const row = Math.ceil(slot / 2);
    const side = slot === 0 ? 0 : slot % 2 ? -1 : 1;
    return { x: tipX - row * 70 * s, y: top + side * row * 42 * s + Math.sin(this.time * 1.3) * 8 };
  }

  /**
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {
    if (th.state === 'waiting') drawStork(c, x, y, this.size, false, 0);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    super.draw(c);
    // the storks that flew up: on their way to the V, or in it
    const s = this.size;
    for (const th of this.things) {
      if (th.state !== 'done') continue;
      const to = this.slotAt(th.data.slot);
      const u = clamp(th.t / RISE, 0, 1);
      const e = u * u * (3 - 2 * u);
      const x = th.data.from.x + (to.x - th.data.from.x) * e;
      const y = th.data.from.y + (to.y - th.data.from.y) * e - Math.sin(u * Math.PI) * 80;
      // (drawn facing left: mirrored, so it flies with the train)
      c.save();
      c.translate(x, y);
      c.scale(-1, 1);
      drawStork(c, 0, 0, s * 0.85, true, (Math.sin(this.time * (u < 1 ? 10 : 4) + th.index) + 1) / 2);
      c.restore();
    }
  }
}
