/**
 * @file Photos of the game: a small copy of part of the screen, for the
 * albums of the photo missions.
 *
 * The part copied is kept inside the canvas (a picture taken at the edge of
 * the screen is moved in a little): some browsers (WebKit, so every browser
 * on an iPhone) copy nothing at all from a part that is partly outside it.
 * When the copy cannot be made anyway (the device has no memory left for
 * another canvas, for example), the mission draws the photo itself instead
 * (see `fallback`), so that no photo the child took is ever lost.
 */

/**
 * @param {import('../core/stage.js').Stage} stage
 * @param {number} cx      middle of the photo, stage units
 * @param {number} cy
 * @param {number} shotW   size of the part of the screen photographed, stage units
 * @param {number} shotH
 * @param {number} thumbW  size of the photo, pixels
 * @param {number} thumbH
 * @param {(c: CanvasRenderingContext2D, w: number, h: number) => void} fallback
 *        draws the photo when the screen cannot be copied
 * @returns {HTMLCanvasElement}
 */
export function snapshot(stage, cx, cy, shotW, shotH, thumbW, thumbH, fallback) {
  const thumb = document.createElement('canvas');
  thumb.width = thumbW;
  thumb.height = thumbH;
  const t = thumb.getContext('2d');
  if (!t) return thumb;   // (no memory even for the photo: an empty white one in the album)
  const k = stage.scale * stage.dpr;
  const src = stage.canvas;
  const w = Math.min(shotW * k, src.width);
  const h = Math.min(shotH * k, src.height);
  const sx = Math.min(Math.max(0, (cx - shotW / 2) * k + stage.offsetX * stage.dpr), src.width - w);
  const sy = Math.min(Math.max(0, (cy - shotH / 2) * k + stage.offsetY * stage.dpr), src.height - h);
  try {
    t.drawImage(src, sx, sy, w, h, 0, 0, thumbW, thumbH);
    return thumb;
  } catch {
    t.clearRect(0, 0, thumbW, thumbH);
    fallback(t, thumbW, thumbH);
    return thumb;
  }
}
