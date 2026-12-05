/**
 * @file Biome "canal": the Danube–Black Sea Canal between Medgidia and
 * Constanța, which the railway follows. The low fields of Dobrogea behind
 * the track (as in the plain), and in front of it, between the rails and
 * the child, the canal: its far bank paved with stone, and the water down
 * to the bottom of the screen, so the boats on it are seen all the way.
 *
 * The canal runs from tile to tile at the same height. Where it ends (the
 * next tile is of another landscape) it turns away from the track and goes
 * out of the picture at the bottom, as the Olt does in the gorge: the biome
 * has `ends` (see landscape.js), and under its tiles the flat fill is the
 * water (`deep`) past the place where it has turned.
 */

import { between } from '../../core/random.js';
import { EDGE_MARGIN, NEAR_TILE_BOTTOM, TILE_WIDTH } from './terrain.js';
import { plain } from './plain.js';

/** The far edge of the water, in front of the track (stage units); the canal reaches the bottom of the screen. */
export const CANAL_TOP = 836;
/** The paved far bank, slanting down to the water. */
const BANK = 12;
const WATER_FAR = '#4f8fbf';
const WATER_NEAR = '#3a76a8';
const STONE = '#b9b3a6';
const STONE_SHADE = '#9f998c';
/** How far down the canal turns away where it ends, and how far from the edge it starts turning. */
const TURN = 1800;
const BEND = 620;

/**
 * How far down the canal is at `x`: 0 along it, growing smoothly where it ends.
 * @param {{left: boolean, right: boolean}} ends
 * @param {number} x
 */
function turnAt(ends, x) {
  const ease = (/** @type {number} */ d) => {
    const t = Math.max(0, 1 - d / BEND);
    return t * t * (3 - 2 * t);
  };
  let drop = 0;
  if (ends.left) drop = Math.max(drop, ease(x));
  if (ends.right) drop = Math.max(drop, ease(TILE_WIDTH - x));
  return drop * TURN;
}

/**
 * How far from an edge where the canal ends its far bank crosses the bottom
 * of the tile (found once, by halving).
 */
const GONE = (() => {
  const want = (NEAR_TILE_BOTTOM - CANAL_TOP + BANK) / TURN;
  let lo = 0;
  let hi = BEND;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const t = Math.max(0, 1 - mid / BEND);
    if (t * t * (3 - 2 * t) > want) lo = mid;
    else hi = mid;
  }
  return lo;
})();

/** The stretches under a tile (see `deep`), for each pair of ends: made once. */
const DEEP = new Map();

/** @type {import('./index.js').Biome} */
export const canal = {
  id: 'canal',
  ends: true,

  /**
   * Below the tile: the water, except where the canal has turned away.
   * @param {number} ends
   */
  deep(ends) {
    let out = DEEP.get(ends);
    if (!out) {
      out = [[ends & 1 ? GONE : 0, ends & 2 ? TILE_WIDTH - GONE : TILE_WIDTH, WATER_NEAR]];
      DEEP.set(ends, out);
    }
    return out;
  },

  far: plain.far,
  mid: plain.mid,

  near(c, p) {
    plain.near(c, p);
    drawCanal(c, p);
  },
};

/**
 * The canal in front of the track: the paved far bank, the water (lighter
 * far away) down to the bottom of the tile, with ripples along it.
 * @param {CanvasRenderingContext2D} c
 * @param {import('./terrain.js').PaintContext} p
 */
function drawCanal(c, p) {
  const { rng, ends } = p;
  const top = (/** @type {number} */ x) => CANAL_TOP + turnAt(ends, x);
  const STEP = 32;
  const under = NEAR_TILE_BOTTOM + 10;
  /** @param {number} dy */
  const below = dy => {
    c.beginPath();
    c.moveTo(0, top(0) + dy);
    for (let x = STEP; x <= TILE_WIDTH; x += STEP) c.lineTo(x, top(x) + dy);
    c.lineTo(TILE_WIDTH, under);
    c.lineTo(0, under);
    c.closePath();
  };
  // the stone of the far bank, slanting down to the water
  c.fillStyle = STONE;
  below(-BANK);
  c.fill();
  c.strokeStyle = STONE_SHADE;
  c.lineWidth = 1.5;
  c.beginPath();
  for (let x = 20; x < TILE_WIDTH; x += 46) {
    c.moveTo(x, top(x) - BANK + 1);
    c.lineTo(x - 6, top(x) - 1);
  }
  c.stroke();
  // the water, down to the bottom of the tile
  const g = c.createLinearGradient(0, CANAL_TOP, 0, NEAR_TILE_BOTTOM);
  g.addColorStop(0, WATER_FAR);
  g.addColorStop(1, WATER_NEAR);
  c.fillStyle = g;
  below(0);
  c.fill();
  // the shadow of the bank on the water
  c.fillStyle = 'rgba(20,50,80,0.18)';
  c.beginPath();
  c.moveTo(0, top(0));
  for (let x = STEP; x <= TILE_WIDTH; x += STEP) c.lineTo(x, top(x));
  for (let x = TILE_WIDTH; x >= 0; x -= STEP) c.lineTo(x, top(x) + 6);
  c.closePath();
  c.fill();
  // ripples, along the canal
  c.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 40; i++) {
    const x = between(rng, EDGE_MARGIN, TILE_WIDTH - EDGE_MARGIN - 40);
    const y = between(rng, top(x) + 12, NEAR_TILE_BOTTOM - 6);
    if (y < NEAR_TILE_BOTTOM - 4) c.fillRect(x, y, between(rng, 16, 44), 2.5);
  }
}
