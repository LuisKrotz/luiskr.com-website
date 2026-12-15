/**
 * @file cardstack/autoplay.ts — the deck's autoplay: a 10-second
 * countdown per card drawn as a compositor SVG stroke-dashoffset light
 * along the active card's border and the transport button's rim. The
 * play/pause transport is the only manual control: any navigation —
 * prev/next/dots, side-card click, a committed drag/swipe, the
 * view-all index — kills autoplay entirely (the light hides) until
 * the user re-arms it. Off-screen visibility, tab-hidden state, and
 * open page overlays all hold the countdown via syncAutoHold() so an
 * unseen or covered deck never burns frames or advances behind a modal.
 */

import { ARIA_ATTRS } from '@core/tokens/attrs/aria.js'
import { CHAR_STRINGS } from '@core/tokens/strings/chars.js'
import { CARD_STACK_CLASSES } from '@core/tokens/classes/card-stack.js'
import { CARD_STACK_SELECTORS } from '@core/tokens/selectors/card-stack.js'
import { CARD_STACK_CSS_PROPS } from '@core/tokens/css/card-stack.js'
import { CARD_STACK_LAYOUT } from '@core/tokens/motion/card-stack.js'
import { goTo } from './interactions.js'
import { holdBurns } from './info.js'
import { autoElapsed } from './timer.js'
import type { CardStack } from '../CardStack.js'

/**
 * Publishes the countdown state to the DOM: the section's --auto /
 * --auto-paused / --auto-lap modifiers drive the SVG border light's
 * visibility, freeze, and lap-rollover restart, --card-stack-timer-delay
 * syncs the CSS stroke animation with the banked clock on arm/resume/lap
 * edges (zero per-frame JS writes), and the transport button's --armed
 * class + aria-label swap the pause-bars/play-triangle glyph.
 * @param host The CardStack element.
 */
export function applyAutoChrome(host: CardStack): void {
  const section = host.$(CARD_STACK_SELECTORS.CARD_STACK) as HTMLElement | null

  section?.classList.toggle(CARD_STACK_CLASSES.CARD_STACK_AUTO, host._autoOn)

  section?.classList.toggle(
    CARD_STACK_CLASSES.CARD_STACK_AUTO_PAUSED,
    host._autoOn && (host._autoPaused || host._autoHeld)
  )

  section?.classList.toggle(CARD_STACK_CLASSES.CARD_STACK_AUTO_LAP, host._autoOn && host._autoLap)

  if (section) {
    if (host._autoOn) {
      section.style.setProperty(
        CARD_STACK_CSS_PROPS.CARD_STACK_TIMER_DELAY,
        `${CHAR_STRINGS.DASH}${Math.round(host._autoBank)}${CHAR_STRINGS.MS}`
      )
    } else {
      section.style.removeProperty(CARD_STACK_CSS_PROPS.CARD_STACK_TIMER_DELAY)
    }
  }

  const btn = host.$(CARD_STACK_SELECTORS.CARD_STACK_AUTOPLAY)

  const running = host._autoOn && !host._autoPaused

  btn?.classList.toggle(CARD_STACK_CLASSES.CARD_STACK_AUTOPLAY_ARMED, running)

  btn?.setAttribute(ARIA_ATTRS.ARIA_LABEL, running ? host._t.autoplayPause : host._t.autoplayPlay)
}

/**
 * Combines the three independent hold causes (offscreen IO, hidden tab,
 * open page overlay) so releasing one cause never unfreezes autoplay or
 * card burns while another hold cause is still active.
 * @param host The CardStack element.
 */
export function syncAutoHold(host: CardStack): void {
  holdAutoplay(host, host._autoOffscreen || host._autoTabHidden || host._autoOverlay)

  holdBurns(host, host._autoOffscreen || host._autoOverlay)
}

/**
 * The autoplay eligibility gate — the countdown is a fan-tier surface
 * only: the stacked mobile/tablet layouts get no countdown, no border
 * light, and no transport button (the stylesheet hides it under the
 * same 1280 boundary). Arms and the transport both check this so a
 * stacked tier can never start the clock.
 * @param host The CardStack element.
 * @returns True on a desktop fan tier with a populated deck.
 */
