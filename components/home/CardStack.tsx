/**
 * @file CardStack.tsx
 * @description <card-stack> — the "Selected work" coverflow on the home
 * page: landscape project covers fanned in 3D around a face-on front
 * card, dragged or swiped horizontally (or stepped with prev/next +
 * dots), beside a text column carrying the front project's burn-animated
 * title, Jost description and "Check out" link, plus a "view all" index
 * overlay listing every project. Shows the skeleton fan while project
 * data loads. The stylesheet owns the responsive grid (stacked on
 * phones/portrait tablets, side-by-side from landscape tablets up, a
 * centred max-width wrapper on ultrawide); deck.ts owns the per-tier
 * camera.
 *
 * Facade — behavior lives in ./cardstack-* modules:
 *   cardstack/deck          tier pick, coverflow geometry, measurement, pose + chrome writes
 *   cardstack/info          text-column copy split + re-typing on nav
 *   cardstack/gestures      pointer-drag tracking (slop/velocity/settle)
 *   cardstack/interactions  goTo/click/nav/index-toggle/keys
 *   cardstack/events        scoped listener bindings
 *   cardstack/render        JSX template
 */

import { COMPONENT_TAGS } from '@core/tokens/elements/components.js'
import { CARD_STACK_CLASSES } from '@core/tokens/classes/card-stack.js'
import { CARD_STACK_SELECTORS } from '@core/tokens/selectors/card-stack.js'
import { STATE_CLASSES } from '@core/tokens/classes/state.js'
import { MEDIA } from '@core/tokens/media/suffixes.js'
import { TYPE_STRINGS } from '@core/tokens/strings/types.js'
import { CARD_STACK_LAYOUT, CARD_STACK_TIERS } from '@core/tokens/motion/card-stack.js'
import type { CardStackTier } from '@core/tokens/motion/card-stack.js'
import { TRANSLATION_KEYS } from '@core/tokens/routes/translation-keys.js'
import { BaseComponent } from '@core/Component.js'
import store from '@core/store.js'
import { predictiveLoader } from '@core/predictive-loader.js'
import { h } from '@core/jsx.js'
import { FALLBACK_PAGES } from '@core/locale/fallback.js'
import { onCoverManifest } from '@core/utils/media/manifest.js'
import { applyAnimationDesc } from '@core/utils/a11y/animation-desc.js'
import { ANIMATION_IDS } from '@core/tokens/data/animation-ids.js'
import { teardownBurn } from '@core/utils/burn/loop.js'
import type { BurnCard } from '@core/utils/burn/types.js'
import { applyPoses, deckItems, fitDeckToFront, measure, updateChrome } from './cardstack/deck.js'
import { bindEvents } from './cardstack/events.js'
import {
  applyIndexState,
  closeIndex,
  goTo,
  onCardClick,
  onDotClick,
  onKeyDown,
  onNextClick,
  onPrevClick,
  toggleIndex,
} from './cardstack/interactions.js'
import { onPointerDown, onPointerEnd, onPointerMove } from './cardstack/gestures.js'
import { armAutoplay, applyAutoChrome, holdAutoplay } from './cardstack/autoplay.js'
import { holdBurns } from './cardstack/info.js'
import { warmPrintCopy } from './cardstack/print.js'
import { renderCardStack } from './cardstack/render.js'
import type { CardStackItem, CardStackTranslations } from './cardstack/types.js'
import '@website/components/media/DrawText.js'
import cardStackStyles from '@core/sass/components/home/card-stack.scss?tiers'

/** Documents whose first deck settle already completed — the --pending
 *  gate exists to hide the first mount's unproven measurements (a pose
 *  pass reading rects before the tier sheet resolves). Once any deck in
 *  the document has settled, stylesheets are proven live, so remounts
 *  (view re-renders swap the element) start settled and pose their fresh
 *  nodes synchronously — no second hidden window, no deck flash. Keyed
 *  per-document so each test file's fresh document stays unproven. */
const SETTLED_DOCS = new WeakSet<Document>()

/**
 * The CardStack — stacked featured-project deck.
 */
