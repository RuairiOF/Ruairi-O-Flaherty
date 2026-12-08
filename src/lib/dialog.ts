import { useEffect, type RefObject } from 'react'

/*
 * Shared dialog hooks. They live here rather than in Lightbox.tsx so that the
 * navigation can use them without pulling the photo viewer and the image
 * manifest into every page's bundle.
 */

let scrollLocks = 0
let savedOverflow = ''

/**
 * Locks body scroll while `active`. Safe to nest: only the first lock saves
 * the page's own overflow value and only the last release restores it, so two
 * dialogs closing at once (for example on Back) never leave the page frozen.
 */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    if (scrollLocks === 0) {
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    scrollLocks += 1
    return () => {
      scrollLocks -= 1
      if (scrollLocks === 0) document.body.style.overflow = savedOverflow
    }
  }, [active])
}

const FOCUSABLE =
  'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

/** Focusable and actually on screen (display: none and visibility: hidden drop out). */
const visible = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'

/** Traps Tab focus inside `ref` while `active`; restores focus on release. */
export function useFocusTrap(ref: RefObject<HTMLElement>, active: boolean) {
  useEffect(() => {
    if (!active || !ref.current) return
    const container = ref.current
    const previouslyFocused = document.activeElement as HTMLElement | null

    // start on the element marked data-autofocus, or else the first one
    const start =
      container.querySelector<HTMLElement>('[data-autofocus]') ??
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).find(visible)
    // wait a frame: the target may only become visible as the dialog opens
    const raf = requestAnimationFrame(() => start?.focus({ preventScroll: true }))

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible)
      if (focusable.length === 0) return
      const firstEl = focusable[0]
      const lastEl = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault()
        lastEl.focus()
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault()
        firstEl.focus()
      }
    }

    container.addEventListener('keydown', onKeyDown)
    return () => {
      cancelAnimationFrame(raf)
      container.removeEventListener('keydown', onKeyDown)
      // back to where the reader was, unless focus has already moved somewhere real
      if (previouslyFocused && (document.activeElement === document.body || container.contains(document.activeElement))) {
        previouslyFocused.focus({ preventScroll: true })
      }
    }
  }, [ref, active])
}
