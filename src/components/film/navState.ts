import { useSyncExternalStore } from 'react'

export type Tone = 'ink' | 'light'

/** What the film tells the navigation bar about the picture under each part of it. */
export interface FilmNavState {
  brand: Tone
  links: Tone
  time: Tone
}

const INITIAL: FilmNavState = { brand: 'ink', links: 'ink', time: 'ink' }
let state: FilmNavState = INITIAL
const listeners = new Set<() => void>()

export function setFilmNav(patch: Partial<FilmNavState>) {
  const keys = Object.keys(patch) as (keyof FilmNavState)[]
  if (keys.every((k) => state[k] === patch[k])) return
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn())
}

export function resetFilmNav(patch: Partial<FilmNavState> = {}) {
  state = { ...INITIAL, ...patch }
  listeners.forEach((fn) => fn())
}

export const getFilmNav = () => state

function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useFilmNav(): FilmNavState {
  return useSyncExternalStore(subscribe, getFilmNav, getFilmNav)
}
