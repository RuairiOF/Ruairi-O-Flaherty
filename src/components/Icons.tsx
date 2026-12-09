// The few line icons on the site, drawn on the same 16 px grid with a 1.5 px stroke.

export function ArrowRight({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`arrow ${className}`}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2 8 H13 M9 4 L13 8 L9 12" />
    </svg>
  )
}

export function ArrowOut({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`arrow arrow--out ${className}`}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 12 L12 4 M5.5 4 H12 V10.5" />
    </svg>
  )
}