export class CardStack extends BaseComponent {
  _processedItems: CardStackItem[] = [] // portfolio items pushed by the view (featured flag rides on each)
  _itemsSig: string | null = null // JSON signature of the last applied items push — identical re-pushes skip the rebuild
  _translations: CardStackTranslations | null = null // pages/HOME locale node
  _translationsSig: string | null = null // JSON signature of the last applied translations push
  _printCopy = new Map<string, string[]>() // warmed projects/<slug> feature paragraphs — print prefers them over the card blurb
  activeIdx = 0 // deck index of the front card
  indexOpen = false // whether the all-projects index overlay is revealed
  ext: string = MEDIA.EXT // CDN image extension
  _tier: CardStackTier = CARD_STACK_TIERS[CARD_STACK_TIERS.length - 1] // active coverflow camera — measure() re-picks it per viewport
  _cardW: number = CARD_STACK_LAYOUT.CARD_W_FALLBACK // measured card width px
  _cardH: number = CARD_STACK_LAYOUT.CARD_W_FALLBACK * this._tier.CARD_H_RATIO
  _step: number = CARD_STACK_LAYOUT.CARD_W_FALLBACK * this._tier.FIRST_STEP // drag px per card
  _peek: number = this._tier.PEEK // visible cards per side — fitted to the deck width
  _dragX = 0 // live drag offset px (±cardW cap) — the pressed card tracks it 1:1 while the incoming neighbour walks |dragX|/cardW toward front
  _dragStartX = 0 // pointer-down clientX
  _dragStartY = 0 // pointer-down clientY
  _lastPX = 0 // last coalesced sample clientX (velocity window)
  _lastT = 0 // last coalesced sample timestamp
  _velX = 0 // flick velocity px/ms
  _dragActive = false // slop committed — the gesture owns the fan
  _gestureDead = false // vertical scroll won — ignore until next pointer-down
  _pointerId: number | null = null // tracked pointer id (null = no gesture)
  _suppressClick = false // trailing click after a committed drag — swallowed once
  _rafId: number | null = null // pending pose write rAF
  _cardEls: Element[] = [] // cached card nodes — the rAF loop never re-queries
  _deckEl: Element | null = null // cached deck region — pose/size writes target it
  _deckW = 0 // last measured deck box — the pose math's fit input
  _deckH = 0
  _stageH = 0 // the section's viewport allotment (vh minus header/foot chrome) — measure()'s height bound for card sizing; 0 until the section rect is measurable. Copy-carrying cards never cap to it — content sizes them and the page absorbs the overflow
  _resizeW = -1 // last viewport width the resize handler remeasured on — width-stable resizes (mobile chrome-bar collapse) skip the deck re-layout on stacked tiers
  _resizeRaf = 0 // pending rAF id for the coalesced width-change re-measure — one layout pass per painted frame
  _autoStage = false // content-sized section (the ≥3840 rung): min-height computed to 0 — the fan's 1fr deck row has no allotment, so fitDeckToFront publishes the card band itself
  _deckRO: ResizeObserver | null = null // re-measures when the grid resizes the deck stage

