/**
 * @file The scrolling landscape: three parallax layers made of tiles.
 *
 * Layers. "far" (distant hills/mountains) moves slowly, "mid" (villages,
 * slopes) at medium speed and "near" (the ground beside the track) exactly
 * with the train. A vertical camera offset moves the layers by different
 * amounts too, which is how the valleys under the viaducts are revealed.
 *
 * Tiles. Each layer is an endless row of {@link TILE_WIDTH}-wide tiles. The
 * biome of a tile is looked up from the route, at the distance where the
 * tile passes the middle of the screen, so the landscape changes gradually
 * and spatially as the train advances (no fading).
 *
 * Ends. A biome that paints something running along the track (the river
 * of the gorge) may need to end it where the next tile is of another biome,
 * so it does not stop with a vertical cut. Such a biome says `ends: true`;
 * its tiles are then painted (and cached) apart for every pair of
 * neighbours, and the painter is told on which side the landscape changes
 * (`p.ends`). The others never look at their neighbours.
 *
 * Snow cover. Every tile exists in a "bare" and a "snowy" version; while the
 * ground is turning white both are drawn, the snowy one with growing
 * opacity.
 *
 * Night. Each tile has an optional companion bitmap with its lights (lit
 * windows, street lamps). The tile itself is tinted by the time-of-day wash
 * (see compositor.js), then the lights are drawn on top, untinted, with the
 * strength of the night.
 *
 * Haze. The far and mid layers are always tinted (by the haze, and by the
 * time of day). Tinting them through the compositor would cost a pass over
 * most of the screen in every frame; instead every tile of theirs keeps a
 * tinted copy, washed again only when the tint has changed visibly, and the
 * copies are drawn straight onto the screen (while the light changes, a
 * frame washes only one copy that is just a little off). The near layer is
 * tinted only at dusk and at night. Its tiles then get a tinted copy too,
 * and only the rows of the railway go through the compositor; while a
 * station, a tunnel or a valley is on screen (drawn into the same band, from
 * the top of the screen down) the whole band goes through it.
 *
 * Performance. Tiles are painted once and cached (LRU); far tiles are
 * painted at reduced resolution since they are blurred by distance anyway.
 * Every layer also has a highest resolution: on very sharp screens (Retina,
 * 150–200 % scaling) a tile at full density would take 10–20 MB, while the
 * landscape — behind the train and the text, which stay sharp — looks the
 * same a little softer. The memory of a tile grows with the square of its
 * resolution, so the cap saves most where it is invisible.
 *
 * Painting a tile (a forest with hundreds of firs) can take longer than a
 * frame. So that no frame is ever late because of it, the tiles that are
 * about to come into view are painted ahead, one at a time, when the
 * browser has a moment to spare (requestIdleCallback), well before they are
 * needed.
 */

import { LruCache, canvasBytes, createOffscreen, releaseCanvas, sharpEnough } from '../core/canvas-cache.js';
import { rngFor } from '../core/random.js';
import { hexToRgb, css, mixRgb } from '../gfx/color.js';
import { mergeWashes } from '../gfx/compositor.js';
import { BIOMES } from './biomes/index.js';
import { NEAR_TILE_BOTTOM, TILE_WIDTH, paletteFor } from './biomes/terrain.js';

/**
 * @typedef {object} LayerSpec
 * @property {'far' | 'mid' | 'near'} id
 * @property {number} top          first painted row (stage units)
 * @property {number} bottom       last painted row
 * @property {number} speed        horizontal parallax factor (near = 1)
 * @property {number} parallaxY    vertical parallax factor for the camera
 * @property {number} haze         strength of the sky-coloured haze
 * @property {number} resolution   fraction of the full pixel density
 * @property {number} maxRatio     highest density (device pixels per stage unit)
 */

/** @type {ReadonlyArray<LayerSpec>} */
export const LAYERS = Object.freeze([
  // the far mountains are in the haze: a low cap is invisible; the near layer keeps most of its detail
  { id: 'far', top: 250, bottom: 720, speed: 0.08, parallaxY: 0.3, haze: 0.32, resolution: 0.6, maxRatio: 1 },
  { id: 'mid', top: 400, bottom: 800, speed: 0.32, parallaxY: 0.6, haze: 0.12, resolution: 0.85, maxRatio: 1.3 },
  { id: 'near', top: 480, bottom: NEAR_TILE_BOTTOM, speed: 1, parallaxY: 1, haze: 0, resolution: 1, maxRatio: 2 },
]);

