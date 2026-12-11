/**
 * @file Biome "gorge": the narrow valley of the Olt through the Southern
 * Carpathians (between Turnu Roșu and Călimănești). Tall, steep mountains
 * close by, with grey crags; their slopes covered with the crowns of the
 * leafy forest (copper and gold in autumn); next to the track big trees,
 * rocks and the crags of the cutting; and the Olt in front of the track,
 * between the rails and the child, so it is seen all the way.
 *
 * The river runs from tile to tile at the same height. Where the gorge
 * ends (the next tile is of another landscape), it turns away from the
 * track and goes out of the picture at the bottom, instead of stopping
 * with a cut: the biome has `ends` (see landscape.js).
 *
 * The crowns take the colours of the season's palette (`canopy`), as in
 * the woods.
 */

import { TAU } from '../../core/math.js';
import { between, choose } from '../../core/random.js';
import { drawLeafyTree } from '../../gfx/shapes.js';
import { drawFirSprite, firScaleOf } from '../../gfx/fir-sprites.js';
import {
  EDGE_MARGIN, EDGE_Y, TILE_WIDTH,
  drawForegroundTufts, drawMountainRange, drawNearGround, drawTree, fillUnder, softRidge,
} from './terrain.js';

/** Half the width of a leafy tree (its crown), per unit of its height (see drawLeafyTree). */
const CROWN_HALF = 0.36;
/** The banks of the river, in front of the track (stage units). */
const RIVER_TOP = 818;
const RIVER_BOTTOM = 912;
/** How far down the river turns away where the gorge ends: below the bottom of the tile. */
const RIVER_TURN = 300;
/** How far from the edge it starts turning. */
const RIVER_BEND = 520;
const RIVER_FAR = '#5d97c2';
const RIVER_NEAR = '#3f78a6';
/** The pebbles of the banks. */
const SHINGLE = '#b9ae96';
/** The grey rock of the crags. */
const CRAG = '#9a958c';
const CRAG_SHADE = '#7f7a72';

/** @type {import('./index.js').Biome} */
export const gorge = {
  id: 'gorge',
  ends: true,

  far(c, p) {
    drawMountainRange(c, p, { count: 8, height: [230, 380], width: [300, 520], bottom: 720, snowLine: 0.2 });
  },

  mid(c, p) {
    const firScale = firScaleOf(c);   // (the many small firs copied from sprites: the tile is painted in a moment)
    const { rng, pal } = p;
    const colors = pal.canopy ?? pal.crowns ?? [pal.bare];
    // a steep slope that rises high above the river
    const ridge = softRidge(rng, EDGE_Y.mid, 330, 4);
    fillUnder(c, ridge, 800, pal.midShade);
    // grey crags sticking out of the forest
    for (let i = 0; i < 4; i++) {
      const x = between(rng, EDGE_MARGIN + 60, TILE_WIDTH - EDGE_MARGIN - 60);
      const top = ridge(x) + between(rng, 10, 60);
      const w = between(rng, 40, 80);
      c.fillStyle = CRAG;
      c.beginPath();
      c.moveTo(x - w, top + 120);
      c.lineTo(x - w * 0.3, top);
      c.lineTo(x + w * 0.2, top + 18);
      c.lineTo(x + w, top + 120);
      c.closePath();
      c.fill();
      c.fillStyle = CRAG_SHADE;
      c.beginPath();
      c.moveTo(x + w * 0.2, top + 18);
      c.lineTo(x + w, top + 120);
      c.lineTo(x, top + 120);
      c.closePath();
      c.fill();
    }
    // the forest covering the slope, crown after crown, down to the river
    for (let row = 0; row < 6; row++) {
      let x = EDGE_MARGIN - 50 + row * 11;
      while (x < TILE_WIDTH - EDGE_MARGIN + 50) {
        const y = ridge(x) + 30 + row * between(rng, 30, 46);
        if (y < EDGE_Y.mid + 60) {
          const r = between(rng, 14, 22);
          if (rng() < 0.15) {
            drawFirSprite(c, firScale, x, y + r, r * 2.6, { color: '#2f6e4f', shade: '#245a41' });
          } else {
            c.fillStyle = choose(rng, colors);
            c.beginPath();
            c.arc(x, y, r, 0, TAU);
            c.fill();
          }
        }
        x += between(rng, 22, 40);
      }
    }
  },

  near(c, p) {
    const { rng, pal } = p;
    const ground = EDGE_Y.near;
    const colors = pal.canopy ?? pal.crowns;
    drawNearGround(c, pal);
    let x = EDGE_MARGIN;
    while (x < TILE_WIDTH - EDGE_MARGIN - 60) {
      const kind = rng();
      if (kind < 0.25 && x < TILE_WIDTH - EDGE_MARGIN - 220) {
        // a crag of the cutting, right by the track
        const w = between(rng, 120, 200);
        const h = between(rng, 110, 200);
        c.fillStyle = CRAG;
        c.beginPath();
        c.moveTo(x, ground + 4);
        c.lineTo(x + w * 0.2, ground - h * 0.8);
        c.lineTo(x + w * 0.45, ground - h);
        c.lineTo(x + w * 0.8, ground - h * 0.7);
        c.lineTo(x + w, ground + 4);
        c.closePath();
        c.fill();
        c.fillStyle = CRAG_SHADE;
        c.beginPath();
        c.moveTo(x + w * 0.45, ground - h);
        c.lineTo(x + w * 0.8, ground - h * 0.7);
        c.lineTo(x + w, ground + 4);
        c.lineTo(x + w * 0.5, ground + 4);
        c.closePath();
        c.fill();
        x += w + between(rng, 20, 60);
      } else {
        const h = between(rng, 150, 240);
        x = Math.max(x, h * CROWN_HALF + 2);
        const at = Math.min(x, TILE_WIDTH - h * CROWN_HALF - 2);
        if (colors) drawLeafyTree(c, at, ground + between(rng, 0, 8), h, choose(rng, colors), rng, between(rng, -0.6, 0.6));
        else drawTree(c, p, at, ground, h * 0.7, between(rng, -1, 1));
        x += between(rng, h * 0.3, h * 0.6);
      }
    }
    drawForegroundTufts(c, p, 12);
    drawRiver(c, p);
  },
};

