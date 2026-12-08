import { FILM } from '../../content/film'
import { CHAPTERS, HERO } from '../../content/home'
import { Figure } from '../ui/Figure'
import { frameUrl, posterUrl } from './frames'

/**
 * The opening for readers who prefer less motion or are saving data, and for
 * browsers that cannot show the film: the same words, with stills from the
 * film beside them.
 */
export function StaticIntro() {
  return (
    <section className="intro" aria-labelledby="intro-title">
      <div className="wrap">
        <div className="intro__head">
          <h1 className="intro__name t-display" id="intro-title">
            Ruairí <br />
            O’Flaherty
          </h1>
          <p className="intro__lead t-lead">
            {HERO.lead[0]} <br />
            {HERO.lead[1]}
          </p>
        </div>
        <Figure className="intro__poster" caption={FILM.caption}>
          <span className="img intro__img">
            <picture>
              <source type="image/avif" srcSet={frameUrl('desktop', 0)} />
              <img
                className="img__el"
                data-loaded=""
                src={posterUrl('desktop')}
                alt=""
                width={1920}
                height={1080}
                decoding="async"
                {...{ fetchpriority: 'high' }}
              />
            </picture>
          </span>
        </Figure>
        <ol className="intro__chapters">
          {CHAPTERS.map((c) => {
            const mid = (c.at[0] + c.at[1]) / 2
            return (
              <li key={c.id} className="intro__ch">
                <span className="img intro__still">
                  <img
                    className="img__el"
                    data-loaded=""
                    src={frameUrl('desktop', mid * (FILM.frames - 1))}
                    alt=""
                    width={1920}
                    height={1080}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      // no AVIF: the words stand on their own
                      e.currentTarget.parentElement?.setAttribute('hidden', '')
                    }}
                  />
                </span>
                <div className="intro__ch-text">
                  <p className="film__ch-label">
                    <span className="num">{c.index}</span>
                    {c.label}
                  </p>
                  <h2 className="intro__ch-title t-h3">{c.title}</h2>
                  <p className="intro__ch-body">{c.body}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