/** Horizontal screen position used as reference when assigning biomes. */
const REFERENCE_X = 800;

/**
 * Tiles are drawn this much wider than they are, so that neighbours overlap
 * by a fraction of a pixel and no hairline seam can appear between them.
 */
const SEAM = 1;

/** The bits of a tile's `ends`: the tile to its left, or to its right, is of another biome. */
const ENDS_LEFT = 1;
const ENDS_RIGHT = 2;

/** Number of variants per biome and layer (avoids visible repetition). */
const VARIANTS = 4;
const MB = 1024 * 1024;

/**
 * Memory the tiles may take, by device. The tiles on screen and the ones
 * painted ahead are kept whatever the limit (see the cache below); the
 * limit only decides how many old tiles are kept to be used again (a tile
 * painted again costs a spare moment, or a late frame on a busy device).
 *
 *   phones and tablets: 160 MB. Safari on iPhone and iPad has a hard limit
 *   for all the canvases of a page (224 MB on older devices, more on newer
 *   ones; past it, drawings stay blank). The cache goes a tile past its limit
 *   while it paints one (about 175 MB), and with the screen, the compositor,
 *   the train and a mission's pictures the page stays under it. Small Android
 *   phones also close a tab that takes too much;
 *   devices with very little memory (2 GB or less, as the browser reports): 128 MB;
 *   computers with plenty of memory (8 GB or more): 384 MB, so tiles are
 *   painted again less often;
 *   other computers (the browser does not tell its memory): 256 MB.
 */
function tilesMaxBytes() {
  const nav = /** @type {Navigator & {deviceMemory?: number}} */ (navigator);
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) return 128 * MB;
  // a touch screen as the main pointer (also an iPad, which says it is a Mac)
  const touch = window.matchMedia?.('(pointer: coarse)').matches || nav.maxTouchPoints > 1;
  if (touch || (nav.deviceMemory !== undefined && nav.deviceMemory < 8)) return 160 * MB;
  return nav.deviceMemory !== undefined ? 384 * MB : 256 * MB;
}
/**
 * A tile painted ahead is kept for at least this many frames, waiting to come
 * into view (the far mountains move slowly: theirs can wait half a minute).
 */
const AHEAD_KEEP = 60 * 60;
/** How many tiles beyond the right edge of the screen are painted ahead, per layer. */
const AHEAD = 1;
/** Paint ahead only while at least this much of the browser's spare moment is left (ms). */
const IDLE_MARGIN = 4;
/** At the latest after this long (ms), a tile is painted ahead even if the browser is never idle. */
const IDLE_TIMEOUT = 600;

/** Steps the tint of a tinted copy is rounded to (a finer change is invisible, and is not worth a new wash). */
const TINT_ALPHA_STEPS = 128;
const TINT_RGB_STEP = 2;
/** Tinted copies washed again in one frame, at most, while the light changes slowly (see bodyOf). */
const REWASHES_PER_FRAME = 1;


/**
 * @typedef {object} Tile
 * @property {HTMLCanvasElement} body
 * @property {HTMLCanvasElement | null} lights
 * @property {{canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, key: string, tint: Tint | null} | null} tinted
 *           the body washed with the layer's tint (far and mid layers; see "Haze" above)
 * @property {boolean} near      a tile of the near layer (its tinted copy is made only when needed)
 * @property {number} usedIn     the last frame it was on screen
 * @property {number} tintedIn   the last frame its tinted copy was drawn
 * @property {number} keepUntil  painted ahead: kept at least until this frame
 */

/**
 * @typedef {object} LandscapeView
 * @property {number} distance   distance travelled by the train (near-layer units)
 * @property {number} cameraY    vertical camera lift (positive = world moves up)
 * @property {number} cover      snow on the ground, 0..1
 * @property {number} [coverSoon] snow on the ground a little ahead (its tiles are painted ahead)
 * @property {import('./lighting.js').Light} light
 * @property {number} viewBottom lowest visible row (stage units)
 */

