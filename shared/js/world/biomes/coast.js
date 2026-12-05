/**
 * @file Biome "coast": the shore of the Black Sea between Constanța and
 * Mangalia, seen from the train. The sea is in front of the track, between
 * the rails and the child, down to the bottom of the screen: a strip of
 * beach with umbrellas and the lifeguards' towers, the foam of the waves,
 * then the water, with waves and now and then a sailing boat. Behind the
 * track are the dunes with beach grass and tamarisks, the hotels of the
 * resorts and, far away, the low plain of Dobrogea.
 *
 * The shore runs from tile to tile at the same height. Where the coast ends
 * (the next tile is of another landscape), the beach widens and the water
 * turns away from the track, out of the picture at the bottom, instead of
 * stopping with a cut: the biome has `ends` (see landscape.js), and under
 * its tiles the flat fill is the deep blue of the sea (`deep`), except past
 * the place where the water has turned away.
 */

import { TAU } from '../../core/math.js';
import { between, choose } from '../../core/random.js';
import { lightWindows } from '../../gfx/shapes.js';
import {
  EDGE_MARGIN, EDGE_Y, NEAR_TILE_BOTTOM, TILE_WIDTH,
  drawNearGround, drawTree, fillUnder, softRidge,
} from './terrain.js';

/** The sea: near the shore, and the deep blue it reaches at the bottom of the tile (and below). */
const SEA_SHORE = '#4fa3d8';
export const SEA_DEEP = '#2366a8';
/** Where the waves break on the beach, in front of the track (stage units). */
const SHORE_Y = 872;
/** How far down the shore turns away where the coast ends, and how far from the edge it starts. */
const SHORE_TURN = 1800;
const SHORE_BEND = 620;
const SAND = '#ecd9a6';
const SAND_SHADE = '#dcc58c';
const SAND_WET = '#cdb57c';
/** The colours of the beach umbrellas. */
const UMBRELLAS = ['#e53935', '#ffcf3f', '#2e9d57', '#1e88e5', '#ff8a3d', '#ffffff'];
/** The walls of the resort hotels. */
const HOTELS = ['#f4efe4', '#e8eef4', '#f6e2cc', '#e2f0ea'];

/**
 * How far down the shore is at `x`: 0 along the coast, growing smoothly to
 * {@link SHORE_TURN} at an edge where the coast ends.
 * @param {{left: boolean, right: boolean}} ends
 * @param {number} x
 */
function shoreDrop(ends, x) {
  const ease = (/** @type {number} */ d) => {
    const t = Math.max(0, 1 - d / SHORE_BEND);
    return t * t * (3 - 2 * t);
  };
  let drop = 0;
  if (ends.left) drop = Math.max(drop, ease(x));
  if (ends.right) drop = Math.max(drop, ease(TILE_WIDTH - x));
  return drop * SHORE_TURN;
}

/**
 * How far from an edge where the coast ends the shore has come down by
 * `drop` (found by halving: shoreDrop only grows towards the edge).
 * @param {number} drop
 */
