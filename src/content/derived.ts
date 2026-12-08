import type { Span } from '../types'
import { cvData } from './cv'

/** "Walls Construction" -> "walls-construction", for anchors on the Experience page. */
export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export interface SpanRow {
  key: string
  label: string
  sub?: string
  span: Span
  href?: string
}

/**
 * Roles drawn to scale, newest first: on the homepage only the ones with a
 * summary, on the Experience page all of them. The degree runs alongside.
 */
export function timelineRows(all = false): SpanRow[] {
  const roles: SpanRow[] = cvData.experience
    .filter((e) => e.span && (all || e.summary))
    .map((e) => ({ key: slugify(e.company), label: e.company, sub: e.dates, span: e.span as Span }))
  const ucd = cvData.education.find((e) => e.span)
  if (ucd) roles.push({ key: 'ucd', label: 'UCD', sub: 'Mechanical engineering', span: ucd.span as Span })
  return roles.sort((a, b) => b.span[0] - a.span[0])
}
