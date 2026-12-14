/**
 * @file media-load.ts
 * @description Media URL matrix + progressive loading for <media-figure>:
 * CDN variant resolution (poster/mp4 tiers, LQIP thumb vs the ascending
 * quality ladder), the zero-CLS SVG placeholder data-URI, and the
 * detached-preload climb that fades each confirmed quality rung in over
 * the last until the highest available tier is reached.
 */

import { MEDIA_CLASSES } from '@core/tokens/classes/media.js'
import { INTERNAL_CLASSES } from '@core/tokens/classes/project.js'
import { ATTR_VALUES } from '@core/tokens/attrs/values.js'
import { MEDIA_ATTRS } from '@core/tokens/attrs/media.js'
import { DATA_ATTRS } from '@core/tokens/attrs/data.js'
import { ANIMATION_EVENTS, WINDOW_EVENTS } from '@core/tokens/events/dom.js'
import { ANIMATION_DURATIONS } from '@core/tokens/motion/animation.js'
import { GENERIC_DIMENSIONS, IMAGE_DIMENSIONS } from '@core/tokens/media/dimensions.js'
import { MEDIA } from '@core/tokens/media/suffixes.js'
import { CACHE_CONFIG } from '@core/tokens/media/cache.js'
import { HTML_TAGS } from '@core/tokens/elements/html.js'
import { WEBGL_STRINGS } from '@core/tokens/strings/webgl.js'
import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import store from '@core/store.js'
import {
  mediaKeyExists,
  mediaManifestReady,
  mediaRungs,
  webpIfExists,
  type CoverRung,
} from '@core/utils/media/manifest.js'
import { descriptionTracks, longdescUrl } from '@core/utils/media/accessibility.js'
import { encodeMediaUrl } from '@core/utils/media.js'
import { ladderCeiling, smallMediaBox } from '@core/utils/media/policy.js'
import { svgPlaceholder } from '@core/utils/dom.js'
import { onScrollStop } from '@core/utils/motion/scroll-state.js'
import { printJobActive } from '@core/utils/print/print.js'
import { gpuAccel } from '@core/utils/gpu/gpu-accel.js'
import { wasmImageDecoder } from '@core/utils/wasm/wasm-image-decoder.js'
import { upscaleImage2x } from '@core/utils/ml/super-res.js'
import type { MediaFigure } from '../MediaFigure.js'

/**
 * Builds the media's CDN URL matrix on init: [poster, webm, mp4] per tier
 * for videos (full size + VIDEO_SCALE'd fallback — the browser walks the
 * <source> list until one resolves, so webm-first means "use webm when it
 * exists, mp4 otherwise"), or the thumb URL for images.
 */
export function resolveMediaSources(fig: MediaFigure): void {
  fig._thumbFullTried = false
  fig._thumbPlaceholderTried = false

  if (fig.classes) {
    fig.classes.split(/\s+/).forEach((cls) => {
      if (cls) fig.classList.add(cls)
    })
  }

  const storage = store.getters.getStorage()

  // Extensionless CDN stem — every co-located sibling (poster, webm,
  // descriptions .vtt, _longdesc.txt) hangs off this one base.
  const stem = encodeMediaUrl(storage + fig.mediaSrc)

  if (fig.isVideo) {
    // Encoded at the base so every derived poster/webm/mp4 URL lands in
    // attributes already emission-safe (bucket keys may carry spaces).
    const base = stem

    // Poster frames and video transcodes use different scaled-key
    // spellings in the bucket: the transcode keeps the `.mp4` marker
    // (`.mp4-scaledown-2x.mp4`), while the poster drops it
    // (`-scaledown-2x.mp4.jpg-thumb.jpg`). Probe the legacy marker-bearing
    // poster first for older assets, then the current bare spelling —
    // without the fallback small viewports silently fell back to the
    // full-size poster even though the half-size frame existed.
    const scaledPoster = [
      base + MEDIA.VIDEO_SCALE + MEDIA.VIDEO_THUMB_EXT,
      base + MEDIA.VIDEO_SCALE_BARE + MEDIA.VIDEO_THUMB_EXT,
    ].find((url) => mediaKeyExists(url))

    const urls = [
      [base + MEDIA.VIDEO_THUMB_EXT, base + MEDIA.WEBM_EXT, base + MEDIA.VIDEO_EXT],
      [
        scaledPoster || ATTR_VALUES.EMPTY,
        base + MEDIA.VIDEO_SCALE + MEDIA.WEBM_EXT,
        base + MEDIA.VIDEO_SCALE + MEDIA.VIDEO_EXT,
      ],
    ]

    // Derived variants (poster frame, webm transcodes, scaled mp4s) are
    // offered only when the bucket manifest PROVES them — an unproven key
    // is a doomed request whose 404 lands in the console audit, and the
    // onMediaManifest refresh re-resolves with the proven matrix once the
    // manifest lands (manifest-absent stays originals-only, matching the
    // mediaRungs/coverRungs contract). The base mp4 is the asset the
    // database points at — a passthrough original, always emittable.
    const keepUrl = (url: string): string => (mediaKeyExists(url) ? url : ATTR_VALUES.EMPTY)

    fig.poster = urls.map((a) => keepUrl(a[0]))

    fig.videoWebm = urls.map((a) => keepUrl(a[1]))

    fig.video = urls.map((a, i) => (i ? keepUrl(a[2]) : a[2]))

    // WebVTT descriptions tracks — one manifest-gated <track> per
    // locale; the default lands on the current UI locale (English when
    // its file is unproven). Unlike the optimistic descriptionTracks()
    // helper, the figure stays strict while the manifest is in flight:
    // an offered <track> is a real .vtt fetch, so an unproven set means
    // sixteen doomed 404s; the arrival refresh re-resolves and attaches
    // the proven set onto the live video.
    fig.descriptionTracks = mediaManifestReady()
      ? descriptionTracks(stem, store.getters.getLang())
      : []
  } else {
    const thumb = encodeMediaUrl(
      storage + fig.mediaSrc + MEDIA.MOZ + MEDIA.THUMB_SUFFIX + MEDIA.EXT
    )

    // The -mozjpg3 thumb is the correct first paint: tiny, blurred, and
    // present for the pipeline's image corpus. Before the manifest lands
    // it is emitted optimistically; once keys are known, an unproven thumb
    // falls back to the compressed full image (or the SVG placeholder when
    // no full image is proven). Never fall back to the bare `{stem}.jpg`:
    // most converted media objects exist only in their mozjpg variants, so
    // that URL is the broken-image flash seen before manifest arrival.
    const full = encodeMediaUrl(storage + fig.mediaSrc + MEDIA.MOZ + MEDIA.Q100 + MEDIA.EXT)

    fig.thumbSrc = mediaKeyExists(thumb)
      ? thumb
      : mediaManifestReady()
        ? mediaKeyExists(full)
          ? full
          : mediaPlaceholder(fig.displayWidth, fig.displayHeight)
        : thumb

    // `longdesc` URL for the <img> layers — current locale's file when
    // the manifest proves it, English canonical otherwise.
    fig.longdescUrl = longdescUrl(stem, store.getters.getLang())
  }
}

