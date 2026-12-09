import { useEffect, useLayoutEffect } from 'react'

/** useLayoutEffect in the browser, useEffect while prerendering (where neither runs). */
export const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect
