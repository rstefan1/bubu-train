/**
 * @file Pointer input on the canvas, in stage units.
 *
 * Mouse, pen and touch are handled the same way (Pointer Events), so every
 * mission works on laptops, tablets and phones without special cases.
 * Listeners receive positions already converted to stage units.
 */

import { Emitter } from './emitter.js';

/**
 * @typedef {object} PointerInfo
 * @property {number} x       stage units
 * @property {number} y       stage units
 * @property {string} type    "mouse" | "touch" | "pen"
 */

export class PointerInput extends Emitter {
  /** @param {import('./stage.js').Stage} stage */
  constructor(stage) {
    super();
    this.stage = stage;
    this.down = false;
    /**
     * The pointer the child is pressing with (the first finger down); the
     * others are ignored until it is lifted, so a second finger (or a palm)
     * never starts, moves or ends a drag of its own.
     * @type {number | null}
     */
    this.active = null;
    /** @type {PointerInfo} */
    this.last = { x: 0, y: 0, type: 'mouse' };
    const canvas = stage.canvas;
    canvas.addEventListener('pointerdown', e => {
      if (this.active !== null) {
        if (!e.isPrimary) return;
        // a primary pointer while one is held: the end of the last press was lost
        // (a mouse button let go outside the window), so it ends here first
        this.release();
        this.emit('up', this.last);
      }
      this.active = e.pointerId;
      this.down = true;
      this.emit('down', this.info(e));
    });
    // a mouse also moves without a button pressed (hovering); a finger only while it presses
    canvas.addEventListener('pointermove', e => {
      if (this.active === null || e.pointerId === this.active) this.emit('move', this.info(e));
    });
    window.addEventListener('pointerup', e => {
      if (e.pointerId !== this.active) return;
      this.release();
      this.emit('up', this.info(e));
    });
    // the browser took the pointer away (a system gesture, a call coming in):
    // the press ends where the pointer was last seen, so no drag stays stuck
    window.addEventListener('pointercancel', e => {
      if (e.pointerId !== this.active) return;
      this.release();
      this.emit('up', this.last);
    });
  }

  /** @private */
  release() {
    this.active = null;
    this.down = false;
  }

  /**
   * @private
   * @param {PointerEvent} e
   * @returns {PointerInfo}
   */
  info(e) {
    const p = this.stage.toStage(e.clientX, e.clientY);
    this.last = { x: p.x, y: p.y, type: e.pointerType || 'mouse' };
    return this.last;
  }
}