/**
 * Recovers a failed thumb paint without ever leaving the browser's broken
 * image glyph visible: an unproven optimistic thumb first falls back to the
 * compressed full image, and a dead full image falls back to the figure's
 * intrinsic SVG placeholder. One-shot stage flags make the handler
 * idempotent — a placeholder failure cannot re-enter the error loop.
 * @param fig Media figure owning the failed thumb.
 * @param event Error event from the thumb image.
 */
export function handleThumbError(fig: MediaFigure, event: Event): void {
  const img = event.target as HTMLImageElement | null

  if (!img) return

  const storage = store.getters.getStorage()
  const full = encodeMediaUrl(storage + fig.mediaSrc + MEDIA.MOZ + MEDIA.Q100 + MEDIA.EXT)
  const placeholder = mediaPlaceholder(fig.displayWidth, fig.displayHeight)

  if (!fig._thumbFullTried) {
    fig._thumbFullTried = true
    img.src = full

    return
  }

  if (!fig._thumbPlaceholderTried) {
    fig._thumbPlaceholderTried = true
    img.src = placeholder
  }
}

/**
 * Re-resolves the media's URL matrix once the bucket manifest lands and
 * patches the LIVE shadow DOM — never a wholesale _updateDom, which would
 * replace the video element and orphan its scoped listeners, pooled
 * viewport observer, and already-attached <source> children. Proven
 * description tracks + poster attach directly onto the live video; the
 * image thumb swaps to its manifest-proven URL when the in-flight pass
 * had fallen back to the source original.
 * @param fig The mounted media figure.
 */
