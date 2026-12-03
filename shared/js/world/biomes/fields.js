/**
 * @file Biome "fields": the great plain of the Bărăgan and the low,
 * open hills of Dobrogea in summer. Wind turbines far away, strips of
 * golden wheat, sunflowers, maize and stubble in the middle distance with a
 * grain silo now and then, and next to the track whole rows of sunflowers,
 * acacias and haystacks.
 *
 * It is a summer landscape: the wheat takes the palette's `field` colour,
 * the trees its crowns.
 */

import { TAU } from '../../core/math.js';
import { between, choose } from '../../core/random.js';
import { drawHaystack } from './plain.js';
import {
  EDGE_MARGIN, EDGE_Y, TILE_WIDTH,
  drawForegroundTufts, drawNearGround, drawTree, fillUnder, softRidge,
} from './terrain.js';

/** The colours of the strips of a field: sunflowers, maize, stubble (the wheat is the palette's). */
const STRIPS = ['#e9c13a', '#7fae4a', '#d8c08a'];

/** @type {import('./index.js').Biome} */
export const fields = {
  id: 'fields',

  far(c, p) {
    const { rng, pal } = p;
    fillUnder(c, softRidge(rng, EDGE_Y.far, 18, 3), 720, pal.far);
    // wind turbines on the far hills, white, with three thin blades
    const count = 2 + Math.floor(rng() * 4);
    for (let i = 0; i < count; i++) {
      const x = between(rng, EDGE_MARGIN + 40, TILE_WIDTH - EDGE_MARGIN - 40);
      drawTurbine(c, x, EDGE_Y.far + 6, between(rng, 120, 160), rng() * TAU);
    }
  },

  mid(c, p) {
    const { rng, pal } = p;
    const groundY = 680;
    fillUnder(c, softRidge(rng, EDGE_Y.mid, 12), 800, pal.midGround);
    c.fillStyle = pal.midGround;
    c.fillRect(0, groundY - 2, TILE_WIDTH, 800 - groundY + 2);
    // wide strips of wheat, sunflowers, maize and stubble
    for (let y = groundY + 6; y < 790; y += 20) {
      let x = 0;
      while (x < TILE_WIDTH) {
        const w = between(rng, 160, 420);
        c.fillStyle = rng() < 0.45 ? pal.field : choose(rng, STRIPS);
        c.fillRect(x, y, Math.min(w, TILE_WIDTH - x), 14);
        x += w;
      }
    }
    // a grain silo, or a row of acacias along a country road
    if (rng() < 0.5) drawSilo(c, between(rng, 200, TILE_WIDTH - 300), groundY + 4);
    let x = EDGE_MARGIN;
    while (x < TILE_WIDTH - EDGE_MARGIN) {
      if (rng() < 0.3) {
        c.fillStyle = pal.crowns ? choose(rng, pal.crowns) : pal.bare;
        c.beginPath();
        c.arc(x, groundY - 14, between(rng, 10, 16), 0, TAU);
        c.fill();
        c.fillStyle = '#6b4a32';
        c.fillRect(x - 1.5, groundY - 6, 3, 8);
      }
      x += between(rng, 30, 80);
    }
  },

  near(c, p) {
    const { rng, pal } = p;
    const ground = EDGE_Y.near;
    drawNearGround(c, pal);
    let x = EDGE_MARGIN;
    while (x < TILE_WIDTH - EDGE_MARGIN - 80) {
      const kind = rng();
      if (kind < 0.45) {
        // a row of sunflowers, all turned to the sun
        const n = 6 + Math.floor(rng() * 8);
        for (let i = 0; i < n && x < TILE_WIDTH - EDGE_MARGIN - 20; i++) {
          drawSunflower(c, x, ground + between(rng, 0, 6), between(rng, 70, 96));
          x += between(rng, 22, 30);
        }
        x += between(rng, 30, 80);
      } else if (kind < 0.62) {
        drawTree(c, p, x + 30, ground, between(rng, 110, 160), between(rng, -1, 1));
        x += between(rng, 80, 140);
      } else if (kind < 0.75) {
        drawHaystack(c, x + 30, ground, false);
        x += between(rng, 90, 150);
      } else {
        x += between(rng, 80, 200);    // stubble
      }
    }
    drawForegroundTufts(c, p, 12);
  },
};

/**
 * A wind turbine: a thin white tower and three blades.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} groundY
 * @param {number} h
 * @param {number} turn  the angle of the blades
 */
function drawTurbine(c, x, groundY, h, turn) {
  c.strokeStyle = '#eef2f6';
  c.lineCap = 'round';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x, groundY);
  c.lineTo(x, groundY - h);
  c.stroke();
  c.lineWidth = 2.5;
  c.beginPath();
  for (let k = 0; k < 3; k++) {
    const a = turn + (k * TAU) / 3;
    c.moveTo(x, groundY - h);
    c.lineTo(x + Math.cos(a) * h * 0.42, groundY - h + Math.sin(a) * h * 0.42);
  }
  c.stroke();
  c.fillStyle = '#dfe5ec';
  c.fillRect(x - 4, groundY - h - 3, 9, 6);
}

/**
 * A grain silo of the plain: a row of tall grey cylinders and a tower.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x  left
 * @param {number} groundY
 */
function drawSilo(c, x, groundY) {
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? '#c9c6bd' : '#d6d3ca';
    c.fillRect(x + i * 18, groundY - 70, 18, 70);
    c.fillStyle = '#b7b3a8';
    c.beginPath();
    c.ellipse(x + i * 18 + 9, groundY - 70, 9, 3, 0, 0, TAU);
    c.fill();
  }
  c.fillStyle = '#bdb9af';
  c.fillRect(x + 72, groundY - 96, 16, 96);
}

/**
 * A sunflower: a stalk with two leaves and a yellow head with a brown middle.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} groundY
 * @param {number} h
 */
function drawSunflower(c, x, groundY, h) {
  c.strokeStyle = '#4f8a35';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x, groundY);
  c.lineTo(x, groundY - h);
  c.stroke();
  c.fillStyle = '#5f9a3e';
  c.beginPath();
  c.ellipse(x - 8, groundY - h * 0.45, 9, 4, 0.5, 0, TAU);
  c.ellipse(x + 8, groundY - h * 0.6, 9, 4, -0.5, 0, TAU);
  c.fill();
  const r = h * 0.13;
  c.fillStyle = '#f2c230';
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k * TAU) / 10;
    const px = x + Math.cos(a) * r * 1.2;
    const py = groundY - h + Math.sin(a) * r * 1.2;
    c.moveTo(px + r * 0.7, py);
    c.arc(px, py, r * 0.7, 0, TAU);
  }
  c.fill();
  c.fillStyle = '#6b4320';
  c.beginPath();
  c.arc(x, groundY - h, r, 0, TAU);
  c.fill();
}
