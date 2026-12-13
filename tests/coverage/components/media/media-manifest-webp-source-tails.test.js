/**
 * @file media-manifest-webp-source-tails.test.js
 * @description Coverage tail for the manifest-gated <source> emission —
 * with the bucket manifest loaded, surfaces that offer a webp variant
 * render the <source> (mosaic cover, related card). The unmanifested/
 * negative arms are covered by every other component suite that renders
 * these templates without a fetch mock.
 */
import { jest } from '@jest/globals'
import '@website/components/media/MediaFigure.js'
import { HomeMosaic } from '@website/components/home/HomeMosaic.js'
import { renderMosaic } from '@website/components/home/mosaic/render.js'
import { PortfolioRelated } from '@website/components/portfolio/Related.js'
import { renderRelated } from '@website/components/portfolio/related/render.js'
import { promoteRelatedCardMedia } from '@website/components/portfolio/related/media.js'
import { initMediaManifest } from '@core/utils/media/manifest.js'
import { MediaExpanded } from '@website/components/media/MediaExpanded.js'
import { CDN_URLS } from '@core/tokens/media/urls.js'
import { MEDIA } from '@core/tokens/media/suffixes.js'
import { ROUTE_PATHS } from '@core/tokens/routes/paths.js'
import { mount } from '@tests/fixtures/test-constants.js'
import { COMPONENT_TAGS } from '@core/tokens/elements/components.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { MEDIA_CLASSES } from '@core/tokens/classes/media.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { HOME_MOSAIC_CLASSES } from '@core/tokens/classes/mosaic.js'
import { RELATED_CLASSES } from '@core/tokens/classes/related.js'
import { ANIMATION_EVENTS, WINDOW_EVENTS } from '@core/tokens/events/dom.js'
import store from '@core/store.js'

