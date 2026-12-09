import { galleryPhotos } from '../content/photos'
import { PageHead } from '../components/PageHead'
import { Gallery } from '../components/Gallery'
import { Closing } from '../components/Closing'
import { useReveals } from '../lib/reveal'

export default function Photos() {
  const ref = useReveals<HTMLDivElement>()
  return (
    <div ref={ref} className="page">
      <PageHead
        title="Photos"
        lead="Printed work, photographed as it came off the printers."
      />
      <section className="wrap photos" aria-label="Photos">
        <Gallery
          photos={galleryPhotos}
          columns={[2, 4, 5]}
          label="Photos of printed work"
        />
      </section>
      <Closing variant="page" />
    </div>
  )
}
