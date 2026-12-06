/**
 * @file What the player sees of the missions outside the canvas: the
 * briefing (what to do, shown with the game paused), the short announcement
 * card, the progress counter, the result with stars, and the total of stars
 * in the heads-up display.
 *
 * The briefing exists because children read at very different speeds: the
 * game waits until the child presses "Am înțeles!", and the "?" button shows
 * the same instructions again (pausing again) while the mission lasts.
 * The end of a mission is shown the same way: the game waits on one window
 * with the stars, what was done and a real fact ("Știai că?"), until the
 * child presses "Mai departe".
 */

import { setText } from './dom.js';

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

/** Default for announce(): the card goes away by itself, after its reading time. */
const ANNOUNCE_SECONDS = 1;
/** Seconds before a briefing opens (a new scene can fade in first). */
const BRIEFING_DELAY = 0.6;
/**
 * Seconds a box with a text stays on screen: a moment to notice it, then
 * about a third of a second for every word, so a short text goes away soon
 * and a long one stays as long as it needs (a tap on it closes it sooner).
 * @param {string} text
 */
export const readingTime = text => 1.8 + 0.32 * text.split(/\s+/).filter(Boolean).length;
/**
 * Seconds after the result appears when star `i` (1..3) pops in, leaving a
 * moment for the "mission won" sound first.
 * @param {number} i
 */
export const starDelay = i => 0.3 + 0.25 * i;

/**
 * Bumped whenever a box of the heads-up display appears, goes or moves, so
 * that what was measured of it before is measured again (see measure).
 */
let layoutVersion = 0;

/**
 * The time of the frame being drawn: the same for everything done in one
 * frame (or between two), null where the browser does not tell it.
 * @returns {number | null}
 */
function frameTime() {
  const t = document.timeline?.currentTime;
  return typeof t === 'number' ? t : null;
}

export class MissionHud {
  /** @param {import('../game/state.js').GameState} state */
  constructor(state) {
    this.el = {
      card: byId('missionCard'),
      kicker: byId('missionKicker'),
      title: byId('missionTitle'),
      text: byId('missionText'),
      counter: byId('missionCounter'),
      result: byId('missionResult'),
      resultTitle: byId('missionResultTitle'),
      resultStars: byId('missionResultStars'),
      resultText: byId('missionResultText'),
      resultFact: byId('missionResultFact'),
      resultFactText: byId('missionResultFactText'),
      resultNext: byId('btnResultNext'),
      stars: byId('hudStars'),
      briefing: byId('briefing'),
      briefingKicker: byId('briefingKicker'),
      briefingTitle: byId('briefingTitle'),
      briefingText: byId('briefingText'),
      briefingOk: byId('btnBriefingOk'),
      help: byId('btnHelp'),
    };
    this.cardTimer = 0;
    this.briefingTimer = 0;
    /** True while a box that goes away by itself (an announcement) is being read. */
    this.cardTimed = false;
    /** True while the end of a mission is shown (the game waits for "Mai departe"). */
    this.resultShown = false;
    /** @type {(() => void) | null} called once the end of a mission is closed */
    this.onResultClosed = null;
    /** True while the briefing is open. */
    this.briefingOpen = false;
    /** True while another window (leaving the journey) holds the game. */
    this.held = false;
    /** @type {{title: string, text: string, kicker: string} | null} instructions of the current mission */
    this.brief = null;
    this.el.briefingOk.addEventListener('click', () => this.closeBriefing());
    // a child who has read a box closes it with a tap
    this.el.card.addEventListener('click', () => this.hideAnnouncement());
    this.el.resultNext.addEventListener('click', () => this.hideResult());
    this.el.help.addEventListener('click', () => this.openBriefing());
    state.on('change', (/** @type {string} */ what) => {
      if (what === 'stars') this.el.stars.textContent = String(state.totalStars);
    });
    /** @type {Map<string, number>} what was measured in this frame (see measure) */
    this.measured = new Map();
    this.measuredKey = '';
    /** The bottom of the HUD, and the layout it was measured in (see hudBottom). */
    this.hudMeasured = 0;
    this.hudMeasuredAt = -1;
    this.watchHud();
    this.watchStack();
  }

  /**
   * Measures something of the page once per frame: the missions ask for the
   * edges of the heads-up display many times in every frame (to place what
   * they draw), and every measurement makes the browser work out styles and
   * sizes. It is measured again in the next frame, or at once if a box has
   * appeared, gone or moved meanwhile.
   * @private
   * @param {string} name
   * @param {() => number} fn
   * @returns {number}
   */
  measure(name, fn) {
    const time = frameTime();
    if (time === null) return fn();
    const key = `${time}|${layoutVersion}`;
    if (key !== this.measuredKey) {
      this.measuredKey = key;
      this.measured.clear();
    }
    let value = this.measured.get(name);
    if (value === undefined) {
      value = fn();
      this.measured.set(name, value);
    }
    return value;
  }

