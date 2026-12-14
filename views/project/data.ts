/**
 * @file project/data.ts
 * @description Data plumbing for <view-project>: slug resolution from the
 * route or URL, robots-meta toggling for draft/hidden projects, and the
 * SWR fetch that renders the project node, sets the document title and
 * publishes the JSON-LD article graph.
 */

import { BASE_TITLE } from '@core/tokens/routes.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { CHAR_STRINGS } from '@core/tokens/strings/chars.js'
import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import { LOCALES } from '@core/tokens/locales.js'
import { PROJECT_ALIASES } from '@core/tokens/routes/aliases.js'
import { QUERY_STRINGS } from '@core/tokens/strings/queries.js'
import { SCHEMA_STRINGS } from '@core/tokens/strings/schema.js'
import {
  generateProjectSchema,
  resolveProjectMedia,
  updateJsonLd,
  setRobotsMeta,
} from '@core/utils/index.js'
import { mediaTitleFor, toMetaDescription } from '@core/utils/string.js'
import { setMetaContent, setMetaDescription } from '@core/router/navigate.js'
import store from '@core/store.js'
import router from '@core/router/router.js'
import { fetchFirebaseDb } from '@core/utils/data/db.js'
import type { DbSnapshot } from '@core/utils/data/db.js'
import { wasmSmoothScroll } from '@core/utils/wasm/wasm-scroll.js'
import type { RouteDescriptor } from '@core/router/router.js'
import type { ViewProject } from '@website/views/project/Project.js'
import type { ProjectTranslations } from './types.js'
import { SCROLL_TIMINGS } from '@core/tokens/media/dimensions.js'
import { devError } from '@core/devlog.js'

/** Writes the project or media watch-page title and mirrors it into the social/DC head tags. */
function writeProjectTitle(projectName: string, mediaLabel?: string): void {
  const projectTitle = toMetaDescription(projectName, 80)

  document.title = mediaLabel
    ? mediaTitleFor(projectTitle, mediaLabel, BASE_TITLE)
    : `${BASE_TITLE} ${CHAR_STRINGS.PIPE_SEP} ${projectName}`

  setMetaContent(QUERY_STRINGS.META_OG_TITLE, document.title)

  setMetaContent(QUERY_STRINGS.META_TW_TITLE, document.title)

  setMetaContent(QUERY_STRINGS.META_DC_TITLE, document.title)
}

/** Toggles the noindex meta for draft/hidden projects — delegates to the
 * shared head authority in core/utils/schema so every surface agrees. */
export function updateRobotsMeta(noindex: boolean): void {
  setRobotsMeta(noindex)
}

/**
 * Recursively flattens paragraph strings inside a project's nested
 * `sections` payload (paragraphs and expandable media items are interleaved
 * two levels deep — media objects are skipped, only text qualifies). The
 * meta compactor applies the SERP budget after aggregation, so short lead
 * paragraphs no longer produce thin descriptions.
 */
const firstParagraph = (node: unknown): string => {
  const collect = (value: unknown): string[] => {
    if (typeof value === TYPE_STRINGS.STRING) return [value as string]

    if (Array.isArray(value)) return value.flatMap((item) => collect(item))

    return []
  }

  return collect(node).join(CHAR_STRINGS.SPACE_CHAR)
}