export function refreshManifestMedia(fig: MediaFigure): void {
  resolveMediaSources(fig)

  // The poster pick the live-video stamp and the under-layer patch share —
  // image figures carry no poster field, so it stays empty for them.
  const poster = fig.isVideo
    ? fig.poster[fig._scaledVideo ? 1 : 0] || fig.poster[0] || ATTR_VALUES.EMPTY
    : ATTR_VALUES.EMPTY

  const vid = fig.$<HTMLVideoElement>(HTML_TAGS.VIDEO)

  if (vid) {
    // <track> children only exist in render markup — proven descriptions
    // attach directly so the default cue's fetch stays a real file.
    if (
      fig.descriptionTracks.length &&
      !vid.querySelector(`${MEDIA_ATTRS.TRACK}[${MEDIA_ATTRS.KIND}="${MEDIA_ATTRS.DESCRIPTIONS}"]`)
    ) {
      for (const t of fig.descriptionTracks) {
        const tr = document.createElement(MEDIA_ATTRS.TRACK)

        tr.kind = MEDIA_ATTRS.DESCRIPTIONS

        // Same viewport gate as the render pass: a manifest arriving
        // while the video is still offscreen must not fan out every
        // locale's vtt file. Hero/currently-visible figures stamp the
        // live src immediately because their playback surface is already
        // consumable.
        if (
          fig.isIntersecting ||
          !fig.observer ||
          (fig.classes || ATTR_VALUES.EMPTY).includes(INTERNAL_CLASSES.INTERNAL_MAIN_ITEM)
        ) {
          tr.src = t.src
        } else {
          tr.setAttribute(DATA_ATTRS.DATA_SRC, t.src)
        }

        tr.srclang = t.srclang
        tr.label = t.label
        tr.default = t.isDefault

        vid.appendChild(tr)
      }

      // A real descriptions default supersedes the no-captions
      // placeholder's `default` — descriptionTracks() always marks the
      // visitor-locale file default, and only one track may carry it.
      const placeholderTrack = vid.querySelector<HTMLTrackElement>(
        `${MEDIA_ATTRS.TRACK}[${MEDIA_ATTRS.KIND}="${MEDIA_ATTRS.CAPTIONS}"]`
      )

      if (placeholderTrack) placeholderTrack.default = false
    }

    // The IO path re-reads fig.poster at attach time, so an off-viewport
    // video keeps poster deferred when the manifest lands — stamping it
    // unconditionally would refetch the whole offscreen poster wave this
    // gate exists to prevent. A figure already intersecting when the
    // matrix resolves (or one without an observer) needs the direct
    // stamp because no future intersection entry is guaranteed.
    // setAttribute (not the IDL property): envs that don't reflect
    // video.poster still carry the frame markup crawlers/print read.
    if (poster && !vid.getAttribute(MEDIA_ATTRS.POSTER) && (!fig.observer || fig.isIntersecting)) {
      vid.setAttribute(MEDIA_ATTRS.POSTER, poster)
    }
  }

  // Images rendered before the manifest fell back to the source file —
  // swap the painted thumb to its proven URL ('longdesc' is attribute-
  // only, no fetch — it may stamp unconditionally). For videos the same
  // class carries the POSTER under-layer — thumbSrc is image-only (''),
  // so writing it would blank a painted layer; stamp the poster instead.
  const thumbImg = fig.$(`.${MEDIA_CLASSES.RENDER_MEDIA_THUMB}`) as HTMLImageElement | null

  if (thumbImg) {
    // `want` is guaranteed non-empty here — a video's under-layer only
    // mounts when posterSrc was non-empty (the same expression), and an
    // image's thumbSrc is at least the intrinsic SVG placeholder.
    const want = fig.isVideo ? poster : fig.thumbSrc

    if (thumbImg.hasAttribute(DATA_ATTRS.DATA_SRC)) {
      thumbImg.setAttribute(DATA_ATTRS.DATA_SRC, want)
    } else if (thumbImg.getAttribute(MEDIA_ATTRS.SRC) !== want) {
      thumbImg.src = want
    }

    if (fig.longdescUrl && !thumbImg.getAttribute(MEDIA_ATTRS.LONGDESC)) {
      thumbImg.setAttribute(MEDIA_ATTRS.LONGDESC, fig.longdescUrl)
    }
  }

  const highImg = fig.$(`.${MEDIA_CLASSES.RENDER_MEDIA_HIGH}`) as HTMLImageElement | null

  if (highImg && fig.longdescUrl && !highImg.getAttribute(MEDIA_ATTRS.LONGDESC)) {
    highImg.setAttribute(MEDIA_ATTRS.LONGDESC, fig.longdescUrl)
  }
}

/**
 * Inline SVG placeholder — a URL-encoded empty <svg> carrying the media's
 * real width/height (definite intrinsic size) plus the viewBox aspect.
 * The width/height attrs matter: a viewBox-only SVG is intrinsic-ratio-only
 * and the <img> would collapse to the ~300×150 default replaced size under
 * `width:auto`, so carousel placeholders keep their natural box before any
 * bytes arrive (zero-CLS without shipping a real image).
 */
export function mediaPlaceholder(w: number, h: number): string {
  return svgPlaceholder(w, h)
}

/**
 * Promotes a viewport-gated thumb from its transparent intrinsic SVG to the
 * real CDN URL carried in `data-src`. The observer owns the timing; once
 * promoted, the attribute leaves so repeated print/load paths can't restart
 * or downgrade the same request.
 * @param fig Media figure whose thumb layer may be deferred.
 */
export function promoteDeferredThumb(fig: MediaFigure): void {
  const thumb =
    typeof fig.$ === TYPE_STRINGS.FUNCTION
      ? fig.$<HTMLImageElement>(`.${MEDIA_CLASSES.RENDER_MEDIA_THUMB}`)
      : null

  const deferred = thumb?.getAttribute(DATA_ATTRS.DATA_SRC)

  if (!thumb || !deferred) return

  thumb.src = deferred
  thumb.removeAttribute(DATA_ATTRS.DATA_SRC)
}