  /**
   * Keeps the boxes that can be on screen together one below the other, so
   * none covers another: the station's name, then the announcement card.
   * A box alone stays in its own place.
   * @private
   */
  watchStack() {
    const banner = document.getElementById('stationBanner');
    const boxes = [banner, this.el.card].filter(b => !!b);
    const update = () => this.stack(/** @type {HTMLElement[]} */ (boxes));
    const watch = new MutationObserver(update);
    for (const b of boxes) watch.observe(/** @type {HTMLElement} */ (b), { attributes: true, attributeFilter: ['class', 'hidden'] });
    if (typeof ResizeObserver === 'function') {
      const sizes = new ResizeObserver(update);
      for (const b of boxes) sizes.observe(/** @type {HTMLElement} */ (b));
    }
    window.addEventListener('resize', update);
  }

  /**
   * @private
   * @param {HTMLElement[]} boxes  from the top down
   */
  stack(boxes) {
    // (a box has changed: what was measured of them is measured again)
    layoutVersion++;
    let floor = 0;
    for (const box of boxes) {
      const shown = !box.hidden && box.classList.contains('is-visible');
      // its own place first (offsetTop: where it stands, not where its fade-in has it now)
      const own = box.style.top;
      box.style.top = '';
      const top = box.offsetTop;
      const want = floor > top ? `${floor}px` : '';
      box.style.top = own;
      if (box.style.top !== want) box.style.top = want;
      if (shown) floor = Math.max(floor, box.offsetTop + box.offsetHeight + 10);
    }
  }

  /**
   * Keeps the CSS variable --hud-bottom equal to the bottom edge of the
   * heads-up display, so that on phones (where its height changes with the
   * help button and the counter inside it) the boxes below it never cover it.
   * @private
   */
  watchHud() {
    const hud = document.querySelector('.hud');
    if (!hud) return;
    const update = () => {
      // (measured afresh: the HUD has just changed size, maybe in this very frame)
      layoutVersion++;
      document.documentElement.style.setProperty('--hud-bottom', `${Math.round(this.measureHudBottom())}px`);
    };
    if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(hud);
    window.addEventListener('resize', update);
    update();
  }

  /**
   * Shows the announcement card.
   * @param {string} title
   * @param {string} text
   * @param {string} [kicker='Misiune']
   * @param {number} [seconds]  0 = stays until replaced or hidden; otherwise
   *   it stays as long as its text needs to be read (see readingTime)
   */
  announce(title, text, kicker = 'Misiune', seconds = ANNOUNCE_SECONDS) {
    // as long as the text needs: a short one goes away soon, a long one stays
    const time = seconds > 0 ? Math.max(2.5, readingTime(`${title} ${text}`)) : 0;
    const { card } = this.el;
    setText(this.el.kicker, kicker);
    setText(this.el.title, title);
    setText(this.el.text, text);
    clearTimeout(this.cardTimer);
    show(card);
    this.cardTimed = time > 0;
    if (time > 0) this.cardTimer = window.setTimeout(() => this.hideAnnouncement(), time * 1000);
  }

  /**
   * True while a message that goes away by itself is still being read (the
   * train waits for it before it leaves, the journey's end waits for it).
   */
  get reading() {
    return this.resultShown || this.cardTimed;
  }

  /**
   * Gives the child the instructions of a mission (or of a new step of it):
   * the game pauses until they are read and closed, and the "?" button can
   * show them again.
   * @param {string} title
   * @param {string} text
   * @param {string} [kicker='Misiune']
   */
  instruct(title, text, kicker = 'Misiune') {
    this.hideAnnouncement();
    this.brief = { title, text, kicker };
    clearTimeout(this.briefingTimer);
    this.briefingTimer = window.setTimeout(() => this.openBriefing(), BRIEFING_DELAY * 1000);
    show(this.el.help);
  }

  /** Opens the briefing with the current instructions and pauses the game. */
  openBriefing() {
    if (!this.brief) return;
    const { briefing, briefingKicker, briefingTitle, briefingText, briefingOk } = this.el;
    setText(briefingKicker, this.brief.kicker);
    setText(briefingTitle, this.brief.title);
    setText(briefingText, this.brief.text);
    this.briefingOpen = true;
    show(briefing);
    briefingOk.focus({ preventScroll: true });
  }

  /** Closes the briefing; the game goes on. */
  closeBriefing() {
    if (!this.briefingOpen) return;
    this.briefingOpen = false;
    hide(this.el.briefing);
  }

  /**
   * True while the game waits: a briefing, the end of a mission or another
   * window is open. Setting it holds the game from outside (or lets it go).
   */
  get paused() {
    return this.briefingOpen || this.resultShown || this.held;
  }

  set paused(on) {
    this.held = on;
  }

  /** The mission is over: no more instructions to show. */
  clearInstructions() {
    clearTimeout(this.briefingTimer);
    this.brief = null;
    this.closeBriefing();
    hide(this.el.help);
  }

