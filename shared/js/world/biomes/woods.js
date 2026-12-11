/**
 * @file Biome "woods": the leafy forests of the lower mountains (the beech
 * forests of the Banat mountains, the oaks and beeches along the Olt). Low
 * mountains far away, slopes covered with round crowns in the middle
 * distance, big trees in leaf right next to the track.
 *
 * The crowns take the colours of the season's palette (`canopy`): fresh
 * green with a few wild cherries in blossom in spring, dark green in summer,
 * copper and gold in autumn. A few firs stand among them all year round.
 */

import { TAU } from '../../core/math.js';
import { between, choose } from '../../core/random.js';
import { drawFir, drawLeafyTree } from '../../gfx/shapes.js';
import { drawFirSprite, firScaleOf } from '../../gfx/fir-sprites.js';
import {
  EDGE_MARGIN, EDGE_Y, TILE_WIDTH,
  drawForegroundTufts, drawMountainRange, drawNearGround, drawTree, fillUnder, softRidge,
} from './terrain.js';

/** Half the width of a leafy tree (its crown), per unit of its height (see drawLeafyTree). */
const CROWN_HALF = 0.36;

/**
 * The crowns of the season (bare branches if the palette has none).
 * @param {import('./terrain.js').Palette} pal
 */
const canopyOf = pal => pal.canopy ?? pal.crowns ?? [pal.bare];

/** @type {import('./index.js').Biome} */
export const woods = {
  id: 'woods',

  far(c, p) {
    drawMountainRange(c, p, { count: 7, height: [110, 230], width: [420, 700], bottom: 720, snowLine: 0.3 });
  },

  mid(c, p) {
    const firScale = firScaleOf(c);   // (the many small firs copied from sprites: the tile is painted in a moment)
    const { rng, pal } = p;
    const colors = canopyOf(pal);
    const ridge = softRidge(rng, EDGE_Y.mid, 200, 3);
    fillUnder(c, ridge, 800, pal.midShade);
    // round crowns cover the slope, in three rows, the back ones a little darker
    for (const row of [0, 1, 2]) {
      let x = EDGE_MARGIN - 50 + row * 13;
      while (x < TILE_WIDTH - EDGE_MARGIN + 50) {
        const y = ridge(x) + 10 + row * between(rng, 22, 36);
        const r = between(rng, 16, 26) + row * 3;
        if (rng() < 0.12) {
          drawFirSprite(c, firScale, x, y + r, r * 2.6, { color: '#2f6e4f', shade: '#245a41' });
        } else {
          c.fillStyle = choose(rng, colors);
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.moveTo(x + r * 0.7 + r * 0.75, y + r * 0.35);
          c.arc(x + r * 0.7, y + r * 0.35, r * 0.75, 0, TAU);
          c.fill();
          if (row < 2) {
            c.fillStyle = 'rgba(30,40,20,0.12)';
            c.beginPath();
            c.arc(x + r * 0.7, y + r * 0.35, r * 0.75, 0, TAU);
            c.fill();
          }
        }
        x += between(rng, 18, 30);
      }
    }
    // the lower slopes, below the trees
    const front = softRidge(rng, EDGE_Y.mid + 60, 50, 2);
    fillUnder(c, x => Math.min(800, front(x)), 800, pal.midGround);
  },

  near(c, p) {
    const { rng, pal } = p;
    const ground = EDGE_Y.near;
    const colors = canopyOf(pal);
    drawNearGround(c, pal);
    let x = EDGE_MARGIN;
    while (x < TILE_WIDTH - EDGE_MARGIN - 60) {
      const h = between(rng, 150, 250);
      // the whole crown inside the tile: one sticking out would be cut in half where the tiles meet
      x = Math.max(x, h * CROWN_HALF + 2);
      const at = Math.min(x, TILE_WIDTH - h * CROWN_HALF - 2);
      if (rng() < 0.15) drawFir(c, at, ground + between(rng, 0, 8), h * 1.1, {});
      else if (pal.crowns) drawLeafyTree(c, at, ground + between(rng, 0, 8), h, choose(rng, colors), rng, between(rng, -0.6, 0.6));
      else drawTree(c, p, at, ground, h * 0.7, between(rng, -1, 1));
      x += between(rng, h * 0.3, h * 0.6);
    }
    // mossy rocks
    for (let i = 0; i < 3; i++) {
      const rx = between(rng, EDGE_MARGIN, TILE_WIDTH - EDGE_MARGIN);
      c.fillStyle = pal.rock ?? '#8a93a3';
      c.beginPath();
      c.ellipse(rx, ground + 2, between(rng, 18, 34), between(rng, 10, 18), 0, Math.PI, 0);
      c.fill();
    }
    drawForegroundTufts(c, p, 12);
  },
};
