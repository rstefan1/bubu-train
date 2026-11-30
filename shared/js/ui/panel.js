/**
 * @file Shows the panel of a station mission, with a smooth way out.
 *
 * A panel that is replaced or removed does not simply vanish: it shrinks
 * and fades for a moment (CSS, transform and opacity only), while the new
 * one comes in on the same spot. The panel being removed no longer reacts
 * to touches.
 *
 * A mission can first show what there is to do on a panel of its own
 * (showBrief), with a big text and a button, and only then its work panel:
 * on a phone the instructions and the game do not have to share the screen.
 */

import { el } from './dom.js';

/** Must match the length of the `panel-out` animation in game.css. */
const LEAVE_MS = 250;
/**
 * A panel taller than the screen is made smaller until it fits (a child
 * does not know that it should scroll), but never below this: its text and
 * buttons must stay easy to read and to touch.
 */
const MIN_FIT = 0.8;

/** @type {WeakMap<HTMLElement, ResizeObserver>} */
const fitters = new WeakMap();

/**
 * Shrinks a panel just enough to fit in the panel layer, every time its
 * content or the screen changes size.
 * @param {HTMLElement} root
 * @param {HTMLElement} node
 */
function keepFitting(root, node) {
  const fit = () => {
    if (!node.isConnected || node.classList.contains('is-leaving')) return;
    const cs = getComputedStyle(root);
    const h = root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    // measured at its own size
    node.style.zoom = '';
    const k = Math.max(MIN_FIT, Math.min(1, h / node.offsetHeight));
    if (k < 0.995) node.style.zoom = String(k);
  };
  if (typeof ResizeObserver !== 'function') return;
  const watch = new ResizeObserver(fit);
  watch.observe(node);
  watch.observe(root);
  fitters.set(node, watch);
}

/**
 * Shows a panel in the missions' panel layer, or removes the current one.
 * @param {HTMLElement} root   the panel layer (#missionPanel)
 * @param {HTMLElement | null} node
 * @param {{bottom?: boolean}} [o]  bottom: at the bottom, so the scene stays visible
 */
export function showPanel(root, node, o = {}) {
  for (const old of [...root.children]) {
    if (old.classList.contains('is-leaving')) continue;
    old.classList.add('is-leaving');
    old.setAttribute('aria-hidden', 'true');
    fitters.get(/** @type {HTMLElement} */ (old))?.disconnect();
    setTimeout(() => {
      old.remove();
      if (!root.children.length) root.hidden = true;
    }, LEAVE_MS);
  }
  if (!node) return;
  root.hidden = false;
  root.classList.toggle('is-bottom', !!o.bottom);
  // in front of the panels that are leaving: missions find theirs as the first child
  root.prepend(node);
  keepFitting(root, node);
}

/**
 * Removes a control from the page (a gearbox, a big button, a ticket)
 * after its short way out.
 * @param {Element | null | undefined} node
 */
export function leave(node) {
  if (!node || node.classList.contains('is-leaving')) return;
  node.classList.add('is-leaving');
  setTimeout(() => node.remove(), LEAVE_MS);
}

/**
 * Shows the instructions of a station mission on a panel of their own;
 * the button replaces them with the mission's work panel.
 * @param {HTMLElement} root  the panel layer (#missionPanel)
 * @param {{title: string, text: string}} brief
 * @param {() => void} onGo   shows the work panel
 */
export function showBrief(root, brief, onGo) {
  const go = el('button', { class: 'big-btn', type: 'button' }, ['Am înțeles! ▶']);
  go.addEventListener('click', onGo, { once: true });
  showPanel(root, el('div', { class: 'panel brief-panel' }, [
    el('p', { class: 'panel-kicker' }, ['Misiune']),
    el('h2', { class: 'panel-title' }, [brief.title]),
    el('img', { class: 'brief-bubu', src: '../shared/assets/bubu.webp', alt: '', width: '84', height: '84' }),
    el('p', { class: 'brief-text' }, [brief.text]),
    go,
  ]));
  go.focus({ preventScroll: true });
}