/** Derives the project key from the route params, falling back to the URL. */
export function resolveProjectSlug(_view: ViewProject): string {
  const route = router.currentRoute

  const slug = route?.params?.projectSlug || route?.params?.rawSlug || ATTR_VALUES.EMPTY

  if (slug) return slug

  if (typeof window === TYPE_STRINGS.UNDEFINED) return ATTR_VALUES.EMPTY

  const match = window.location.pathname.match(/\/portfolio\/([^/?#]+)/)

  return match?.[1] || ATTR_VALUES.EMPTY
}

/** Initializes the resolved project record for the current route. */
export function initProject(view: ViewProject): void {
  view.projectSlug = resolveProjectSlug(view)

  view.loadData()
}

/** Fetches the project node for the route's slug via SWR (optionally deferred). */
export function loadData(view: ViewProject, wait: number | false = false): void {
  let projectKey = view.projectSlug || resolveProjectSlug(view)

  if (!projectKey) return

  const lang = store.getters.getlang()

  const currentLocale = lang.locale || LOCALES.EN

  view._lastLocale = currentLocale

  // Normalize legacy slugs using the shared aliases map from constants.js
  projectKey = (PROJECT_ALIASES as Record<string, string>)[projectKey] || projectKey

  const dbpath = `${lang.database}${currentLocale}${lang.projectPath}${projectKey}`

  const apply = (snap: DbSnapshot) => {
    if (snap?.exists()) {
      const data = snap.val() as ProjectTranslations

      // First body paragraph becomes the base SERP snippet, resolved from
      // the fetched (localized) project node — media watch pages prefix
      // their asset label below so every deep link keeps a distinct one.
      const projectDescription = toMetaDescription(firstParagraph(data.sections))

      view.updateRobotsMeta(data.noindex === true)

      // params.slug is the media deep-link segment — when present the
      // graph recenters on that asset (WebPage + media entity + crumb),
      // matching the static page emitted for the same URL.
      const mediaSlug = router.currentRoute?.params?.slug

      const schemaGraph = generateProjectSchema(data, projectKey, currentLocale, mediaSlug)

      updateJsonLd(schemaGraph)

      // Watch-page og:type — a resolved video deep link upgrades the card
      // type to video.other (the emitted page declares it statically);
      // anything else is the article card for the project.
      const resolvedMedia = mediaSlug ? resolveProjectMedia(data, mediaSlug) : null

      setMetaDescription(
        resolvedMedia?.media.label
          ? toMetaDescription(
              projectDescription
                ? `${resolvedMedia.media.label} — ${projectDescription}`
                : resolvedMedia.media.label
            )
          : projectDescription
      )

      if (data.title) writeProjectTitle(data.title, resolvedMedia?.media.label)

      setMetaContent(
        QUERY_STRINGS.META_OG_TYPE,
        resolvedMedia?.urls.isVideo
          ? SCHEMA_STRINGS.SCHEMA_OG_VIDEO
          : SCHEMA_STRINGS.SCHEMA_OG_ARTICLE
      )

      const reveal = () => {
        view.translations = data

        view._updateDom()

        // Configure the eager carousels in the same task as the data
        // render. Waiting one frame paints their custom-element hosts as
        // zero-height boxes first; when the track/control chrome lands a
        // frame later the whole below-hero column shifts (the residual
        // project-route CLS measured by Lighthouse). bindProjectCarousels
        // still defers every below-fold carousel in idle batches — only
        // the potentially visible eager pair pays the synchronous cost.
        view._bindCarousels()

        requestAnimationFrame(() => {
          view.checkAutoOpenModal()
        })
      }

      if (!wait) {
        reveal()
      } else {
        setTimeout(reveal, wait)
      }
    } else {
      // Missing/unknown project slug — the URL is a soft-404 duplicate of
      // the SPA shell, so it must noindex rather than compete with real
      // routes.
      view.updateRobotsMeta(true)
    }
  }

  fetchFirebaseDb(dbpath, apply).then(apply).catch(devError)
}

/** Router hook — project→project navigations reload data without remounting. */
export function onRouteParamChange(view: ViewProject, to: RouteDescriptor | null): void {
  const nextSlug = to?.params?.projectSlug || ATTR_VALUES.EMPTY

  if (nextSlug !== view.projectSlug) {
    view.projectSlug = nextSlug

    view.translations = null

    view._updateDom()

    wasmSmoothScroll({
      duration: SCROLL_TIMINGS.SCROLL_DURATION_FULL,
      updateHistory: false,
      scrollTo: 0,
    })

    view.loadData(SCROLL_TIMINGS.SCROLL_DURATION_FULL)
  } else {
    view.checkAutoOpenModal()
  }
}
