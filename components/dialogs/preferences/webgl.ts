/**
 * @file preferences/webgl.ts — mounts/tears down the dialog's canvas widgets.
 *
 * Each block follows the same canvas-identity pattern: re-renders create new
 * canvas elements, so if the stored widget's canvas differs from the live DOM
 * one the widget is destroyed and rebuilt on the new element (GL contexts
 * can't migrate between canvases).
 */

import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { PREF_CLASSES } from '@core/tokens/classes/preferences.js'
import { PREF_MUTATIONS } from '@core/tokens/events/mutations.js'
import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import { SWITCH_TYPES } from '@core/tokens/theme/switches.js'
import store from '@core/store.js'
import { ThemeSliderWebGL } from '@core/utils/canvas/widgets/theme-slider.js'
import { SwitchWebGL } from '@core/utils/canvas/widgets/switch-slider.js'
import { CloseButtonWebGL } from '@core/utils/canvas/widgets/close-button.js'
import { ANIMATION_DURATIONS, EASING } from '@core/tokens/motion/animation.js'
import { ANIMATION_IDS } from '@core/tokens/data/animation-ids.js'
import { mountCornerBrackets } from '@core/utils/gpu/corner-brackets.js'
import { applyAnimationDesc } from '@core/utils/a11y/animation-desc.js'
import type { PreferencesModal } from '../PreferencesModal.js'

/** Commits the pref mutation matching a switch type. */
function commitSwitch(type: string): void {
  if (type === SWITCH_TYPES.STATS) store.commit(PREF_MUTATIONS.TOGGLE_STATS_FOR_NERDS)
  else if (type === SWITCH_TYPES.GRID) store.commit(PREF_MUTATIONS.TOGGLE_SHOW_GRID)
  else if (type === SWITCH_TYPES.MOTION) store.commit(PREF_MUTATIONS.TOGGLE_REDUCED_MOTION)
  else if (type === SWITCH_TYPES.CONTRAST) store.commit(PREF_MUTATIONS.TOGGLE_HIGH_CONTRAST)
}

/** Current toggle state for a switch type. */
function switchActive(host: PreferencesModal, type: string): boolean {
  if (type === SWITCH_TYPES.STATS) return store.getters.getStatsForNerds()
  if (type === SWITCH_TYPES.GRID) return store.getters.getShowGrid()
  if (type === SWITCH_TYPES.MOTION) return host.reducedMotion
  if (type === SWITCH_TYPES.CONTRAST) return host.highContrast

  return false
}

/** Mounts the theme slider on its live canvas (rebuilding on canvas swap). */
function mountThemeSlider(host: PreferencesModal): void {
  const themeCanvas = host.$<HTMLCanvasElement>(`.${PREF_CLASSES.PREF_THEME_CANVAS}`)

  if (!themeCanvas) return

  if (host._themeSlider && host._themeSlider.canvas !== themeCanvas) {
    host._themeSlider.destroy()

    host._themeSlider = null
  }

  if (!host._themeSlider) {
    applyAnimationDesc(themeCanvas, ANIMATION_IDS.THEME_SLIDER)

    host._themeSlider = new ThemeSliderWebGL(themeCanvas, host.currentTheme, (newTheme) => {
      store.commit(PREF_MUTATIONS.SET_THEME, newTheme)
    })
  }
}

/** Mounts one SwitchWebGL for a `data-switch` canvas. */
function mountSwitch(host: PreferencesModal, canvas: HTMLCanvasElement): void {
  const switches = (host._switches ??= {})

  const type = canvas.getAttribute(DATA_ATTRS.DATA_SWITCH)

  if (!type) return

  const active = switchActive(host, type)

  const existing = switches[type]

  if (existing && existing.canvas !== canvas) {
    existing.destroy()

    delete switches[type]
  }

  if (!switches[type]) {
    applyAnimationDesc(canvas, ANIMATION_IDS.SWITCH_SLIDER)

    switches[type] = new SwitchWebGL(canvas, type, active, () => commitSwitch(type))

    switches[type].setReducedMotion(store.getters.getReducedMotion())
  }
}