function whereDropIs(drop) {
  const want = drop / SHORE_TURN;
  let lo = 0;
  let hi = SHORE_BEND;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const t = Math.max(0, 1 - mid / SHORE_BEND);
    if (t * t * (3 - 2 * t) > want) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** How far the beach runs out from the shore where the coast ends (see `near`). */
const SAND_LAG = 40;
/** From an edge where the coast ends: up to where there is no sea, and no sand, below the tile. */
const SEA_GONE = whereDropIs(NEAR_TILE_BOTTOM - SHORE_Y);
const SAND_GONE = whereDropIs(NEAR_TILE_BOTTOM - EDGE_Y.near + SAND_LAG);

/** The stretches under a tile (see `deep`), for each pair of ends: made once. */
const DEEP = new Map();

/** @type {import('./index.js').Biome} */
export const coast = {
  id: 'coast',
  ends: true,

  /**
   * The flat fill under the near tiles: the deep sea, except where the water has turned away.
   * @param {number} ends  1: the coast ends on the left, 2: on the right (see landscape.js)
   * @returns {ReadonlyArray<[number, number, string | null]>}  [from x, to x, colour]
   */
  deep(ends) {
    let out = DEEP.get(ends);
    if (!out) {
      // (from left to right: the ground, the sand, the sea, the sand, the ground)
      out = [];
      const from = ends & 1 ? SEA_GONE : 0;
      const to = ends & 2 ? TILE_WIDTH - SEA_GONE : TILE_WIDTH;
      if (ends & 1) out.push([SAND_GONE, SEA_GONE, SAND]);
      out.push([from, to, SEA_DEEP]);
      if (ends & 2) out.push([TILE_WIDTH - SEA_GONE, TILE_WIDTH - SAND_GONE, SAND]);
      DEEP.set(ends, out);
    }
    return out;
  },

  far(c, p) {
    // the low plain of Dobrogea, far behind the dunes
    fillUnder(c, softRidge(p.rng, EDGE_Y.far, 26, 4), 720, p.pal.far);
  },

  mid(c, p) {
    const { rng, pal } = p;
    const groundY = 690;
    fillUnder(c, softRidge(rng, EDGE_Y.mid, 14), 800, pal.midGround);
    c.fillStyle = pal.midGround;
    c.fillRect(0, groundY - 2, TILE_WIDTH, 800 - groundY + 2);
    // the hotels of a resort, or trees and low houses
    const resort = rng() < 0.55;
    let x = EDGE_MARGIN;
    while (x < TILE_WIDTH - EDGE_MARGIN - 130) {
      if (resort && rng() < 0.6) {
        const w = between(rng, 70, 120);
        const h = between(rng, 150, 290);    // tall enough to be seen over the train
        drawHotel(c, p, x, 800, w, h);
        x += w + between(rng, 20, 60);
      } else {
        drawTree(c, p, x + 30, groundY + 6, between(rng, 50, 80), between(rng, -1, 1));
        x += between(rng, 50, 110);
      }
    }
  },

  near(c, p) {
    const { rng, ends } = p;
    const ground = EDGE_Y.near;
    // the sand, from the dunes behind the track to the water; where the coast ends, it
    // gives way to the ground of the next landscape, along the shore that turns away
    drawNearGround(c, p.pal);
    c.fillStyle = SAND;
    c.beginPath();
    c.moveTo(0, NEAR_TILE_BOTTOM + 10);
    for (let px = 0; px <= TILE_WIDTH; px += 32) c.lineTo(px, ground + Math.max(0, shoreDrop(ends, px) - SAND_LAG));
    c.lineTo(TILE_WIDTH, NEAR_TILE_BOTTOM + 10);
    c.closePath();
    c.fill();
    // the dunes behind the track, with beach grass
    c.fillStyle = SAND_SHADE;
    c.beginPath();
    c.moveTo(0, ground + 2);
    let x = 0;
    while (x < TILE_WIDTH) {
      const w = between(rng, 160, 300);
      const end = Math.min(TILE_WIDTH, x + w);
      const h = x < EDGE_MARGIN || end > TILE_WIDTH - EDGE_MARGIN ? 0 : between(rng, 20, 46);
      c.quadraticCurveTo((x + end) / 2, ground - h * 2, end, ground + 2);
      x = end;
    }
    c.closePath();
    c.fill();
    x = EDGE_MARGIN;
    let tower = rng() < 0.6;
    while (x < TILE_WIDTH - EDGE_MARGIN - 80) {
      if (tower && x > 400) {
        // (behind the track: in front of it, it would stand in front of the train)
        drawLifeguardTower(c, x + 20, ground);
        tower = false;
        x += 120;
      } else if (rng() < 0.25) {
        drawTree(c, p, x + 30, ground, between(rng, 70, 100), between(rng, -1, 1));   // a tamarisk
        x += between(rng, 70, 120);
      } else {
        drawBeachGrass(c, x, ground, rng);
        x += between(rng, 40, 90);
      }
    }
    drawSea(c, p);
    // on the beach in front of the track (low enough not to hide under the rails): umbrellas
    // and towels
    const shore = (/** @type {number} */ px) => SHORE_Y + shoreDrop(ends, px);
    x = EDGE_MARGIN + between(rng, 0, 60);
    while (x < TILE_WIDTH - EDGE_MARGIN - 80) {
      const y = Math.min(shore(x) - 10, between(rng, 848, 866));
      const color = choose(rng, UMBRELLAS);
      const towel = rng() < 0.4;
      // (only on the beach: not where the coast ends and the sand gives way)
      if (shoreDrop(ends, x) < 30) {
        if (towel) drawTowel(c, x + 12, y + 2, color);
        drawUmbrella(c, x, y, color);
      }
      x += between(rng, 80, 160);
    }
  },
};

/**
 * The sea in front of the beach: the wet sand and the foam where the waves
 * break, then the water down to the bottom of the tile, deeper blue further
 * out, with waves and a sailing boat or two.
 * @param {CanvasRenderingContext2D} c
 * @param {import('./terrain.js').PaintContext} p
 */
function drawSea(c, p) {
  const { rng, ends } = p;
  const phase = rng() * TAU;
  // (whole waves across the tile: the same height at both edges)
  const wave = (/** @type {number} */ x) => Math.sin((x / TILE_WIDTH) * TAU * 3 + phase) * Math.sin((x / TILE_WIDTH) * Math.PI) * 8;
  const shore = (/** @type {number} */ x) => SHORE_Y + wave(x) + shoreDrop(ends, x);
  const STEP = 32;
  const under = NEAR_TILE_BOTTOM + 10;
  /** @param {number} dy */
  const shoreLine = dy => {
    c.moveTo(0, shore(0) + dy);
    for (let x = STEP; x <= TILE_WIDTH; x += STEP) c.lineTo(x, shore(x) + dy);
    c.lineTo(TILE_WIDTH, under);
    c.lineTo(0, under);
    c.closePath();
  };
  // the wet sand
  c.fillStyle = SAND_WET;
  c.beginPath();
  shoreLine(-10);
  c.fill();
  // the water, deeper blue further out
  const g = c.createLinearGradient(0, SHORE_Y, 0, NEAR_TILE_BOTTOM);
  g.addColorStop(0, SEA_SHORE);
  g.addColorStop(1, SEA_DEEP);
  c.fillStyle = g;
  c.beginPath();
  shoreLine(0);
  c.fill();
  // the foam of the breaking waves along the shore
  c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, shore(0) + 2);
  for (let x = STEP; x <= TILE_WIDTH; x += STEP) c.lineTo(x, shore(x) + 2);
  c.stroke();
  // the waves further out, in rows
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.lineWidth = 3;
  for (let i = 0; i < 34; i++) {
    const x = between(rng, EDGE_MARGIN, TILE_WIDTH - EDGE_MARGIN - 60);
    const y = between(rng, shore(x) + 18, NEAR_TILE_BOTTOM - 6);
    if (y > NEAR_TILE_BOTTOM - 4) continue;
    const w = between(rng, 20, 50);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + w / 2, y - 6, x + w, y);
    c.stroke();
  }
  // a sailing boat or two, well out
  for (let i = 0; i < 2; i++) {
    if (rng() < 0.5) continue;
    const x = between(rng, EDGE_MARGIN + 200, TILE_WIDTH - EDGE_MARGIN - 200);
    const y = between(rng, shore(x) + 60, NEAR_TILE_BOTTOM - 20);
    if (y > shore(x) + 50) drawSailboat(c, x, y, 1.6);
  }
}