/**
 * Additional drawing that shares a layer's band (and therefore its tint).
 * @typedef {object} LayerExtras
 * @property {(c: CanvasRenderingContext2D) => void} [extra]        drawn after the tiles
 * @property {(c: CanvasRenderingContext2D) => void} [extraLights]  drawn after the tile lights
 * @property {(c: CanvasRenderingContext2D) => void} [clip]         adds holes to the tiles' clip path
 * @property {number} [bandTop]  top of the tinted band, if the extras reach higher than the tiles
 * @property {() => [number, number] | null} [narrow]  the rows the extras paint now, if they
 *           paint only there (null: anywhere in the band); with a tint, the tiles are then
 *           drawn from their tinted copies and only these rows go through the compositor
 */

export class Landscape {
  /**
   * @param {import('../core/stage.js').Stage} stage
   * @param {import('../gfx/compositor.js').BandCompositor} compositor
   * @param {(distance: number) => string} biomeAt  biome id at a route distance
   * @param {object} [options]  another game's landscapes (the train journeys' by default)
   * @param {Readonly<Record<string, import('./biomes/index.js').Biome>>} [options.biomes]  the biomes, by id
   * @param {(snowy: boolean) => import('./biomes/terrain.js').Palette} [options.palette]  the colours, bare or snowy
   */
  constructor(stage, compositor, biomeAt, options = {}) {
    this.stage = stage;
    this.compositor = compositor;
    this.biomeAt = biomeAt;
    this.biomes = options.biomes ?? BIOMES;
    this.palette = options.palette ?? paletteFor;
    /** The flat ground below the painted tiles, bare and snowy (see drawLayer). */
    this.groundDeep = [hexToRgb(this.palette(false).groundDeep), hexToRgb(this.palette(true).groundDeep)];
    /** @type {LruCache<Tile>} */
    /** Frames drawn so far (to know which tiles are on screen now). */
    this.frame = 0;
    // the tiles on screen now and the ones painted ahead are never dropped, so
    // none has to be painted again while it is needed
    this.cache = new LruCache({
      maxBytes: tilesMaxBytes(),
      isProtected: tile => tile.usedIn === this.frame || tile.keepUntil > this.frame,
      sizeOf: tile => canvasBytes(tile.body) + canvasBytes(tile.lights) + canvasBytes(tile.tinted?.canvas),
      release: tile => {
        releaseCanvas(tile.body);
        releaseCanvas(tile.lights);
        releaseCanvas(tile.tinted?.canvas);
      },
    });
    // the tiles are painted in stage units: only a clearly different density
    // makes them be painted again (see sharpEnough)
    stage.on('resize', () => {
      if (sharpEnough(this.ratios, this.layerRatios())) return;
      this.ratios = this.layerRatios();
      this.cache.clear();
      this.ahead.clear();
    });
    /** Paint the tiles at the screen's full density, without the caps (for comparing, in ?debug). */
    this.fullResolution = false;
    /** The density of every layer the cached tiles were painted at. */
    this.ratios = this.layerRatios();
    /** @type {Map<string, {layer: LayerSpec, biome: string, variant: number, ends: number, snowy: boolean, soon: number}>} tiles to paint ahead */
    this.ahead = new Map();
    this.idleQueued = false;
  }

  /**
   * Switches the resolution caps off (or on again); the tiles are painted anew.
   * @param {boolean} full
   */
  setFullResolution(full) {
    if (full === this.fullResolution) return;
    this.fullResolution = full;
    this.ratios = this.layerRatios();
    this.cache.clear();
    this.ahead.clear();
  }

  /** @private The density every layer's tiles are painted at now. */
  layerRatios() {
    return LAYERS.map(layer => this.ratioOf(layer));
  }

  /**
   * Device pixels per stage unit a layer's tiles are painted at.
   * @param {LayerSpec} layer
   */
  ratioOf(layer) {
    const ratio = this.stage.pixelRatio * layer.resolution;
    return this.fullResolution ? ratio : Math.min(ratio, layer.maxRatio);
  }

