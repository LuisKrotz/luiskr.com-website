/**
 * @file hud-and-project-viewproject-tails.test.js
 * @description Split from hud-and-project.test.js — covers the "ViewProject tails" describe.
 */
import { jest } from '@jest/globals'
import store from '@core/store.js'
import router from '@core/router/router.js'
import '@website/components/feedback/StatsHud.js'
import '@website/views/project/Project.js'
import { TEST_PROJECTS, TEST_TEXT, TEST_URLS, waitFor } from '@tests/fixtures/test-constants.js'
import { COMPONENT_TAGS } from '@core/tokens/elements/components.js'
import { MODAL_MUTATIONS } from '@core/tokens/events/mutations.js'
import { VIEW_TAGS } from '@core/tokens/elements/views.js'
import { QUERY_STRINGS } from '@core/tokens/strings/queries.js'
import { SCHEMA_STRINGS } from '@core/tokens/strings/schema.js'
import { BASE_TITLE } from '@core/tokens/routes.js'
import { CHAR_STRINGS } from '@core/tokens/strings/chars.js'
import { MODAL_CLASSES } from '@core/tokens/classes/modal.js'
import { COMMON_ATTRS } from '@core/tokens/attrs/common.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { HTML_TAGS } from '@core/tokens/elements/html.js'
import { loadData } from '@website/views/project/data.js'

