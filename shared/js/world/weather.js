/**
 * @file Falling snow.
 *
 * A fixed pool of flakes is allocated once; the intensity (0..1) decides how
 * many of them are visible, so snow can start gently, grow into a real
 * snowfall and stop again without allocating anything. Flakes drift
 * backwards relative to the moving train, which gives a strong feeling of
 * speed. All flakes are drawn as a single path (one fill per frame).
 */

import { TAU } from '../core/math.js';

/**
 * @typedef {object} Flake
 * @property {number} x
 * @property {number} y
 * @property {number} r       radius
 * @property {number} fall    vertical speed
 * @property {number} depth   0 (far, slow) .. 1 (near, fast)
 * @property {number} phase
 */

export class Snowfall {
  /**
   * @param {import('../core/stage.js').Stage} stage
   * @param {number} maxFlakes
   */
  constructor(stage, maxFlakes) {
    this.stage = stage;
    /** @type {Flake[]} */
    this.flakes = Array.from({ length: maxFlakes }, () => this.spawn(this.blank(), true));
    this.intensity = 0;
  }

  /**
   * @private
   * @returns {Flake}
   */
  blank() {
    return { x: 0, y: 0, r: 0, fall: 0, depth: 0, phase: 0 };
  }

  /**
   * Gives a flake a new start (the same object: no new one in every frame).
   * @private
   * @param {Flake} f
   * @param {boolean} anywhere  true: anywhere on screen; false: above the top
   * @returns {Flake}
   */
  spawn(f, anywhere) {
    const { viewTop, viewBottom, width } = this.stage;
    const depth = Math.random();
    f.x = Math.random() * (width + 400) - 200;
    f.y = anywhere ? viewTop + Math.random() * (viewBottom - viewTop) : viewTop - 10 - Math.random() * 60;
    f.r = 1.6 + depth * 3.8;
    f.fall = 40 + depth * 70;
    f.depth = depth;
    f.phase = Math.random() * TAU;
    return f;
  }

  /**
   * @param {number} dt
   * @param {number} intensity  0..2 (1 = ordinary snowfall, 2 = blizzard)
   * @param {number} trainSpeed world units per second (flakes drift backwards)
   * @param {number} time
   */
  update(dt, intensity, trainSpeed, time) {
    this.intensity = intensity;
    if (intensity <= 0.001) return;
    const { viewBottom, width } = this.stage;
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      f.y += f.fall * dt;
      f.x += (Math.sin(time * 0.9 + f.phase) * 16 - trainSpeed * (0.15 + 0.5 * f.depth)) * dt;
      if (f.y > viewBottom + 10) this.spawn(f, false);
      else if (f.x < -220) f.x += width + 440;
      else if (f.x > width + 220) f.x -= width + 440;
    }
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    // intensity 1 is an ordinary snowfall (half of the pool), 2 a blizzard
    const n = Math.min(this.flakes.length, Math.round(this.flakes.length * 0.5 * this.intensity));
    if (n === 0) return;
    c.fillStyle = 'rgba(255,255,255,0.88)';
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const f = this.flakes[i];
      c.moveTo(f.x + f.r, f.y);
      c.arc(f.x, f.y, f.r, 0, TAU);
    }
    c.fill();
  }
}