  _deckRaf = 0 // pending deferred _deckResize tick (RO callbacks hop through rAF)
  _fitRO: ResizeObserver | null = null // re-fits the deck when the front card's copy height changes
  _fitTimer = 0 // pending settle timer for the RO-deferred fit — debounces the typewriter growth burst, breaks the write→notify loop
  _fitFront: Element | null = null // the card node _fitRO currently watches
  _frontExtra = 0 // px the tallest stacked card's natural height exceeds the ratio height (pileH input — ≥0: the biggest description sizes EVERY card's box, never truncates, and the page absorbs the overflow)
  _loadedCovers = new Map<string, string>() // cover key → highest confirmed painted tier
  _unsubCoverManifest: (() => void) | null = null // tiny cover-probe arrival — re-renders the first visible covers without waiting for the full inventory
  _autoOn = false // autoplay armed — the 10s border-light countdown is live (running or paused)
  _autoPaused = false // user-paused via the play/pause transport (resumes only through it)
  _autoHeld = false // visibility-held — IO/visibilitychange froze the clock; resumes by itself
  _autoBank = 0 // elapsed ms banked before the current clock segment (pause/hold carry-over)
  _autoT0 = 0 // performance.now() at the current segment's start — autoElapsed reads against it
  _autoTimer: ReturnType<typeof setTimeout> | null = null // pending autoTick timeout (null = unarmed)
  _autoRaf = 0 // autoplay progress-paint rAF — writes --card-stack-timer-p on the host each frame while running
  _autoIO: IntersectionObserver | null = null // section on/off-screen hold for the countdown
  _burnHeld = false // burn sessions frozen by the section's off-screen hold — spin() leaves them disarmed until holdBurns releases (the in-card title draw-in waits for scroll-in)
  _autoArmed = false // one-shot mount arm — the countdown starts once items exist
  _printing = false // print job in flight — gates applyPoses/fitDeckToFront so the live posers can't rewrite the inline geometry print.ts stripped for the snapshot
  _settled = SETTLED_DOCS.has(this.ownerDocument) // the deck's first measured pose pass landed and the --pending gate lifted — re-rendered decks skip it (fresh nodes still get the per-element first-pose suppression); remounts in an already-settled document start revealed
  _settleTimer: ReturnType<typeof setTimeout> | null = null // RO-less reveal fallback — fires SETTLE_FALLBACK_MS after the first items-bearing pose pass when no ResizeObserver delivery can arrive
  _firstPoseLanded = false // a measured pose pass completed (RO delivery or the fallback timer) — the reveal's measurement half
  _fontsArmed = false // the document.fonts.ready wait is armed — set once so repeated onUpdated passes don't pile up .then callbacks
  _fontsReady = false // webfonts resolved or the bounded font wait elapsed — the reveal's metric half: the front card's copy height, the header/foot chrome, and every line-wrap input is font-dependent, so revealing immediately re-poses the pile in view when the swap lands; engines without the Font Loading API treat it as resolved
  _fontsTimer: ReturnType<typeof setTimeout> | null = null // bounded font-wait timeout — keeps a slow multi-family stylesheet from holding the whole coverflow hidden for seconds
  _revealArmed = false // the final hidden measure/pose/fit ran — the reveal waits for the deck box to go quiet before lifting
  _fitMovedDeck = false // the last fitDeckToFront's min-height write resized the deck — its rAF-hopped _deckResize is still in flight, so lifting now would let that re-pose paint post-reveal
  _revealForced = false // the quiesce timer fired — the armed reveal lifts on the next delivery regardless of band stability (bounded wait; a late RO hop re-poses after, same as today)
  _revealTimer: ReturnType<typeof setTimeout> | null = null // quiesce fallback for the armed reveal — fires when no RO delivery comes (bound min-height, RO-less engines)

  constructor() {
    super(cardStackStyles)
  }

  /** Pre-render sizing pass — measure() runs once before the very first
   *  render so the skeleton pile (and the real cards' first paint) draw
   *  at their measured dimensions instead of the CARD_W_FALLBACK guess:
   *  without it the skeleton paints ~40% taller than the settled card
   *  box and pops smaller when items land. The deck element doesn't
   *  exist yet, so the read is viewport-based — close enough that the
   *  first fit's correction is a few px, not a visible reflow. */
  override onInit(): void {
    measure(this)
  }

  /** The one-rAF-per-frame pose write armed by the drag path — a bound
   *  field so the gesture loop allocates zero closures per frame. */
  _dragTick = () => {
    this._rafId = null

    applyPoses(this)
  }

  /** Setter/getter — portfolio items pushed by the view. */

  set processedItems(val: CardStackItem[]) {
    const next = Array.isArray(val) ? val : []
    const sig = JSON.stringify(next)

    // The view fans the same snapshot to every child on each SWR
    // resolution — a content-identical re-push must not rebuild the
    // deck: _updateDom replaceChildren's every card, re-mounting each
    // <img> and replaying its load/reveal (the load flicker).
    if (sig === this._itemsSig) return

    this._itemsSig = sig
    this._processedItems = next

    const len = deckItems(this).length

    if (len && this.activeIdx >= len) this.activeIdx = len - 1

    if (this._isMounted) {
      this._updateDom()
    }

    if (len) warmPrintCopy(this)
  }

  get processedItems(): CardStackItem[] {
    return this._processedItems
  }

  /** Setter/getter — locale strings for the section labels. */

