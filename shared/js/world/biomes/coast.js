/**
 * @file Biome "coast": the shore of the Black Sea between Constanța and
 * Mangalia, seen from the train. The sea reaches the horizon, with a ship
 * and sailing boats on it; in front of it the beach, with umbrellas, and now
 * and then the hotels of a resort; next to the track the dunes, with beach
 * grass, tamarisks and a lifeguard's tower.
 *
 * The horizon of the sea is high (just above the roofs of the coaches),
 * so the water is seen over the train and between its cars. At the edges
 * of a tile the far layer must meet the other landscapes at the edge line
 * (see terrain.js), so a low cape of land rises there out of the sea: where
 * two tiles of coast meet, their halves make one cape, and where the coast
 * meets the fields, the land goes on. The far and the middle layers paint
 * the same water, so the sea looks like one.
 */

import { between, choose } from '../../core/random.js';
import { lightWindows } from '../../gfx/shapes.js';
import {
  EDGE_MARGIN, EDGE_Y, TILE_WIDTH,
  drawForegroundTufts, drawNearGround, drawTree,
} from './terrain.js';

/** The sea near the horizon and closer to the shore. */
const SEA_FAR = '#3f8ed0';
const SEA_NEAR = '#2b74bb';
/** The land of the capes, green under the haze of the distance. */
const CAPE_LAND = '#8fae62';
const CAPE_TREES = '#6f9450';
/** The horizon of the sea (stage units): above the roofs of the coaches. */
const HORIZON = 470;
/** How far into the tile a cape reaches from its edge. */
const CAPE = 300;
/** Where the water meets the beach, in the middle layer. */
const SHORE_Y = 730;
const SAND = '#ecd9a6';
const SAND_SHADE = '#dcc58c';
/** The colours of the beach umbrellas. */
const UMBRELLAS = ['#e53935', '#ffcf3f', '#2e9d57', '#1e88e5', '#ff8a3d', '#ffffff'];
/** The walls of the resort hotels. */
const HOTELS = ['#f4efe4', '#e8eef4', '#f6e2cc', '#e2f0ea'];

/**
 * The sea from `top` down to `bottom`, lighter near the horizon.
 * @param {CanvasRenderingContext2D} c
 * @param {number} top
 * @param {number} bottom
 */
function fillSea(c, top, bottom) {
  const g = c.createLinearGradient(0, HORIZON, 0, SHORE_Y);
  g.addColorStop(0, SEA_FAR);
  g.addColorStop(1, SEA_NEAR);
  c.fillStyle = g;
  c.fillRect(0, top, TILE_WIDTH, bottom - top);
}

/** @type {import('./index.js').Biome} */
export const coast = {
  id: 'coast',

  far(c, p) {
    const { rng } = p;
    // the sea, between the tops of the two capes
    const peak = CAPE * 0.32;
    c.save();
    c.beginPath();
    c.rect(peak, HORIZON, TILE_WIDTH - 2 * peak, 720 - HORIZON);
    c.clip();
    fillSea(c, HORIZON, 720);
    c.restore();
    // a big ship far out, now and then
    if (rng() < 0.6) {
      const x = between(rng, CAPE + 160, TILE_WIDTH - CAPE - 280);
      const y = HORIZON + 14;
      c.fillStyle = '#5b6470';
      c.fillRect(x, y - 10, 120, 10);
      c.fillStyle = '#e9ecef';
      c.fillRect(x + 70, y - 22, 34, 12);
      c.fillStyle = '#c0504d';
      c.fillRect(x + 20, y - 18, 40, 8);
    }
    // the capes at both edges: from the edge line up to their tops, and down into the sea
    c.fillStyle = CAPE_LAND;
    for (const [edge, dir] of [[0, 1], [TILE_WIDTH, -1]]) {
      c.beginPath();
      c.moveTo(edge, 720);
      c.lineTo(edge, EDGE_Y.far);
      c.quadraticCurveTo(edge + dir * peak * 0.4, HORIZON - 16, edge + dir * peak, HORIZON - 16);
      c.quadraticCurveTo(edge + dir * CAPE * 0.7, HORIZON - 14, edge + dir * CAPE, HORIZON + 10);
      // its foot slopes gently into the water, as a shore seen from afar
      c.quadraticCurveTo(edge + dir * (CAPE + 30), HORIZON + 60, edge + dir * (CAPE + 120), 720);
      c.closePath();
      c.fill();
    }
    // a few trees on them
    c.fillStyle = CAPE_TREES;
    for (const dx of [0, 40, 80]) {
      for (const x of [peak + dx, TILE_WIDTH - peak - dx]) {
        c.beginPath();
        c.arc(x, HORIZON - 12, 10, 0, Math.PI * 2);
        c.fill();
      }
    }
  },

  mid(c, p) {
    const { rng } = p;
    fillSea(c, EDGE_Y.mid, SHORE_Y);
    // little waves and sailing boats
    c.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 26; i++) {
      c.fillRect(between(rng, 0, TILE_WIDTH - 30), between(rng, EDGE_Y.mid + 6, SHORE_Y - 10), between(rng, 12, 30), 2);
    }
    for (let i = 0; i < 3; i++) {
      if (rng() < 0.6) drawSailboat(c, between(rng, EDGE_MARGIN, TILE_WIDTH - EDGE_MARGIN), between(rng, EDGE_Y.mid + 14, SHORE_Y - 14));
    }
    // the foam along the shore and the beach
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillRect(0, SHORE_Y - 3, TILE_WIDTH, 4);
    c.fillStyle = SAND;
    c.fillRect(0, SHORE_Y, TILE_WIDTH, 800 - SHORE_Y);
    // the hotels of a resort, or umbrellas all along the beach
    const resort = rng() < 0.45;
    let x = EDGE_MARGIN;
    while (x < TILE_WIDTH - EDGE_MARGIN - 80) {
      if (resort && rng() < 0.4) {
        const w = between(rng, 70, 120);
        const h = between(rng, 140, 280);    // tall enough to be seen over the train
        drawHotel(c, p, x, 790, w, h);
        x += w + between(rng, 20, 50);
      } else {
        drawUmbrella(c, x, SHORE_Y + between(rng, 16, 40), choose(rng, UMBRELLAS));
        x += between(rng, 30, 70);
      }
    }
  },

  near(c, p) {
    const { rng, pal } = p;
    const ground = EDGE_Y.near;
    drawNearGround(c, pal);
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
    let tower = rng() < 0.5;
    while (x < TILE_WIDTH - EDGE_MARGIN - 80) {
      const kind = rng();
      if (tower && x > 300) {
        drawLifeguardTower(c, x + 20, ground);
        tower = false;
        x += 120;
      } else if (kind < 0.25) {
        drawTree(c, p, x + 30, ground, between(rng, 70, 100), between(rng, -1, 1));   // a tamarisk
        x += between(rng, 70, 120);
      } else {
        drawBeachGrass(c, x, ground, rng);
        x += between(rng, 40, 90);
      }
    }
    drawForegroundTufts(c, p, 10);
  },
};

/**
 * A small white sailing boat.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y  the waterline
 */
function drawSailboat(c, x, y) {
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(x, y - 4);
  c.lineTo(x, y - 30);
  c.lineTo(x + 16, y - 4);
  c.closePath();
  c.fill();
  c.fillStyle = '#7a4a32';
  c.fillRect(x - 10, y - 4, 28, 4);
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
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, groundY);
  c.lineTo(x, groundY - 22);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - 14, groundY - 18);
  c.quadraticCurveTo(x, groundY - 34, x + 14, groundY - 18);
  c.closePath();
  c.fill();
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