/** Mounts one SwitchWebGL per `data-switch` canvas. */
function mountSwitches(host: PreferencesModal): void {
  if (!host._switches) {
    host._switches = {}
  }

  const switchCanvases = host.$$<HTMLCanvasElement>(`.${PREF_CLASSES.PREF_SWITCH_CANVAS}`)

  switchCanvases.forEach((canvas) => mountSwitch(host, canvas))
}

/** Mounts the header close button on its live canvas. */
function mountCloseButton(host: PreferencesModal): void {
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

/**
 * Mounts the corner-brackets WebGPU widget on the done button. The
 * overlay canvas is a button child — re-renders remove it with the
 * button, so a stored teardown whose button left the DOM is dropped and
 * a fresh mount attempted (mountCornerBrackets no-ops without WebGPU).
 */
function mountDoneBrackets(host: PreferencesModal): void {
  const btn = host.$<HTMLElement>(`.${PREF_CLASSES.PREF_DONE_BTN}`)

  if (!btn) return

  if (host._doneBrackets && host._doneBracketsBtn !== btn) {
    host._doneBrackets()

    host._doneBrackets = null
  }

  if (!host._doneBrackets) {
    host._doneBrackets = mountCornerBrackets(btn, {
      canvasClass: PREF_CLASSES.PREF_DONE_BTN_CANVAS,
      insetVar: '--space-2xs',
      ease: EASING.EASING_POINTS,
      ms: ANIMATION_DURATIONS.BRACKET_MS,
    })

    host._doneBracketsBtn = btn
  }
}

/** Cancels any in-flight staggered WebGL mount queue. */
export function cancelWebGLMount(host: PreferencesModal): void {
  if (host._mountRaf) {
    cancelAnimationFrame(host._mountRaf)

    host._mountRaf = 0
  }
}

/**
 * Staggers WebGL widget creation (1 context compile per animation frame)
 * so opening <preferences-modal> starts its genie entrance without a
 * ~100–290ms synchronous shader-compilation stall.
 */
function scheduleWebGLMount(host: PreferencesModal): void {
  cancelWebGLMount(host)

  const switchCanvases = host.$$<HTMLCanvasElement>(`.${PREF_CLASSES.PREF_SWITCH_CANVAS}`)

  const isReduced = store.getters.getReducedMotion()

  const steps: Array<() => void> = [
    () => {
      mountCloseButton(host)

      host._closeBtn?.setReducedMotion(isReduced)
    },
    () => {
      mountThemeSlider(host)

      host._themeSlider?.setReducedMotion(isReduced)
    },
    ...switchCanvases.map((canvas) => () => mountSwitch(host, canvas)),
    () => mountDoneBrackets(host),
  ]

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
export function mountWebGLControls(host: PreferencesModal, staggered = false): void {
  if (!host.isOpen) return

  if (typeof window === TYPE_STRINGS.UNDEFINED) return

  if (staggered) {
    scheduleWebGLMount(host)

    return
  }

  cancelWebGLMount(host)

  mountThemeSlider(host)

  mountSwitches(host)

  mountCloseButton(host)

  mountDoneBrackets(host)
}

/** Tears down the mounted GL widgets and cancels any pending mount queue. */
export function destroyWebGLControls(host: PreferencesModal): void {
  cancelWebGLMount(host)

  if (host._themeSlider) {
    host._themeSlider.destroy()

    host._themeSlider = null
  }

  if (host._switches) {
    Object.values(host._switches).forEach((sw) => sw.destroy())

    host._switches = null
  }

  if (host._closeBtn) {
    host._closeBtn.destroy()

    host._closeBtn = null
  }

  if (host._doneBrackets) {
    host._doneBrackets()

    host._doneBrackets = null
    host._doneBracketsBtn = null
  }
}