  set translations(val: CardStackTranslations | null) {
    const sig = JSON.stringify(val)

    // Same dedup contract as processedItems — the labels node is pushed
    // on every data resolution, and only a real content change may
    // rebuild the chrome/copy column.
    if (sig === this._translationsSig) return

    this._translationsSig = sig
    this._translations = val

    if (this._isMounted) {
      this._updateDom()
    }

    // A locale swap invalidates the warmed feature copy — re-arm so the
    // paper version speaks the same language as the deck.
    if (deckItems(this).length) warmPrintCopy(this)
  }

  get translations(): CardStackTranslations | null {
    return this._translations
  }

  /** The featured subset the deck fans (whole list when none flagged). */

  get deckItems(): CardStackItem[] {
    return deckItems(this)
  }

  /** CDN base URL for card media. */

  get storage() {
    return store.getters.getStorage()
  }

  /** Resolved copy — live translations over the build-time English
   *  snapshot, so every label renders text before Firebase resolves. */

  get _t(): Required<CardStackTranslations> {
    const fb = FALLBACK_PAGES[TRANSLATION_KEYS.HOME] as Required<CardStackTranslations>

    return { ...fb, ...(this._translations as CardStackTranslations) }
  }

  override onMounted() {
    bindEvents(this)

    // The tiny covers-only probe rides the critical boot wave while the
    // multi-MB full inventory stays idle-deferred. First render emits
    // network-free placeholders; the first proven cover knowledge — probe
    // or full inventory, whichever wins — rebuilds the cards with light
    // thumb/webp rungs instead of multi-MB originals.
    this._unsubCoverManifest = onCoverManifest(() => {
      this._updateDom()
    })

    // The fan's slide/tilt motion is the carousel animation class — its
    // crawler description already ships under components.animations.
    applyAnimationDesc(this, ANIMATION_IDS.CARD_STACK)

    // Autoplay's off-screen hold — the countdown banks while the deck
    // scrolls out of view and resumes on re-entry (a user pause stays
    // paused; holdAutoplay only frees its own hold). The same observer
    // freezes every burn session: a deck mounted below the fold keeps
    // its title draw-in banked until the section actually enters the
    // viewport instead of spending it off-screen.
    if (typeof IntersectionObserver !== TYPE_STRINGS.UNDEFINED) {
      this._autoIO = new IntersectionObserver((entries) => {
        const hit = entries[0]

        if (!hit) return

        holdAutoplay(this, !hit.isIntersecting)

        holdBurns(this, !hit.isIntersecting)
      })

      this._autoIO.observe(this)
    }
  }

  override onDestroy() {
    if (this._rafId !== null) cancelAnimationFrame(this._rafId)

    this._rafId = null

    this._deckRO?.disconnect()

    this._deckRO = null

    if (this._deckRaf) cancelAnimationFrame(this._deckRaf)

    this._deckRaf = 0

    this._fitRO?.disconnect()

    this._fitRO = null

    if (this._fitTimer) clearTimeout(this._fitTimer)

    this._fitTimer = 0

    this._fitFront = null

    if (this._settleTimer) {
      clearTimeout(this._settleTimer)

      this._settleTimer = null
    }

    if (this._revealTimer) {
      clearTimeout(this._revealTimer)

      this._revealTimer = null
    }

    if (this._fontsTimer) {
      clearTimeout(this._fontsTimer)

      this._fontsTimer = null
    }

    // A re-mount re-pends only while the document is unproven — once a
    // settle landed here, a remounted deck poses synchronously at first
    // paint, so the gate stays lifted and the deck never flashes out.
    this._settled = SETTLED_DOCS.has(this.ownerDocument)

    // A re-mount must re-observe even if the same deck node survives.
    this._deckEl = null

    // A live title burn must not keep stepping its rAF on the detached
    // shadow tree — cancel the pending frame, then run the normal
    // teardown so the ink/classes restore on the still-queryable DOM.
    // The text column's session and every in-card session (the stacked
    // tiers burn the project title inside the card itself) all drain.
    const burn = (this.$(CARD_STACK_SELECTORS.CARD_STACK_INFO) as BurnCard | null)?._burn

    if (burn) {
      if (burn.raf) cancelAnimationFrame(burn.raf)

      burn.raf = 0

      teardownBurn(burn)
    }

    this._cardEls.forEach((cardEl) => {
      const s = (cardEl as BurnCard)._burn

      if (!s) return

      if (s.raf) cancelAnimationFrame(s.raf)

      s.raf = 0

      teardownBurn(s)
    })

    if (typeof this._unsubCoverManifest === TYPE_STRINGS.FUNCTION) {
      this._unsubCoverManifest?.()

      this._unsubCoverManifest = null
    }

    // Drain the autoplay surfaces — a detached deck can't tick a dead
    // clock or hold an observer on a stale node. _autoArmed resets so a
    // re-mount starts a fresh countdown (respecting reduced-motion).
    if (this._autoTimer) {
      clearTimeout(this._autoTimer)

      this._autoTimer = null
    }

    if (this._autoRaf) {
      cancelAnimationFrame(this._autoRaf)

      this._autoRaf = 0
    }

    this._autoIO?.disconnect()

    this._autoIO = null

    this._autoOn = false

    this._autoArmed = false
  }

