import type { Photo } from './types'

// The Photos page: sharp, well-lit shots of printed work only, all 3:4 portrait so the grid stays even
// (20 photos: 2, 4 or 5 to a row).

const files: [file: string, alt: string][] = [
  [
    'SprunkeColaMain.webp',
    'Two printed miniature vending machines, one red and one green',
  ],
  [
    '5CB5E1DB-5914-4C4E-94C2-75D414B3FBF0.webp',
    'Purple and yellow printed arcade machine model',
  ],
  ['IMG_1484.webp', 'Green miniature vending machine beside a printer'],
  ['IMG_1492.webp', 'Blue printed arcade machine model with reels'],
  ['IMG_2856.webp', 'Black printed face mask'],
  ['IMG_2864.webp', 'Clear dome with a blue light and printed parts inside'],
  ['IMG_0129.webp', 'Teal printed game-console character with legs'],
  ['IMG_3027.webp', 'Grey and green printed gadget with a red band'],
  ['IMG_0667.webp', 'Red miniature vending machine with a lit sign'],
  ['IMG_1481.webp', 'Orange miniature vending machine on a print bed'],
  ['IMG_1482.webp', 'Red miniature vending machine on a print bed'],
  ['IMG_4122.webp', 'Grey and green gadget with a red band on a desk'],
  ['IMG_1504.webp', 'Beige printed tower model on legs, beside plants'],
  [
    'IMG_0633.webp',
    'Black printed wireless charging pad with an engraved pattern',
  ],
  ['IMG_2600.webp', 'Green swirl printed lamp with a cable'],
  ['IMG_1320.webp', 'White printed keyring charm with a pink gem'],
  ['IMG_2206.webp', 'Three black and grey printed badges'],
  ['IMG_3077.webp', 'Green printed climbing hold with a name plate'],
  ['IMG_3078.webp', 'Turtle keyring with a green, white and orange shell'],
  ['IMG_1236.webp', 'Black and yellow printed canister prop'],
]

export const galleryPhotos: Photo[] = files.map(([file, alt]) => ({
  src: `/images/photos/gallery/${file}`,
  alt,
}))
