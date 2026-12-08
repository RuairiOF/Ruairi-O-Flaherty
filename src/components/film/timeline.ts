import { FILM_SECONDS } from '../../content/film'
import type { FilmProfile } from './frames'

/**
 * How scrolling maps onto the film. Scroll is measured in screen heights
 * ("vh"): a short hold on the opening frame, then the film at an even pace,
 * a hold on the last frame and, on landscape screens, the film shrinking into
 * a picture beside the About text. Everything is worked out from the film's
 * length, so a new film needs no changes here.
 */
export interface Plan {
  hero: number
  film: number
  end: number
  outro: number
  outroHold: number
  total: number
}

export function planFor(profile: FilmProfile): Plan {
  const desktop = profile === 'desktop'
  const hero = desktop ? 0.35 : 0.3
  // about 2.3 seconds of footage per screen of scrolling
  const film = FILM_SECONDS * (desktop ? 0.44 : 0.4)
  const end = desktop ? 0.3 : 0.35
  const outro = desktop ? 1.1 : 0
  const outroHold = desktop ? 0.6 : 0
  return { hero, film, end, outro, outroHold, total: hero + film + end + outro + outroHold }
}

export interface Sample {
  /** Share of the film played, 0 to 1. */
  t: number
  /** 0 until the film has finished, then 0 to 1 as it becomes a picture. */
  outro: number
  /** Share of the opening hold scrolled through (the hero clears as this reaches 1). */
  hero: number
}

export function sampleAt(plan: Plan, vh: number): Sample {
  const hero = Math.max(0, Math.min(1, vh / Math.max(0.001, plan.hero)))
  const into = vh - plan.hero
  const t = Math.max(0, Math.min(1, into / plan.film))
  const past = into - plan.film - plan.end
  const outro = plan.outro > 0 ? Math.max(0, Math.min(1, past / plan.outro)) : 0
  return { t, outro, hero }
}

/** The scroll position (vh from the top of the section) at which the film reaches share t. */
export function vhAt(plan: Plan, t: number): number {
  return plan.hero + Math.max(0, Math.min(1, t)) * plan.film
}

/** "00:12.4" */
export const timecode = (seconds: number) => {
  const s = Math.max(0, seconds)
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${(s - m * 60).toFixed(1).padStart(4, '0')}`
}