  /** Re-caches card nodes + re-measures after every render, then republishes
   *  poses/chrome/index state against the fresh DOM. */

  override onUpdated() {
    this._cardEls = this.$$(CARD_STACK_SELECTORS.CARD_STACK_CARD)

    const deck = this.$(CARD_STACK_SELECTORS.CARD_STACK_DECK)

    if (deck !== this._deckEl) this._observeDeck(deck)

    this._deckEl = deck

    // Data gate before any layout read (forced-reflow governance): an
    // empty deck has no cards to pose, so measure/applyPoses/updateChrome
    // would only burn a getBoundingClientRect for nothing — and a second
    // _updateDom in the same task (items + translations pushed back to
    // back) would turn that read into an interleaved reflow.
    if (deckItems(this).length) {
      measure(this)

      applyPoses(this)

      updateChrome(this)

      if (!this._settled) {
        // Reveal fallback — the deck's --pending gate normally lifts in
        // _deckResize (the ResizeObserver's guaranteed initial delivery
        // re-measures the styled rect and re-poses first). Engines with
        // no RO get no delivery, so a timer covers them; _settleDeck is
        // idempotent and the RO path wins the race when it exists.
        if (!this._settleTimer) {
          this._settleTimer = setTimeout(() => {
            this._settleTimer = null

            this._settleDeck()
          }, CARD_STACK_LAYOUT.SETTLE_FALLBACK_MS)
        }

        // The reveal's second half — every measured input (front card
        // copy height, section chrome, line wraps) is font-metric
        // dependent. Revealing before fonts.ready lands lets the font
        // swap re-anchor _frontExtra and re-pose the pile IN VIEW —
        // the residual load flicker and the dev/prod pose drift. The
        // gate holds until fonts resolve, then _maybeReveal re-measures
        // once with final metrics while still hidden.
        if (!this._fontsArmed) {
          this._fontsArmed = true

          const fontSet = this.ownerDocument.fonts

          if (!fontSet) {
            this._fontsReady = true
          } else {
            const markFontsReady = () => {
              if (this._fontsTimer) {
                clearTimeout(this._fontsTimer)

                this._fontsTimer = null
              }

              if (this._fontsReady) return

              this._fontsReady = true

              this._maybeReveal()
            }

            fontSet.ready.then(markFontsReady)

            // document.fonts.ready settles only after every face in the
            // large multi-family stylesheet finishes. On a slow network
            // that hides the already-measured coverflow for seconds even
            // though the fallback metric delta is small, so the font wait
            // is bounded and the fit observer absorbs a late swap.
            this._fontsTimer = setTimeout(markFontsReady, CARD_STACK_LAYOUT.FONT_REVEAL_TIMEOUT_MS)
          }
        }
      }

      // One-shot autoplay arm — the countdown starts once real items
      // exist. Reduced-motion users keep the deck manual (the play
      // transport can still arm it by hand — an explicit choice).
      if (!this._autoArmed) {
        this._autoArmed = true

        if (!document.documentElement.classList.contains(STATE_CLASSES.REDUCED_MOTION)) {
          armAutoplay(this)
        }
      }
    }

    applyIndexState(this)

    // Re-assert the autoplay chrome after every render — a re-render
    // rebuilds the section's className/inline-style from the template,
    // wiping the imperative --auto/--auto-paused/--armed classes while
    // the clock keeps running.
    applyAutoChrome(this)

    predictiveLoader.scanAndObserve(this.shadowRoot)
  }

