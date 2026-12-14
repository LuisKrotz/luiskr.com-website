/**
 * @file media/media-render.tsx
 * @description JSX for MediaFigure — layered placeholder/thumb/high-res crossfade stack (or the muted looping video path) plus the expand affordance buttons.
 */

import { COMMON_ATTRS } from '@core/tokens/attrs/common.js'
import { ARIA_ATTRS } from '@core/tokens/attrs/aria.js'
import { FORM_ATTRS } from '@core/tokens/attrs/form.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { EXPAND_MODAL_CLASSES } from '@core/tokens/classes/modal.js'
import { MEDIA_CLASSES } from '@core/tokens/classes/media.js'
import { INTERNAL_CLASSES } from '@core/tokens/classes/project.js'
import { h, Fragment } from '@core/jsx.js'
import { ASSET_PATHS } from '@core/tokens/routes/paths.js'
import { DOM_STRINGS } from '@core/tokens/strings/dom.js'
import { CHAR_STRINGS } from '@core/tokens/strings/chars.js'
import { STATE_STRINGS } from '@core/tokens/strings/state.js'
import { LANG_STRINGS } from '@core/tokens/strings/langs.js'
import { VENDOR_STRINGS } from '@core/tokens/strings/vendor.js'
import { componentText } from '@core/locale/ui-text.js'
import store from '@core/store.js'
import {
  carouselThumbNeedsEager,
  prefersScaledVideo,
  videoAutoplayAllowed,
} from '@core/utils/media/policy.js'
import type { MediaFigure } from '../MediaFigure.js'
import { handleThumbError } from './load.js'
import { MEDIA_COMPONENT_KEYS } from '@core/tokens/data/component-keys.js'
import { INTERNAL_MOSAIC } from '@core/tokens/layout/masonry.js'

/**
 * Renders media figure.
 * @param c — the component
 */