/**
 * Promotes a video's deferred text tracks. Offscreen figures carry the
 * track URLs in `data-src` because Chromium fetches every manifested
 * caption/description file at mount even when the video itself has no
 * source and may never be reached; the viewport/playback gates copy them
 * into `src` only when the video can actually be consumed.
 * @param fig Media figure whose video tracks should become live.
 */
export function promoteDeferredTracks(fig: MediaFigure): void {
  const vid =
    typeof fig.$ === TYPE_STRINGS.FUNCTION ? fig.$<HTMLVideoElement>(HTML_TAGS.VIDEO) : null

  if (!vid) return

  vid.querySelectorAll(`${MEDIA_ATTRS.TRACK}[${DATA_ATTRS.DATA_SRC}]`).forEach((track) => {
    track.setAttribute(
      MEDIA_ATTRS.SRC,
      track.getAttribute(DATA_ATTRS.DATA_SRC) || ATTR_VALUES.EMPTY
    )
    track.removeAttribute(DATA_ATTRS.DATA_SRC)
  })
}

/**
 * CDN warm ordering — fires a detached fetch of the FIRST ladder rung
 * while the figure is still ~600px outside the viewport. The request
 * itself warms the CDN edge and the browser HTTP cache (decodeImageWASM
 * replays it via `force-cache`), so the 100px-margin climb starts on a
 * hot rung instead of a cold one. Warms only the entry rung — the climb
 * ascends serially, so warming the top rung early would fight the low
 * rung's fetch for bandwidth and warm a resource that may never publish.
 * Never publishes, never marks loaded — pure network warm.
 */
export function warmFirstRung(fig: MediaFigure): void {
  if (fig.isVideo || fig.isLoaded || fig.warmed) return

  fig.warmed = true

  const storage = store.getters.getStorage()
  const stem = encodeMediaUrl(storage + fig.mediaSrc)

  const ladder = figureLadder(stem, ladderBoxWidth(fig))
  const first = ladder[0]

  // The warm band is wider than the load band; without the same extreme-
  // capture ceiling it would fetch the multi-MB rung the climb itself
  // correctly refuses, defeating the byte saving hundreds of pixels before
  // the card is even near the viewport.
  if (extremeThumbOutresolvesBox(fig)) return

  // A degenerate ladder's entry rung IS the uncompressed original —
  // warming it pays a full-res fetch for a warm benefit the box can't
  // resolve, and the climb itself is a no-op (nothing cheaper to paint).
  // Skip the probe entirely; the painted thumb already owns the slot.
  if (first && first.jpg === `${stem}${MEDIA.EXT}`) return

  const url = first
    ? first.webp || first.jpg
    : encodeMediaUrl(`${stem}${MEDIA.MOZ}${MEDIA.Q50}${MEDIA.EXT}`)

  // Same constructor resolution as the climb — window.Image first so
  // test/DOM-realms that stub it stay authoritative.
  const ImageCtor = typeof window !== TYPE_STRINGS.UNDEFINED && window.Image ? window.Image : Image

  const probe = new ImageCtor()

  probe.src = url
}

/**
 * Releases every display-sized object URL a figure still holds — called
 * from onDestroy so the blob store can't grow across route changes. An
 * img that already consumed its blob keeps the decoded bitmap (revocation
 * only blocks new fetches), so painted layers are unaffected.
 * @param fig The figure being torn down.
 */
export function releaseDomBlobs(fig: MediaFigure): void {
  if (!fig._domBlobs || typeof URL.revokeObjectURL !== TYPE_STRINGS.FUNCTION) return

  fig._domBlobs.forEach((url) => URL.revokeObjectURL(url))

  fig._domBlobs.clear()
}

/**
 * The figure's rendered box width for stem/ladder picks — read once and
 * memoized. clientWidth is a synchronous layout query: with ~100 figures
 * on a media page, one read per warm AND per climb re-entrant during the
 * mount/publish storms stacks into the forced-reflow budget Lighthouse
 * attributes to this callsite. A stale-after-resize value only shifts
 * which quality tier loads — never correctness — so the cached read is
 * the right trade.
 * @param fig The mounted figure.
 * @returns Rendered CSS-pixel width (0 before first layout).
 */
function ladderBoxWidth(fig: MediaFigure): number {
  if (fig._ladderBox < 0) fig._ladderBox = fig.clientWidth

  return fig._ladderBox
}

/**
 * The ascending rung ladder a figure climbs — the 768px-wide
 * `{stem}-mobile` derivative stem when the rendered box is ≤768 CSS px
 * and the manifest proves mobile tiers exist, else the full-width stem.
 * Every mobile rung is a fraction of its full-width twin's bytes and a
 * box that small cannot resolve the difference — Lighthouse counts the
 * full-width climb as pure waste.
 * @param stem Emission-encoded extensionless media stem.
 * @param boxWidthCssPx Rendered figure width (0 = pre-layout → full stem).
 * @returns Proven ascending rungs — may be empty (manifest absent).
 */
