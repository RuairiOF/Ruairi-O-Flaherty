/** Printer's crop marks around a picture, drawn just outside its corners. */
export function CropMarks() {
  return <span className="crop" aria-hidden="true" />
}

/** A registration target: a circle with a cross through it. */
export function Target({ className = '' }: { className?: string }) {
  return (
    <svg className={`target ${className}`.trim()} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="5.5" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M10 0v20M0 10h20" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}
