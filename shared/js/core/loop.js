/**
 * @file The animation loop.
 *
 * Once per display frame it advances the game by the elapsed time (in
 * seconds) and then draws it. The game is advanced in steps of at most
 * {@link MAX_STEP}, so the simulation stays steady on a slow device too, and
 * keeps up with real time down to 1 / {@link MAX_FRAME} frames a second (an
 * old phone at 15 frames a second plays as fast as a new one, with the
 * sounds and timers in step). A longer frame (a hitch, a tab coming back to
 * the foreground) is cut short, so the game never jumps far ahead. The loop
 * stops while the tab is hidden, so the game uses no CPU in the background.
 */

/** Longest simulated step, in seconds. */
const MAX_STEP = 0.05;
/** Longest frame that is played in full, in seconds (the rest of a longer one is skipped). */
const MAX_FRAME = 0.1;

export class GameLoop {
  /**
   * @param {(dt: number) => void} update  advances the game by dt seconds (at most MAX_STEP)
   * @param {() => void} draw              draws the game, once per frame
   * @param {(ms: number) => void} [measure]  told how long each frame took to compute and draw
   */
  constructor(update, draw, measure) {
    this.update = update;
    this.draw = draw;
    this.measure = measure;
    this.handle = 0;
    this.last = 0;
    this.running = false;
    this.frame = this.frame.bind(this);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      else if (this.running) this.resume();
    });
  }

  start() {
    this.running = true;
    this.resume();
  }

  stop() {
    this.running = false;
    this.pause();
  }

  /** @private */
  resume() {
    if (this.handle) return;
    this.last = performance.now();
    this.handle = requestAnimationFrame(this.frame);
  }

  /** @private */
  pause() {
    cancelAnimationFrame(this.handle);
    this.handle = 0;
  }

  /**
   * @private
   * @param {number} now
   */
  frame(now) {
    this.handle = requestAnimationFrame(this.frame);
    const start = performance.now();
    let left = Math.min(MAX_FRAME, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    // equal steps, none longer than MAX_STEP (always one, even of 0 s)
    const steps = Math.max(1, Math.ceil(left / MAX_STEP - 1e-9));
    for (let i = 0; i < steps; i++) this.update(left / steps);
    this.draw();
    this.measure?.(performance.now() - start);
  }
}