  /**
   * Re-points the deck ResizeObserver at a (re-rendered) deck node. The
   * stylesheet owns the deck box — a grid row that grows/shrinks with
   * the text column, fonts, and orientation — so a box change re-runs
   * measure + applyPoses even when the window itself never resized.
   * The callback fires after layout, so its rect read never forces a
   * reflow; card writes are absolutely positioned and can't resize the
   * deck, so the observer never feeds itself.
   * @param deck The fresh deck element (null on skeleton-less renders).
   */
  _observeDeck(deck: Element | null): void {
    this._deckRO?.disconnect()

    if (!deck || typeof ResizeObserver === TYPE_STRINGS.UNDEFINED) {
      this._deckRO = null

      return
    }

    this._deckRO ??= new ResizeObserver(() => {
      if (this._deckRaf) return

      // Writing card/deck sizes inside the RO delivery turn feeds fresh
      // notifications straight back into the same turn — WebKit flags the
      // backlog as a loop error. The rAF hop keeps measure/fit out of the
      // observer phase; the signature gate still ends real changes in one hop.
      this._deckRaf = requestAnimationFrame(() => {
        this._deckRaf = 0
        this._deckResize()
      })
    })

    this._deckRO.observe(deck)
  }

  /**
   * Deferred deck-resize work — runs one rAF after the RO fires so size
   * writes never land inside the observer delivery turn.
   */

  _deckResize(): void {
    if (!deckItems(this).length) {
      // Skeleton deck: onInit's measure ran before the deck had a
      // measurable rect (viewport fallback), so the placeholder fan
      // still holds that guess. Re-measure and repaint the shims at
      // the true card box or the data-landed swap visibly reflows.
      // The re-render is gated on a changed signature — the fresh
      // deck node re-fires this observer once, and an unchanged
      // measurement breaks the loop before it can oscillate.
      const prev = { w: this._cardW, h: this._cardH, peek: this._peek, tier: this._tier }

      measure(this)

      if (
        this._cardW !== prev.w ||
        this._cardH !== prev.h ||
        this._peek !== prev.peek ||
        this._tier !== prev.tier
      ) {
        this._updateDom()
      }

      return
    }

    measure(this)

    applyPoses(this)

    // The fresh stage budget must re-fit the pile — the mount-time
    // fit ran before the deck had a measurable rect (budget 0, no
    // cap), so without this the band/band-cap never converge.
    const fitDeck = this._deckEl as HTMLElement | null
    const prevMin = fitDeck?.style.minHeight ?? null

    fitDeckToFront(this)

    // Whether the fit's band write resized the deck — a moved band means
    // this delivery's own RO notification re-poses a frame later, so an
    // armed reveal must hold until a pass lands with the band quiet.
    this._fitMovedDeck = fitDeck !== null && fitDeck.style.minHeight !== prevMin

    // The first measured pass with real items has landed — lift the
    // --pending gate. Everything before this frame (unstyled-tier
    // rect guesses, none→pose transition flights, fit re-poses) stays
    // invisible; the reveal is the settled pile.
    this._settleDeck()
  }

  /** A measured pose pass landed — marks the reveal's measurement half
   *  and defers to _maybeReveal. _deckResize (RO delivery) and the
   *  RO-less _settleTimer race here; whichever lands first wins. */
  _settleDeck(): void {
    this._firstPoseLanded = true

    this._maybeReveal()
  }

