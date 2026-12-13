/**
 * @file cardstack/media.ts — visible-ring media arming for <card-stack>:
 * deep fan cards carry their high-quality URLs in deferred data attributes
 * so native lazy loading cannot fetch every stacked cover at mount; goTo
 * promotes only the active circular neighbourhood back to real src/srcset.
 */

import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { HTML_TAGS } from '@core/tokens/elements/html.js'
import { CARD_STACK_LAYOUT } from '@core/tokens/motion/card-stack.js'
import { CARD_STACK_SELECTORS } from '@core/tokens/selectors/card-stack.js'
import type { CardStack } from '../CardStack.js'

/**
 * Whether a card belongs to the currently visible ring neighbourhood.
 * Raw low indices miss the wrap-around previous card — on a fresh 0-based
 * deck that is the LAST item — so ring distance prioritizes active
 * ±(EAGER_TILES−1), independent of array position.
 * @param host The CardStack element.
 * @param i Card index inside deckItems.
 * @returns True when the card may start its high-quality media fetch.
 */
export function isEagerCard(host: CardStack, i: number): boolean {
  const len = host.deckItems.length
  const linear = Math.abs(i - host.activeIdx)

  return Math.min(linear, len - linear) < CARD_STACK_LAYOUT.EAGER_TILES
}

/**
 * Copies one deferred attribute family into its real media attribute.
 * Promotion also switches the image to eager/high priority: by the time
 * goTo arms it the card is entering the visible ring, so it is no longer
 * the below-fold speculative work the initial lazy/low attrs describe.
 * @param root Card subtree to scan.
 * @param dataName Deferred data attribute name.
 * @param attrName Real media attribute name.
 */
const copyDeferred = (root: Element, dataName: string, attrName: string): void => {
  root.querySelectorAll(`[${dataName}]`).forEach((el) => {
    const value = el.getAttribute(dataName)

    if (!value) return

    el.setAttribute(attrName, value)
    el.removeAttribute(dataName)

    if (attrName !== MEDIA_ATTRS.SRC || el.tagName.toLowerCase() !== HTML_TAGS.IMG) return

    el.setAttribute(MEDIA_ATTRS.LOADING, MEDIA_ATTRS.LOADING_EAGER)
    el.setAttribute(MEDIA_ATTRS.FETCH_PRIORITY, MEDIA_ATTRS.FETCH_PRIORITY_HIGH)
  })
}

/**
 * Arms the high-quality media of every card in the active circular ring.
 * Initial render already arms the first ring; navigation calls this before
 * the pose transition so incoming covers stream while the fan slides.
 * Deep cards keep their data attributes and remain network-free.
 * @param host The CardStack element.
 */
export function primeRingMedia(host: CardStack): void {
  host._cardEls.forEach((card, i) => {
    if (!isEagerCard(host, i)) return

    // Sources first: once the fallback img gains src the browser may start
    // resource selection immediately; arming srcset in the same task is only
    // reliably ahead of that selection when it happens first.
    copyDeferred(card, DATA_ATTRS.DATA_SRCSET, MEDIA_ATTRS.SRCSET)
    copyDeferred(card, DATA_ATTRS.DATA_SRC, MEDIA_ATTRS.SRC)
  })
}

/**
 * Arms the all-projects index thumbnails when the panel opens. The closed
 * panel is inert/offscreen but native lazy loading can still geometrically
 * fetch every rail image at mount, so render carries only SVG placeholders
 * plus deferred URLs until applyIndexState() exposes the panel. A missing
 * panel (empty/unrendered deck) is a no-op.
 * @param host The CardStack element.
 */
export function primeIndexMedia(host: CardStack): void {
  const panel = host.$(CARD_STACK_SELECTORS.CARD_STACK_INDEX)

  if (!panel) return

  copyDeferred(panel, DATA_ATTRS.DATA_SRC, MEDIA_ATTRS.SRC)
}
