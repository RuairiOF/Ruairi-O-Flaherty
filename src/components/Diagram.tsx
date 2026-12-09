import type { Diagram as DiagramData, DiagramStep } from '../content/types'

/** A drawn diagram: steps on a line, or two routes compared. The lines draw on when it comes into view. */
export function Diagram({ diagram }: { diagram: DiagramData }) {
  return (
    <section
      className={`diagram diagram--${diagram.kind} reveal`}
      aria-labelledby={`diagram-${diagram.kind}`}
    >
      <div className="diagram__head">
        <h2 id={`diagram-${diagram.kind}`} className="t-h2">
          {diagram.title}
        </h2>
        <p className="t-body t-muted">{diagram.intro}</p>
      </div>
      {diagram.kind === 'steps' ? (
        <Steps steps={diagram.steps} />
      ) : (
        <div className="diagram__routes">
          <Route
            label="Through the distributors"
            steps={diagram.steps}
            dashed
          />
          {diagram.direct && (
            <Route label="Direct from the factory" steps={diagram.direct} />
          )}
        </div>
      )}
      {diagram.note && (
        <p className="diagram__note t-small t-muted">{diagram.note}</p>
      )}
    </section>
  )
}

function Steps({ steps }: { steps: DiagramStep[] }) {
  return (
    <ol className="steps" style={{ ['--n' as string]: steps.length }}>
      {steps.map((s, i) => (
        <li
          key={s.title}
          className="steps__item"
          style={{ ['--i' as string]: i }}
        >
          <span className="steps__node" aria-hidden="true" />
          <h3 className="steps__title">{s.title}</h3>
          <p className="steps__text">{s.text}</p>
          {s.status && <p className="steps__status">{s.status}</p>}
        </li>
      ))}
    </ol>
  )
}

function Route({
  label,
  steps,
  dashed = false,
}: {
  label: string
  steps: DiagramStep[]
  dashed?: boolean
}) {
  return (
    <div className={`route${dashed ? ' route--long' : ' route--direct'}`}>
      <p className="route__label">{label}</p>
      <ol className="route__stops" style={{ ['--n' as string]: steps.length }}>
        {steps.map((s, i) => (
          <li
            key={s.title}
            className="route__stop"
            style={{ ['--i' as string]: i }}
          >
            <span className="route__node" aria-hidden="true" />
            <span className="route__title">{s.title}</span>
            <span className="route__text">{s.text}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