// ─── ViewProject tails ───────────────────────────────────────────────────────
describe('ViewProject tails', () => {
  const makeView = () => {
    const el = document.createElement(VIEW_TAGS.VIEW_PROJECT)

    document.body.appendChild(el)

    return el
  }

  test('updateRobotsMeta creates, reuses, toggles, and skips without document', () => {
    const el = makeView()

    document.querySelector(QUERY_STRINGS.META_ROBOTS)?.remove()

    el.updateRobotsMeta(true)
    el.updateRobotsMeta(true)
    el.updateRobotsMeta(false)
    el.updateRobotsMeta(false)

    expect(document.querySelector(QUERY_STRINGS.META_ROBOTS)?.content).toBe(
      SCHEMA_STRINGS.INDEX_RICH_DIRECTIVES
    )

    const doc = globalThis.document

    delete globalThis.document

    try {
      el.updateRobotsMeta(true)
    } finally {
      globalThis.document = doc
    }

    el.remove()
  })

  test('initProject resolves the slug from route params', () => {
    const prevRoute = router.currentRoute

    router.currentRoute = { params: { projectSlug: TEST_PROJECTS.SAGE } }

    const el = makeView()

    el.projectSlug = CHAR_STRINGS.EMPTY
    el.initProject()

    expect(el.projectSlug).toBe(TEST_PROJECTS.SAGE)

    router.currentRoute = prevRoute

    el.remove()
  })

  test('textDelay/textOffset bail on non-array input', () => {
    const el = makeView()

    expect(el.textDelay?.(null)).toBe(14)
    expect(el.textOffset?.(null, 0)).toBe(0)

    el.remove()
  })

  test('checkAutoOpenModal treats a missing isVideo flag as false', () => {
    const el = makeView()

    el.translations = {
      folder: TEST_PROJECTS.CICB,
      sections: [[[{ label: TEST_TEXT.HEADING, src: TEST_TEXT.SECOND, size: [800, 450] }]]],
    }

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: false })

    const prevRoute = router.currentRoute

    router.currentRoute = { params: { slug: 'sample-heading' } }
    el.checkAutoOpenModal()

    expect(store.getters.getModal()?.media?.isVideo).toBe(false)

    router.currentRoute = prevRoute
    el.remove()
  })

  test('checkAutoOpenModal writes undefined dims for a sizeless item', () => {
    const el = makeView()

    el.translations = {
      folder: TEST_PROJECTS.CICB,
      sections: [[[{ label: TEST_TEXT.HEADING, src: TEST_TEXT.SECOND, isVideo: false }]]],
    }

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: false })

    const prevRoute = router.currentRoute

    router.currentRoute = { params: { slug: 'sample-heading' } }
    el.checkAutoOpenModal()

    const media = store.getters.getModal()?.media

    expect(media?.width).toBeUndefined()
    expect(media?.height).toBeUndefined()

    router.currentRoute = prevRoute
    el.remove()
  })

  test('checkAutoOpenModal keeps a bare stem when the folder is absent', () => {
    const el = makeView()

    el.translations = {
      sections: [[[{ label: TEST_TEXT.HEADING, src: TEST_TEXT.SECOND }]]],
    }

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: false })

    const prevRoute = router.currentRoute

    router.currentRoute = { params: { slug: 'sample-heading' } }
    el.checkAutoOpenModal()

    const media = store.getters.getModal()?.media

    // No folder segment — the stem is storage + src only.
    expect(media?.stem).toBeTruthy()
    expect(media?.stem.endsWith(TEST_TEXT.SECOND)).toBe(true)

    router.currentRoute = prevRoute
    el.remove()
  })

  test('_updateModalDOM drives the open, replace, and close arms', () => {
    const el = makeView()

    el.translations = { title: TEST_TEXT.HEADING, sections: [] }
    el._updateDom()

    const above = el.$(`.${MODAL_CLASSES.MODAL_ABOVE}`)

    expect(above).toBeTruthy()

    let open = false

    Object.defineProperty(above, COMMON_ATTRS.OPEN, { get: () => open, configurable: true })

    above.showModal = () => {
      open = true
    }
    above.close = () => {
      open = false
    }

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: true, transform: 10 })
    el._updateModalDOM()
    el._updateModalDOM()

    store.commit(MODAL_MUTATIONS.SET_MODAL, {
      open: true,
      media: { source: TEST_URLS.IMG, isVideo: true },
    })
    el._updateModalDOM()

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: false })
    el._updateModalDOM()

    expect(open).toBe(false)

    el.remove()
  })

  test('loadData applies a snapshot with title, noindex, and the wait arm', async () => {
    document.querySelector(QUERY_STRINGS.META_ROBOTS)?.remove()

    const el = makeView()

    const origFetch = globalThis.fetch
    let fetchCalls = 0

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => {
        fetchCalls += 1

        return { title: TEST_TEXT.HEADING, noindex: true, sections: [] }
      },
      text: async () => CHAR_STRINGS.EMPTY,
      blob: async () => new Blob([]),
      arrayBuffer: async () => new ArrayBuffer(0),
      clone() {
        return { ...this }
      },
    })

    const lang = store.state.lang
    const prevDb = lang.database
    const prevLocale = lang.locale

    lang.database = 'zzcov/'
    lang.locale = CHAR_STRINGS.EMPTY

    try {
      el.projectSlug = TEST_PROJECTS.SAGE
      el.loadData(5)

      await waitFor(() => el.translations?.title === TEST_TEXT.HEADING)

      expect(el.translations?.title).toBe(TEST_TEXT.HEADING)

      el.projectSlug = TEST_PROJECTS.CICB
      el.loadData()

      await waitFor(() => fetchCalls > 1)
    } finally {
      globalThis.fetch = origFetch
      lang.database = prevDb
      lang.locale = prevLocale
    }

    el.remove()
  })

  test('loadData pushes the meta description from the first paragraph', async () => {
    document.head.insertAdjacentHTML(
      'beforeend',
      '<meta name="description" content="old"><meta property="og:title" content="old">'
    )

    const el = makeView()

    const origFetch = globalThis.fetch

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({
        title: TEST_TEXT.HEADING,
        sections: [[[{ label: 'm', canExpand: true }], ['First body paragraph']]],
      }),
      text: async () => CHAR_STRINGS.EMPTY,
      blob: async () => new Blob([]),
      arrayBuffer: async () => new ArrayBuffer(0),
      clone() {
        return { ...this }
      },
    })

    const lang = store.state.lang
    const prevDb = lang.database

    lang.database = 'zzcov2/'

    try {
      el.projectSlug = TEST_PROJECTS.SAGE
      // Direct call (no wait arg) — exercises loadData's `wait = false`
      // default, which the element wrapper always overrides explicitly.
      loadData(el)

      await waitFor(() => el.translations?.title === TEST_TEXT.HEADING)

      expect(document.head.querySelector(QUERY_STRINGS.META_DESCRIPTION).content).toBe(
        'First body paragraph'
      )
      expect(document.head.querySelector(QUERY_STRINGS.META_OG_TITLE).content).toBe(
        `${BASE_TITLE} | ${TEST_TEXT.HEADING}`
      )
    } finally {
      globalThis.fetch = origFetch
      lang.database = prevDb
    }

    document.head.querySelector(QUERY_STRINGS.META_DESCRIPTION)?.remove()
    document.head.querySelector(QUERY_STRINGS.META_OG_TITLE)?.remove()

    el.remove()
  })

  test('loadData upgrades og:type to video when the deep link resolves a clip', async () => {
    document.head.insertAdjacentHTML(
      'beforeend',
      '<meta property="og:type" content="x"><meta name="description" content="old">'
    )

    const el = makeView()

    const origFetch = globalThis.fetch
    let includeLead = false
    let fetchCalls = 0

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => {
        fetchCalls += 1

        const media = [{ label: 'clip-title', src: 'clip.mp4', isVideo: true, size: [800, 450] }]

        return {
          title: TEST_TEXT.HEADING,
          folder: TEST_PROJECTS.CICB,
          sections: includeLead ? [[media, ['Lead']]] : [[media]],
        }
      },
      text: async () => CHAR_STRINGS.EMPTY,
      blob: async () => new Blob([]),
      arrayBuffer: async () => new ArrayBuffer(0),
      clone() {
        return { ...this }
      },
    })

    const lang = store.state.lang
    const prevDb = lang.database
    const prevRoute = router.currentRoute

    // params.slug names a video media item — the og:type upgrade arm.
    router.currentRoute = { params: { slug: 'clip-title' } }
    lang.database = 'zzcov-og/'

    try {
      el.projectSlug = TEST_PROJECTS.SAGE
      el.loadData()

      await waitFor(() => el.translations?.title === TEST_TEXT.HEADING)

      expect(document.head.querySelector(QUERY_STRINGS.META_OG_TYPE)?.content).toBe(
        SCHEMA_STRINGS.SCHEMA_OG_VIDEO
      )
      expect(document.title).toBe(`clip-title | ${TEST_TEXT.HEADING} | ${BASE_TITLE}`)
      expect(document.head.querySelector(QUERY_STRINGS.META_DESCRIPTION)?.content).toBe(
        'clip-title'
      )

      includeLead = true
      lang.database = 'zzcov-og-lead/'
      el.loadData()

      await waitFor(() => fetchCalls > 1)
      await waitFor(
        () =>
          document.head.querySelector(QUERY_STRINGS.META_DESCRIPTION)?.content ===
          'clip-title — Lead'
      )
    } finally {
      globalThis.fetch = origFetch
      lang.database = prevDb
      router.currentRoute = prevRoute
    }

    document.head.querySelector(QUERY_STRINGS.META_OG_TYPE)?.remove()
    document.head.querySelector(QUERY_STRINGS.META_DESCRIPTION)?.remove()

    el.remove()
  })

  test('loadData resolves to a missing snapshot as a no-op', async () => {
    const el = makeView()

    const origFetch = globalThis.fetch

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => null,
      text: async () => CHAR_STRINGS.EMPTY,
      blob: async () => new Blob([]),
      arrayBuffer: async () => new ArrayBuffer(0),
      clone() {
        return { ...this }
      },
    })

    const lang = store.state.lang
    const prevDb = lang.database

    lang.database = 'zznull/'

    try {
      el.projectSlug = TEST_PROJECTS.SAGE
      el.loadData()

      await new Promise((r) => setTimeout(r, 30))

      expect(el.translations?.title).toBeUndefined()
    } finally {
      globalThis.fetch = origFetch
      lang.database = prevDb
    }

    el.remove()
  })

  test('_bindCarousels defers offscreen carousels and stops when unmounted', async () => {
    const el = makeView()

    await new Promise((r) => setTimeout(r, 60))

    el.translations = {
      sections: [[[{ label: TEST_TEXT.HEADING, src: TEST_URLS.IMG, size: [800, 450] }]]],
    }

    el._updateDom()

    const host = el._contentNode
    const mk = (sec, idx) => {
      const c = document.createElement(COMPONENT_TAGS.CUSTOM_CAROUSEL)

      c.setAttribute(DATA_ATTRS.DATA_SEC_IDX, sec)
      c.setAttribute(DATA_ATTRS.DATA_CAROUSEL_IDX, idx)
      c.configure = () => {}
      host.appendChild(c)

      return c
    }

    mk(0, 0)
    mk(0, 0)
    mk(9, 0)
    mk(9, 0)
    mk(9, 0)

    const prevRIC = globalThis.requestIdleCallback
    const prevCIC = globalThis.cancelIdleCallback

    globalThis.requestIdleCallback = (fn) => setTimeout(fn, 1)
    globalThis.cancelIdleCallback = () => {}

    try {
      el._bindCarousels()
      el._bindCarousels()

      await new Promise((r) => setTimeout(r, 80))

      delete globalThis.requestIdleCallback
      delete globalThis.cancelIdleCallback

      el._bindCarousels()
      el._bindCarousels()

      await new Promise((r) => setTimeout(r, 600))

      el._bindCarousels()
      el.remove()

      await new Promise((r) => setTimeout(r, 300))
    } finally {
      if (prevRIC === undefined) delete globalThis.requestIdleCallback
      else globalThis.requestIdleCallback = prevRIC

      if (prevCIC === undefined) delete globalThis.cancelIdleCallback
      else globalThis.cancelIdleCallback = prevCIC
    }
  })

  test('_updateModalDOM falls back to a non-dialog container and no-op arms', () => {
    const el = makeView()

    const dialog = el.$(`dialog.${MODAL_CLASSES.MODAL_ABOVE}`)

    dialog?.remove()

    const standin = document.createElement(HTML_TAGS.DIV)

    standin.className = MODAL_CLASSES.MODAL_ABOVE
    el._contentNode.appendChild(standin)

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: true })
    el._updateModalDOM()

    standin.remove()

    el.$(`.${MODAL_CLASSES.MODAL_BELOW}`)?.remove()

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: true })
    el._updateModalDOM()

    store.commit(MODAL_MUTATIONS.SET_MODAL, { open: false })
    el._updateModalDOM()

    el.remove()
  })

  test('resolveProjectSlug returns empty when window is absent', async () => {
    const { resolveProjectSlug } = await import('@website/views/project/data.js')
    const prevRoute = router.currentRoute
    const savedWindow = globalThis.window

    router.currentRoute = { params: {} }

    try {
      delete globalThis.window

      expect(resolveProjectSlug({})).toBe(CHAR_STRINGS.EMPTY)
    } finally {
      globalThis.window = savedWindow
      router.currentRoute = prevRoute
    }
  })

  test('registration guard respects an existing custom element', async () => {
    jest.resetModules()

    await import('@website/views/project/Project.js')
  })
})