  /**
   * Draws one layer (with its lights).
   * @param {CanvasRenderingContext2D} c  in stage units, camera not applied
   * @param {LayerSpec} layer
   * @param {LandscapeView} view
   * @param {LayerExtras} [extras]
   */
  drawLayer(c, layer, view, extras = {}) {
    const { extra, extraLights, clip } = extras;
    if (layer === LAYERS[0]) {
      this.frame++;   // the far layer is drawn first in every frame
      this.rewashes = REWASHES_PER_FRAME;
    }
    const { light } = view;
    const dy = -view.cameraY * layer.parallaxY;
    const washes = [
      { color: css(light.bottom), alpha: layer.haze, rgb: light.bottom },
      light.wash,
    ];
    const bottom = layer.id === 'near' ? view.viewBottom + view.cameraY + 4 : layer.bottom;
    const tiles = this.visibleTiles(layer, view);
    /** @type {Tint | null} */
    let nearTint = null;

    c.save();
    c.translate(0, dy);
    if (layer.haze > 0 && !extra && !clip) {
      // the tinted copies, straight onto the screen (see "Haze" above)
      const tint = tintOf(washes);
      for (const t of tiles) this.drawTileBody(c, layer, t, view.cover, tint);
    } else if (layer.id === 'near' && extras.narrow && (nearTint = tintOf(washes))) {
      // (also while the ground turns white: both versions of the tiles on
      // screen then have a tinted copy, for that while only — a copy not
      // drawn in a frame is freed — instead of the whole band going through
      // the compositor in every frame of it)
      this.drawNearTinted(c, layer, view, tiles, bottom, extras, washes, nearTint);
    } else this.compositor.draw(c, extras.bandTop ?? layer.top, bottom, b => {
      if (layer.id === 'near') this.drawNearGround(b, tiles, bottom, view.cover);
      if (clip) {
        b.save();
        b.beginPath();
        b.rect(-10, layer.top - 10, this.stage.width + 20, bottom - layer.top + 20);
        clip(b);
        b.clip('evenodd');
      }
      for (const t of tiles) this.drawTileBody(b, layer, t, view.cover);
      if (clip) b.restore();
      if (extra) extra(b);
    }, washes);

    if (light.night > 0.02) {
      c.globalAlpha = Math.min(1, light.night * 1.1);
      for (const t of tiles) {
        const tile = this.tile(layer, t.biome, t.variant, view.cover >= 0.5, false, t.ends);
        if (tile.lights) c.drawImage(tile.lights, t.x, layer.top, TILE_WIDTH + SEAM, layer.bottom - layer.top);
      }
      c.globalAlpha = 1;
    }
    if (extraLights) extraLights(c);
    c.restore();
    if (layer.id === 'near') this.dropNearCopies();
    this.planAhead(layer, view);
  }

  /**
   * The near layer under a tint (dusk, night) when its extras paint only a
   * few rows (no station, tunnel or valley on screen): the ground and the
   * tiles go straight onto the screen, tinted (the tiles from their tinted
   * copies, the opaque ground below them washed in place), and only the
   * rows of the extras (the track, the overhead line) pass through the
   * compositor. Otherwise the whole band, most of the screen, would be
   * cleared, painted, washed and copied back in every frame.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {LayerSpec} layer
   * @param {LandscapeView} view
   * @param {Array<{x: number, biome: string, variant: number, ends: number}>} tiles
   * @param {number} bottom
   * @param {LayerExtras} extras
   * @param {ReadonlyArray<import('../gfx/compositor.js').Wash>} washes
   * @param {Tint} tint  the washes merged
   */
  drawNearTinted(c, layer, view, tiles, bottom, extras, washes, tint) {
    const band = extras.narrow?.();
    if (!band) {
      // (the caller checked; a band that went away in between is drawn the usual way)
      this.compositor.draw(c, extras.bandTop ?? layer.top, bottom, b => {
        this.drawNearGround(b, tiles, bottom, view.cover);
        for (const t of tiles) this.drawTileBody(b, layer, t, view.cover);
        extras.extra?.(b);
      }, washes);
      return;
    }
    this.drawNearGround(c, tiles, bottom, view.cover);
    // the ground is opaque: a wash laid over it is the same as one laid only on what is painted
    c.globalAlpha = tint.alpha;
    c.fillStyle = tint.color;
    c.fillRect(-1, NEAR_TILE_BOTTOM - 2, this.stage.width + 2, bottom - NEAR_TILE_BOTTOM + 2);
    c.globalAlpha = 1;
    for (const t of tiles) this.drawTileBody(c, layer, t, view.cover, tint);
    if (extras.extra) this.compositor.draw(c, band[0], band[1], extras.extra, washes);
  }

