/**
 * @file media-figure-warm-tails.test.js
 * @description Coverage tail for the CDN warm-up path — warmFirstRung's
 * manifest-proven first rung (webp present, webp absent) and the
 * unmanifested q50 fallback. The mount-time warmObserver arm fires
 * through happy-dom's auto-intersecting observer on every image mount
 * in the other media suites.
 */
import { jest } from '@jest/globals'
import '@website/components/media/MediaFigure.js'
import {
  loadHighRes,
  promoteDeferredTracks,
  warmFirstRung,
} from '@website/components/media/figure/load.js'
import { initMediaManifest } from '@core/utils/media/manifest.js'
import { CDN_URLS } from '@core/tokens/media/urls.js'
import { MEDIA } from '@core/tokens/media/suffixes.js'
import { COMPONENT_TAGS } from '@core/tokens/elements/components.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { MEDIA_CLASSES } from '@core/tokens/classes/media.js'
import { WINDOW_EVENTS } from '@core/tokens/events/dom.js'
import { COMMON_ATTRS } from '@core/tokens/attrs/common.js'
import { INTERNAL_CLASSES } from '@core/tokens/classes/project.js'
import { HTML_TAGS } from '@core/tokens/elements/html.js'

describe('media-figure warm-up', () => {
  const WARM_KEY = 'warm/webp'
  const WARM_JPG_KEY = 'warm/jpg'

  /**
   * Detached figure carrying only attrs — never appended, so the mount
   * observers can't race the explicit warmFirstRung probe.
   */
  const detachedFigure = (src) => {
    const fig = document.createElement(COMPONENT_TAGS.MEDIA_FIGURE)

    fig.setAttribute(MEDIA_ATTRS.SRC, src)
    fig.setAttribute(MEDIA_ATTRS.WIDTH, '100')
    fig.setAttribute(MEDIA_ATTRS.HEIGHT, '100')

    return fig
  }

  test('manifest-proven first rung warms its webp sibling', async () => {
    const realFetch = globalThis.fetch

    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => [
        // warm/webp — q50 jpg + webp sibling proven, plus a -mobile
        // stem ladder (its own manifest-gated q50 tier)
        `${WARM_KEY}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
        `${WARM_KEY}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.WEBP_EXT}`,
        `${WARM_KEY}${MEDIA.MOBILE_SUFFIX}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
        // warm/jpg — q50 jpg only, so rung 0 falls to the jpg arm
        `${WARM_JPG_KEY}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
      ],
    }))

    await initMediaManifest()

    const loaded = []
    const origImage = window.Image

    window.Image = class {
      set src(v) {
        loaded.push(v)
      }
    }

    try {
      warmFirstRung(detachedFigure(WARM_KEY))

      expect(loaded.at(-1).endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.WEBP_EXT}`)).toBe(true)
      expect(loaded.at(-1).startsWith(CDN_URLS.CDN_BASE)).toBe(true)

      warmFirstRung(detachedFigure(WARM_JPG_KEY))

      expect(loaded.at(-1).endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)).toBe(true)
      expect(loaded.at(-1).endsWith(MEDIA.WEBP_EXT)).toBe(false)

      // ≤768px box — the -mobile stem ladder replaces the desktop one
      // (every mobile rung is a fraction of its full-width twin's bytes).
      const small = detachedFigure(WARM_KEY)

      Object.defineProperty(small, 'clientWidth', { value: 385, configurable: true })

      warmFirstRung(small)

      expect(
        loaded.at(-1).endsWith(`${MEDIA.MOBILE_SUFFIX}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)
      ).toBe(true)

      // ≤768px box on a stem with no proven mobile tiers — falls back to
      // the desktop ladder (mediaRungs(mobileStem).length false arm).
      const smallNoMob = detachedFigure(WARM_JPG_KEY)

      Object.defineProperty(smallNoMob, 'clientWidth', {
        value: 385,
        configurable: true,
      })

      warmFirstRung(smallNoMob)

      expect(loaded.at(-1).endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)).toBe(true)
      expect(loaded.at(-1).includes(MEDIA.MOBILE_SUFFIX)).toBe(false)
    } finally {
      window.Image = origImage
      globalThis.fetch = realFetch
    }
  })

  test('the realm Image resolves the probe when window.Image is absent', () => {
    const loaded = []
    const origWin = window.Image
    const origGlobal = globalThis.Image

    window.Image = undefined
    globalThis.Image = class {
      set src(v) {
        loaded.push(v)
      }
    }

    try {
      // window.Image falsy → ImageCtor falls to the realm-global Image arm.
      warmFirstRung(detachedFigure(WARM_JPG_KEY))

      expect(loaded.length).toBe(1)
      expect(loaded[0].endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)).toBe(true)
    } finally {
      window.Image = origWin
      globalThis.Image = origGlobal
    }
  })

  test('unmanifested src warms the historic q50 blind rung', () => {
    // Manifest is latched from the first test — an unproven stem yields
    // no rungs, so the warm probe walks the blind q50 fallback.
    const loaded = []
    const origImage = window.Image

    window.Image = class {
      set src(v) {
        loaded.push(v)
      }
    }

    try {
      warmFirstRung(detachedFigure('warm/missing'))

      expect(loaded.length).toBe(1)
      expect(loaded[0].endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)).toBe(true)
    } finally {
      window.Image = origImage
    }
  })

  test('extreme full-page thumbs skip the warm probe and quality climb only when they outresolve the card', async () => {
    const loaded = []
    const origImage = window.Image

    window.Image = class {
      constructor() {
        loaded.push(this)
      }
    }

    const extremeFigure = (classes = '') => {
      const fig = detachedFigure('warm/extreme')

      fig.setAttribute(MEDIA_ATTRS.WIDTH, '1920')
      fig.setAttribute(MEDIA_ATTRS.HEIGHT, '3000')

      if (classes) fig.setAttribute(COMMON_ATTRS.CLASSES, classes)

      return fig
    }

    const sized = (fig, width, height) => {
      Object.defineProperty(fig, 'clientWidth', { value: width, configurable: true })
      Object.defineProperty(fig, 'clientHeight', { value: height, configurable: true })

      return fig
    }

    try {
      // All predicates true — neither the 600px warm band nor the real
      // climb may fetch a multi-MB q50 the 100px card cannot resolve.
      const skip = sized(extremeFigure(), 100, 100)

      warmFirstRung(skip)
      expect(loaded.length).toBe(0)

      await loadHighRes(skip)
      expect(skip.isLoaded).toBe(true)
      expect(loaded.length).toBe(0)

      // A bare harness figure without the component query helper takes
      // the same terminal skip — print/print-adjacent callers may carry
      // only the public data surface.
      const bare = {
        isVideo: false,
        isLoaded: false,
        mediaSrc: 'warm/extreme-bare',
        mediaWidth: 1920,
        mediaHeight: 3000,
        naturalWidth: 1920,
        naturalHeight: 3000,
        displayWidth: 1920,
        displayHeight: 3000,
        classes: '',
        clientWidth: 100,
        clientHeight: 100,
        _ladderBox: -1,
        classList: { add: () => {} },
      }

      const dpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')

      Object.defineProperty(window, 'devicePixelRatio', { value: 0, configurable: true })

      await loadHighRes(bare)

      if (dpr) Object.defineProperty(window, 'devicePixelRatio', dpr)
      else delete window.devicePixelRatio

      expect(bare.isLoaded).toBe(true)
      expect(loaded.length).toBe(0)

      // Hero exclusion — the same natural/box ratio still climbs because
      // the first-paint surface is quality-critical.
      const hero = sized(extremeFigure(INTERNAL_CLASSES.INTERNAL_MAIN_ITEM), 100, 100)

      warmFirstRung(hero)
      expect(loaded.length).toBe(1)

      // Zero-width / zero-height boxes and insufficient downscale slack
      // keep the ordinary climb policy instead of the tall-capture skip.
      warmFirstRung(extremeFigure())
      expect(loaded.length).toBe(2)

      const noHeight = extremeFigure()

      Object.defineProperty(noHeight, 'clientWidth', { value: 100, configurable: true })
      warmFirstRung(noHeight)
      expect(loaded.length).toBe(3)

      warmFirstRung(sized(extremeFigure(), 1000, 1000))
      expect(loaded.length).toBe(4)
    } finally {
      window.Image = origImage
    }
  })

  test('the terminal extreme thumb drops its skeleton only after the thumb settles', async () => {
    const mounted = (complete, naturalWidth) => {
      const fig = document.createElement(COMPONENT_TAGS.MEDIA_FIGURE)

      fig.setAttribute(MEDIA_ATTRS.SRC, 'warm/extreme-mounted')
      fig.setAttribute(MEDIA_ATTRS.WIDTH, '1920')
      fig.setAttribute(MEDIA_ATTRS.HEIGHT, '3000')
      document.body.appendChild(fig)
      Object.defineProperty(fig, 'clientWidth', { value: 100, configurable: true })
      Object.defineProperty(fig, 'clientHeight', { value: 100, configurable: true })

      const thumb = fig.shadowRoot.querySelector(`.${MEDIA_CLASSES.RENDER_MEDIA_THUMB}`)

      Object.defineProperty(thumb, 'complete', { value: complete, configurable: true })
      Object.defineProperty(thumb, 'naturalWidth', { value: naturalWidth, configurable: true })

      return [fig, thumb]
    }

    // Already-complete terminal thumb — the loaded class flips without
    // waiting for another event.
    const [readyFig] = mounted(true, 100)

    await loadHighRes(readyFig)
    expect(readyFig.classList.contains(MEDIA_CLASSES.MEDIA_FIGURE_LOADED)).toBe(true)

    // Cold terminal thumb — the class waits for its own load event, then
    // the error listener is covered by a second cold copy.
    const [coldFig, coldThumb] = mounted(false, 0)

    await loadHighRes(coldFig)
    expect(coldFig.classList.contains(MEDIA_CLASSES.MEDIA_FIGURE_LOADED)).toBe(false)

    coldThumb.dispatchEvent(new Event(WINDOW_EVENTS.LOAD))
    expect(coldFig.classList.contains(MEDIA_CLASSES.MEDIA_FIGURE_LOADED)).toBe(true)

    const [errorFig, errorThumb] = mounted(false, 0)

    await loadHighRes(errorFig)
    errorThumb.dispatchEvent(new Event(WINDOW_EVENTS.ERROR))
    expect(errorFig.classList.contains(MEDIA_CLASSES.MEDIA_FIGURE_LOADED)).toBe(true)

    readyFig.remove()
    coldFig.remove()
    errorFig.remove()
  })

  test('track promotion copies even an empty deferred URL exactly once', () => {
    const vid = document.createElement(HTML_TAGS.VIDEO)
    const track = document.createElement(MEDIA_ATTRS.TRACK)

    track.setAttribute(DATA_ATTRS.DATA_SRC, ATTR_VALUES.EMPTY)
    vid.appendChild(track)

    promoteDeferredTracks({ $: () => vid })

    expect(track.getAttribute(MEDIA_ATTRS.SRC)).toBe(ATTR_VALUES.EMPTY)
    expect(track.hasAttribute(DATA_ATTRS.DATA_SRC)).toBe(false)
  })
})