describe('media-manifest webp sources', () => {
  const COVER_KEY = 'covers/ia'
  const LADDER_KEY = 'covers/lad'
  const JPG_ONLY_KEY = 'covers/lad2'

  test('manifest-seeded renders emit webp <source>s', async () => {
    const realFetch = globalThis.fetch

    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => [
        `${COVER_KEY}${MEDIA.WEBP_EXT}`,
        // fig/pic — figure ladder: q50 (jpg-only), q75 (+webp), q100; the
        // raw stem.jpg deliberately absent so the '' rung gates out.
        `fig/pic${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
        `fig/pic${MEDIA.MOZ}${MEDIA.Q75}${MEDIA.EXT}`,
        `fig/pic${MEDIA.MOZ}${MEDIA.Q75}${MEDIA.WEBP_EXT}`,
        `fig/pic${MEDIA.MOZ}${MEDIA.Q100}${MEDIA.EXT}`,
        // covers/lad — cover ladder: kodak LQIP, q50 (+webp), q75 (jpg
        // only); the trusted passthrough original rides the '' rung.
        // The -mobile stem proves one ladder tier so the high layer's
        // <source media> emits and ≤768px boxes climb the mobile stem.
        `${LADDER_KEY}${MEDIA.MOZ}${MEDIA.THUMB_SUFFIX}${MEDIA.EXT}`,
        `${LADDER_KEY}${MEDIA.MOZ}${MEDIA.THUMB_SUFFIX}${MEDIA.WEBP_EXT}`,
        `${LADDER_KEY}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
        `${LADDER_KEY}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.WEBP_EXT}`,
        `${LADDER_KEY}${MEDIA.MOZ}${MEDIA.Q75}${MEDIA.EXT}`,
        `${LADDER_KEY}${MEDIA.MOBILE_SUFFIX}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
        // covers/mob2 — thumb + a -mobile q50 with its webp sibling, so
        // the mobile <source>'s type/srcset take the webp-true arms.
        `covers/mob2${MEDIA.MOZ}${MEDIA.THUMB_SUFFIX}${MEDIA.EXT}`,
        `covers/mob2${MEDIA.MOBILE_SUFFIX}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
        `covers/mob2${MEDIA.MOBILE_SUFFIX}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.WEBP_EXT}`,
        `covers/mob2${MEDIA.MOZ}${MEDIA.THUMB_SUFFIX}${MEDIA.MOBILE_SUFFIX}${MEDIA.EXT}`,
        `${LADDER_KEY}${MEDIA.MOZ}${MEDIA.THUMB_SUFFIX}${MEDIA.MOBILE_SUFFIX}${MEDIA.EXT}`,
        `${LADDER_KEY}${MEDIA.MOZ}${MEDIA.THUMB_SUFFIX}${MEDIA.MOBILE_SUFFIX}${MEDIA.WEBP_EXT}`,
        // covers/lad2 — same ladder minus the q50 webp sibling so the
        // rung-0 <source> gate takes its webp-absent arm.
        `${JPG_ONLY_KEY}${MEDIA.MOZ}${MEDIA.THUMB_SUFFIX}${MEDIA.EXT}`,
        `${JPG_ONLY_KEY}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`,
      ],
    }))

    await initMediaManifest()

    // Home mosaic card — <source> only because covers/ia.webp is listed.
    const mosaic = new HomeMosaic()
    const mosaicCleanup = mount(mosaic)

    mosaic.processedItems = [
      { label: 'Unit Card', link: 'unit-card', image: 'ia', featured: false },
    ]
    mosaic._updateDom()

    const mosaicSource = mosaic.shadowRoot.querySelector('source')

    expect(mosaicSource).not.toBeNull()
    expect(mosaicSource.getAttribute('srcset')).toBe(
      `${CDN_URLS.CDN_BASE}${COVER_KEY}${MEDIA.WEBP_EXT}`
    )

    mosaicCleanup()

    // Related card — imageSrc derives storage + covers/<image>.jpg; the
    // manifest-listed webp makes the <source> appear.
    store.state.portfoliolist = [{ link: 'rel', image: 'ia', label: 'Rel' }]

    const related = new PortfolioRelated()
    const relatedCleanup = mount(related)

    related.translations = {
      title: 'More',
      path: ROUTE_PATHS.PORTFOLIO,
      projects: [{ link: '/portfolio/rel', page: 'Rel' }],
    }
    related._updateDom()

    const relatedSource = related.shadowRoot.querySelector('source')

    expect(relatedSource).not.toBeNull()
    expect(relatedSource.getAttribute('srcset')).toBe(
      `${CDN_URLS.CDN_BASE}${COVER_KEY}${MEDIA.WEBP_EXT}`
    )

    relatedCleanup()

    globalThis.fetch = realFetch
  })

  test('manifest-known-absent webp starts the high-res probe on the jpg', async () => {
    // Manifest already loaded by the first test — the media-figure's probe
    // consults it and skips the doomed webp request entirely.
    const fig = document.createElement(COMPONENT_TAGS.MEDIA_FIGURE)

    fig.setAttribute(MEDIA_ATTRS.SRC, 'unconverted/pic')
    fig.setAttribute(MEDIA_ATTRS.WIDTH, '100')
    fig.setAttribute(MEDIA_ATTRS.HEIGHT, '100')
    document.body.appendChild(fig)

    const origImage = window.Image
    let inst = null

    window.Image = class {
      constructor() {
        inst = this
      }
    }

    try {
      fig.isLoaded = false
      await fig.loadHighRes()

      // Started on the original — no webp probe was issued.
      expect(inst.src.endsWith(MEDIA.WEBP_EXT)).toBe(false)
      expect(inst.src.endsWith(MEDIA.EXT)).toBe(true)

      inst.onload()

      expect(fig.highResSrc.endsWith(MEDIA.EXT)).toBe(true)
    } finally {
      window.Image = origImage
      fig.remove()
    }
  })

  test('proven ladder climbs every rung into the same high layer', async () => {
    // Manifest is loaded (first test) — fig/pic proves q50, q75 (+webp)
    // and q100, so loadHighRes climbs all three probes into the one high
    // <img> and stops at the highest available quality.
    const fig = document.createElement(COMPONENT_TAGS.MEDIA_FIGURE)

    fig.setAttribute(MEDIA_ATTRS.SRC, 'fig/pic')
    fig.setAttribute(MEDIA_ATTRS.WIDTH, '100')
    fig.setAttribute(MEDIA_ATTRS.HEIGHT, '100')
    document.body.appendChild(fig)

    const origImage = window.Image
    const probes = []

    window.Image = class {
      constructor() {
        probes.push(this)
      }
    }

    try {
      fig.isLoaded = false
      await fig.loadHighRes()

      // Rung 0 — a jpg-only rung starts the probe straight on the jpg.
      expect(probes[0].src.endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)).toBe(true)

      probes[0].onload()

      expect(fig.highResSrc.endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)).toBe(true)

      // Each confirmed tier mounts as a NEW stacked layer — the swap
      // retires the layers underneath once the successor's own load has
      // painted AND its opacity fade has completed (transitionend), so
      // the painted frame never blanks mid-climb.
      const settleTop = () => {
        const tops = fig.$$(`.${MEDIA_CLASSES.RENDER_MEDIA_HIGH}`)

        const top = tops[tops.length - 1]

        top.dispatchEvent(new Event(WINDOW_EVENTS.LOAD))
        top.dispatchEvent(new Event(ANIMATION_EVENTS.TRANSITIONEND))
      }

      settleTop()

      // Rung 1 — the proven webp sibling rides its own rung.
      expect(probes[1].src.endsWith(`${MEDIA.MOZ}${MEDIA.Q75}${MEDIA.WEBP_EXT}`)).toBe(true)

      probes[1].onload()

      settleTop()

      // Rung 2 — the uncompressed top tier ends the climb.
      expect(probes[2].src.endsWith(`${MEDIA.MOZ}${MEDIA.Q100}${MEDIA.EXT}`)).toBe(true)

      probes[2].onload()

      settleTop()

      const highs = fig.$$(`.${MEDIA_CLASSES.RENDER_MEDIA_HIGH}`)
      const high = highs[highs.length - 1]

      expect(fig.isLoaded).toBe(true)
      expect(fig.highResSrc.endsWith(`${MEDIA.MOZ}${MEDIA.Q100}${MEDIA.EXT}`)).toBe(true)
      expect(highs.length).toBe(1)
      expect(high.src).toBe(fig.highResSrc)
      expect(high.classList.contains(MEDIA_CLASSES.RENDER_MEDIA_LOADED)).toBe(true)
      expect(probes.length).toBe(3)
    } finally {
      window.Image = origImage
      fig.remove()
    }
  })

  test('manifest-known-absent webm/poster/scaled tiers are omitted from the video matrix', () => {
    // Manifest is loaded (first test) and lists none of this video's
    // derived variants — the emit gate must blank them instead of
    // offering doomed <source>/<poster> URLs that 404 into CORB.
    const fig = document.createElement(COMPONENT_TAGS.MEDIA_FIGURE)

    fig.setAttribute(MEDIA_ATTRS.SRC, 'folder/vid')
    fig.setAttribute(MEDIA_ATTRS.IS_VIDEO, ATTR_VALUES.TRUE)
    fig.onInit()

    expect(fig.poster).toEqual([ATTR_VALUES.EMPTY, ATTR_VALUES.EMPTY])
    expect(fig.videoWebm).toEqual([ATTR_VALUES.EMPTY, ATTR_VALUES.EMPTY])
    // The base mp4 is the database-pointed passthrough original — always
    // emittable; the scaled mp4 is derived and stays gated like poster/webm.
    expect(fig.video[0].endsWith(MEDIA.VIDEO_EXT)).toBe(true)
    expect(fig.video[1]).toBe(ATTR_VALUES.EMPTY)

    // Same gate on the expanded modal's webm sibling getter.
    const expanded = new MediaExpanded()

    expanded.setAttribute(MEDIA_ATTRS.SOURCE, `${CDN_URLS.CDN_BASE}folder/vid${MEDIA.VIDEO_EXT}`)
    expect(expanded.sourceWebm).toBe(ATTR_VALUES.EMPTY)

    fig.remove()
  })

  test('proven cover rungs paint the high layer, climb on load, and resume from the registry', () => {
    // Manifest latched by the first test — covers/lad proves thumb +
    // q50 (+webp) + q75, covers/lad2 proves thumb + q50 jpg only.
    const mosaic = new HomeMosaic()
    const mosaicCleanup = mount(mosaic)

    mosaic.processedItems = [
      { label: 'Ladder Card', link: 'lad', image: 'lad', featured: false },
      { label: 'Ladder Jpg', link: 'lad2', image: 'lad2', featured: false },
      { label: 'Ladder Mob', link: 'mob2', image: 'mob2', featured: false },
    ]
    mosaic._updateDom()

    const highs = mosaic.shadowRoot.querySelectorAll(
      `img.${HOME_MOSAIC_CLASSES.HOME_MOSAIC_IMG_HIGH}`
    )

    expect(highs.length).toBe(3)
    expect(highs[0].getAttribute('src').endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)).toBe(true)

    // rung-0 webp rides <source> only where the sibling is proven.
    const ladPic = highs[0].parentElement
    const lad2Pic = highs[1].parentElement

    expect(
      ladPic
        .querySelector('source:not([media])')
        .getAttribute('srcset')
        .endsWith(`${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.WEBP_EXT}`)
    ).toBe(true)
    // The mobile-stem entry rung emits as the media-scoped <source> —
    // first matching source wins on ≤768px viewports.
    const mobileSource = ladPic.querySelector('source[media]')

    expect(mobileSource).not.toBeNull()
    expect(
      mobileSource
        .getAttribute('srcset')
        .endsWith(`${MEDIA.MOBILE_SUFFIX}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)
    ).toBe(true)
    expect(mobileSource.getAttribute('type')).toBeNull()
    expect(lad2Pic.querySelector('source')).toBeNull()

    // covers/mob2's mobile rung-0 carries a proven webp — the media
    // source prefers it and stamps the image/webp type.
    const mob2Pic = highs[2].parentElement
    const mob2Mobile = mob2Pic.querySelector('source[media]')

    expect(mob2Mobile).not.toBeNull()
    expect(
      mob2Mobile
        .getAttribute('srcset')
        .endsWith(`${MEDIA.MOBILE_SUFFIX}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.WEBP_EXT}`)
    ).toBe(true)
    expect(mob2Mobile.getAttribute('type')).toBe(MEDIA_ATTRS.IMAGE_WEBP)

    const origImage = window.Image
    const probes = []

    window.Image = class {
      constructor() {
        probes.push(this)
      }
    }

    const allHighs = () =>
      Array.from(
        mosaic.shadowRoot.querySelectorAll(`img.${HOME_MOSAIC_CLASSES.HOME_MOSAIC_IMG_HIGH}`)
      )

    try {
      // First load — rung-0 confirmed, registry records, q75 is probed.
      highs[0].dispatchEvent(new Event(WINDOW_EVENTS.LOAD))

      const coverKey = `${CDN_URLS.CDN_BASE}${LADDER_KEY}${MEDIA.EXT}`

      expect(mosaic._loadedCovers.get(coverKey)).toBe(highs[0].src)
      expect(highs[0].classList.contains(HOME_MOSAIC_CLASSES.HOME_MOSAIC_IMG_LOADED)).toBe(true)
      expect(probes.at(-1).src.endsWith(`${MEDIA.MOZ}${MEDIA.Q75}${MEDIA.EXT}`)).toBe(true)

      // Probe confirms → q75 mounts as a NEW stacked layer; the painted
      // rung stays connected (and unpainted-src untouched) until the
      // successor's own load retires it — no blank frame mid-climb.
      probes.at(-1).onload()

      const step1 = allHighs().find((el) =>
        el.getAttribute('src').endsWith(`${MEDIA.MOZ}${MEDIA.Q75}${MEDIA.EXT}`)
      )

      expect(step1).toBeTruthy()
      expect(highs[0].isConnected).toBe(true)

      step1.dispatchEvent(new Event(WINDOW_EVENTS.LOAD))

      expect(highs[0].isConnected).toBe(false)
      expect(probes.at(-1).src).toBe(coverKey)

      probes.at(-1).onload()

      const step2 = allHighs().find((el) => el.getAttribute('src') === coverKey)

      expect(step2).toBeTruthy()

      step2.dispatchEvent(new Event(WINDOW_EVENTS.LOAD))

      expect(mosaic._loadedCovers.get(coverKey)).toBe(coverKey)

      // Re-render — the registry's reached tier re-emits directly with
      // the loaded class and no rung-0 <source> (resume path).
      mosaic._updateDom()

      const resumed = mosaic.shadowRoot.querySelector(
        `img.${HOME_MOSAIC_CLASSES.HOME_MOSAIC_IMG_HIGH}`
      )

      expect(resumed.getAttribute('src')).toBe(coverKey)
      expect(resumed.classList.contains(HOME_MOSAIC_CLASSES.HOME_MOSAIC_IMG_LOADED)).toBe(true)
      expect(resumed.parentElement.querySelector('source')).toBeNull()
    } finally {
      window.Image = origImage
      mosaicCleanup()
    }

    // Bare host — no _loadedCovers registry: the optional-chain else arm
    // still renders the ladder, it just cannot persist across re-renders.
    // Empty cards/image-less fields take the `||`/`?.` fallback arms.
    const bare = renderMosaic({
      translations: null,
      processedItems: [{ link: '', image: 'lad2', featured: false }],
      hoveredIdx: null,
      touchIdx: null,
      cards: [],
      containerH: '0px',
      storage: CDN_URLS.CDN_BASE,
      ext: MEDIA.EXT,
      _packSkeleton: () => ({ height: 0, boxes: [] }),
    })

    expect(bare.querySelector(`img.${HOME_MOSAIC_CLASSES.HOME_MOSAIC_IMG_HIGH}`)).not.toBeNull()
  })

  test('related cards paint the same ladder and resume from their registry', () => {
    store.state.portfoliolist = [
      { link: 'rel', image: 'lad', label: 'Rel Lad' },
      { link: 'rel2', image: 'lad2', label: 'Rel Lad2' },
      { link: 'rel3', image: 'mob2', label: 'Rel Mob2' },
      { link: 'rel4', image: 'mob2', label: 'Rel Folded' },
      { link: 'rel5', image: 'lad', label: 'Rel Folded Webp' },
    ]

    const related = new PortfolioRelated()
    const relatedCleanup = mount(related)

    related.translations = {
      title: 'More',
      path: ROUTE_PATHS.PORTFOLIO,
      projects: [
        { link: '/portfolio/rel', page: 'Rel' },
        { link: '/portfolio/rel2', page: 'Rel2' },
        { link: '/portfolio/rel3', page: 'Rel3' },
        { link: '/portfolio/rel4', page: 'Rel4' },
        { link: '/portfolio/rel5', page: 'Rel5' },
      ],
    }
    related._updateDom()

    const highs = related.shadowRoot.querySelectorAll(
      `img.${RELATED_CLASSES.RELATED_LIST_IMG_HIGH}`
    )

    expect(highs.length).toBe(5)
    expect(highs[0].parentElement.querySelector('source')).not.toBeNull()
    expect(highs[1].parentElement.querySelector('source')).toBeNull()
    // covers/mob2's proven mobile webp → the media-scoped <source>
    // stamps type="image/webp" (the webp-true arm).
    expect(highs[2].parentElement.querySelector('source[media]').getAttribute('type')).toBe(
      MEDIA_ATTRS.IMAGE_WEBP
    )

    // The fourth row is the folded tail: its high layer still owns the
    // exact box, but carries only data-src until the conveyor opens it.
    // Its placeholder's load event must not start the quality ladder.
    const foldedHigh = highs[3]
    const foldedSrc = foldedHigh.getAttribute(MEDIA_ATTRS.SRC)
    const foldedDeferred = foldedHigh.getAttribute(DATA_ATTRS.DATA_SRC)

    expect(foldedSrc).toMatch(/^data:image\/svg\+xml/)
    expect(foldedDeferred).toBeTruthy()

    foldedHigh.dispatchEvent(new Event(WINDOW_EVENTS.LOAD))
    expect(foldedHigh.getAttribute(MEDIA_ATTRS.SRC)).toBe(foldedSrc)

    promoteRelatedCardMedia(highs[3].closest(`.${RELATED_CLASSES.RELATED_LIST_ITEM}`))
    expect(foldedHigh.getAttribute(MEDIA_ATTRS.SRC)).toBe(foldedDeferred)
    expect(foldedHigh.hasAttribute(DATA_ATTRS.DATA_SRC)).toBe(false)

    const origImage = window.Image
    const probes = []

    window.Image = class {
      constructor() {
        probes.push(this)
      }
    }

    try {
      highs[0].dispatchEvent(new Event(WINDOW_EVENTS.LOAD))

      const imageSrc = related.projectsList[0].imageSrc

      expect(related._loadedCovers.get(imageSrc)).toBe(highs[0].src)

      // Re-render — reached tier re-emits with the loaded class.
      related._updateDom()

      const resumed = related.shadowRoot.querySelector(
        `img.${RELATED_CLASSES.RELATED_LIST_IMG_HIGH}`
      )

      expect(resumed.getAttribute('src')).toBe(related._loadedCovers.get(imageSrc))
      expect(resumed.classList.contains(RELATED_CLASSES.RELATED_LIST_IMG_LOADED)).toBe(true)
      expect(resumed.parentElement.querySelector('source')).toBeNull()
    } finally {
      window.Image = origImage
      relatedCleanup()
    }

    // Bare host — undefined registry arm of the optional chain, a
    // described card's draw-text arm, and an image-less card's skeleton
    // media + `imageSrc ? … : undefined` else arm.
    const bare = renderRelated({
      projectsList: [
        {
          link: 'rel',
          page: 'Rel',
          fullPath: '/portfolio/rel',
          imageSrc: `${CDN_URLS.CDN_BASE}${LADDER_KEY}${MEDIA.EXT}`,
          description: 'A described card',
          featured: false,
        },
        {
          link: 'noimg',
          page: 'NoImg',
          fullPath: '/portfolio/noimg',
          imageSrc: '',
          description: '',
          featured: true,
        },
      ],
      translations: { title: 'T', note: '', socials: [] },
    })

    expect(bare.querySelector(`img.${RELATED_CLASSES.RELATED_LIST_IMG_HIGH}`)).not.toBeNull()
  })
})
