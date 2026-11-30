/**
 * @file A child on the move: it hops out of its window down into the snow,
 * runs to a spot, and later runs back and hops up into its window again.
 * The missions give it a few moves one after the other (hop, run, wait) and
 * draw the child where the walker says it is, so a child never jumps from
 * one place to another: every move starts where the last one ended.
 *
 * The walker knows nothing about the units: a mission uses whatever
 * coordinates suit it (stage units, or the train's own, so the children
 * stay with the train while the camera pans and zooms).
 */

/** Seconds of a hop (down from a window, or up into one), and how high it arcs. */
export const HOP_TIME = 0.6;
const HOP_ARC = 60;
/** Running speed (units per second), and how much a running child bobs. */
const RUN_SPEED = 280;
const BOB = 7;

/**
 * @typedef {{kind: 'hop' | 'run' | 'wait', x: number, y: number, time: number, arc: number}} Move
 */

export class Walker {
  /**
   * @param {number} x  where the child is (its feet)
   * @param {number} y
   */
  constructor(x, y) {
    this.x = x;
    this.y = y;
    /** @type {Move[]} */
    this.moves = [];
    /** The move in progress: where it started, and for how long it has lasted. */
    this.from = { x, y };
    this.t = 0;
    this.time = 0;
    /** Which way the child looks (1 = right). */
    this.face = 1;
  }

  /**
   * Hops to a point in an arc (out of a window, or up into one).
   * @param {number} x
   * @param {number} y
   * @param {number} [arc]
   */
  hop(x, y, arc = HOP_ARC) {
    this.moves.push({ kind: 'hop', x, y, time: HOP_TIME, arc });
    return this;
  }

  /**
   * Runs to a point.
   * @param {number} x
   * @param {number} y
   */
  run(x, y) {
    this.moves.push({ kind: 'run', x, y, time: -1, arc: 0 });
    return this;
  }

  /**
   * Stands still for a while (e.g. waiting for its turn to get off).
   * @param {number} seconds
   */
  wait(seconds) {
    this.moves.push({ kind: 'wait', x: NaN, y: NaN, time: seconds, arc: 0 });
    return this;
  }

  /** True while it has somewhere to go. */
  get busy() {
    return this.moves.length > 0;
  }

  /** The move in progress, if any. */
  get move() {
    return this.moves[0] ?? null;
  }

  /** How high the child is lifted above (x, y) right now: the arc of a hop, the bob of running. */
  get lift() {
    const m = this.move;
    if (!m || m.kind === 'wait') return 0;
    const u = Math.min(1, this.t / m.time);
    if (m.kind === 'hop') return Math.sin(u * Math.PI) * m.arc;
    return Math.abs(Math.sin(this.time * 14)) * BOB;
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    let left = dt;
    while (left > 0 && this.moves.length) {
      const m = this.moves[0];
      if (m.kind === 'wait') {
        this.t += left;
        if (this.t < m.time) return;
        left = this.t - m.time;
        this.next();
        continue;
      }
      if (m.time < 0) {
        // a run lasts as long as its distance needs
        m.time = Math.max(0.2, Math.hypot(m.x - this.from.x, m.y - this.from.y) / RUN_SPEED);
      }
      if (Math.abs(m.x - this.from.x) > 1) this.face = m.x > this.from.x ? 1 : -1;
      this.t += left;
      const u = Math.min(1, this.t / m.time);
      const e = m.kind === 'hop' ? u : u * u * (3 - 2 * u);
      this.x = this.from.x + (m.x - this.from.x) * e;
      this.y = this.from.y + (m.y - this.from.y) * e;
      if (u < 1) return;
      left = this.t - m.time;
      this.next();
    }
  }

  /** @private */
  next() {
    this.moves.shift();
    this.from = { x: this.x, y: this.y };
    this.t = 0;
  }
}
