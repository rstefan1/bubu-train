/**
 * @file A tiny helper for building HTML from code, without innerHTML (so
 * text coming from the player, such as their name, can never inject markup).
 * The emoji in its texts are drawn (ui/icons.js), the same on every system.
 */

import { withIcons } from './icons.js';

export { setText } from './icons.js';

/**
 * Creates an element.
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Record<string, string | boolean | ((e: Event) => void)>} [attrs]
 *        "class", plain attributes, booleans (present/absent) and on* listeners
 * @param {Array<Node | string | null | false>} [children]
 * @returns {HTMLElementTagNameMap[K]}
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false) node.setAttribute(key, value);
  }
  for (const child of children) {
    if (child === null || child === false) continue;
    if (typeof child === 'string') node.append(...withIcons(child));
    else node.append(child);
  }
  return node;
}

/**
 * Where an element sits on screen, without the scale of its animations
 * (a counter's bump, a button's pulse): getBoundingClientRect includes
 * them, so what is placed after it would shake with every pulse. The box
 * keeps its centre and takes its layout size (offsetWidth/offsetHeight).
 * @param {Element} node
 * @returns {{left: number, top: number, right: number, bottom: number, width: number, height: number}}
 */
export function layoutRect(node) {
  const r = node.getBoundingClientRect();
  if (!(node instanceof HTMLElement)) return r;
  const w = node.offsetWidth;
  const h = node.offsetHeight;
  // (an element with no layout box, e.g. hidden: as it is)
  if (!w && !h) return r;
  const cx = (r.left + r.right) / 2;
  const cy = (r.top + r.bottom) / 2;
  return { left: cx - w / 2, top: cy - h / 2, right: cx + w / 2, bottom: cy + h / 2, width: w, height: h };
}