export function autoplayAllowed(host: CardStack): boolean {
  return host.deckItems.length > 0 && host._tier?.STACKED === false
}

/**
 * (Re)starts the countdown clock — clears any pending tick and arms a
 * fresh timeout for the banked remainder. The DOM light needs no kick:
 * its animation's start/resume follows the section modifiers.
 * @param host The CardStack element.
 */
function restartClock(host: CardStack): void {
  if (host._autoTimer) clearTimeout(host._autoTimer)

  host._autoT0 = performance.now()

  host._autoTimer = setTimeout(() => autoTick(host), CARD_STACK_LAYOUT.AUTOPLAY_MS - host._autoBank)
}

/**
 * Arms the countdown from zero on the current card — the deck's
 * auto-start on mount (gated on reduced-motion by the caller) and the
 * play control's restart after a full stop.
 * @param host The CardStack element.
 */
export function armAutoplay(host: CardStack): void {
  if (!autoplayAllowed(host)) return

  host._autoOn = true

  host._autoPaused = false

  host._autoHeld = false

  host._autoBank = 0

  restartClock(host)

  applyAutoChrome(host)
}

/**
 * The countdown's expiry — advances the fan one card and re-arms.
 * goTo() itself never kills autoplay (the manual-nav wrappers do), so
 * the orbit light hand-off is just the new front card's --active
 * modifier: its DOM timer span starts orbiting the moment the class
 * lands, in lockstep with this re-armed clock.
 * @param host The CardStack element.
 */
function autoTick(host: CardStack): void {
  host._autoTimer = null

  if (!host._autoOn || host._autoPaused || host._autoHeld) return

  host._autoBank = 0

  host._autoLap = !host._autoLap

  goTo(host, host.activeIdx + 1)

  // goTo can't flip _autoOn — stopAutoplay only runs inside measure()
  // (resize), which the goTo path never invokes.
  restartClock(host)

  applyAutoChrome(host)
}

/**
 * The play/pause transport: running → pause (banks the in-flight span,
 * the light freezes mid-orbit); paused → resume (the light continues
 * from its frozen point); off → a fresh 10s arm on the current card.
 * @param host The CardStack element.
 */
export function toggleAutoplay(host: CardStack): void {
  if (!autoplayAllowed(host)) return

  if (host._autoOn && !host._autoPaused) {
    host._autoBank = autoElapsed(host)

    host._autoPaused = true

    if (host._autoTimer) {
      clearTimeout(host._autoTimer)

      host._autoTimer = null
    }
  } else if (host._autoOn && host._autoPaused) {
    host._autoPaused = false

    restartClock(host)
  } else {
    armAutoplay(host)

    return
  }

  applyAutoChrome(host)
}

/**
 * Kills autoplay entirely — the manual-nav response (prev/next/dots,
 * card click, committed drag, view-all). The light hides and the bank
 * resets, so the next play starts a fresh countdown.
 * @param host The CardStack element.
 */
export function stopAutoplay(host: CardStack): void {
  if (!host._autoOn && !host._autoPaused) return

  host._autoOn = false

  host._autoPaused = false

  host._autoHeld = false

  host._autoBank = 0

  if (host._autoTimer) {
    clearTimeout(host._autoTimer)

    host._autoTimer = null
  }

  applyAutoChrome(host)
}

/**
 * The visibility hold — the section IO and the document's
 * visibilitychange freeze a running countdown while the deck can't be
 * seen (banked like a pause, but resuming by itself when the surface
 * returns — a user pause stays paused). The frozen state shares the
 * --auto-paused paint (a held light looks identical to a paused one).
 * @param host The CardStack element.
 * @param held True while the deck is off-screen/tab-hidden.
 */
export function holdAutoplay(host: CardStack, held: boolean): void {
  if (!host._autoOn) return

  if (held === host._autoHeld) return

  host._autoHeld = held

  if (held && !host._autoPaused) {
    host._autoBank = autoElapsed(host)

    if (host._autoTimer) {
      clearTimeout(host._autoTimer)

      host._autoTimer = null
    }
  } else if (!held && !host._autoPaused) {
    restartClock(host)
  }

  applyAutoChrome(host)
}
