/**
 * @file The drawing stage: a full-window canvas with a resolution-independent
 * coordinate system.
 *
 * Every scene is drawn in "stage units". The stage is always
 * {@link STAGE_HEIGHT} units high; its width follows the shape of the window
 * (between {@link MIN_WIDTH} and {@link MAX_WIDTH}), so the game fills the
 * window without black bars on any laptop, tablet or phone.
 *
 * On windows that are taller than wide (phones held upright) the stage is
 * MIN_WIDTH wide and the window shows more than 900 units vertically:
 * `viewTop` (negative) and `viewBottom` (> 900) tell the scene how far the
 * visible area extends, so the sky can continue upwards and the ground
 * downwards.
 */

import { clamp } from './math.js';
import { Emitter } from './emitter.js';

export const STAGE_HEIGHT = 900;
export const MIN_WIDTH = 900;
export const MAX_WIDTH = 2400;

/** Device pixel ratio cap: sharper than this is invisible but costs a lot. */
const MAX_DPR = 2;
/** The least the density is lowered to when frames take too long (see {@link Stage#reportWork}). */
const MIN_DPR = 1;
/**
 * Milliseconds a frame may take to compute and draw (the median of a sample)
 * before the canvas gets fewer pixels. A browser that draws the canvas on the
 * graphics card (Chrome) spends a millisecond or two; one that draws it on
 * the processor (Firefox on many phones) spends time for every pixel, and at
 * full density takes longer than a frame lasts.
 */
const WORK_BUDGET = 10;
/** What a lowered density aims at, in milliseconds a frame. */
const WORK_TARGET = 7;
/** Frames in one sample of the work. */
const SAMPLE_FRAMES = 60;
/** Frames not sampled after the canvas changes (the landscape is painted again meanwhile). */
const SETTLE_FRAMES = 90;

/**
 * Milliseconds not sampled after the child comes back from another tab: the
 * browser wakes up the page and its pictures, so any device is slow then.
 */
const RETURN_REST = 4000;

/**
 * Screen pixels per stage unit below which what the child must see or touch
 * on the canvas is drawn bigger (see {@link Stage#ui}): laptops and tablets
 * stay above it, phones (about 0.43) fall below it.
 */
const UI_SCALE = 0.72;
/** The most that {@link Stage#ui} enlarges. */
const MAX_UI = 1.8;

