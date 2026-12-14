/**
 * @file mentions-deck/observer.ts — the visibility gate for autoplay and
 * the resize refit for <mentions-deck>.
 */

import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { MENTIONS_DECK_CLASSES } from '@core/tokens/classes/mentions-deck.js'
import { MENTIONS_DECK_SELECTORS } from '@core/tokens/selectors/mentions-deck.js'
import store from '@core/store.js'
import type { MentionsDeck } from '../MentionsDeck.js'

/**
 * Forces already-lazy badge images through the native loader once their
 * cards are actually needed. Re-setting the same resolved `src` re-runs
 * the image update algorithm on engines that do not re-evaluate a nested
 * transformed lazy image when only `loading` changes (the iOS Low Power
 * Mode failure mode documented at the render site). The viewport path
 * passes `visibleOnly` so horizontally hidden strip cards stay lazy —
 * forcing the whole archive at the first deck intersection made every
 * multi-MB award bitmap compete with the initial route.
 * @param host The MentionsDeck element.
 * @param visibleOnly Whether only horizontally visible cards may upgrade.
 * @returns {void}
 */
export const forceBadgeMediaLoad = (host: MentionsDeck, visibleOnly = false): void => {
  host.$$(`.${MENTIONS_DECK_CLASSES.MENTIONS_DECK_CARD_IMG}`).forEach((img) => {
    const badge = img as HTMLImageElement
    const card = badge.closest(MENTIONS_DECK_SELECTORS.MENTIONS_DECK_CARD) as HTMLElement | null

    if (visibleOnly && card?.style.visibility === ATTR_VALUES.HIDDEN) return

    const value = badge.getAttribute(DATA_ATTRS.DATA_SRC) || badge.getAttribute(MEDIA_ATTRS.SRC)

    if (!value) return

    badge.setAttribute(MEDIA_ATTRS.SRC, value)
    badge.removeAttribute(DATA_ATTRS.DATA_SRC)
    badge.setAttribute(MEDIA_ATTRS.LOADING, MEDIA_ATTRS.LOADING_EAGER)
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

    // Without IO there is no approach signal — degrade to arming the strip
    // rather than leaving every badge as a permanent placeholder.
    forceBadgeMediaLoad(host)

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

          forceBadgeMediaLoad(host, true)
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

  // Widening the strip can flip edge cards from hidden to visible without
  // any vertical intersection or active-index change. Re-run the horizontal
  // promotion after the pose write so newly revealed badges do not remain
  // transparent placeholders when autoplay is paused/off.
  if (host.isEnteredViewport) forceBadgeMediaLoad(host, true)
}
