/**
 * @file media/media-modal.ts
 * @description Expand-modal open for MediaFigure — commits the media descriptor to the store and deep-links the caption slug into the path via replaceState.
 */

import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { FORM_ATTRS } from '@core/tokens/attrs/form.js'
import { EXPAND_MODAL_CLASSES, MODAL_CLASSES } from '@core/tokens/classes/modal.js'
import { MODAL_MUTATIONS } from '@core/tokens/events/mutations.js'
import { COMPONENT_TAGS } from '@core/tokens/elements/components.js'
import { HTML_TAGS } from '@core/tokens/elements/html.js'
import { MEDIA } from '@core/tokens/media/suffixes.js'
import { ROUTE_PATHS } from '@core/tokens/routes.js'
import { ROUTE_STRINGS } from '@core/tokens/strings/routes.js'
import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import store from '@core/store.js'
import { encodeMediaUrl } from '@core/utils/media.js'
import { mediaSlugSeq } from '@core/utils/index.js'
import { setMediaModalTrigger, setMediaPageTitle } from '../modal-trigger.js'
import type { MediaFigure } from '../MediaFigure.js'

/**
 * Resolves the figure's canonical deep-link slug — walks the tree-scope's
 * `media-figure` elements in document order applying the same
 * `mediaSlugSeq` numbering the build emit, sitemap, `checkAutoOpenModal`,
 * and the genie's `figureForUrl` use, then returns this figure's slug.
 * The raw `slugify(label)` form is NOT written: uncapped labels exceed
 * the emitted path length and un-ordinaled duplicates point nowhere, so
 * a reload would never match an item and reopen the modal.
 * @param c The <media-figure> component being opened.
 * @returns The canonical media slug, or '' when unslugifiable.
 */
const figureSeqSlug = (c: MediaFigure): string => {
  const root =
    typeof c.getRootNode === TYPE_STRINGS.FUNCTION ? (c.getRootNode() as ParentNode | null) : null

  if (!root || typeof root.querySelectorAll !== TYPE_STRINGS.FUNCTION) {
    return ATTR_VALUES.EMPTY
  }

  const seen = new Map<string, number>()

  for (const fig of Array.from(root.querySelectorAll(COMPONENT_TAGS.MEDIA_FIGURE))) {
    const label = fig.getAttribute(FORM_ATTRS.LABEL) || ATTR_VALUES.EMPTY

    // Same gate as figureForUrl: every labelled figure consumes a
    // sequence slot so DOM-order ordinals stay aligned.
    if (!label) continue

    const slug = mediaSlugSeq(seen, label)

    if (fig === c) return slug
  }

  return ATTR_VALUES.EMPTY
}

/**
 * Opens media modal.
 * @param c — the component
 * @param originFigure — optional figure the genie measures instead of
 *   `c`: a clone-click opens the REAL twin's modal (clones are inert,
 *   the event can only be forwarded to the real element), but the warp
 *   must start from the rect the user actually clicked — the twin's
 *   figure can sit off-viewport at a different strip position, which
 *   would fly the sheet in from nowhere and read as the carousel
 *   jumping. Everything else (media, slug, trigger) stays the twin's.
 */
export function openMediaModal(c: MediaFigure, originFigure?: MediaFigure): void {
  if (!c.canExpand) return

  // Record the trigger so close restores focus to this figure's expand
  // control — resolved lazily (the shadow button is re-queried at
  // restore time, surviving any figure re-render while the modal sat
  // open). preventScroll: the figure can sit inside a scrollable
  // carousel strip — a default focus would drag the track to the twin
  // and visibly shift the whole carousel on close.
  setMediaModalTrigger(() => {
    const openBtn = c.$(`.${EXPAND_MODAL_CLASSES.EXPAND_MODAL_OPEN_1}`) as HTMLElement | null

    if (openBtn?.isConnected) openBtn.focus({ preventScroll: true })
  })

  const scrollY = window.scrollY

  const storage = store.getters.getStorage()

  // The genie warp needs the figure's viewport rect — captured before
  // the page pin (translateY(−scrollY) preserves viewport coords, so
  // the snapshot stays valid for the whole modal lifetime).
  const fig = (originFigure || c).$(HTML_TAGS.FIGURE)

  const r = fig?.getBoundingClientRect()

  const origin = r && r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null

  store.commit(MODAL_MUTATIONS.SET_MODAL, {
    transform: scrollY,
    class: MODAL_CLASSES.MODAL_OPEN,
    open: true,
    origin,
    media: {
      source: c.isVideo
        ? c.video[0]
        : encodeMediaUrl(storage + c.mediaSrc + MEDIA.MOZ + MEDIA.Q100 + MEDIA.EXT),
      thumb: c.isVideo
        ? c.poster[0]
        : encodeMediaUrl(storage + c.mediaSrc + MEDIA.MOZ + MEDIA.THUMB_SUFFIX + MEDIA.EXT),
      alt: c.label,
      // Untouched source dims — carousel `width`/`height` may be
      // downscaled through the desktop ladder, but the modal is the
      // no-reduction surface and always stamps the real file's pixels.
      width: c.naturalWidth,
      height: c.naturalHeight,
      isVideo: c.isVideo,
      // Extensionless CDN stem — the expanded modal derives its
      // co-located .vtt descriptions tracks / _longdesc sibling from it.
      stem: encodeMediaUrl(storage + c.mediaSrc),
    },
  })

  // Deep-link the open media: append the caption slug to the current
  // path (base = '/portfolio/<project>' — strips any prior media slug
  // via the segment splice) so a refresh/share reopens this figure.
  // replaceState, not pushState — expanding media isn't a navigation.
  const slug = figureSeqSlug(c)

  if (slug) {
    const currentPath = window.location.pathname.replace(/\/$/, ATTR_VALUES.EMPTY)

    const segments = currentPath.split(ROUTE_PATHS.ROOT)

    const portIdx = segments.indexOf(ROUTE_STRINGS.PORTFOLIO)

    let basePath = currentPath

    if (portIdx !== -1 && segments.length > portIdx + 1) {
      basePath = segments.slice(0, portIdx + 2).join(ROUTE_PATHS.ROOT)
    }

    const newPath = `${basePath}${ROUTE_PATHS.ROOT}${slug}`

    const pathChanged = window.location.pathname !== newPath

    if (pathChanged) {
      window.history.replaceState({}, ATTR_VALUES.EMPTY, newPath)
    }

    // A freshly rewritten URL is now the media's own watch page — the
    // title names it. Auto-opening an already deep-linked asset leaves the
    // watch-page title set by the project view intact instead of appending
    // the same label twice.
    if (pathChanged) setMediaPageTitle(c.label)
  }
}