export function renderMediaFigure(c: MediaFigure) {
  const mediaW = c.displayWidth

  const mediaH = c.displayHeight

  const action = store.getters.getClickOrTap()

  const compLang =
    (store.getters.getlang().components as Record<string, Record<string, string>> | undefined)
      ?.media || {}

  const toOpen = compLang.toOpen || (componentText(MEDIA_COMPONENT_KEYS.MEDIA_TO_OPEN) as string)

  const isHeroItem = c.classes.includes(INTERNAL_CLASSES.INTERNAL_MAIN_ITEM)

  // Full-page captures past TALL_ITEM_H flag the figure so the carousel
  // letterbox rule flips to a top-anchored cover crop — a strip box can
  // never show such a file legibly at natural aspect (it's a sliver).
  const figureClasses = [
    c.canExpand ? INTERNAL_CLASSES.INTERNAL_EXPAND : ATTR_VALUES.EMPTY,
    c.naturalHeight > INTERNAL_MOSAIC.TALL_ITEM_H
      ? MEDIA_CLASSES.MEDIA_FIGURE_TALL
      : ATTR_VALUES.EMPTY,
  ]
    .filter(Boolean)
    .join(CHAR_STRINGS.SPACE_CHAR)

  // A 'low' connection budget (saveData/≤2g) downgrades autoplay videos
  // to poster-only: preload stays 'none' and the autoplay attribute is
  // withheld so the browser can never start the stream — the IO/play
  // path enforces the same policy at the other end.
  const autoplayAllowed = videoAutoplayAllowed()

  const shouldPreloadVideo = (c.autoPlay || isHeroItem) && autoplayAllowed

  // Tier selection — the browser walks <source> top-down and commits to
  // the first one that resolves, so on a box the scaled (-2x) tier
  // already over-resolves, the scaled pair must lead: otherwise a phone
  // always pulls the 4K/1080p stream and the scaled transcodes never
  // fire. The same check picks the matching half-size poster.
  // The clientWidth read is a layout query — re-deriving it on every
  // render forces a reflow per publish wave, and the poster tier never
  // legitimately flips mid-session, so the first computed answer is
  // memoized on the figure.
  if (c.isVideo && c._scaledVideo === undefined) {
    c._scaledVideo = prefersScaledVideo(c.mediaWidth, c.clientWidth)
  }

  const scaledVideo = c.isVideo && c._scaledVideo === true

  const posterSrc = c.isVideo ? c.poster[scaledVideo ? 1 : 0] || c.poster[0] : ATTR_VALUES.EMPTY

  // Hero + carousel videos get their poster in the initial markup — a
  // poster is a ~15KB jpg the browser only fetches for laid-out videos,
  // while the deferred attach path left carousel frames blank until
  // IO + scroll-stop + idle all passed (the "no thumb while loading"
  // bug). Long media lists keep the deferred path; the heavy half of
  // the pipeline — the video SOURCE — stays deferred everywhere.
  // The carousel marks the slide WRAPPER (.internal-extra-item) rather
  // than the figure's own classes, so the parent check catches it —
  // without it every carousel video falls into the deferred path that
  // resets poster="" on each track rebuild.
  const inExtraItem =
    c.classes.includes(INTERNAL_CLASSES.INTERNAL_EXTRA_ITEM) ||
    Boolean(c.parentElement?.classList.contains(INTERNAL_CLASSES.INTERNAL_EXTRA_ITEM))

  const eagerCarouselThumb = inExtraItem && carouselThumbNeedsEager()

  const initialPoster = isHeroItem || eagerCarouselThumb ? posterSrc : ATTR_VALUES.EMPTY

  // Below the hero, every non-WebKit thumb mounts as a dimension-correct
  // transparent SVG plus data-src. Native lazy loading still schedules
  // horizontally/vertically near media inside the browser's generous
  // slow-network margin, which turned project pages into a multi-MB
  // initial image wave; the figure's own IntersectionObserver promotes
  // data-src only when the box is actually near the viewport. WebKit's
  // transformed-strip bug keeps the eager real-src workaround.
  const deferThumb = !isHeroItem && !eagerCarouselThumb

  // The eager carousel workaround is scoped to WebKit/iOS form factors;
  // everywhere else the IO/data-src gate correctly bounds the strip's
  // initial thumb wave instead of decoding every slide at mount.
  const thumbLoading =
    isHeroItem || eagerCarouselThumb ? MEDIA_ATTRS.LOADING_EAGER : MEDIA_ATTRS.LOADING_LAZY

  return (
    <figure
      className={figureClasses}
      title={c.label}
      // The media's RAW file dims, published as custom props so the SCSS
      // sizing chain can clamp every box (placeholder, slide, cover) at
      // natural dimensions — the painted file may never render larger
      // than its source, no matter how tall the strip or wide the
      // container is. naturalWidth/naturalHeight (not mediaW/mediaH):
      // carousel items carry a ladder-downscaled `size` as their
      // display contract, and every consumer of these vars means "the
      // file's own pixels" — the ≤1024 half-natural cap/floor
      // (calc(var(--mf-natural-w) / 2)) would otherwise halve the
      // already-scaled contract a second time and floor tall slides at
      // ~180px hairlines instead of the 280px card.
      style={{
        '--mf-natural-w': `${c.naturalWidth}${COMMON_ATTRS.PX}`,
        '--mf-natural-h': `${c.naturalHeight}${COMMON_ATTRS.PX}`,
      }}
    >
      <img
        decoding={MEDIA_ATTRS.DECODING_ASYNC}
        className={MEDIA_CLASSES.RENDER_PLACEHOLDER}
        src={c.placeholder(mediaW, mediaH)}
        width={mediaW}
        height={mediaH}
        // aria-hidden duplicate of the media layers below — the label
        // alt is for audit crawlers that flag empty alt="" as missing;
        // screen readers never reach the attribute.
        alt={c.label}
        aria-hidden={ATTR_VALUES.TRUE}
      />

      {!c.isVideo ? (
        <Fragment>
          {/* iOS/iPadOS carousel thumbs go eager: WebKit — worst under
              Low Power Mode — can leave lazy <img>s inside the transformed
              strip deferred forever, leaving the whole carousel blank.
              Other engines keep the thumb deferred behind the figure's
              viewport observer so an offscreen strip never decodes its
              whole catalogue during the critical boot window; long media
              lists use the same gate. */}
          <img
            decoding={MEDIA_ATTRS.DECODING_ASYNC}
            loading={thumbLoading}
            fetchpriority={
              isHeroItem ? MEDIA_ATTRS.FETCH_PRIORITY_HIGH : MEDIA_ATTRS.FETCH_PRIORITY_LOW
            }
            className={`${MEDIA_CLASSES.RENDER_MEDIA} ${MEDIA_CLASSES.RENDER_MEDIA_THUMB} ${c.classes}`}
            width={mediaW}
            height={mediaH}
            alt={c.label}
            src={deferThumb ? c.placeholder(mediaW, mediaH) : c.thumbSrc}
            {...{ [DATA_ATTRS.DATA_SRC]: deferThumb ? c.thumbSrc || undefined : undefined }}
            onError={(event: Event) => handleThumbError(c, event)}
            // Extended description — the localized `_longdesc.txt`
            // sibling co-located with the image on the CDN (empty when
            // the manifest proves no file was generated).
            longdesc={c.longdescUrl || undefined}
          />

          <img
            decoding={MEDIA_ATTRS.DECODING_ASYNC}
            className={`${MEDIA_CLASSES.RENDER_MEDIA} ${MEDIA_CLASSES.RENDER_MEDIA_HIGH} ${c.classes} ${c.isLoaded ? MEDIA_CLASSES.RENDER_MEDIA_LOADED : ATTR_VALUES.EMPTY}`}
            width={mediaW}
            height={mediaH}
            alt={c.label}
            src={c.highResSrc || undefined}
            longdesc={c.longdescUrl || undefined}
          />
        </Fragment>
      ) : (
        <Fragment>
          {/* Videos get the same blurred-fill under-layer as images —
              sourced from the poster frame (manifest-gated upstream):
              any letterbox band around a scale-down video paints the
              media's own palette wash instead of the flat figure bg.
              Withheld entirely when the manifest proves no poster
              variant exists, so no doomed request ever goes out. */}
          {posterSrc !== ATTR_VALUES.EMPTY && (
            <img
              decoding={MEDIA_ATTRS.DECODING_ASYNC}
              loading={thumbLoading}
              fetchpriority={
                isHeroItem ? MEDIA_ATTRS.FETCH_PRIORITY_HIGH : MEDIA_ATTRS.FETCH_PRIORITY_LOW
              }
              className={`${MEDIA_CLASSES.RENDER_MEDIA} ${MEDIA_CLASSES.RENDER_MEDIA_THUMB} ${c.classes}`}
              width={mediaW}
              height={mediaH}
              alt={c.label}
              src={deferThumb ? c.placeholder(mediaW, mediaH) : posterSrc}
              {...{ [DATA_ATTRS.DATA_SRC]: deferThumb ? posterSrc : undefined }}
            />
          )}

          <video
            className={`${MEDIA_CLASSES.RENDER_MEDIA} ${c.classes}`}
            crossOrigin={VENDOR_STRINGS.ANONYMOUS}
            poster={initialPoster || ATTR_VALUES.EMPTY}
            width={mediaW}
            height={mediaH}
            preload={shouldPreloadVideo ? MEDIA_ATTRS.METADATA : ATTR_VALUES.NONE}
            playsInline
            loop
            muted
            controlsList={MEDIA_ATTRS.NO_DOWNLOAD}
            disablePictureInPicture
            autoPlay={c.autoPlay && autoplayAllowed}
            controls={store.getters.getReducedMotion()}
            // Ambient loops ship without native controls, so the element
            // itself is the control: tabbable + named, Space/Enter toggles
            // playback in mount.ts (media_keyboard_controllable). <video>
            // allows only the application widget role (button is rejected
            // by aria-allowed-role); playback state folds into the
            // aria-label since aria-pressed is button-only and the a11y
            // checker's ARIA table predates aria-description.
            role={ARIA_ATTRS.ROLE_APPLICATION}
            tabIndex={ATTR_VALUES.TABINDEX_ZERO}
            aria-label={
              c.label ? `${c.label} ${CHAR_STRINGS.EM_DASH} ${STATE_STRINGS.PAUSED}` : undefined
            }
            title={c.label || undefined}
          >
            {/* Muted ambient loops have no meaningful audio — the track
                exists so the caption contract is explicit (empty vtt),
                not an unverifiable absence. `default` yields to a real
                descriptions track when one exists (only one track may
                carry it). */}
            <track
              kind={MEDIA_ATTRS.CAPTIONS}
              src={isHeroItem ? ASSET_PATHS.EMPTY_CAPTIONS : undefined}
              {...{
                [DATA_ATTRS.DATA_SRC]: isHeroItem ? undefined : ASSET_PATHS.EMPTY_CAPTIONS,
              }}
              srcLang={LANG_STRINGS.EN}
              label={DOM_STRINGS.NO_AUDIO_LABEL}
              default={!c.descriptionTracks.some((t) => t.isDefault)}
            />

            {/* Description tracks — one manifest-gated <track> per
                locale (`<stem>.vtt` + `<stem>.<locale>.vtt` siblings of
                the mp4, generated by shared/scripts/media/a11y). The
                default follows the current UI locale so a screen-reader
                visitor hears frame/shot descriptions + on-screen text in
                the language they browse in. Offscreen tracks stay in
                data-src: measured Chromium behavior fetches every mounted
                track file, even unselected ones, before the lazy video
                source exists. */}
            {c.descriptionTracks.map((t) => (
              <track
                kind={MEDIA_ATTRS.DESCRIPTIONS}
                src={isHeroItem ? t.src : undefined}
                {...{ [DATA_ATTRS.DATA_SRC]: isHeroItem ? undefined : t.src }}
                srcLang={t.srclang}
                label={t.label}
                default={t.isDefault}
              />
            ))}

            {/* <source> children are deliberately absent — emitting them
                eagerly would let autoPlay+metadata start the stream
                before the IntersectionObserver gate, downloading
                megabytes of video the viewer may never scroll to. The
                sources attach lazily through _ensureVideoSource (IO ≥15%
                intersect, hover, or keyboard play), which walks the same
                scaled-first ordering. */}
          </video>
        </Fragment>
      )}

      {c.canExpand && (
        <Fragment>
          <button
            className={EXPAND_MODAL_CLASSES.EXPAND_MODAL_OPEN_1}
            data-no-snippet
            type={FORM_ATTRS.BUTTON}
          >
            {action} {toOpen}
          </button>

          <button
            className={EXPAND_MODAL_CLASSES.EXPAND_MODAL_OPEN_2}
            aria-label={`${action} ${toOpen}`}
            aria-hidden={ATTR_VALUES.TRUE}
            tabIndex={-1}
            data-no-snippet
            type={FORM_ATTRS.BUTTON}
          />
        </Fragment>
      )}
    </figure>
  )
}
