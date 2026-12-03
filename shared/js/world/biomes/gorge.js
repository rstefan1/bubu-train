/**
 * @file Biome "gorge": the narrow valley of the Olt through the Southern
 * Carpathians (between Turnu Roșu and Călimănești). Tall, steep mountains
 * close by, with grey crags; their slopes covered with the crowns of the
 * leafy forest (copper and gold in autumn); the river at their foot; next to
 * the track big trees, rocks and the crags of the cutting.
 *
 * The crowns take the colours of the season's palette (`canopy`), as in
 * the woods.
 */

import { TAU } from '../../core/math.js';
import { between, choose } from '../../core/random.js';
import { drawFir, drawLeafyTree } from '../../gfx/shapes.js';
import {
  EDGE_MARGIN, EDGE_Y, TILE_WIDTH,
  drawForegroundTufts, drawMountainRange, drawNearGround, drawTree, fillUnder, softRidge,
} from './terrain.js';

/** Half the width of a leafy tree (its crown), per unit of its height (see drawLeafyTree). */
const CROWN_HALF = 0.36;
/** The river at the foot of the slopes, in the middle layer (above the near ground, which hides the rest). */
const RIVER_TOP = 722;
const RIVER = '#4f86b0';
/** The grey rock of the crags. */
const CRAG = '#9a958c';
const CRAG_SHADE = '#7f7a72';

/** @type {import('./index.js').Biome} */
export const gorge = {
  id: 'gorge',

  far(c, p) {
    drawMountainRange(c, p, { count: 8, height: [230, 380], width: [300, 520], bottom: 720, snowLine: 0.2 });
  },

  mid(c, p) {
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
        if (y < RIVER_TOP - 10) {
          const r = between(rng, 14, 22);
          if (rng() < 0.15) {
            drawFir(c, x, y + r, r * 2.6, { color: '#2f6e4f', shade: '#245a41' });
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
    // the Olt at the foot of the slope
    c.fillStyle = RIVER;
    c.fillRect(0, RIVER_TOP, TILE_WIDTH, 800 - RIVER_TOP);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 14; i++) c.fillRect(between(rng, 0, TILE_WIDTH - 40), between(rng, RIVER_TOP + 6, 790), between(rng, 14, 36), 2);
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
  },
};