function figureLadder(stem: string, boxWidthCssPx: number): CoverRung[] {
  if (smallMediaBox(boxWidthCssPx)) {
    const mobile = mediaRungs(`${stem}${MEDIA.MOBILE_SUFFIX}`)

    if (mobile.length) return mobile
  }

  return mediaRungs(stem)
}

/**
 * Whether an extreme full-page capture's painted q3 thumb already
 * out-resolves its rendered device box enough that climbing compression
 * quality cannot add visible detail. The ladder rungs keep full source
 * dimensions, so the source/box ratio — not the qNN suffix — decides the
 * ceiling. Heroes are excluded because their first-paint surface is large.
 * @param fig Media figure whose natural and rendered boxes are compared.
 * @returns true when the thumb is already visually sufficient.
 */
const extremeThumbOutresolvesBox = (fig: MediaFigure): boolean => {
  // MediaFigure is a browser custom element — its lifecycle never reaches
  // this ladder decision without a window, so the device-pixel fallback is
  // the only environment guard needed here.
  const dpr = window.devicePixelRatio || 1

  const boxW = ladderBoxWidth(fig) * dpr

  const boxH = fig.clientHeight * dpr

  return (
    fig.naturalHeight > GENERIC_DIMENSIONS.MAX_NATURAL_HEIGHT &&
    !(fig.classes || ATTR_VALUES.EMPTY).includes(INTERNAL_CLASSES.INTERNAL_MAIN_ITEM) &&
    boxW > 0 &&
    boxH > 0 &&
    Math.min(fig.naturalWidth / boxW, fig.naturalHeight / boxH) >=
      IMAGE_DIMENSIONS.DOWNSCALE_QUALITY_SKIP
  )
}

/**
 * Thumb → high-res quality ladder. Detached Image probes climb the
 * manifest-proven rungs (q50 → q75 → raw original → uncompressed) — webp
 * first, jpg on 404 (the "if webp exists" check is the request itself, no
 * manifest round-trip); every confirmed tier republishes the same high
 * layer's src, so the painted box upgrades in place and can never tear.
 * The 4096²-pixel budget gates the GPU texture upload only — oversized
 * sources still fetch and decode (the browser owns that memory), so a
 * big file can never pin its card on the blurred thumb.
 * Errors mark loaded anyway — a broken image must not pin the skeleton
 * shimmer forever.
 */
