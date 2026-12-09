// Shared-element page transitions for the prints. Only the picture you followed carries a view-transition-name:
// on the page you leave it is set as you click, on the page you arrive at it is rendered. Any other link click
// clears both, so no stray named picture floats over a page transition.

let pending: string | null = null

/** The transition name for a picture on the page being rendered, if it is the one being followed. */
export function morphName(name: string): string | undefined {
  return pending === name ? name : undefined
}

/** From a link's click handler: name the picture clicked from, and the one to arrive at. */
export function morph(name: string, from: Element | null | undefined): void {
  clearMorph()
  pending = name
  if (from instanceof HTMLElement) {
    from.style.setProperty('view-transition-name', name)
    from.style.setProperty('view-transition-class', 'art')
  }
}

export function clearMorph(): void {
  pending = null
  if (typeof document === 'undefined') return
  document
    .querySelectorAll<HTMLElement>('[data-morph]')
    .forEach(el => {
      el.style.removeProperty('view-transition-name')
      el.style.removeProperty('view-transition-class')
    })
}

/** Every link click starts by forgetting the last followed picture (the link's own handler may then set one). */
export function watchMorphs(): () => void {
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element | null)?.closest?.('a[href]')) clearMorph()
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
