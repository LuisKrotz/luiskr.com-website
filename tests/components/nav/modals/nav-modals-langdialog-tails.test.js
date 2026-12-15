/**
 * @file nav-modals-langdialog-tails.test.js
 * @description Split from nav-modals.test.js — covers the "LangDialog tails" describe.
 */
import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals'
import { LangDialog } from '@website/components/dialogs/LangDialog.js'
import { mountWebGLControls } from '@website/components/dialogs/lang-dialog/webgl.js'
import { KEYS, LOCALES, ROUTE_NAMES } from '@core/constants.js'
import { TEST_PROJECTS, mount } from '@tests/fixtures/test-constants.js'
import store from '@core/store.js'
import router from '@core/router/router.js'
import { HTML_TAGS } from '@core/tokens/elements/html.js'
import { NAV_CLASSES } from '@core/tokens/classes/nav.js'
import { PREF_CLASSES } from '@core/tokens/classes/preferences.js'
import { LANG_CLASSES } from '@core/tokens/classes/lang.js'
import { LANG_MUTATIONS, MODAL_MUTATIONS, PREF_MUTATIONS } from '@core/tokens/events/mutations.js'
import { APP_EVENTS } from '@core/tokens/events/app.js'
import {
  FOCUS_EVENTS,
  KEYBOARD_EVENTS,
  MOUSE_EVENTS,
  POINTER_EVENTS,
  WINDOW_EVENTS,
} from '@core/tokens/events/dom.js'
import { COMMON_ATTRS } from '@core/tokens/attrs/common.js'
import { CHAR_STRINGS } from '@core/tokens/strings/chars.js'
import { FLAG_CLASSES } from '@core/tokens/classes/flags.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { STATE_CLASSES } from '@core/tokens/classes/state.js'
import { ROUTE_PATHS } from '@core/tokens/routes/paths.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { COMPONENT_TAGS } from '@core/tokens/elements/components.js'

// ─── Local selector helpers (derived from CLASSES) ────────────────────────────
const _S = {
  NAV: HTML_TAGS.NAV,
  NAV_LOGO_BTN: `.${NAV_CLASSES.NAV_LOGO_BTN}`,
  NAV_ABOUT_BTN: `.${NAV_CLASSES.NAV_ABOUT_BTN}`,
  NAV_ACTION_BTN: `.${NAV_CLASSES.NAV_ACTION_BTN}`,
  NAV_PREF_BTN: `.${NAV_CLASSES.NAV_PREF_BTN}`,
  NAV_LANG_OPEN_BTN: `.${NAV_CLASSES.NAV_LANG_OPEN_BTN}`,
  PREF_BACKDROP: `.${PREF_CLASSES.PREF_BACKDROP}`,
  PREF_DIALOG: `.${PREF_CLASSES.PREF_DIALOG}`,
  PREF_CLOSE_BTN: `.${PREF_CLASSES.PREF_CLOSE_BTN}`,
  PREF_DONE_BTN: `.${PREF_CLASSES.PREF_DONE_BTN}`,
  LANG_DIALOG: `.${LANG_CLASSES.LANG_DIALOG}`,
  NAV_DESKTOP: `.${NAV_CLASSES.NAV_DESKTOP}`,
  NAV_MOBILE_STRIP: `.${NAV_CLASSES.NAV_MOBILE_STRIP}`,
}

