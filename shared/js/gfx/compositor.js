/**
 * @file Tinting of horizontal bands of the scene.
 *
 * The time of day (golden afternoon, sunset, night, sunrise) is rendered by
 * laying translucent colour washes over the drawings — but only over the
 * drawings, not over the transparent parts (otherwise the sky behind a
 * mountain range would be tinted twice). The compositor draws a band into a
 * scratch canvas, washes it with `source-atop` (which only touches pixels
 * that are already painted) and copies the band back.
 *
 * When there is nothing to tint (daytime), the band is drawn directly, so
 * the common case costs nothing extra. Several washes (e.g. a layer's haze
 * and the time of day) are first merged into one, so a band is washed with a
 * single fill: laying colour A at alpha a, then colour B at alpha b, is the
 * same as laying one colour C at alpha c, with
 *   c = 1 − (1 − a)(1 − b)   and   C = (A·a·(1 − b) + B·b) / c.
 */

/**
 * @typedef {object} Wash
 * @property {string} color  CSS colour
 * @property {number} alpha  0..1; washes under 0.003 are skipped
 * @property {import('./color.js').Rgb} [rgb]  the same colour as numbers (lets washes be merged)
 */

/**
 * Merges washes into one with the same effect (see the file comment).
 * Washes without numbers are kept as they are.
 * @param {ReadonlyArray<Wash>} washes  the active ones, in order
 * @returns {ReadonlyArray<Wash>}
 */
export function mergeWashes(washes) {
  if (washes.length < 2 || washes.some(w => !w.rgb)) return washes;
  let alpha = 0;
  let rgb = [0, 0, 0];
  for (const w of washes) {
    const a = Math.min(1, w.alpha);
    const next = 1 - (1 - alpha) * (1 - a);
    const src = /** @type {import('./color.js').Rgb} */ (w.rgb);
    rgb = rgb.map((v, i) => (v * alpha * (1 - a) + src[i] * a) / next);
    alpha = next;
  }
  const color = `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`;
  return [{ color, alpha, rgb: /** @type {import('./color.js').Rgb} */ (rgb) }];
}

/**
 * Frames without a tint after which the scratch canvas gives its memory back
 * (about ten seconds; the daytime journeys never need it).
 */
const IDLE_FRAMES = 600;
/** Scratch canvases kept at most (the bands of one frame: the landscape, the train's small parts). */
const MAX_SCRATCH = 4;

export class BandCompositor {
  constructor() {
    /**
     * The scratch canvases, each about as large as the bands painted in it:
     * made only when a band is first tinted. (Copying a canvas onto the
     * screen costs as much as the whole canvas, whatever part of it is
     * copied: a small band — the train's garlands, Bubu — must not go
     * through a canvas as large as the screen.)
     * @type {Array<{canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, usedIn: number}>}
     */
    this.scratch = [];
    /** The size of the main canvas. */
    this.width = 0;
    this.height = 0;
    /** Frames drawn (see resize). */
    this.frame = 0;
  }

  /**
   * Notes the size of the main canvas (once per frame); a scratch canvas
   * unused for a while gives its memory back.
   * @param {HTMLCanvasElement} target
   */
  resize(target) {
    this.width = target.width;
    this.height = target.height;
    this.frame++;
    for (const s of this.scratch) {
      if (this.frame - s.usedIn > IDLE_FRAMES) {
        s.canvas.width = 0;
        s.canvas.height = 0;
      }
    }
    this.scratch = this.scratch.filter(s => s.canvas.width > 0);
  }

  /**
   * A scratch canvas of at least w × h pixels, not much larger.
   * @private
   * @param {number} w
   * @param {number} h
   */
  pick(w, h) {
    let best = null;
    for (const s of this.scratch) {
      const c = s.canvas;
      if (c.width < w || c.height < h || c.width * c.height > 2 * w * h + 64 * 64 * 4) continue;
      if (!best || c.width * c.height < best.canvas.width * best.canvas.height) best = s;
    }
    if (!best) {
      if (this.scratch.length >= MAX_SCRATCH) {
        // the one unused longest makes room
        const old = this.scratch.reduce((a, b) => (a.usedIn <= b.usedIn ? a : b));
        old.canvas.width = 0;
        old.canvas.height = 0;
        this.scratch.splice(this.scratch.indexOf(old), 1);
      }
      const canvas = document.createElement('canvas');
      // (a little larger: a band that grows by a few rows finds it again)
      canvas.width = Math.min(Math.max(w, this.width), Math.ceil(w / 64) * 64 + 64);
      canvas.height = Math.ceil(h / 32) * 32 + 32;
      best = { canvas, ctx: /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), usedIn: this.frame };
      this.scratch.push(best);
    }
    best.usedIn = this.frame;
    return best;
  }

  /**
   * Draws a band of the scene, tinted with the given washes.
   *
   * `paint` must stay inside [top, bottom] (in the current user space of
   * `ctx`): only those rows are copied back.
   *
   * @param {CanvasRenderingContext2D} ctx  destination (its transform is reused)
   * @param {number} top
   * @param {number} bottom
   * @param {(c: CanvasRenderingContext2D) => void} paint
   * @param {ReadonlyArray<Wash>} washes
   * @param {number} [left]   (with `right`) only this part of the rows: `paint`
   *                          must then stay inside it too (a small box costs little)
   * @param {number} [right]
   */
  draw(ctx, top, bottom, paint, washes, left, right) {
    const active = mergeWashes(washes.filter(w => w.alpha > 0.003));
    if (active.length === 0) {
      paint(ctx);
      return;
    }
    // (the main canvas's size, also when the world was not drawn yet: see resize)
    const width = this.width || ctx.canvas.width;
    const height = this.height || ctx.canvas.height;
    const m = ctx.getTransform();
    const y0 = Math.max(0, Math.floor(m.d * top + m.f));
    const y1 = Math.min(height, Math.ceil(m.d * bottom + m.f));
    if (y1 <= y0) return;
    const x0 = left === undefined ? 0 : Math.max(0, Math.floor(m.a * left + m.e));
    const x1 = right === undefined ? width : Math.min(width, Math.ceil(m.a * right + m.e));
    if (x1 <= x0) return;
    const w = x1 - x0;
    const h = y1 - y0;
    const { canvas: buffer, ctx: b } = this.pick(w, h);

    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalAlpha = 1;
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, w, h);

    // the band's corner at the scratch canvas's corner
    b.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
    b.save();
    paint(b);
    b.restore();

    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = 'source-atop';
    for (const wash of active) {
      b.globalAlpha = Math.min(1, wash.alpha);
      b.fillStyle = wash.color;
      b.fillRect(0, 0, w, h);
    }
    b.globalAlpha = 1;
    b.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(buffer, 0, 0, w, h, x0, y0, w, h);
    ctx.restore();
  }
}