  /**
   * Bottom edge of the heads-up display (clock, route, stars) in CSS pixels,
   * so that things to touch are never placed under it.
   * @returns {number}
   */
  get hudBottom() {
    // measured again only when a box has appeared, gone or moved, or the HUD
    // has changed size (see watchHud): it looks at every box of the HUD and
    // their styles, which costs more than the other measurements
    if (this.hudMeasuredAt !== layoutVersion) {
      this.hudMeasured = this.measureHudBottom();
      this.hudMeasuredAt = layoutVersion;
    }
    return this.hudMeasured;
  }

  /** @private */
  measureHudBottom() {
    let bottom = 0;
    for (const node of document.querySelectorAll('.hud > *')) {
      // the help button and the counter float below the HUD on large screens
      // (and are not part of it there); on phones they are inside it
      if (getComputedStyle(node).position === 'fixed') continue;
      const r = node.getBoundingClientRect();
      if (r.width && r.top < window.innerHeight / 2) bottom = Math.max(bottom, r.bottom);
    }
    return bottom;
  }

  /**
   * Bottom edge of the HUD together with the mission's "?" button and
   * counter (wherever they are), in CSS pixels: what a mission puts in the
   * top left corner goes below this.
   * @returns {number}
   */
  get controlsBottom() {
    return this.measure('controls', () => {
      let bottom = this.hudBottom;
      for (const node of [this.el.help, this.el.counter]) {
        if (!node.hidden) bottom = Math.max(bottom, node.getBoundingClientRect().bottom);
      }
      return bottom;
    });
  }

  /**
   * Bottom edge of the announcement card in CSS pixels (0 when hidden), so
   * that a mission can keep important things below it.
   * @returns {number}
   */
  get cardBottom() {
    const { card } = this.el;
    return card.hidden ? 0 : this.measure('card', () => card.getBoundingClientRect().bottom);
  }

  hideAnnouncement() {
    clearTimeout(this.cardTimer);
    this.cardTimed = false;
    hide(this.el.card);
  }

  /**
   * Shows (or updates) the progress counter, e.g. "🎄 3 / 10".
   * @param {string} icon
   * @param {number} value
   * @param {number} total
   * @param {string} [extra]  more information after the count (e.g. gifts left)
   */
  setCounter(icon, value, total, extra = '') {
    const { counter } = this.el;
    setText(counter, `${icon} ${value}${total ? ` / ${total}` : ''}${extra ? ` · ${extra}` : ''}`);
    counter.classList.remove('is-bumped');
    void counter.offsetWidth;   // restart the bump animation
    counter.classList.add('is-bumped');
    show(counter);
  }

  hideCounter() {
    hide(this.el.counter);
  }

  /**
   * Shows the end of a mission and holds the game until the child presses
   * "Mai departe": the stars, what was done and, if there is one, a real
   * fact about it.
   * @param {number} stars  1..3
   * @param {string} text   a sentence about how it went
   * @param {{title?: string, fact?: string}} [o]  title: what was achieved (above the stars)
   * @param {() => void} [onClosed]  called once it is closed
   */
  showResult(stars, text, o = {}, onClosed) {
    // (an announcement still being read is not needed any more)
    this.hideAnnouncement();
    const { result, resultTitle, resultStars, resultText, resultFact, resultFactText, resultNext } = this.el;
    setText(resultTitle, o.title ?? '');
    resultTitle.hidden = !o.title;
    resultStars.replaceChildren(...[1, 2, 3].map(i => {
      const s = document.createElement('span');
      s.className = i <= stars ? 'star is-won' : 'star';
      s.textContent = '★';
      s.style.animationDelay = `${starDelay(i)}s`;
      return s;
    }));
    setText(resultText, text);
    setText(resultFactText, o.fact ?? '');
    resultFact.hidden = !o.fact;
    this.onResultClosed?.();
    this.onResultClosed = onClosed ?? null;
    show(result);
    this.resultShown = true;
    resultNext.focus({ preventScroll: true });
  }

  /** Takes every message off the screen at once (a chapter started again). */
  clearMessages() {
    this.hideResult();
    this.hideAnnouncement();
  }

  /** Closes the end of a mission; the game goes on. */
  hideResult() {
    if (!this.resultShown) return;
    this.resultShown = false;
    hide(this.el.result);
    const done = this.onResultClosed;
    this.onResultClosed = null;
    done?.();
  }
}

/**
 * The frame requests that will fade boxes in (a box hidden before its fade-in
 * starts must not appear after all).
 * @type {WeakMap<HTMLElement, number>}
 */
const fadeIns = new WeakMap();

/** @param {HTMLElement} node */
function show(node) {
  node.hidden = false;
  layoutVersion++;
  cancelAnimationFrame(fadeIns.get(node) ?? 0);
  fadeIns.set(node, requestAnimationFrame(() => {
    node.classList.add('is-visible');
    layoutVersion++;
  }));
}

/** @param {HTMLElement} node */
function hide(node) {
  cancelAnimationFrame(fadeIns.get(node) ?? 0);
  node.classList.remove('is-visible');
  layoutVersion++;
  setTimeout(() => {
    if (!node.classList.contains('is-visible')) node.hidden = true;
    layoutVersion++;
  }, 350);
}