// ─── LangDialog tails ───────────────────────────────────────────────────
describe('LangDialog tails', () => {
  let langEl
  let cleanup

  beforeEach(() => {
    store.commit(MODAL_MUTATIONS.TOGGLE_LANG_DIALOG, false)
    store.commit(PREF_MUTATIONS.SET_REDUCED_MOTION, true)
    langEl = new LangDialog()
    cleanup = mount(langEl)
  })

  afterEach(() => cleanup())

  test('open setter drives onStoreUpdate when mounted but not yet subscribed', () => {
    langEl._subscribedToStore = false
    langEl.open = true
    expect(langEl.isOpen).toBe(true)
  })

  test('OPEN_LANG_DIALOG window event opens the dialog and isOpen falls back to _isOpen', () => {
    window.dispatchEvent(new Event(APP_EVENTS.OPEN_LANG_DIALOG))
    expect(store.getters.getLangDialogOpen()).toBe(true)
    const getter = store.getters.getLangDialogOpen
    store.getters.getLangDialogOpen = CHAR_STRINGS.EMPTY
    expect(langEl.isOpen).toBe(langEl._isOpen)
    store.getters.getLangDialogOpen = getter
  })

  test('mountWebGLControls guards: closed, window-less, missing canvas, unknown flags', () => {
    langEl._mountWebGLControls()
    langEl.open = true
    const w = globalThis.window
    delete globalThis.window
    langEl._mountWebGLControls()
    globalThis.window = w
    langEl._flags = null
    langEl._mountWebGLControls()
    const bare = document.createElement(HTML_TAGS.CANVAS)
    bare.className = FLAG_CLASSES.FLAG_CANVAS
    const bogus = document.createElement(HTML_TAGS.CANVAS)
    bogus.className = FLAG_CLASSES.FLAG_CANVAS
    bogus.setAttribute(DATA_ATTRS.DATA_FLAG, TEST_PROJECTS.CICB)
    langEl.shadowRoot.appendChild(bare)
    langEl.shadowRoot.appendChild(bogus)
    langEl._mountWebGLControls()
    const firstReal = langEl.shadowRoot.querySelector(
      `.${FLAG_CLASSES.FLAG_CANVAS}[${DATA_ATTRS.DATA_FLAG}]`
    )
    const code = firstReal.getAttribute(DATA_ATTRS.DATA_FLAG)
    const stale = { canvas: document.createElement(HTML_TAGS.CANVAS), destroy: jest.fn() }
    langEl._flags[code] = stale
    langEl._mountWebGLControls()
    expect(stale.destroy).toHaveBeenCalled()
    langEl._mountWebGLControls()
    const staleBtn = { canvas: document.createElement(HTML_TAGS.CANVAS), destroy: jest.fn() }
    langEl._closeBtn = staleBtn
    langEl._mountWebGLControls()
    expect(staleBtn.destroy).toHaveBeenCalled()
    langEl._mountWebGLControls()
    const spy = jest.spyOn(langEl, '$').mockReturnValue(null)
    langEl._flags = null
    langEl._mountWebGLControls()
    spy.mockRestore()
    langEl._flags = null
    langEl._destroyWebGLControls()
  })

  test('onStoreUpdate guard arms: closing, already-open, closed sync with null flags', () => {
    langEl._closing = true
    langEl.onStoreUpdate()
    langEl._closing = false
    langEl._flags = null
    langEl.onStoreUpdate()
    langEl.open = true
    langEl._flags = { en: null, [TEST_PROJECTS.CICB]: null }
    langEl._wasOpen = false
    langEl.onStoreUpdate()
    langEl._flags = {}
    langEl.onStoreUpdate()
  })

  test('$-null render paths skip mount, bind and the RAF backdrop focus', async () => {
    const spy = jest.spyOn(langEl, '$').mockReturnValue(null)
    langEl._flags = null
    langEl.open = true
    await new Promise((r) => setTimeout(r, 60))
    spy.mockRestore()
  })

  test('bound interactions: backdrop clicks, keys, follower glide, resize, leave', async () => {
    langEl.open = true
    const follower = langEl.shadowRoot.querySelector(`.${LANG_CLASSES.LANG_GLASS_FOLLOWER}`)
    const btn = langEl.shadowRoot.querySelector(`[${DATA_ATTRS.DATA_LANG}]`)
    for (const [k, v] of [
      ['offsetLeft', 10],
      ['offsetTop', 20],
      ['offsetWidth', 100],
      ['offsetHeight', 40],
    ])
      Object.defineProperty(btn, k, { value: v, configurable: true })
    btn.dispatchEvent(new Event(POINTER_EVENTS.POINTEROVER, { bubbles: true }))
    btn.dispatchEvent(new Event(FOCUS_EVENTS.FOCUSIN, { bubbles: true }))
    expect(follower.style.transform).toContain('translate3d')
    const activeBtn = langEl.shadowRoot.querySelector(
      `.${PREF_CLASSES.PREF_OPTION_BTN}.${STATE_CLASSES.ACTIVE}`
    )
    if (activeBtn) {
      for (const [k, v] of [
        ['offsetLeft', 5],
        ['offsetTop', 5],
        ['offsetWidth', 80],
        ['offsetHeight', 30],
      ])
        Object.defineProperty(activeBtn, k, { value: v, configurable: true })
    }
    await new Promise((r) => setTimeout(r, 60))
    btn.dispatchEvent(new Event(POINTER_EVENTS.POINTEROUT, { bubbles: true }))
    activeBtn?.classList.remove(STATE_CLASSES.ACTIVE)
    btn.dispatchEvent(new Event(POINTER_EVENTS.POINTEROUT, { bubbles: true }))
    expect(follower.style.opacity).toBe('0')
    // Pointer travelling between grid children is not a leave — the
    // relatedTarget stays inside the grid so the handler returns early.
    const grid = btn.closest(`.${PREF_CLASSES.PREF_OPTIONS}`)

    btn.dispatchEvent(
      new MouseEvent(POINTER_EVENTS.POINTEROUT, { bubbles: true, relatedTarget: grid })
    )
    // A pointerout whose target sits outside the grid never counts as a
    // leave either — same early return, different arm of the check.
    const outside = langEl.shadowRoot.querySelector(`.${LANG_CLASSES.LANG_DIALOG}`)

    outside?.dispatchEvent(new Event(POINTER_EVENTS.POINTEROUT, { bubbles: true }))
    // Pointer leaving while the follower node is absent hits the
    // !follower guard — removing the node forces the miss.
    const gone = follower

    gone.remove()
    btn.dispatchEvent(new Event(POINTER_EVENTS.POINTEROUT, { bubbles: true }))
    window.dispatchEvent(new Event(WINDOW_EVENTS.RESIZE))
    // Follower restored but no :hover/.active button — the `&&` right arm
    // resolves falsy and the resize handler skips the move.
    langEl.shadowRoot.appendChild(gone)
    window.dispatchEvent(new Event(WINDOW_EVENTS.RESIZE))
    activeBtn?.classList.add(STATE_CLASSES.ACTIVE)
    window.dispatchEvent(new Event(WINDOW_EVENTS.RESIZE))
    window.dispatchEvent(new KeyboardEvent(KEYBOARD_EVENTS.KEYDOWN, { key: 'a' }))
    window.dispatchEvent(new KeyboardEvent(KEYBOARD_EVENTS.KEYDOWN, { key: KEYS.ESCAPE }))
    langEl.open = true
    const bd2 = langEl.shadowRoot.querySelector(`.${PREF_CLASSES.PREF_BACKDROP}`)
    const child = bd2.querySelector(`.${LANG_CLASSES.LANG_DIALOG}`)
    child.dispatchEvent(new Event(MOUSE_EVENTS.CLICK, { bubbles: true }))
    bd2.dispatchEvent(new Event(MOUSE_EVENTS.CLICK))
    await new Promise((r) => setTimeout(r, 50))
    expect(langEl.isOpen).toBe(false)
  })

  test('follower glide skips on hoverless devices; missing matchMedia still glides', async () => {
    langEl.open = true
    await new Promise((r) => setTimeout(r, 60))
    const follower = langEl.shadowRoot.querySelector(`.${LANG_CLASSES.LANG_GLASS_FOLLOWER}`)
    const btn = langEl.shadowRoot.querySelector(`[${DATA_ATTRS.DATA_LANG}]`)
    const origMM = window.matchMedia

    // (hover: none) → a tap's synthesized pointerover must not float the
    // follower off the active tile.
    window.matchMedia = () => ({ matches: true })
    follower.style.transform = ''
    btn.dispatchEvent(new Event(POINTER_EVENTS.POINTEROVER, { bubbles: true }))
    expect(follower.style.transform).toBe('')

    // No matchMedia at all → hover-capable fallback → glide proceeds.
    window.matchMedia = undefined
    btn.dispatchEvent(new Event(POINTER_EVENTS.POINTEROVER, { bubbles: true }))
    expect(follower.style.transform).toContain('translate3d')

    window.matchMedia = origMM
  })

  test('selectLang applies locale and _applyLang maps each known route', () => {
    langEl.open = true
    const current = store.getters.getLang()
    langEl.selectLang(current)
    langEl.open = true
    const push = jest.spyOn(router, 'push').mockImplementation(() => {})
    for (const name of [
      ROUTE_NAMES.HOME,
      ROUTE_NAMES.ABOUT,
      ROUTE_NAMES.CONTACT,
      ROUTE_NAMES.PRIVACY,
      ROUTE_NAMES.GDPR,
      ROUTE_NAMES.TERMS,
      ROUTE_NAMES.LICENSE,
      ROUTE_NAMES.EARTH_PLAYGROUND,
    ]) {
      router.currentRoute = { name }
      langEl._applyLang(LOCALES.PT)
      expect(push).toHaveBeenLastCalledWith(
        expect.stringContaining(`${ROUTE_PATHS.ROOT}${LOCALES.PT}`)
      )
    }
    store.commit(LANG_MUTATIONS.SET_SLUGS_LANG, { earthPlayground: ATTR_VALUES.EMPTY })
    router.currentRoute = { name: ROUTE_NAMES.EARTH_PLAYGROUND }
    langEl._applyLang(LOCALES.PT)
    expect(push).toHaveBeenLastCalledWith(
      `${ROUTE_PATHS.ROOT}${LOCALES.PT}${ROUTE_PATHS.EARTH_PLAYGROUND}`
    )
    store.commit(LANG_MUTATIONS.SET_SLUGS_LANG, null)
    router.currentRoute = { name: ROUTE_NAMES.PROJECT }
    window.history.pushState(
      {},
      ATTR_VALUES.EMPTY,
      `${ROUTE_PATHS.ROOT}${LOCALES.PT}${ROUTE_PATHS.PORTFOLIO}${TEST_PROJECTS.CICB}`
    )
    langEl._applyLang(LOCALES.EN)
    expect(push).toHaveBeenLastCalledWith(`${ROUTE_PATHS.PORTFOLIO}${TEST_PROJECTS.CICB}`)
    const loc = window.location
    const prevPathname = loc.pathname
    Object.defineProperty(loc, 'pathname', { value: TEST_PROJECTS.CICB, configurable: true })
    langEl._applyLang(LOCALES.EN)
    expect(push).toHaveBeenLastCalledWith(`${ROUTE_PATHS.ROOT}${TEST_PROJECTS.CICB}`)
    Object.defineProperty(loc, 'pathname', { value: prevPathname, configurable: true })
    push.mockRestore()
    langEl.open = true
    const btn = langEl.shadowRoot.querySelector(`[${DATA_ATTRS.DATA_LANG}]`)
    btn.dispatchEvent(new Event(MOUSE_EVENTS.CLICK, { bubbles: true }))
  })

  test('already-open sync without the open attr, and unmounted flag sync hits the ?? fallback', () => {
    langEl.open = true
    langEl.removeAttribute(COMMON_ATTRS.OPEN)
    langEl.onStoreUpdate()
    const spy = jest.spyOn(langEl, '_mountWebGLControls').mockImplementation(() => {})
    langEl._flags = null
    langEl._wasOpen = false
    langEl.removeAttribute(COMMON_ATTRS.OPEN)
    langEl.onStoreUpdate()
    spy.mockRestore()
    langEl._flags = {}
  })

  test('the residual-input guard runs its open/armed accessors on host clicks', () => {
    langEl.open = true

    // A pointer-origin click reaching the host inside the arm window is
    // residual gesture noise — the capture guard reads isOpen/_openedAt.
    langEl.dispatchEvent(new MouseEvent(MOUSE_EVENTS.CLICK, { bubbles: true, detail: 1 }))

    expect(langEl.isOpen).toBe(true)
  })

  test('selectLang ignores stale invocations while the leave animation runs', () => {
    langEl.open = true
    langEl._closing = true

    const close = jest.spyOn(langEl, 'close')

    langEl.selectLang(LOCALES.PT)

    expect(close).not.toHaveBeenCalled()

    langEl._closing = false
    close.mockRestore()
  })

  test('close() early-returns on a closed dialog — the !isOpen arm', () => {
    const done = jest.fn()

    langEl.close(done)

    // The guard fires before _closing arms or genieLeave schedules —
    // a closed dialog has nothing to collapse.
    expect(langEl._closing).toBe(false)
    expect(done).not.toHaveBeenCalled()
  })

  test('the ✕ click closes instantly only when no WebGL widget owns it', () => {
    // $ → null keeps _mountWebGLControls from binding a real widget to
    // the button; the stub then stands in for the mounted one so the
    // JSX guard's truthy arm is the only click path under test.
    const $spy = jest.spyOn(langEl, '$').mockReturnValue(null)

    langEl.open = true

    $spy.mockRestore()
    langEl._closeBtn = { canvas: document.createElement(HTML_TAGS.CANVAS), destroy: jest.fn() }

    const close = jest.spyOn(langEl, 'close')

    langEl.shadowRoot.querySelector(_S.PREF_CLOSE_BTN).click()

    // The widget's pour-fire releases the action once the liquid fill
    // reads — an instant close here would hide the pour entirely.
    expect(close).not.toHaveBeenCalled()
    expect(langEl.isOpen).toBe(true)

    // No widget mounted → the JSX handler closes directly.
    langEl._closeBtn = null
    langEl.shadowRoot.querySelector(_S.PREF_CLOSE_BTN).click()

    expect(close).toHaveBeenCalledTimes(1)

    close.mockRestore()
  })

  test('grid ResizeObserver resyncs follower on resize and drains on close/destroy', () => {
    let gridCb = null
    const observe = jest.fn()
    const disconnect = jest.fn()
    const realRO = globalThis.ResizeObserver
    const realRaf = globalThis.requestAnimationFrame
    const realCancel = globalThis.cancelAnimationFrame

    // 1. Missing ResizeObserver arm returns cleanly.
    globalThis.ResizeObserver = undefined
    langEl.open = true
    expect(langEl._gridRO).toBeNull()

    // 2. Active ResizeObserver schedules coalesced rAF and handles target/follower arms.
    globalThis.ResizeObserver = jest.fn((cb) => ({
      observe: (target) => {
        observe(target)
        if (target?.classList?.contains(PREF_CLASSES.PREF_OPTIONS)) gridCb = cb
      },
      disconnect,
    }))

    const rafQueue = []
    globalThis.requestAnimationFrame = jest.fn((cb) => {
      rafQueue.push(cb)

      return rafQueue.length
    })
    globalThis.cancelAnimationFrame = jest.fn()

    langEl.open = false
    langEl._gridEl = null
    langEl.open = true
    langEl._updateDom() // second open pass hits grid === host._gridEl early return
    expect(observe).toHaveBeenCalled()
    expect(gridCb).toBeTruthy()

    const follower = langEl.shadowRoot.querySelector(`.${LANG_CLASSES.LANG_GLASS_FOLLOWER}`)
    const activeBtn = langEl.shadowRoot.querySelector(
      `.${PREF_CLASSES.PREF_OPTION_BTN}.${STATE_CLASSES.ACTIVE}`
    )

    // Drain initial bindEvents rAFs so only observer rAFs remain.
    rafQueue.length = 0

    // Coalesced RO triggers (second while _gridRaf is non-zero returns early).
    gridCb()
    gridCb()
    expect(rafQueue.length).toBe(1)

    // Run observer rAF with zero offsetWidth (skips moveFollower), then non-zero offsetWidth.
    Object.defineProperty(activeBtn, 'offsetWidth', { value: 0, configurable: true })
    rafQueue.shift()()

    Object.defineProperty(activeBtn, 'offsetWidth', { value: 98, configurable: true })
    gridCb()
    rafQueue.shift()()
    expect(follower.style.opacity).toBe('1')

    // Missing follower branch inside rAF callback.
    follower.remove()
    gridCb()
    rafQueue.shift()()

    // Close with pending _gridRaf hits cancelAnimationFrame branch in syncOpenState.
    gridCb()
    langEl.open = false
    langEl._syncOpenState()
    expect(globalThis.cancelAnimationFrame).toHaveBeenCalled()
    expect(disconnect).toHaveBeenCalled()

    // onDestroy with live _gridRO and pending _gridRaf drains both cleanly.
    langEl._gridRO = { disconnect }
    langEl._gridRaf = 77
    langEl.onDestroy()
    expect(globalThis.cancelAnimationFrame).toHaveBeenCalledWith(77)
    expect(langEl._gridRaf).toBe(0)

    globalThis.ResizeObserver = realRO
    globalThis.requestAnimationFrame = realRaf
    globalThis.cancelAnimationFrame = realCancel
  })

  test('staggered WebGL mount batches flags across frames and cancels on close', () => {
    const realRaf = globalThis.requestAnimationFrame
    const realCancel = globalThis.cancelAnimationFrame
    const queue = []

    globalThis.requestAnimationFrame = jest.fn((cb) => {
      queue.push(cb)

      return queue.length
    })
    globalThis.cancelAnimationFrame = jest.fn()

    try {
      langEl.open = true
      langEl._destroyWebGLControls()
      queue.length = 0
      globalThis.cancelAnimationFrame.mockClear()

      langEl._mountWebGLControls(true)
      expect(langEl._mountRaf).not.toBe(0)

      // Re-arming cancels the earlier pending frame.
      langEl._mountWebGLControls(true)
      expect(globalThis.cancelAnimationFrame).toHaveBeenCalled()

      let guard = 0
      while (queue.length && guard++ < 20) queue.shift()()

      expect(langEl._mountRaf).toBe(0)
      expect(langEl._closeBtn).not.toBeNull()
      expect(Object.keys(langEl._flags).length).toBeGreaterThanOrEqual(4)

      // Direct default-arg call (staggered = false) & close action callback.
      mountWebGLControls(langEl)
      langEl._closeBtn.onClickAction?.()
      langEl.open = true

      // Closing mid-queue makes the queued step early-return cleanly.
      langEl._destroyWebGLControls()
      queue.length = 0
      langEl._mountWebGLControls(true)
      langEl._isOpen = false
      const prevGetter = store.getters.getLangDialogOpen
      store.getters.getLangDialogOpen = () => false

      queue.shift()()
      expect(langEl._closeBtn).toBeNull()
      store.getters.getLangDialogOpen = prevGetter
    } finally {
      globalThis.requestAnimationFrame = realRaf
      globalThis.cancelAnimationFrame = realCancel
    }
  })

  test('customElements re-evaluation skips re-registration', async () => {
    expect(customElements.get(COMPONENT_TAGS.LANG_DIALOG)).toBeTruthy()
    jest.resetModules()
    await import('@website/components/dialogs/LangDialog.js')
  })
})
