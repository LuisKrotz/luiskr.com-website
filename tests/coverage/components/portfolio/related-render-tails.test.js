/**
 * @file related-render-tails.test.js
 * @description Coverage tails for components/portfolio/related/render.tsx —
 * the `!isPlainClick` early returns on the related-card anchors:
 * modified clicks must keep native <a href> semantics (no
 * preventDefault, no router push).
 */
import { describe, test, expect, jest } from '@jest/globals'
import { renderRelated } from '@website/components/portfolio/related/render.js'
import { promoteRelatedCardMedia } from '@website/components/portfolio/related/media.js'
import router from '@core/router/router.js'
import { RELATED_CLASSES } from '@core/tokens/classes/related.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { HTML_TAGS } from '@core/tokens/elements/html.js'
import { MOUSE_EVENTS } from '@core/tokens/events/dom.js'
import { TEST_PROJECTS, TEST_TEXT, TEST_URLS } from '@tests/fixtures/test-constants.js'

/** Ctrl+click event — delegated link handlers bail out on modifier clicks. */
const ctrlClick = () =>
  new MouseEvent(MOUSE_EVENTS.CLICK, { bubbles: true, cancelable: true, ctrlKey: true })

describe('related render non-plain click tails', () => {
  test('card anchors keep native semantics on modified clicks', () => {
    const host = {
      projectsList: [
        {
          fullPath: `/portfolio/${TEST_PROJECTS.SLUG_MINIMELISSA}`,
          imageSrc: TEST_URLS.IMG,
          page: TEST_TEXT.HEADING,
          description: TEST_TEXT.SECOND,
          link: TEST_PROJECTS.SLUG_MINIMELISSA,
        },
      ],
      translations: {
        title: TEST_TEXT.HEADING,
      },
    }

    const tree = renderRelated(host)
    const pushSpy = jest.spyOn(router, 'push')

    const card = tree.querySelector(`.${RELATED_CLASSES.RELATED_LIST_ITEM}`)

    expect(card).toBeTruthy()

    const ev = ctrlClick()

    card.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(false)

    expect(pushSpy).not.toHaveBeenCalled()

    pushSpy.mockRestore()
  })

  test('folded conveyor rows carry deferred cover URLs until promoted', () => {
    const project = (n) => ({
      fullPath: `/portfolio/${TEST_PROJECTS.SLUG_MINIMELISSA}-${n}`,
      imageSrc: TEST_URLS.IMG,
      page: `${TEST_TEXT.HEADING} ${n}`,
      description: TEST_TEXT.SECOND,
      link: `${TEST_PROJECTS.SLUG_MINIMELISSA}-${n}`,
    })
    const host = {
      projectsList: [project(1), project(2), project(3), project(4)],
      translations: { title: TEST_TEXT.HEADING },
    }

    const tree = renderRelated(host)
    const rows = tree.querySelectorAll(`.${RELATED_CLASSES.RELATED_LIST_ITEM}`)
    const closed = rows[3]
    const thumb = closed.querySelector(`.${RELATED_CLASSES.RELATED_LIST_IMG_THUMB}`)

    expect(closed.classList.contains(RELATED_CLASSES.RELATED_LIST_ITEM_CLOSED)).toBe(true)
    expect(thumb.getAttribute(MEDIA_ATTRS.SRC)).toMatch(/^data:image\/svg\+xml/)
    const deferred = thumb.getAttribute(DATA_ATTRS.DATA_SRC)

    expect(deferred).toBeTruthy()

    promoteRelatedCardMedia(closed)

    expect(thumb.getAttribute(MEDIA_ATTRS.SRC)).toBe(deferred)
    expect(thumb.hasAttribute(DATA_ATTRS.DATA_SRC)).toBe(false)
  })

  test('promotion tolerates empty deferred URLs without dropping the attributes early', () => {
    const row = document.createElement(HTML_TAGS.ARTICLE)
    const img = document.createElement(HTML_TAGS.IMG)
    const source = document.createElement(HTML_TAGS.SOURCE)

    img.setAttribute(DATA_ATTRS.DATA_SRC, ATTR_VALUES.EMPTY)
    source.setAttribute(DATA_ATTRS.DATA_SRCSET, ATTR_VALUES.EMPTY)
    row.append(img, source)

    promoteRelatedCardMedia(row)

    expect(img.getAttribute(MEDIA_ATTRS.SRC)).toBe(ATTR_VALUES.EMPTY)
    expect(img.hasAttribute(DATA_ATTRS.DATA_SRC)).toBe(false)
    expect(source.getAttribute(MEDIA_ATTRS.SRCSET)).toBe(ATTR_VALUES.EMPTY)
    expect(source.hasAttribute(DATA_ATTRS.DATA_SRCSET)).toBe(false)
  })
})
