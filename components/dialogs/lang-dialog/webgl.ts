/**
 * @file lang-dialog/webgl.ts — mounts/tears down the dialog's canvas widgets
 * (one FlagWebGL per language option + the CloseButtonWebGL header control).
 */

import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { FLAG_CLASSES } from '@core/tokens/classes/flags.js'
import { PREF_CLASSES } from '@core/tokens/classes/preferences.js'
import { FRAME_BUDGET } from '@core/tokens/motion/frame-budget.js'
import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import { LANG_OPTIONS } from '@core/i18n.js'
import store from '@core/store.js'
import { ANIMATION_IDS } from '@core/tokens/data/animation-ids.js'
import { CloseButtonWebGL } from '@core/utils/canvas/widgets/close-button.js'
import { FlagWebGL } from '@core/utils/canvas/widgets/flag-webgl.js'
import { applyAnimationDesc } from '@core/utils/a11y/animation-desc.js'
import type { LangDialog } from '../LangDialog.js'

/** Mounts the header close button on its live canvas (rebuilds on swap). */
function mountCloseButton(host: LangDialog): void {
  const closeCanvas = host.$<HTMLCanvasElement>(`.${PREF_CLASSES.PREF_CLOSE_CANVAS}`)

  if (!closeCanvas) return

  if (host._closeBtn && host._closeBtn.canvas !== closeCanvas) {
    host._closeBtn.destroy()

    host._closeBtn = null
  }

  if (!host._closeBtn) {
    applyAnimationDesc(closeCanvas, ANIMATION_IDS.CLOSE_BUTTON)

    host._closeBtn = new CloseButtonWebGL(closeCanvas, () => host.close())
  }
}

/** Mounts one FlagWebGL for a `data-flag` canvas. */
function mountFlag(host: LangDialog, canvas: HTMLCanvasElement): void {
  const flags = (host._flags ??= {})

  const code = canvas.getAttribute(DATA_ATTRS.DATA_FLAG)

  if (!code) return

  const langOpt = LANG_OPTIONS.find((l) => l.code === code)

  if (!langOpt) return

  const existing = flags[code]

  if (existing && existing.canvas !== canvas) {
    existing.destroy()

    delete flags[code]
  }

  if (!flags[code]) {
    applyAnimationDesc(canvas, ANIMATION_IDS.NAV_FLAG)

    const widget = new FlagWebGL(canvas, langOpt)

    widget.setReducedMotion(store.getters.getReducedMotion())

    flags[code] = widget
  }
}

/** Mounts one FlagWebGL per `data-flag` canvas. */
function mountFlags(host: LangDialog): void {
  if (!host._flags) {
    host._flags = {}
  }

  const flagCanvases = host.$$<HTMLCanvasElement>(`.${FLAG_CLASSES.FLAG_CANVAS}`)

  flagCanvases.forEach((canvas) => mountFlag(host, canvas))
}

/** Cancels any in-flight staggered WebGL mount queue. */
export function cancelWebGLMount(host: LangDialog): void {
  if (host._mountRaf) {
    cancelAnimationFrame(host._mountRaf)

    host._mountRaf = 0
  }
}

/**
 * Spreads CloseButtonWebGL + shared FlagRenderer setup + FlagWebGL mounts
 * across rAF ticks so <lang-dialog> paints and starts its genie entrance
 * without blocking on synchronous WebGL/image initialization.
 */
function scheduleWebGLMount(host: LangDialog): void {
  cancelWebGLMount(host)

  const flagCanvases = host.$$<HTMLCanvasElement>(`.${FLAG_CLASSES.FLAG_CANVAS}`)

  const isReduced = store.getters.getReducedMotion()

  const steps: Array<() => void> = [
    () => {
      mountCloseButton(host)

      host._closeBtn?.setReducedMotion(isReduced)
    },
  ]

  for (let i = 0; i < flagCanvases.length; i += FRAME_BUDGET.FLAG_MOUNT_BATCH) {
    const batch = flagCanvases.slice(i, i + FRAME_BUDGET.FLAG_MOUNT_BATCH)

    steps.push(() => {
      batch.forEach((canvas) => mountFlag(host, canvas))
    })
  }

  let idx = 0

  let wait = 2

  const step = () => {
    host._mountRaf = 0

    if (!host.isOpen) return

    if (wait > 0) {
      wait -= 1

      host._mountRaf = requestAnimationFrame(step)

      return
    }

    steps[idx]()

    idx += 1

    if (idx < steps.length) {
      host._mountRaf = requestAnimationFrame(step)
    }
  }

  host._mountRaf = requestAnimationFrame(step)
}

/**
 * Mounts WebGL widgets onto the freshly rendered canvases. Pass
 * `staggered = true` on interactive opens so contexts compile across rAF
 * frames after the genie entrance kicks off.
 */
export function mountWebGLControls(host: LangDialog, staggered = false): void {
  if (!host.isOpen) return

  if (typeof window === TYPE_STRINGS.UNDEFINED) return

  if (staggered) {
    scheduleWebGLMount(host)

    return
  }

  cancelWebGLMount(host)

  mountCloseButton(host)

  mountFlags(host)
}

/** Tears down the mounted flag/close GL widgets and cancels any pending mount queue. */
export function destroyWebGLControls(host: LangDialog): void {
  cancelWebGLMount(host)

  if (host._closeBtn) {
    host._closeBtn.destroy()

    host._closeBtn = null
  }

  if (host._flags) {
    Object.values(host._flags).forEach((f) => f.destroy())

    host._flags = {}
  }
}