export async function loadHighRes(fig: MediaFigure): Promise<void> {
  promoteDeferredThumb(fig)
  promoteDeferredTracks(fig)

  if (fig.isVideo || fig.isLoaded) return

  const height = fig.mediaHeight || 0

  const width = fig.mediaWidth || 0

  // The 4096² budget guards the GPU texture upload, not the fetch —
  // refusing to load above it used to leave oversized sources pinned on
  // the blurred thumb forever ("low-res never loads"). The browser
  // decodes the image regardless; only the GPU bitmap upload would still
  // be unbounded, so the upload alone stays gated.
  const overBudget = height * width > IMAGE_DIMENSIONS.MAX_DECODE_PIXELS

  const storage = store.getters.getStorage()
  const stem = encodeMediaUrl(storage + fig.mediaSrc)

  // Manifest-proven ascending rungs; when the manifest can't prove a
  // single tier (absent, or the media was never converted) fall back to
  // the historic blind Q50 probe — the request itself is the check.
  const ladder: CoverRung[] = figureLadder(stem, ladderBoxWidth(fig))

  // Degenerate ladder — the only proven rung is the original. Small boxes
  // can never resolve the difference, so the thumb stays painted and no
  // full-res probe fires; large boxes still get the honest climb.
  if (
    ladder.length === 1 &&
    ladder[0].jpg === `${stem}${MEDIA.EXT}` &&
    smallMediaBox(ladderBoxWidth(fig))
  )
    return

  if (!ladder.length) {
    // Manifest-absent fallback — probe the compressed ladder rather than
    // the bare `{stem}.jpg` original (often absent for converted media).
    // A missing q50/q75 simply climbs on; the uncompressed mozjpeg object
    // is the canonical full-fidelity output and the final visible rung.
    for (const suffix of [MEDIA.Q50, MEDIA.Q75, MEDIA.Q100]) {
      const jpg = encodeMediaUrl(`${stem}${MEDIA.MOZ}${suffix}${MEDIA.EXT}`)

      ladder.push({
        jpg,
        webp: webpIfExists(jpg),
      })
    }
  }

  /** Highest confirmed probe — the bitmap handed to the GPU at chain end. */
  let best: HTMLImageElement | null = null

  /**
   * Display-bound DOM bitmap — the CDN rungs are quality-compressed but
   * FULL-dimensioned, so a 1920×5654 page capture painted into a ~365px
   * slide still decodes ~11MP per mounted layer and keeps that raster
   * live for the strip's life (the tall-image scroll freeze). The probe
   * already fetched the bytes, so the HTTP-cached blob re-decodes once
   * into a box-covering bitmap through createImageBitmap's decode-time
   * resize, re-encodes to a small jpeg, and the img mounts the object
   * URL — the same rendered pixels at a fraction of the decoded memory.
   * Every failure arm returns the CDN URL so the mount degrades to the
   * plain full-dimension path unchanged.
   * @param url Confirmed rung URL whose probe supplies the source dims.
   * @param srcW The rung's intrinsic width (its probe's naturalWidth).
   * @param srcH The rung's intrinsic height.
   * @returns An object URL bounded to the rendered box, or `url`.
   */
  const domSizedSrc = async (url: string, srcW: number, srcH: number): Promise<string> => {
    const dpr = typeof window !== TYPE_STRINGS.UNDEFINED ? window.devicePixelRatio || 1 : 1

    const boxW = fig.clientWidth * dpr

    const boxH = fig.clientHeight * dpr

    if (!boxW || !boxH) return url

    // object-fit:cover needs the bitmap ≥ box on both axes, so the binding
    // scale is the larger ratio; an already-smaller source keeps the CDN
    // URL — an upscaled re-encode would only cost decode for softness.
    const scale = Math.min(1, Math.max(boxW / srcW, boxH / srcH))

    if (scale >= 1) return url

    try {
      const res = await fetch(url, { cache: CACHE_CONFIG.FORCE_CACHE as RequestCache })

      if (!res.ok) return url

      const blob = await res.blob()

      const bitmap = await createImageBitmap(blob, {
        resizeWidth: Math.max(1, Math.round(srcW * scale)),
        resizeHeight: Math.max(1, Math.round(srcH * scale)),
        resizeQuality: MEDIA_ATTRS.FETCH_PRIORITY_HIGH as ImageBitmapOptions['resizeQuality'],
      })

      const canvas = document.createElement(HTML_TAGS.CANVAS) as HTMLCanvasElement

      canvas.width = bitmap.width

      canvas.height = bitmap.height

      const ctx = canvas.getContext(WEBGL_STRINGS.CONTEXT_2D)

      if (!ctx) {
        bitmap.close()

        return url
      }

      ctx.drawImage(bitmap, 0, 0)

      bitmap.close()

      const out = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, MEDIA_ATTRS.IMAGE_JPEG)
      )

      if (!out) return url

      const obj = URL.createObjectURL(out)

      sweepDomBlobs()

      fig._domBlobs.add(obj)

      return obj
    } catch {
      return url
    }
  }

  /**
   * Releases every tracked object URL no live high layer still
   * references. Revoking a blob whose <img> fetch is still in flight
   * hard-fails it (ERR_FILE_NOT_FOUND in the console audit), so a blob
   * only dies once its layer retired — already-painted imgs keep their
   * decoded bitmap either way (revocation blocks new fetches, not the
   * rendered frame).
   */
  const sweepDomBlobs = (): void => {
    if (!fig._domBlobs.size || typeof URL.revokeObjectURL !== TYPE_STRINGS.FUNCTION) return

    const mounted = fig.$$<HTMLImageElement>(`.${MEDIA_CLASSES.RENDER_MEDIA_HIGH}`)

    for (const prev of fig._domBlobs) {
      if (mounted.some((img) => img.src === prev)) continue

      URL.revokeObjectURL(prev)
      fig._domBlobs.delete(prev)
    }
  }

  /**
   * Publishes a confirmed tier into the visible high layer — the probe
   * already holds the bytes. The tier mounts as a NEW img stacked over
   * the painted one (reassigning the live img.src would blank the box
   * while the upgrade re-decodes — the rung blink); the clone mounts
   * empty, paints once its own `load` fires, and retires every layer
   * underneath in the same task, so the swap is atomic per frame.
   * Re-queries the topmost layer each rung because _updateDom rebuilds
   * the shadow DOM wholesale between steps.
   */
  const publishDom = (url: string): void => {
    // A print job owns the document once prep stamps it — a late-arriving
    // climb publishing here would mount a cold screen-rung clone over the
    // print-upgraded layer mid-snapshot and the page would print a blank
    // frame. The print adapter already swapped every standing layer to a
    // proven rung, so the screen publish simply stands down.
    if (printJobActive()) return

    fig.isLoaded = true
    // Publish only the confirmed URL — assigning highResSrc earlier would
    // let a mid-flight _updateDom bind a 404 webp into the visible img.
    fig.highResSrc = url
    fig.classList.add(MEDIA_CLASSES.MEDIA_FIGURE_LOADED)

    const highs = fig.$$<HTMLImageElement>(`.${MEDIA_CLASSES.RENDER_MEDIA_HIGH}`)

    const highEl = highs[highs.length - 1]

    if (highEl) {
      const successor = highEl.cloneNode(false) as HTMLImageElement

      successor.addEventListener(
        WINDOW_EVENTS.LOAD,
        () => {
          /**
           * Retires every layer UNDER the successor once it is fully
           * painted AND fully opaque — never at load. Removing mid-fade
           * (or before first paint) leaves a translucent rung over an
           * empty figure box for the transition's remainder: the visible
           * quality-swap blink. transitionend fires at fade completion;
           * the timeout covers reduced-motion/no-transition environments
           * where the event never lands. Index order is recomputed at
           * retire time so a newer layer mounted above is never pruned.
           */
          let retired = false

          const retire = () => {
            // Detached by a mid-flight _updateDom → the rebuilt DOM already
            // emits fig.highResSrc; a stray layer must never prune it.
            if (retired || !successor.isConnected) return

            retired = true

            const layers = fig.$$(`.${MEDIA_CLASSES.RENDER_MEDIA_HIGH}`)
            const topIdx = layers.indexOf(successor)

            layers.forEach((el, i) => {
              if (i < topIdx) el.remove()
            })

            // Retired layers release their object URLs — a blob whose
            // <img> just left the DOM is safe to revoke now (its fetch
            // either finished or is moot).
            sweepDomBlobs()

            // Now that a real bitmap occupies the box the LQIP can leave —
            // hiding it any earlier blanks the frame while the clone
            // finishes its first paint. Except the letterboxed contract:
            // a scale-down successor leaves transparent bands whose wash
            // the thumb still owns — it is the band fill, not a staging
            // layer — so only a box-filling fit may retire it.
            const thumbEl = fig.$<HTMLElement>(`.${MEDIA_CLASSES.RENDER_MEDIA_THUMB}`)

            if (thumbEl && getComputedStyle(successor).objectFit !== ATTR_VALUES.SCALE_DOWN) {
              thumbEl.style.display = ATTR_VALUES.NONE
            }
          }

          const onFadeEnd = () => {
            successor.removeEventListener(ANIMATION_EVENTS.TRANSITIONEND, onFadeEnd)

            retire()
          }

          successor.addEventListener(ANIMATION_EVENTS.TRANSITIONEND, onFadeEnd)

          setTimeout(retire, ANIMATION_DURATIONS.MEDIA_LAYER_RETIRE)
        },
        { once: true }
      )

      successor.addEventListener(
        WINDOW_EVENTS.ERROR,
        () => {
          successor.remove()
        },
        { once: true }
      )

      highEl.after(successor)

      // The mounted layer paints a display-sized object URL when the
      // confirmed source over-resolves the box — the full-dimension URL
      // stays on fig.highResSrc for rebuilds/SEO while the DOM decode
      // drops to the box's device pixels. The fade-in class waits for the
      // src so the transition still starts on a resolved bitmap. Environments
      // without the bitmap pipeline (or a probeless confirm) keep the
      // historic synchronous assign — identical behavior, no async gap.
      const srcW = best?.naturalWidth || 0

      const srcH = best?.naturalHeight || 0

      const bitmapPath =
        typeof createImageBitmap === TYPE_STRINGS.FUNCTION &&
        typeof URL.createObjectURL === TYPE_STRINGS.FUNCTION &&
        srcW > 0 &&
        srcH > 0

      if (!bitmapPath) {
        successor.src = url

        successor.classList.add(MEDIA_CLASSES.RENDER_MEDIA_LOADED)
      } else {
        void domSizedSrc(url, srcW, srcH).then((src) => {
          // A wholesale _updateDom between mount and bitmap-ready leaves
          // the successor detached — the rebuilt DOM emits fig.highResSrc
          // instead, so a detached layer exits without a src.
          if (!successor.isConnected) return

          successor.src = src

          successor.classList.add(MEDIA_CLASSES.RENDER_MEDIA_LOADED)
        })
      }
    } else if (fig._isMounted) {
      fig._updateDom()
    }
  }

  /**
   * Scroll-gesture park for the DOM swap — clone/insert/transition churn
   * mid-fling spends the frame budget the scroll itself needs (scroll-fps
   * gate floors: 120fps mobile / 240fps desktop). Probes keep fetching and
   * decoding off the gesture path; only the visible layer swap waits for
   * scroll-idle, and the painted thumb already owns the box so nothing
   * blanks. onScrollStop fires immediately when the window isn't
   * scrolling, so a static viewport sees no added latency.
   *
   * Parked calls COALESCE to the latest confirmed rung: without it a
   * 3-rung climb taken mid-scroll queues three clone+insert+fade+retire
   * cycles that all detonate in one task at scroll-stop (the post-fling
   * freeze) — and every early tier paints pixels its successor replaces
   * a frame later. One queued callback per climb mounts only the highest
   * proven tier; rungs confirming after it drains re-queue normally, so
   * the idle-path progressive upgrade is unchanged.
   * @param url Confirmed rung URL ready to paint.
   */
  let pendingUrl: string = ATTR_VALUES.EMPTY

  let publishQueued = false

  const publish = (url: string): void => {
    pendingUrl = url

    if (publishQueued) return

    publishQueued = true

    // Queued implies pendingUrl was just assigned — the drain always
    // mounts the latest confirmed rung.
    onScrollStop(() => {
      publishQueued = false

      publishDom(pendingUrl)
    })
  }

  const ImageClass: typeof Image | null =
    typeof window !== TYPE_STRINGS.UNDEFINED && window.Image
      ? window.Image
      : typeof Image !== TYPE_STRINGS.UNDEFINED
        ? Image
        : null

  // Budget ceiling — connection tier + the rendered box width bound how
  // high the climb may go; rungs past it (original/uncompressed) can
  // never be resolved by this card and are pure transfer waste.
  const ceiling = ladderCeiling(ladder.length, ladderBoxWidth(fig))

  // Extreme full-page captures are the pathological case: their q50/q75
  // files are multi-MB even though the painted q3 thumb already
  // out-resolves the small card after browser downsampling. Ordinary
  // cards keep the quality climb; heroes keep it too because their
  // first-paint surface is large.
  if (extremeThumbOutresolvesBox(fig)) {
    fig.isLoaded = true

    // Skip means the thumb is the terminal paint, so the loaded class
    // waits for that thumb's own load/error instead of dropping the
    // skeleton the moment the fetch starts. The isLoaded flag stays
    // immediate — it only prevents a duplicate climb.
    const thumb =
      typeof fig.$ === TYPE_STRINGS.FUNCTION
        ? fig.$<HTMLImageElement>(`.${MEDIA_CLASSES.RENDER_MEDIA_THUMB}`)
        : null

    const markLoaded = () => {
      onScrollStop(() => fig.classList.add(MEDIA_CLASSES.MEDIA_FIGURE_LOADED))
    }

    if (!thumb || (thumb.complete && thumb.naturalWidth > 0)) {
      markLoaded()
    } else {
      thumb.addEventListener(WINDOW_EVENTS.LOAD, markLoaded, { once: true })
      thumb.addEventListener(WINDOW_EVENTS.ERROR, markLoaded, { once: true })
    }

    return
  }

  if (!ImageClass) {
    publish(ladder[Math.min(ladder.length - 1, ceiling)].jpg)

    return
  }

  /**
   * Probes rung `i` through a detached Image; on confirm the tier paints
   * and the climb continues, stopping when the highest proven quality is
   * reached. A proven-but-dead webp retries once as jpg; a dead jpg just
   * skips to the next rung — the best confirmed tier stays painted.
   */
  const climb = (i: number): void => {
    if (i >= ladder.length || i > ceiling) {
      fig.isLoaded = true

      // The LOADED class flips thumb/skeleton visibility — a style recalc
      // that must not land mid-fling (same scroll-gesture park as the
      // publish swap above); the isLoaded flag stays immediate so
      // early-returns and the imgObserver gate still read fresh state.
      onScrollStop(() => fig.classList.add(MEDIA_CLASSES.MEDIA_FIGURE_LOADED))

      if (best && !overBudget) {
        // WASM decode first — the worker-side createImageBitmap reuses
        // the HTTP cache (no re-download), resizes on the GPU during
        // decompression, and uploads zero-copy via processBitmapGPU
        // inside decodeImageWASM itself. A null result falls back to
        // the classic img-element texture upload. The enhancement pass
        // waits for the scroll gesture to settle: decode/GPU upload and
        // super-resolution are quality upgrades on top of the already
        // painted rung, so they must never compete with active scrolling.
        const bestUrl = best.currentSrc || best.src

        onScrollStop(() => {
          void wasmImageDecoder
            .decodeImageWASM(bestUrl, fig.displayWidth, fig.displayHeight)
            .then((bitmap) => {
              const src: ImageBitmap | HTMLImageElement = bitmap ?? (best as HTMLImageElement)

              if (!bitmap) {
                gpuAccel.processTextureGPU(
                  src as HTMLImageElement,
                  fig.displayWidth,
                  fig.displayHeight
                )
              }

              // ML super-resolution — when the best confirmed rung still
              // under-resolves the display box, a 2× ORT pass (WebNN →
              // WebGPU → wasm) re-uploads a sharper bitmap into the same
              // texture layer. Enhancement never blocks the climb: it
              // lands whenever the EP answers, and a null result changes
              // nothing. The decoded bitmap is preferred as the source —
              // its dimensions are the real pixel count, and drawImage
              // accepts it directly.
              const srcW = bitmap ? bitmap.width : (src as HTMLImageElement).naturalWidth

              if (srcW && srcW < fig.displayWidth) {
                void upscaleImage2x(src).then((bmp) => {
                  if (bmp) gpuAccel.processBitmapGPU(bmp, fig.displayWidth, fig.displayHeight)
                })
              }
            })
        })
      }

      return
    }

    const rung = ladder[i]
    const probe = new ImageClass()

    let target = rung.webp || rung.jpg

    probe.onload = () => {
      best = probe

      publish(target)
      climb(i + 1)
    }

    probe.onerror = () => {
      // A manifest-proven webp can still fail to decode — retry the jpg
      // once; a dead jpg leaves the painted rung standing and climbs on.
      if (target !== rung.jpg) {
        target = rung.jpg
        probe.src = target

        return
      }

      climb(i + 1)
    }

    probe.src = target
  }

  climb(0)
}
