/**
 * @file portfolio/related/media.ts — deferred media promotion for the
 * related-projects conveyor.
 */

import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'

/**
 * Copies a folded row's deferred cover URLs into their live `src`/`srcset`
 * slots. Closed rows render dimension-correct transparent SVGs instead of
 * real URLs because the browser's lazy-load margin otherwise fetches the
 * whole invisible accordion tail during the project route's first load.
 * @param root Related row whose deferred media should start loading.
 */
export const promoteRelatedCardMedia = (root: Element): void => {
  root.querySelectorAll(`[${DATA_ATTRS.DATA_SRC}]`).forEach((el) => {
    el.setAttribute(MEDIA_ATTRS.SRC, el.getAttribute(DATA_ATTRS.DATA_SRC) || ATTR_VALUES.EMPTY)
    el.removeAttribute(DATA_ATTRS.DATA_SRC)
  })

  root.querySelectorAll(`[${DATA_ATTRS.DATA_SRCSET}]`).forEach((el) => {
    el.setAttribute(
      MEDIA_ATTRS.SRCSET,
      el.getAttribute(DATA_ATTRS.DATA_SRCSET) || ATTR_VALUES.EMPTY
    )
    el.removeAttribute(DATA_ATTRS.DATA_SRCSET)
  })
}
