/**
 * The site's mark: a fluted column in section, as a column is drawn on a
 * plan, with its centre marked. Twenty flutes, as on a Doric column.
 */
const FLUTES = 'M12.00 3.20A2.6 2.6 0 0 0 14.72 3.63A2.6 2.6 0 0 0 17.17 4.88A2.6 2.6 0 0 0 19.12 6.83A2.6 2.6 0 0 0 20.37 9.28A2.6 2.6 0 0 0 20.80 12.00A2.6 2.6 0 0 0 20.37 14.72A2.6 2.6 0 0 0 19.12 17.17A2.6 2.6 0 0 0 17.17 19.12A2.6 2.6 0 0 0 14.72 20.37A2.6 2.6 0 0 0 12.00 20.80A2.6 2.6 0 0 0 9.28 20.37A2.6 2.6 0 0 0 6.83 19.12A2.6 2.6 0 0 0 4.88 17.17A2.6 2.6 0 0 0 3.63 14.72A2.6 2.6 0 0 0 3.20 12.00A2.6 2.6 0 0 0 3.63 9.28A2.6 2.6 0 0 0 4.88 6.83A2.6 2.6 0 0 0 6.83 4.88A2.6 2.6 0 0 0 9.28 3.63A2.6 2.6 0 0 0 12.00 3.20Z'

export function ColumnMark({ className = '' }: { className?: string }) {
  return (
    <svg className={`mark ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true">
      <path d={FLUTES} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="bevel" />
      <path d="M12 9.8v4.4M9.8 12h4.4" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  )
}