/**
 * A small white sailing boat.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y  the waterline
 * @param {number} [k=1]  size
 */
function drawSailboat(c, x, y, k = 1) {
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(x, y - 4 * k);
  c.lineTo(x, y - 30 * k);
  c.lineTo(x + 16 * k, y - 4 * k);
  c.closePath();
  c.fill();
  c.fillStyle = '#7a4a32';
  c.beginPath();
  c.moveTo(x - 12 * k, y - 4 * k);
  c.lineTo(x + 20 * k, y - 4 * k);
  c.lineTo(x + 15 * k, y + 2 * k);
  c.lineTo(x - 8 * k, y + 2 * k);
  c.closePath();
  c.fill();
}

/**
 * A beach umbrella stuck in the sand.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} groundY
 * @param {string} color
 */
function drawUmbrella(c, x, groundY, color) {
  c.strokeStyle = '#8a6a50';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x, groundY);
  c.lineTo(x, groundY - 34);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - 26, groundY - 28);
  c.quadraticCurveTo(x, groundY - 54, x + 26, groundY - 28);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath();
  c.moveTo(x - 8, groundY - 32);
  c.quadraticCurveTo(x, groundY - 51, x + 8, groundY - 32);
  c.closePath();
  c.fill();
}

/**
 * A beach towel spread on the sand.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {string} color
 */
