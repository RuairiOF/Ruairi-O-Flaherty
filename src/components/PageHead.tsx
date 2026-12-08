import type { ReactNode } from 'react'
import { ScaleRule } from './Marks'

interface PageHeadProps {
  title: string
  lead?: ReactNode
  children?: ReactNode
}

/** The head of every inner page: title, a plain lead and a drafted rule. */
export function PageHead({ title, lead, children }: PageHeadProps) {
  return (
    <header className="page-head wrap">
      <h1 className="page-head__title t-h1">{title}</h1>
      {lead && <p className="page-head__lead t-lead">{lead}</p>}
      {children}
      <ScaleRule className="page-head__rule" />
    </header>
  )
}
