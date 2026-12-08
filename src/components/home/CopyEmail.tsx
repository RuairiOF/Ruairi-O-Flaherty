import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from '../ui/Icons'

/** Copies the address; the button keeps its width whichever label it shows. */
export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email)
    } catch {
      window.location.href = `mailto:${email}`
      return
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2000)
  }
  return (
    <>
      <button type="button" className={`copy${copied ? ' is-done' : ''}`} onClick={copy} aria-label={`Copy ${email}`}>
        {/* both labels take up room, so the button is as wide as the longer one */}
        <span className="copy__face copy__face--idle" aria-hidden="true">
          <Copy />
          Copy address
        </span>
        <span className="copy__face copy__face--done" aria-hidden="true">
          <Check />
          Copied
        </span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? 'Email address copied' : ''}
      </span>
    </>
  )
}
