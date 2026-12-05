/**
 * @file Registry of biomes (kinds of landscape).
 *
 * A biome paints one tile of each parallax layer. Painters receive a context
 * already transformed to layer units (x in [0, TILE_WIDTH], y in stage
 * units) and a {@link import('./terrain.js').PaintContext} with a seeded
 * random generator, the palette (bare or snowy ground) and a lazily created
 * context for the night lights.
 *
 * New biomes (for new routes or the summer journey) are added here.
 */

import { city } from './city.js';
import { plain } from './plain.js';
import { hills } from './hills.js';
import { forest } from './forest.js';
import { woods } from './woods.js';
import { orchard } from './orchard.js';
import { fields } from './fields.js';
import { coast } from './coast.js';
import { gorge } from './gorge.js';
import { canal } from './canal.js';

/**
 * @callback LayerPainter
 * @param {CanvasRenderingContext2D} c
 * @param {import('./terrain.js').PaintContext} p
 * @returns {void}
 */

/**
 * @typedef {object} Biome
 * @property {string} id
 * @property {LayerPainter} far
 * @property {LayerPainter} mid
 * @property {LayerPainter} near
 * @property {boolean} [ends]  paints its tiles differently where the next tile is of
 *                             another biome (see "Ends" in landscape.js)
 * @property {(ends: number) => ReadonlyArray<[number, number, string | null]>} [deep]
 *   what continues below its near tiles, in stretches across the tile ([from x, to x,
 *   colour]; a null colour keeps the ground of the palette), e.g. the sea of the coast;
 *   `ends` as in landscape.js (1: the landscape changes on the left, 2: on the right)
 */

/** @type {Readonly<Record<string, Biome>>} */
export const BIOMES = Object.freeze({ city, plain, hills, forest, woods, orchard, fields, coast, gorge, canal });

/**
 * @param {string} id
 * @returns {Biome}
 */
export function biome(id) {
  const b = BIOMES[id];
  if (!b) throw new Error(`Unknown biome "${id}"`);
  return b;
}