  /**
   * Frees the tinted copies of the near tiles not drawn in this frame: they
   * are as large as the tiles, and one is washed again in a moment from its
   * tile (the far and mid layers keep theirs: they are smaller, and always
   * tinted).
   * @private
   */
  dropNearCopies() {
    for (const tile of this.cache.map.values()) {
      if (!tile.near || !tile.tinted || tile.tintedIn === this.frame) continue;
      this.cache.bytes -= canvasBytes(tile.tinted.canvas);
      releaseCanvas(tile.tinted.canvas);
      tile.tinted = null;
    }
  }

  /**
   * The flat ground below the near tiles (portrait screens, camera lift), or
   * what a landscape has there instead (the sea in front of the coast).
   * @private
   * @param {CanvasRenderingContext2D} b
   * @param {Array<{x: number, biome: string, ends: number}>} tiles
   * @param {number} bottom
   * @param {number} cover
   */
  drawNearGround(b, tiles, bottom, cover) {
    b.fillStyle = css(mixRgb(this.groundDeep[0], this.groundDeep[1], cover));
    b.fillRect(-1, NEAR_TILE_BOTTOM - 2, this.stage.width + 2, bottom - NEAR_TILE_BOTTOM + 2);
    for (const t of tiles) {
      const deep = this.biomes[t.biome]?.deep;
      if (!deep) continue;
      for (const [from, to, color] of deep(t.ends)) {
        if (!color) continue;
        b.fillStyle = color;
        b.fillRect(t.x + from - 0.5, NEAR_TILE_BOTTOM - 2, to - from + 1, bottom - NEAR_TILE_BOTTOM + 2);
      }
    }
  }

  /**
   * Notes the tiles of a layer that come into view next, to paint them ahead.
   * @private
   * @param {LayerSpec} layer
   * @param {LandscapeView} view
   */
  planAhead(layer, view) {
    const offset = view.distance * layer.speed;
    const first = Math.floor(offset / TILE_WIDTH);
    const last = Math.floor((offset + this.stage.width) / TILE_WIDTH);
    // the ground can be bare, snowy, or both while it turns white; when it
    // is about to change, the tiles on screen get their other version too
    // (else they would all be painted in the frame where the snow begins)
    const soon = view.coverSoon ?? view.cover;
    const low = Math.min(view.cover, soon);
    const high = Math.max(view.cover, soon);
    const covers = high <= 0.001 ? [false] : low >= 0.999 ? [true] : [false, true];
    for (let i = covers.length > 1 ? first : last + 1; i <= last + AHEAD; i++) {
      const t = this.tileAt(layer, i);
      // how soon it comes into view (in stage units of the near layer: the far ones come later)
      const when = (i * TILE_WIDTH - offset - this.stage.width) / layer.speed;
      for (const snowy of covers) {
        const key = this.keyOf(layer, t.biome, t.variant, snowy, t.ends);
        if (!this.cache.has(key) && !this.ahead.has(key)) this.ahead.set(key, { layer, ...t, snowy, soon: when });
      }
    }
    if (this.ahead.size && !this.idleQueued) this.whenIdle();
  }

