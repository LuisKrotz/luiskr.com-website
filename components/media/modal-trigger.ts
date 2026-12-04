/**
 * @file media/modal-trigger.ts
 * @description Modal trigger-focus registry for <media-figure>/<media-expanded> —
 * openMediaModal records a restore closure for the figure that opened the
 * expand modal; teardownExpandedModal runs it after the native <dialog>
 * closes so keyboard/AT focus lands back on the exact control that
 * launched the modal (WCAG focus-order expectation for dismissible
 * dialogs). Module-level because the writer (figure) and reader
 * (expanded) are sibling submodules of the media component.
 */

import { CHAR_STRINGS } from '@core/tokens/strings/chars.js'
import { QUERY_STRINGS } from '@core/tokens/strings/queries.js'
import { setMetaContent } from '@core/router/navigate.js'

/** Pending focus-restore closure for the figure that opened the modal. */
let _trigger: (() => void) | null = null

/** Document title parked before the media deep-link suffix went on. */
let _pageTitle: string | null = null

/**
 * Registers the focus-restore closure for the current modal open.
 * @param fn — closure that focuses the trigger's expand control.
 */
export const setMediaModalTrigger = (fn: () => void): void => {
  _trigger = fn
}

/**
 * Runs the registered trigger-restore closure, then clears it — one-shot:
 * a stale closure must never fire on the next unrelated modal close.
 */
export const restoreMediaModalTrigger = (): void => {
  _trigger?.()

  _trigger = null
}

/** Writes the active document title into the tab and title-bearing social/DC metadata. */
const writeMediaTitle = (title: string): void => {
  document.title = title

  setMetaContent(QUERY_STRINGS.META_OG_TITLE, title)

  setMetaContent(QUERY_STRINGS.META_TW_TITLE, title)

  setMetaContent(QUERY_STRINGS.META_DC_TITLE, title)
}

/**
 * Appends the media label to document.title while its deep-link URL is
 * in the address bar — a /portfolio/<p>/<media> URL names its own asset
 * (watch page), so the live title mirrors the emitted page's
 * "… | <label>" <title>. The pre-modal title parks once (a second open
 * never stacks suffixes) for restoreMediaPageTitle to hand back.
 * @param label — the media item's caption/label.
 * @param watchTitle — exact precomputed watch-page title, when available.
 * @param projectTitle — exact project title to restore on close.
 */
export const setMediaPageTitle = (
  label: string,
  watchTitle?: string,
  projectTitle?: string
): void => {
  if (!label) return

  // A project-scoped open is authoritative: navigation away can bypass
  // modal teardown, so keeping the first parked title across projects
  // would restore the wrong page later.
  if (projectTitle) {
    _pageTitle = projectTitle
  } else if (_pageTitle === null) {
    _pageTitle = document.title
  }

  writeMediaTitle(watchTitle || `${_pageTitle} ${CHAR_STRINGS.PIPE_SEP} ${label}`)
}

/**
 * Hands the parked pre-modal title back to the document — the media
 * slug leaves the URL on close, so the title reverts with it.
 */
export const restoreMediaPageTitle = (): void => {
  if (_pageTitle === null) return

  writeMediaTitle(_pageTitle)

  _pageTitle = null
}