/**
 * How far down the river is at `x`: 0 along the gorge, growing smoothly to
 * {@link RIVER_TURN} at an edge where the gorge ends.
 * @param {import('./terrain.js').PaintContext} p
 * @param {number} x
 */
function riverDrop(p, x) {
  const ease = (/** @type {number} */ d) => {
    const t = Math.max(0, 1 - d / RIVER_BEND);
    return t * t * (3 - 2 * t);
  };
  let drop = 0;
  if (p.ends.left) drop = Math.max(drop, ease(x));
  if (p.ends.right) drop = Math.max(drop, ease(TILE_WIDTH - x));
  return drop * RIVER_TURN;
}

/**
 * The Olt in front of the track: the water between two pebbly banks, with
 * ripples, a few rocks in the current and reeds on the near bank. The banks
 * wave gently, but meet the tile edges always at the same height.
 * @param {CanvasRenderingContext2D} c
 * @param {import('./terrain.js').PaintContext} p
 */
function drawRiver(c, p) {
  const { rng } = p;
  const phase = rng() * TAU;
  // (whole waves across the tile: the same height at both edges)
  const wave = (/** @type {number} */ x, /** @type {number} */ k) => Math.sin((x / TILE_WIDTH) * TAU * k + phase) * Math.sin((x / TILE_WIDTH) * Math.PI) * 10;
  const top = (/** @type {number} */ x) => RIVER_TOP + wave(x, 2) + riverDrop(p, x);
  const bottom = (/** @type {number} */ x) => RIVER_BOTTOM - wave(x, 3) + riverDrop(p, x);
  const STEP = 40;
  /** @param {(x: number) => number} f @param {number} dy */
  const edge = (f, dy) => {
    for (let x = 0; x <= TILE_WIDTH; x += STEP) c.lineTo(x, f(x) + dy);
  };
  /** @param {(x: number) => number} f @param {number} dy */
  const edgeBack = (f, dy) => {
    for (let x = TILE_WIDTH; x >= 0; x -= STEP) c.lineTo(x, f(x) + dy);
  };
  // the pebbly banks, a little wider than the water
  c.fillStyle = SHINGLE;
  c.beginPath();
  c.moveTo(0, top(0) - 8);
  edge(top, -8);
  edgeBack(bottom, 8);
  c.closePath();
  c.fill();
  // the water, lighter towards the far bank
  const g = c.createLinearGradient(0, RIVER_TOP, 0, RIVER_BOTTOM);
  g.addColorStop(0, RIVER_FAR);
  g.addColorStop(1, RIVER_NEAR);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, top(0));
  edge(top, 0);
  edgeBack(bottom, 0);
  c.closePath();
  c.fill();
  // the shadow of the far bank on the water
  c.fillStyle = 'rgba(20,50,80,0.18)';
  c.beginPath();
  c.moveTo(0, top(0));
  edge(top, 0);
  edgeBack(top, 7);
  c.closePath();
  c.fill();
  // ripples, along the current
  c.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 26; i++) {
    const x = between(rng, EDGE_MARGIN, TILE_WIDTH - EDGE_MARGIN - 40);
    const y = between(rng, top(x) + 12, bottom(x) - 8);
    c.fillRect(x, y, between(rng, 16, 44), 2.5);
  }
  // a few rocks in the current, with foam before them
  for (let i = 0; i < 3; i++) {
    const x = between(rng, EDGE_MARGIN + 60, TILE_WIDTH - EDGE_MARGIN - 60);
    const y = (top(x) + bottom(x)) / 2 + between(rng, -14, 14);
    const r = between(rng, 10, 18);
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.ellipse(x - r * 0.6, y + 2, r * 1.1, 4, 0, 0, TAU);
    c.fill();
    c.fillStyle = CRAG_SHADE;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.6, 0, Math.PI, 0);
    c.fill();
  }
  // reeds on the near bank
  c.strokeStyle = '#8a8a4a';
  c.lineWidth = 2.5;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < 7; i++) {
    const x = between(rng, EDGE_MARGIN, TILE_WIDTH - EDGE_MARGIN);
    const y = bottom(x) + 6;
    for (let k = -2; k <= 2; k++) {
      c.moveTo(x + k * 4, y);
      c.lineTo(x + k * 7, y - between(rng, 20, 34));
    }
  }
  c.stroke();
}
