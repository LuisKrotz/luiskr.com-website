/**
 * @file mentions-deck/observer.ts — the visibility gate for autoplay and
 * the resize refit for <mentions-deck>.
 */

import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { MENTIONS_DECK_CLASSES } from '@core/tokens/classes/mentions-deck.js'
import store from '@core/store.js'
import type { MentionsDeck } from '../MentionsDeck.js'

/**
 * Forces already-lazy badge images through the native loader once the deck
 * itself reaches the viewport edge. Re-setting the same resolved `src`
 * re-runs the image update algorithm on engines that do not re-evaluate a
 * nested transformed lazy image when only `loading` changes (the iOS Low
 * Power Mode failure mode documented at the render site).
 * @param host The MentionsDeck element.
 * @returns {void}
 */
export const forceBadgeMediaLoad = (host: MentionsDeck): void => {
  host.$$(`.${MENTIONS_DECK_CLASSES.MENTIONS_DECK_CARD_IMG}`).forEach((img) => {
    const badge = img as HTMLImageElement

    badge.setAttribute(MEDIA_ATTRS.LOADING, MEDIA_ATTRS.LOADING_EAGER)

    badge.setAttribute(MEDIA_ATTRS.SRC, badge.src)
  })
}

/**
 * Autoplay only runs while ≥50% of the deck is on screen (threshold
 * [0, 0.5] gives a clean two-state signal); below that or under
 * reduced-motion it pauses — offscreen animation would burn frames the
 * user can't see. When IntersectionObserver itself is absent (very old
 * engines, some test DOMs) the deck degrades to always-visible so content
 * still shows.
 * @param host The MentionsDeck element.
 */
export function setupObserver(host: MentionsDeck): void {
  if (typeof IntersectionObserver === TYPE_STRINGS.UNDEFINED) {
    host.isFullyVisible = true
    host.isEnteredViewport = true
    if (!store.getters.getReducedMotion() && !store.getters.getOverlayOpen()) host._startAutoplay()
    return
  }

  if (host.observer) {
    host.observer.disconnect()
    host.observer = null
  }

  host.observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          host.isEnteredViewport = true

          forceBadgeMediaLoad(host)
        }
        const isFullyVisible = entry.isIntersecting && entry.intersectionRatio >= 0.5
        host.isFullyVisible = isFullyVisible

        if (isFullyVisible) {
          if (!store.getters.getReducedMotion() && !store.getters.getOverlayOpen()) {
            host._startAutoplay()
          }
        } else {
          host._stopAutoplay()
        }
      })
    },
    { threshold: [0, 0.5] }
  )
  host.observer.observe(host)
}

/**
 * Refits on container resize — re-measures the card box and rewrites
 * poses against the new geometry without animation.
 * @param host The MentionsDeck element.
 */
export function onResize(host: MentionsDeck): void {
  host.measure()

  host.applyPoses()
}