function drawTowel(c, x, y, color) {
  c.fillStyle = color;
  c.fillRect(x, y - 5, 40, 9);
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.fillRect(x + 8, y - 5, 5, 9);
  c.fillRect(x + 26, y - 5, 5, 9);
}

/**
 * A hotel of a seaside resort: a white block with balconies.
 * @param {CanvasRenderingContext2D} c
 * @param {import('./terrain.js').PaintContext} p
 * @param {number} x
 * @param {number} groundY
 * @param {number} w
 * @param {number} h
 */
function drawHotel(c, p, x, groundY, w, h) {
  c.fillStyle = choose(p.rng, HOTELS);
  c.fillRect(x, groundY - h, w, h);
  c.fillStyle = 'rgba(0,0,0,0.07)';
  c.fillRect(x + w * 0.7, groundY - h, w * 0.3, h);
  /** @type {Array<[number, number, number, number]>} */
  const windows = [];
  c.fillStyle = '#7fa6c4';
  for (let y = groundY - h + 10; y < groundY - 14; y += 16) {
    for (let wx = x + 8; wx < x + w - 12; wx += 14) {
      c.fillRect(wx, y, 7, 8);
      if (p.rng() < 0.4) windows.push([wx, y, 7, 8]);
    }
    c.fillStyle = 'rgba(0,0,0,0.12)';
    c.fillRect(x, y + 10, w, 2);
    c.fillStyle = '#7fa6c4';
  }
  lightWindows(p.lights(), windows, 0.5);
}

/**
 * A lifeguard's wooden tower with its red and white flag.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} groundY
 */
function drawLifeguardTower(c, x, groundY) {
  c.strokeStyle = '#a07850';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(x, groundY);
  c.lineTo(x + 14, groundY - 70);
  c.moveTo(x + 50, groundY);
  c.lineTo(x + 36, groundY - 70);
  c.stroke();
  c.fillStyle = '#c8553d';
  c.fillRect(x + 4, groundY - 104, 42, 34);
  c.fillStyle = '#f4efe4';
  c.fillRect(x + 10, groundY - 98, 30, 14);
  c.fillStyle = '#8a3b2d';
  c.beginPath();
  c.moveTo(x - 2, groundY - 102);
  c.lineTo(x + 25, groundY - 120);
  c.lineTo(x + 52, groundY - 102);
  c.closePath();
  c.fill();
  c.strokeStyle = '#6b4a32';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + 25, groundY - 120);
  c.lineTo(x + 25, groundY - 150);
  c.stroke();
  c.fillStyle = '#e53935';
  c.fillRect(x + 26, groundY - 150, 20, 7);
  c.fillStyle = '#ffffff';
  c.fillRect(x + 26, groundY - 143, 20, 7);
}

/**
 * A tuft of tall beach grass on the dunes.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} groundY
 * @param {() => number} rng
 */
function drawBeachGrass(c, x, groundY, rng) {
  c.strokeStyle = '#9aa55a';
  c.lineWidth = 2.5;
  c.lineCap = 'round';
  c.beginPath();
  for (let k = -3; k <= 3; k++) {
    c.moveTo(x + k * 3, groundY);
    c.quadraticCurveTo(x + k * 6, groundY - 20, x + k * 10, groundY - between(rng, 26, 44));
  }
  c.stroke();
}
