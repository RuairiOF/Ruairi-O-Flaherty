import type { CSSProperties } from 'react'
import { ai } from '../content/ai'
import { PageHead } from '../components/PageHead'
import { Img } from '../components/Img'
import { Closing } from '../components/Closing'
import { useReveals } from '../lib/reveal'

/** A short page on the assistant ROF runs: what it does, then the harness under it as a drawn diagram. */
export default function AI() {
  const ref = useReveals<HTMLDivElement>()
  const h = ai.harness
  return (
    <div ref={ref} className="page">
      <PageHead title={ai.title} lead={ai.lead} />

      <section className="wrap ai-parts" aria-label="What it does">
        <figure className="ai-parts__art art art--develop reveal">
          <Img
            src={ai.art.src}
            alt={ai.art.alt}
            sizes="(min-width: 900px) 42vw, 100vw"
            className="art__img"
          />
        </figure>
        <ol className="ai-parts__list">
          {ai.parts.map((p, i) => (
            <li
              key={p.id}
              className="ai-part reveal"
              style={{ '--i': i } as CSSProperties}
            >
              <h2 className="t-h3">{p.title}</h2>
              <p className="t-body">{p.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap harness" aria-labelledby="harness-title">
        <div className="harness__text reveal">
          <h2 id="harness-title" className="t-h2">
            {h.title}
          </h2>
          <div className="prose t-body">
            {h.text.map(t => (
              <p key={t.slice(0, 24)}>{t}</p>
            ))}
          </div>
        </div>
        <figure
          className="stack reveal"
          aria-label="Diagram of the harness: the models at the top, the harness layer in the middle, then the tools and the jobs it runs"
        >
          <StackRow label="Models" items={h.engines} i={0} />
          <StackRow label="Harness" items={h.layer} i={1} strong />
          <StackRow label="Tools" items={h.tools} i={2} />
          <StackRow label="Jobs" items={h.jobs} i={3} />
        </figure>
      </section>

      <Closing variant="page" />
    </div>
  )
}

function StackRow({
  label,
  items,
  i,
  strong = false,
}: {
  label: string
  items: string[]
  i: number
  strong?: boolean
}) {
  return (
    <div
      className={`stack__row${strong ? ' stack__row--strong' : ''}`}
      style={{ '--i': i } as CSSProperties}
    >
      <p className="stack__label t-small">{label}</p>
      <ul
        className="stack__items"
        style={{ '--n': items.length } as CSSProperties}
      >
        {items.map(x => (
          <li key={x} className="stack__item t-ui">
            {x}
          </li>
        ))}
      </ul>
    </div>
  )
}