  /** Lift the --pending gate — two stages behind the halves. ARM runs
   *  once both are in (a measured pose pass AND document.fonts.ready, or
   *  the Font Loading API absent): a final hidden measure/pose/fit folds
   *  font-final metrics into the first visible geometry. But the fit's
   *  min-height write can resize the deck box itself — the deck RO's
   *  rAF-hopped _deckResize lands a frame LATER, so lifting in the same
   *  task lets that self-triggered re-pose paint post-reveal (the
   *  residual sub-pixel drift). Instead the arm parks the reveal and the
   *  next delivery decides: the RO hop re-poses on the final box while
   *  still hidden, then lifts when the band stops moving; the quiesce
   *  timer force-lifts when no delivery ever comes. Idempotent: late
   *  RO/timer/promise edges all converge here. */
  _maybeReveal(): void {
    if (this._settled || !this._firstPoseLanded || !this._fontsReady) return

    if (!this.isConnected) return

    if (!this._revealArmed) {
      // Final hidden measurement — font-final metrics folded into poses
      // and the fit anchor before anything paints.
      const fitDeck = this._deckEl as HTMLElement | null
      const prevMin = fitDeck?.style.minHeight ?? null

      measure(this)

      applyPoses(this)

      fitDeckToFront(this)

      this._revealArmed = true
      this._fitMovedDeck = fitDeck !== null && fitDeck.style.minHeight !== prevMin

      // The document is proven — the completed hidden pass used styled,
      // font-final metrics, so later mounts/remounts skip the gate even
      // if this element unmounts before the deferred lift.
      SETTLED_DOCS.add(this.ownerDocument)

      if (this._revealTimer === null) {
        this._revealTimer = setTimeout(() => {
          this._revealTimer = null
          this._revealForced = true

          this._maybeReveal()
        }, CARD_STACK_LAYOUT.SETTLE_FALLBACK_MS)
      }

      return
    }

    // Armed — a delivery landed since the final pass. Hold while the
    // fit's band write is still moving the deck (its RO hop would
    // re-pose in view); force through on the quiesce timer.
    if (this._fitMovedDeck && !this._revealForced) {
      this._fitMovedDeck = false

      return
    }

    this._settled = true

    // The RO path won the race — the pending fallback never needs to fire.
    if (this._settleTimer) {
      clearTimeout(this._settleTimer)

      this._settleTimer = null
    }

    if (this._revealTimer) {
      clearTimeout(this._revealTimer)

      this._revealTimer = null
    }

    this._deckEl?.classList.remove(CARD_STACK_CLASSES.CARD_STACK_DECK_PENDING)
  }

  /** Deck measurement — see cardstack/deck.ts. */

  measure(): void {
    measure(this)
  }

  /** Fan pose write — see cardstack/deck.ts. */

  applyPoses(): void {
    applyPoses(this)
  }

  /** Counter/dots/a11y refresh — see cardstack/deck.ts. */

  updateChrome(): void {
    updateChrome(this)
  }

  /** Navigate the fan to a deck index — see cardstack/interactions.ts. */

  goTo(idx: number): void {
    goTo(this, idx)
  }

  /** Prev control. */

  onPrevClick(): void {
    onPrevClick(this)
  }

  /** Next control. */

  onNextClick(): void {
    onNextClick(this)
  }

  /** Dot-nav click. */

  onDotClick(idx: number): void {
    onDotClick(this, idx)
  }

  /** Card activation — side cards reposition, front card navigates. */

  onCardClick(item: CardStackItem, idx: number): void {
    onCardClick(this, item, idx)
  }

  /** Toggles the all-projects index overlay. */

  toggleIndex(): void {
    toggleIndex(this)
  }

  /** Closes the index overlay. */

  closeIndex(): void {
    closeIndex(this)
  }

  /** Delegated keydown — arrows step the fan, Escape closes the index. */

  onKeyDown(e: Event): void {
    onKeyDown(this, e)
  }

  /** Pointer-down drag arm — see cardstack/gestures.ts. */

  onPointerDown(e: Event): void {
    onPointerDown(this, e)
  }

  /** Pointer-move drag tracking — see cardstack/gestures.ts. */

  onPointerMove(e: Event): void {
    onPointerMove(this, e)
  }

  /** Pointer-up/cancel settle — see cardstack/gestures.ts. */

  onPointerEnd(e: Event): void {
    onPointerEnd(this, e)
  }

  /** JSX template for the component's shadow DOM. */

  override render() {
    return renderCardStack(this)
  }
}

// Registration guard: define() throws on duplicate tag — `get` check keeps
// module re-evaluation (HMR, coverage re-imports) safe.
if (!customElements.get(COMPONENT_TAGS.CARD_STACK)) {
  customElements.define(COMPONENT_TAGS.CARD_STACK, CardStack)
}