export class Stage extends Emitter {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    super();
    this.canvas = canvas;
    // opaque: every frame paints all of it, and the browser need not blend it with the page
    this.ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { alpha: false }));
    this.height = STAGE_HEIGHT;
    this.width = 1600;
    /** Screen pixels per stage unit. */
    this.scale = 1;
    /** Device pixels per CSS pixel (capped). */
    this.dpr = 1;
    /** The density cap now: lowered when the device draws too slowly (see reportWork). */
    this.maxDpr = MAX_DPR;
    /** @private the work of the frames sampled so far, in milliseconds */
    this.samples = [];
    /** @private frames still to let pass before sampling */
    this.settle = SETTLE_FRAMES;
    /** @private nothing is sampled before this time (see {@link RETURN_REST}) */
    this.restUntil = 0;
    /** @private the density before the last lowering and the work it took, while its effect is being checked */
    this.lowered = null;
    /** @private set once lowering did not help: the density stays as it is */
    this.adaptive = true;
    this.offsetX = 0;
    this.offsetY = 0;
    this.viewTop = 0;
    this.viewBottom = STAGE_HEIGHT;
    /** How far the world's camera has moved in (set by the world view; 1: not at all). */
    this.zoom = 1;

    /** The window's size and density last measured ("w|h|dpr"): a resize that changes none of them does nothing. */
    this.measured = '';
    // one window change often fires several events (resize, the visual
    // viewport, a rotation): they are answered once, before the next frame
    let queued = false;
    const onResize = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        this.resize();
      });
    };
    window.addEventListener('resize', onResize);
    // Some mobile browsers report the new size slightly after rotating.
    window.addEventListener('orientationchange', () => setTimeout(onResize, 300));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', () => {
      this.samples.length = 0;
      this.restUntil = performance.now() + RETURN_REST;
    });
    this.resize();
  }

  /**
   * Recomputes the mapping between stage units and the window (nothing
   * happens if the window's size and density are the same as before:
   * resizing the canvas clears it and costs time).
   */
  resize() {
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    const measured = `${cw}|${ch}|${dpr}`;
    if (measured === this.measured) return;
    this.measured = measured;
    this.dpr = dpr;
    this.samples.length = 0;
    this.settle = SETTLE_FRAMES;
    this.canvas.width = Math.max(1, Math.round(cw * this.dpr));
    this.canvas.height = Math.max(1, Math.round(ch * this.dpr));

    this.width = clamp((STAGE_HEIGHT * cw) / Math.max(1, ch), MIN_WIDTH, MAX_WIDTH);
    this.scale = Math.min(cw / this.width, ch / STAGE_HEIGHT);
    this.offsetX = (cw - this.width * this.scale) / 2;
    // On tall screens keep the stage slightly below the middle: the extra
    // room above shows more sky, which looks better than extra ground.
    const free = ch - STAGE_HEIGHT * this.scale;
    this.offsetY = free > 0 ? free * 0.6 : free / 2;
    this.viewTop = -this.offsetY / this.scale;
    this.viewBottom = (ch - this.offsetY) / this.scale;
    this.emit('resize', this);
  }

  /**
   * Notes how long a frame took to compute and draw (called by the loop once
   * a frame). When the median of a sample is over {@link WORK_BUDGET}, the
   * canvas gets fewer pixels: the work grows about with their number (the
   * square of the density), so the density is lowered in one step to what
   * should take about {@link WORK_TARGET}. If the next sample is hardly
   * faster, the time does not go on pixels: the density is put back and left
   * alone. It is never raised again during a visit (it would only go up and
   * down).
   * @param {number} ms
   */
  reportWork(ms) {
    if (!this.adaptive) return;
    if (performance.now() < this.restUntil) return;
    if (this.settle > 0) {
      this.settle--;
      return;
    }
    this.samples.push(ms);
    if (this.samples.length < SAMPLE_FRAMES) return;
    const sorted = this.samples.sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1];
    this.samples.length = 0;
    const lowered = this.lowered;
    this.lowered = null;
    if (lowered && median > lowered.median * 0.8) {
      this.adaptive = false;
      this.setMaxDpr(lowered.dpr);
      return;
    }
    if (median <= WORK_BUDGET || this.dpr <= MIN_DPR) return;
    const aim = Math.floor(this.dpr * Math.sqrt(WORK_TARGET / median) * 4) / 4;
    this.lowered = { dpr: this.dpr, median };
    this.setMaxDpr(clamp(aim, MIN_DPR, this.dpr - 0.25));
  }

  /**
   * @private
   * @param {number} cap
   */
  setMaxDpr(cap) {
    this.maxDpr = cap;
    this.measured = '';
    this.resize();
  }

  /** Device pixels per stage unit (what offscreen canvases should use). */
  get pixelRatio() {
    return this.scale * this.dpr;
  }

  /**
   * How much bigger the missions draw the things the child must see or
   * touch (buttons, signs, targets, their texts): 1 on laptops and tablets,
   * up to {@link MAX_UI} on phones, where the whole stage is shrunk to fit
   * a small screen and they would otherwise be too small for a finger.
   */
  get ui() {
    return clamp(UI_SCALE / this.scale, 1, MAX_UI);
  }

  /**
   * {@link ui} for what is drawn through the camera's zoom (hint notes over
   * the world): the same size on screen whether the camera has moved in or not.
   */
  get zoomedUi() {
    return this.ui / this.zoom;
  }

  /** Width of the visible area in stage units (may exceed `width`). */
  get viewLeft() {
    return -this.offsetX / this.scale;
  }

  get viewRight() {
    return this.width + this.offsetX / this.scale;
  }

  /**
   * Converts a pointer position (CSS pixels) to stage units.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{x: number, y: number}}
   */
  toStage(clientX, clientY) {
    return {
      x: (clientX - this.offsetX) / this.scale,
      y: (clientY - this.offsetY) / this.scale,
    };
  }

  /**
   * Fills the bands left and right of the stage (on windows wider than
   * {@link MAX_WIDTH} allows), the only part of the canvas the world does not
   * paint: the rest needs no clearing before a frame.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} color
   */
  fillBars(ctx, color) {
    if (this.offsetX <= 0) return;
    const w = Math.ceil(this.offsetX * this.dpr) + 1;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, this.canvas.height);
    ctx.fillRect(this.canvas.width - w, 0, w, this.canvas.height);
    ctx.restore();
  }

  /**
   * Sets the transform of a context so that it draws in stage units.
   * @param {CanvasRenderingContext2D} ctx
   */
  applyTransform(ctx) {
    const k = this.pixelRatio;
    ctx.setTransform(k, 0, 0, k, this.offsetX * this.dpr, this.offsetY * this.dpr);
  }
}