  /**
   * Asks the browser for a spare moment to paint ahead.
   * @private
   */
  whenIdle() {
    this.idleQueued = true;
    const run = (/** @type {IdleDeadline | null} */ deadline) => {
      this.idleQueued = false;
      this.paintAhead(deadline);
      if (this.ahead.size) this.whenIdle();
    };
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT });
    else setTimeout(() => run(null), 50);   // Safari: no idle callbacks, a short pause instead
  }

  /**
   * Paints the tiles noted ahead, the soonest first, while the spare moment lasts
   * (always at least one, so they are ready in time).
   * @private
   * @param {IdleDeadline | null} deadline
   */
  paintAhead(deadline) {
    const jobs = [...this.ahead.entries()].sort((a, b) => a[1].soon - b[1].soon);
    for (const [key, job] of jobs) {
      this.ahead.delete(key);
      if (this.cache.has(key)) continue;
      this.tile(job.layer, job.biome, job.variant, job.snowy, true, job.ends);
      if (!deadline || deadline.timeRemaining() < IDLE_MARGIN) return;
    }
  }

  /**
   * Which biome and variant tile number `i` of a layer shows.
   * @private
   * @param {LayerSpec} layer
   * @param {number} i
   */
  tileAt(layer, i) {
    const biomeOf = (/** @type {number} */ k) => this.biomeAt((k * TILE_WIDTH + TILE_WIDTH / 2 - REFERENCE_X) / layer.speed);
    const biome = biomeOf(i);
    let ends = 0;
    if (this.biomes[biome]?.ends) {
      if (biomeOf(i - 1) !== biome) ends |= ENDS_LEFT;
      if (biomeOf(i + 1) !== biome) ends |= ENDS_RIGHT;
    }
    return { biome, variant: ((i % VARIANTS) + VARIANTS) % VARIANTS, ends };
  }

  /**
   * @private
   * @param {LayerSpec} layer
   * @param {string} biomeId
   * @param {number} variant
   * @param {boolean} snowy
   * @param {number} [ends=0]  on which sides the landscape changes (ENDS_LEFT, ENDS_RIGHT)
   */
  keyOf(layer, biomeId, variant, snowy, ends = 0) {
    return `${layer.id}|${biomeId}|${variant}|${snowy ? 's' : 'b'}|${ends}`;
  }

  /**
   * @private
   * @param {LayerSpec} layer
   * @param {LandscapeView} view
   * @returns {Array<{x: number, biome: string, variant: number, ends: number}>}
   */
  visibleTiles(layer, view) {
    const offset = view.distance * layer.speed;
    const first = Math.floor(offset / TILE_WIDTH);
    const last = Math.floor((offset + this.stage.width) / TILE_WIDTH);
    const out = [];
    for (let i = first; i <= last; i++) out.push({ x: i * TILE_WIDTH - offset, ...this.tileAt(layer, i) });
    return out;
  }

  /**
   * @private
   * @param {CanvasRenderingContext2D} b
   * @param {LayerSpec} layer
   * @param {{x: number, biome: string, variant: number, ends: number}} t
   * @param {number} cover
   */
  drawTileBody(b, layer, t, cover, tint = null) {
    const h = layer.bottom - layer.top;
    if (cover < 0.999) {
      b.drawImage(this.bodyOf(this.tile(layer, t.biome, t.variant, false, false, t.ends), tint), t.x, layer.top, TILE_WIDTH + SEAM, h);
    }
    if (cover > 0.001) {
      b.globalAlpha = cover;
      b.drawImage(this.bodyOf(this.tile(layer, t.biome, t.variant, true, false, t.ends), tint), t.x, layer.top, TILE_WIDTH + SEAM, h);
      b.globalAlpha = 1;
    }
  }

  /**
   * A tile's body as it is drawn: its tinted copy, washed again first if the
   * tint has changed, or the body itself without a tint.
   * @private
   * @param {Tile} tile
   * @param {Tint | null} tint
   * @returns {HTMLCanvasElement}
   */
  bodyOf(tile, tint) {
    if (!tint) return tile.body;
    tile.tintedIn = this.frame;
    let copy = tile.tinted;
    if (!copy) {
      // the near layer's copy is made only when it is first needed (dusk, night)
      const canvas = document.createElement('canvas');
      canvas.width = tile.body.width;
      canvas.height = tile.body.height;
      copy = tile.tinted = { canvas, ctx: /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), key: '', tint: null };
      this.cache.bytes += canvasBytes(canvas);
    }
    // a copy only a little off the tint waits for a later frame, if this one has
    // washed enough already (as the light changes, every tile on screen would
    // otherwise be washed again in the same frame)
    if (copy.key !== tint.key && (!closeTints(copy.tint, tint) || this.rewashes-- > 0)) {
      const x = copy.ctx;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalCompositeOperation = 'copy';
      x.globalAlpha = 1;
      x.drawImage(tile.body, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      x.globalAlpha = tint.alpha;
      x.fillStyle = tint.color;
      x.fillRect(0, 0, copy.canvas.width, copy.canvas.height);
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1;
      copy.key = tint.key;
      copy.tint = tint;
    }
    return copy.canvas;
  }

  /**
   * Returns (painting if needed) a tile.
   * @private
   * @param {LayerSpec} layer
   * @param {string} biomeId
   * @param {number} variant
   * @param {boolean} snowy
   * @param {boolean} [ahead=false]  painted ahead (not on screen yet)
   * @param {number} [ends=0]  on which sides the landscape changes (only for biomes with `ends`)
   * @returns {Tile}
   */
  tile(layer, biomeId, variant, snowy, ahead = false, ends = 0) {
    const tile = this.cache.get(this.keyOf(layer, biomeId, variant, snowy, ends), () => {
      const ratio = this.ratioOf(layer);
      const req = { x: 0, y: layer.top, width: TILE_WIDTH, height: layer.bottom - layer.top, ratio };
      const body = createOffscreen(req);
      /** @type {ReturnType<typeof createOffscreen> | null} */
      let lights = null;
      const ctx = {
        // the same seed for bare and snowy tiles: only the colours differ
        rng: rngFor(`${layer.id}|${biomeId}|${variant}`),
        pal: this.palette(snowy),
        ends: { left: (ends & ENDS_LEFT) !== 0, right: (ends & ENDS_RIGHT) !== 0 },
        lights: () => (lights ??= createOffscreen(req)).ctx,
      };
      const biome = this.biomes[biomeId];
      if (!biome) throw new Error(`Unknown biome "${biomeId}"`);
      biome[layer.id](body.ctx, ctx);
      fillLastColumn(body.canvas);
      // the layers with a haze are always drawn tinted: their copy is made with the tile
      const tinted = layer.haze > 0 ? { ...createOffscreen(req), key: '', tint: null } : null;
      return { body: body.canvas, lights: lights ? lights.canvas : null, tinted, near: layer.id === 'near', usedIn: -1, tintedIn: -1, keepUntil: 0 };
    });
    if (ahead) tile.keepUntil = this.frame + AHEAD_KEEP;
    else {
      tile.usedIn = this.frame;
      tile.keepUntil = 0;
    }
    return tile;
  }
}

