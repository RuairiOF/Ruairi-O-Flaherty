import { SEO } from '../components/SEO'
import { ContactBlock } from '../components/home/ContactBlock'
import { Figure } from '../components/ui/Figure'
import { PageHead } from '../components/ui/Heads'
import { Img } from '../components/ui/Img'
import { getStaticSeoPage } from '../content/seo-pages'

export function Contact() {
  const seo = getStaticSeoPage('/contact')
  return (
    <div>
      <SEO
        title={seo?.title}
        description={seo?.description}
        keywords={seo?.keywords}
        image={seo?.image}
        imageAlt={seo?.imageAlt}
        url={seo?.path}
        type={seo?.type}
        structuredData={seo?.structuredData}
      />
      <PageHead
        title="Contact"
        lead="Email is the best way to reach me, about a project, a placement or anything else."
        meta="Dublin, Ireland"
      />
      <section className="wrap contact-page">
        <div className="contact-page__main">
          <ContactBlock />
        </div>
        <Figure className="contact-page__plate">
          <Img src="/images/plates/colonnade.webp" alt="" ratio={4 / 5} position="62% 50%" sizes="(min-width: 1000px) 30vw, 100vw" />
        </Figure>
      </section>
    </div>
  )
}
