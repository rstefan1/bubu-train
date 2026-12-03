/**
 * @file Biome "orchard": the orchards at the foot of the hills (the cherry
 * trees of Oravița, the apple orchards along the Olt). Low hills far away,
 * rows of small fruit trees on the slopes, and next to the track the fruit
 * trees themselves, with beehives, a fence and now and then a house.
 *
 * The trees follow the season's palette (`orchard`): white and pink blossom
 * in spring, green with cherries in summer, yellowing leaves and apples in
 * autumn.
 */

import { TAU } from '../../core/math.js';
import { between, choose } from '../../core/random.js';
import { drawHouse, drawLeafyTree, lightWindows } from '../../gfx/shapes.js';
import {
  EDGE_MARGIN, EDGE_Y, ROOFS, TILE_WIDTH, WALLS,
  drawForegroundTufts, drawNearGround, drawTree, fillUnder, softRidge,
} from './terrain.js';

/** Half the width of a fruit tree, per unit of its height (see drawLeafyTree). */
const CROWN_HALF = 0.36;

/** @type {import('./index.js').Biome} */
export const orchard = {
  id: 'orchard',

  far(c, p) {
    fillUnder(c, softRidge(p.rng, EDGE_Y.far, 70, 3), 720, p.pal.far);
  },

  mid(c, p) {
    const { rng, pal } = p;
    const ridge = softRidge(rng, EDGE_Y.mid, 90, 2);
    fillUnder(c, ridge, 800, pal.midGround);
    const crowns = pal.orchard?.crowns ?? pal.crowns ?? [pal.bare];
    // rows of little trees along the slope, one row behind the other
    for (const row of [0, 1, 2]) {
      let x = EDGE_MARGIN - 30 + row * 16;
      const r = 9 + row * 2;
      while (x < TILE_WIDTH - EDGE_MARGIN + 30) {
        const y = ridge(x) + 14 + row * 24;
        c.fillStyle = '#6b4a32';
        c.fillRect(x - 1.5, y, 3, r * 0.9);
        c.fillStyle = choose(rng, crowns);
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
        x += r * 3.2;
      }
    }
    // a house or two among the trees
    const hx = between(rng, 200, TILE_WIDTH - 300);
    const rects = drawHouse(c, hx, ridge(hx) + 70, 34, 22, { wall: choose(rng, WALLS), roof: choose(rng, ROOFS), windows: 1 });
    lightWindows(p.lights(), rects, 0.7);
  },

  near(c, p) {
    const { rng, pal } = p;
    const ground = EDGE_Y.near;
    drawNearGround(c, pal);
    const fruit = pal.orchard;
    let x = EDGE_MARGIN + 40;
    let houseDone = false;
    while (x < TILE_WIDTH - EDGE_MARGIN - 80) {
      const kind = rng();
      if (kind < 0.12 && !houseDone && x < TILE_WIDTH - 300) {
        const w = between(rng, 90, 110);
        const rects = drawHouse(c, x, ground, w, between(rng, 52, 62), { wall: choose(rng, WALLS), roof: choose(rng, ROOFS), chimney: true });
        lightWindows(p.lights(), rects);
        houseDone = true;
        x += w + 70;
      } else if (kind < 0.24) {
        drawBeehives(c, x, ground, rng);
        x += 120;
      } else {
        const h = between(rng, 100, 140);
        const at = Math.min(Math.max(x, h * CROWN_HALF + 2), TILE_WIDTH - h * CROWN_HALF - 2);
        if (fruit) drawLeafyTree(c, at, ground, h, choose(rng, fruit.crowns), rng, between(rng, -0.4, 0.4), fruit.dots);
        else drawTree(c, p, at, ground, h, between(rng, -1, 1));
        x += between(rng, 95, 130);
      }
    }
    drawFence(c, ground);
    drawForegroundTufts(c, p, 14);
  },
};

/**
 * A few painted beehives standing in the grass.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x  left
 * @param {number} groundY
 * @param {() => number} rng
 */
function drawBeehives(c, x, groundY, rng) {
  const colors = ['#e8b23a', '#5b8fd6', '#e0663a', '#7cb55a', '#f2efe6'];
  for (let i = 0; i < 3; i++) {
    const bx = x + i * 34;
    c.fillStyle = '#6b4a32';
    c.fillRect(bx, groundY - 6, 28, 6);
    c.fillStyle = choose(rng, colors);
    c.fillRect(bx + 2, groundY - 32, 24, 26);
    c.fillStyle = '#7a5a46';
    c.fillRect(bx, groundY - 36, 28, 5);
    c.fillStyle = '#3b2a1e';
    c.fillRect(bx + 10, groundY - 12, 8, 3);
  }
}

/**
 * A low wooden fence along the orchard, behind the track.
 * @param {CanvasRenderingContext2D} c
 * @param {number} groundY
 */
function drawFence(c, groundY) {
  c.fillStyle = '#9b7b5c';
  for (let x = 6; x < TILE_WIDTH; x += 26) c.fillRect(x, groundY - 26, 5, 30);
  c.fillRect(0, groundY - 20, TILE_WIDTH, 4);
  c.fillRect(0, groundY - 9, TILE_WIDTH, 4);
}