/**
 * @typedef {object} Tint
 * @property {string} color
 * @property {number} alpha
 * @property {import('../gfx/color.js').Rgb} rgb
 * @property {string} key   the same for tints that look the same
 */

/**
 * The washes of a layer merged into one tint, rounded (see TINT_ALPHA_STEPS),
 * or null if there is nothing to tint.
 * @param {ReadonlyArray<import('../gfx/compositor.js').Wash>} washes
 * @returns {Tint | null}
 */
export function tintOf(washes) {
  const [wash] = mergeWashes(washes.filter(w => w.alpha > 0.003));
  if (!wash || !wash.rgb) return null;
  const alpha = Math.round(Math.min(1, wash.alpha) * TINT_ALPHA_STEPS) / TINT_ALPHA_STEPS;
  if (alpha <= 0) return null;
  const [r, g, b] = wash.rgb.map(v => Math.min(255, Math.round(v / TINT_RGB_STEP) * TINT_RGB_STEP));
  const color = `rgb(${r},${g},${b})`;
  return { color, alpha, rgb: [r, g, b], key: `${color}|${alpha}` };
}

/**
 * Are two tints so alike that a tile washed with one can stand for a frame
 * or two beside tiles washed with the other?
 * @param {Tint | null} a
 * @param {Tint} b
 */
export function closeTints(a, b) {
  if (!a) return false;
  return Math.abs(a.alpha - b.alpha) <= 2 / TINT_ALPHA_STEPS && a.rgb.every((v, i) => Math.abs(v - b.rgb[i]) <= 3 * TINT_RGB_STEP);
}

/**
 * A tile's canvas is a whole number of pixels wide, so its last column is
 * only partly painted (the tile ends inside it); where the next tile begins
 * in the middle of a screen pixel, the two partial coverages leave a faint
 * line through which the sky shows (hardly seen on snow, plain on green
 * grass). Copying the column before into the last one closes it.
 * @param {HTMLCanvasElement} canvas
 */
function fillLastColumn(canvas) {
  const c = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const w = canvas.width;
  if (w < 2) return;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  // (only inside the last column: "copy" would clear the rest of the canvas)
  c.beginPath();
  c.rect(w - 1, 0, 1, canvas.height);
  c.clip();
  c.globalCompositeOperation = 'copy';
  c.drawImage(canvas, w - 2, 0, 1, canvas.height, w - 1, 0, 1, canvas.height);
  c.restore();
}
