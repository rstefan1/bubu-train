/**
 * @file Firs painted once and copied.
 *
 * The features along the line (the valleys under the viaducts, the
 * mountains of the tunnels) are drawn again in every frame, and they are
 * full of firs. A fir drawn as paths costs about 25 canvas calls; on the
 * spring journey, with a tunnel or a viaduct on screen most of the time,
 * the firs were most of the drawing work of a frame and made old devices
 * stutter. Copied from a sprite, a fir costs one call.
 *
 * A sprite is painted at a few fixed heights (2^(1/4) ≈ 1.19 apart) and
 * shrunk to the fir's height when copied, so a handful of sprites serves
 * every size; and at a few fixed densities, the next one up from the
 * canvas's, so it stays sharp when a mission zooms in.
 */

import { createOffscreen, releaseCanvas } from '../core/canvas-cache.js';
import { drawFir } from './shapes.js';

/** Heights per doubling: a sprite is shrunk by at most 2^(1/4) when copied. */
const STEPS_PER_OCTAVE = 4;
/** The densities (device pixels per stage unit) sprites are painted at. */
const SCALES = [1, 1.5, 2, 3, 4];
/** Half a fir's width per unit of its height (its widest tier, see drawFir), with a hair to spare. */
const HALF_WIDTH = 0.46;
/** Empty margin around a sprite (stage units at the sprite's height), so its edges are never cut. */
const PAD = 2;
/** Sprites kept at most (a journey uses about fifteen per density); past that they are all painted anew. */
const MAX_SPRITES = 64;

/** @type {Map<string, HTMLCanvasElement>} */
const sprites = new Map();

/**
 * The density to paint firs at for a canvas: the next fixed one up from its
 * current scale. Asked once per drawing pass (it reads the transform).
 * @param {CanvasRenderingContext2D} c
 */
export function firScaleOf(c) {
  const m = c.getTransform();
  const s = Math.hypot(m.a, m.b);
  return SCALES.find(k => k >= s * 0.98) ?? SCALES[SCALES.length - 1];
}

/**
 * Draws a fir as drawFir would, copied from a sprite.
 * @param {CanvasRenderingContext2D} c
 * @param {number} scale  from firScaleOf
 * @param {number} x
 * @param {number} groundY
 * @param {number} h
 * @param {{color?: string, shade?: string, snowy?: boolean, snow?: string}} [o]
 */
export function drawFirSprite(c, scale, x, groundY, h, o = {}) {
  if (h <= 0) return;
  const size = 2 ** (Math.ceil(Math.log2(h) * STEPS_PER_OCTAVE - 1e-9) / STEPS_PER_OCTAVE);
  const key = `${o.color ?? ''}|${o.shade ?? ''}|${o.snowy ? o.snow ?? 's' : ''}|${size.toFixed(2)}|${scale}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    if (sprites.size >= MAX_SPRITES) {
      for (const old of sprites.values()) releaseCanvas(old);
      sprites.clear();
    }
    const half = size * HALF_WIDTH + PAD;
    const painted = createOffscreen({ x: -half, y: -size - PAD, width: 2 * half, height: size + 2 * PAD, ratio: scale });
    drawFir(painted.ctx, 0, 0, size, o);
    sprite = painted.canvas;
    sprites.set(key, sprite);
  }
  // (from the canvas's whole pixels, so the copy is not stretched by the rounding up)
  const k = h / (size * scale);
  const half = (size * HALF_WIDTH + PAD) * (h / size);
  c.drawImage(sprite, x - half, groundY - (size + PAD) * (h / size), sprite.width * k, sprite.height * k);
}
