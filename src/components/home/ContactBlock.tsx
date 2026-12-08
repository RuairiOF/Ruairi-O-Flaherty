import { CONTACT } from '../../content/home'
import { useDublinTime } from '../../lib/time'
import { ArrowOut } from '../ui/Icons'
import { CopyEmail } from './CopyEmail'

/** The email address, large, with the other ways to reach me underneath. Used on the homepage and the Contact page. */
export function ContactBlock() {
  const time = useDublinTime()
  return (
    <div className="cblock">
      <div className="cblock__main" data-reveal>
        <a className="cblock__email" href={`mailto:${CONTACT.email}`}>
          {CONTACT.email}
        </a>
        <div className="cblock__actions">
          <CopyEmail email={CONTACT.email} />
          <a className="go" href={`mailto:${CONTACT.email}`}>
            Open in your mail app
          </a>
        </div>
      </div>
      <dl className="spec cblock__spec" data-reveal>
        <div className="spec__row">
          <dt>LinkedIn</dt>
          <dd>
            <a className="link" href={CONTACT.linkedin} target="_blank" rel="noreferrer">
              in/ruairioflaherty
              <ArrowOut className="cblock__out" />
            </a>
          </dd>
        </div>
        <div className="spec__row">
          <dt>GitHub</dt>
          <dd>
            <a className="link" href={CONTACT.github} target="_blank" rel="noreferrer">
              RuairiOF
              <ArrowOut className="cblock__out" />
            </a>
          </dd>
        </div>
        <div className="spec__row">
          <dt>Based in</dt>
          <dd>Dublin, Ireland</dd>
        </div>
        <div className="spec__row">
          <dt>Time in Dublin</dt>
          <dd className="num">{time}</dd>
        </div>
      </dl>
    </div>
  )
}
