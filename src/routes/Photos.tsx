import { useRef, useState } from 'react'
import { Lightbox } from '../components/Lightbox'
import { SEO } from '../components/SEO'
import { PageHead } from '../components/ui/Heads'
import { PhotoRows } from '../components/ui/PhotoRows'
import { galleryPhotos } from '../content/photos'
import { getStaticSeoPage } from '../content/seo-pages'
import { useReveal } from '../lib/reveal'

export function Photos() {
  const seo = getStaticSeoPage('/photos')
  const ref = useRef<HTMLDivElement>(null)
  useReveal(ref)
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div ref={ref}>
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
        title="Photos"
        lead="Things I’ve designed and printed, most of them for ROF’s 3D."
        meta={`${galleryPhotos.length} photos`}
      />
      <section className="wrap photos" aria-label="Photos">
        <PhotoRows
          photos={galleryPhotos}
          rowHeight={(w) => (w < 600 ? 180 : w < 1100 ? 260 : 340)}
          onOpen={setOpen}
          eager={6}
        />
      </section>
      <Lightbox items={galleryPhotos} index={open} onClose={() => setOpen(null)} onNavigate={setOpen} />
    </div>
  )
}
