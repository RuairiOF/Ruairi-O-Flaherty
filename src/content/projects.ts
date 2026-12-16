import type { Project } from './types'

// One entry per project, in the order they appear on the site.
// Adding a project: add an entry here and make its art with
// `make.py` in ~/Projects/site-art/cyanotype (see README, "Adding a project").

const gallery = (file: string, alt: string) => ({
  src: `/images/photos/gallery/${file}`,
  alt,
})

const sheet = (n: string, alt: string) => ({
  src: `/images/photos/dcg/sheet-${n}.webp`,
  alt: `DCG portfolio, sheet ${Number(n)}: ${alt}`,
})

export const projects: Project[] = [
  {
    slug: 'rofs-3d',
    title: 'ROF’s 3D',
    summary:
      'A 3D-printing shop run on eight printers, with more than 1,000 orders shipped.',
    kind: '3D-printing shop',
    art: {
      src: '/images/art/rofs-3d.webp',
      alt: 'Cyanotype of a printed vase, a gear, a bracket and a coil of filament beside a print nozzle',
    },
    facts: [
      {
        label: 'Work',
        value: 'Design, printing, the shop and customer support',
      },
      { label: 'Setup', value: 'Eight printers running in batches' },
      { label: 'Orders', value: 'More than 1,000 shipped' },
      {
        label: 'Videos',
        value: 'TikTok, @rofs3d.com',
        href: 'https://www.tiktok.com/@rofs3d.com',
      },
    ],
    body: [
      'ROF’s 3D began with one printer and a few product ideas. I modelled the parts, tested the prints and listed the finished products online. As orders grew, so did the setup, to eight printers running in batches.',
      'The work covered CAD, slicing, scheduling print batches, checking finished parts, packing and customer support. Short videos of the printers at work brought in most of the customers.',
      'The shop passed 1,000 orders and €50,000 in revenue, with an average rating of 4.8 out of 5. Printing its postage labels one at a time is what led to EirPost.',
    ],
    links: [
      { label: 'Videos on TikTok', href: 'https://www.tiktok.com/@rofs3d.com' },
    ],
    photos: [
      gallery(
        'SprunkeColaMain.webp',
        'Two printed miniature vending machines, one red and one green'
      ),
      gallery(
        '5CB5E1DB-5914-4C4E-94C2-75D414B3FBF0.webp',
        'Purple and yellow printed arcade machine model'
      ),
      gallery('IMG_1492.webp', 'Blue printed arcade machine model with reels'),
      gallery(
        'IMG_1481.webp',
        'Orange miniature vending machine on a print bed'
      ),
      gallery('IMG_1482.webp', 'Red miniature vending machine on a print bed'),
      gallery(
        'IMG_1484.webp',
        'Green miniature vending machine beside a printer'
      ),
      gallery(
        'IMG_2864.webp',
        'Clear dome with a blue light and printed parts inside'
      ),
      gallery('IMG_2856.webp', 'Black printed face mask'),
      gallery('IMG_0129.webp', 'Teal printed game-console character with legs'),
      gallery('IMG_3027.webp', 'Grey and green printed gadget with a red band'),
      gallery('IMG_0667.webp', 'Red miniature vending machine with a lit sign'),
      gallery(
        'IMG_1504.webp',
        'Beige printed tower model on legs, beside plants'
      ),
    ],
    keywords: ['3D printing shop', 'batch production', 'product design'],
  },
  {
    slug: 'printbot',
    title: 'Printbot',
    summary:
      'Software that finds a 3D model, slices it and starts the print on a Bambu printer.',
    kind: 'Automated 3D printing',
    art: {
      src: '/images/art/printbot.webp',
      alt: 'Cyanotype of a printer hot end on its rails above a printed cone, beside a string-art ring',
    },
    facts: [
      { label: 'Type', value: 'Personal project' },
      { label: 'Written in', value: 'Python' },
      { label: 'Printers', value: 'Bambu Lab, over FTPS and MQTT' },
      {
        label: 'Status',
        value:
          'Search, slicing and printing work. CAD and shop orders in progress',
      },
    ],
    body: [
      'Printbot puts the repeated jobs of running several printers into one workflow. Describe a part and it searches Printables and Thingiverse, downloads the best match, slices it with a saved Bambu Studio or OrcaSlicer profile and sends it to a Bambu printer.',
      'Files go up over FTPS, and the print is started and watched over MQTT. A separate path designs simple parts in CAD, with the clearances, wall thickness, print orientation and supports a real print needs.',
      'It also makes string art. From an image it works out a thread path, then produces a preview, a printable frame and the print files. A shop-order prototype maps Shopify products to approved print files, queues jobs as orders come in and uses recent demand to decide how much stock to print.',
    ],
    diagram: {
      kind: 'steps',
      title: 'From a description to a print',
      intro:
        'Each stage hands its settings to the next, so a job keeps the same machine and material profile from start to finish.',
      steps: [
        {
          title: 'Describe the part',
          text: 'What it is, and any sizes that matter.',
          status: 'Working',
        },
        {
          title: 'Find or model it',
          text: 'Search Printables and Thingiverse, or design a simple part in CAD.',
          status: 'Search works, CAD in progress',
        },
        {
          title: 'Slice',
          text: 'A saved Bambu Studio or OrcaSlicer profile for the machine and material.',
          status: 'Working',
        },
        {
          title: 'Upload and start',
          text: 'FTPS for the file, MQTT to start the print and watch it.',
          status: 'Working',
        },
        {
          title: 'Keep stock up',
          text: 'Shopify orders queue jobs, and recent demand sets how much to print.',
          status: 'Prototype',
        },
      ],
    },
    keywords: ['Bambu Lab', 'MQTT', 'print automation', 'string art'],
  },
  {
    slug: 'eirpost',
    title: 'EirPost',
    summary:
      'An Post shipping labels and order fulfilment for small Irish online shops.',
    kind: 'Shipping for small shops',
    art: {
      src: '/images/art/eirpost.webp',
      alt: 'Cyanotype of three taped parcels with a blank label, beside a roll of tape',
    },
    facts: [
      { label: 'When', value: '2025 to now' },
      { label: 'For', value: 'Small online shops in Ireland' },
      {
        label: 'My part',
        value: 'Software, postage prices, support and invoices',
      },
      { label: 'Website', value: 'eirpost.ie', href: 'https://eirpost.ie' },
    ],
    body: [
      'EirPost connects small Irish online shops to An Post. It creates postage labels from shop orders and marks each order as fulfilled once it ships, so nobody has to copy addresses from one website to another.',
      'It started with the labels for ROF’s 3D orders, which were being typed into the postage website one parcel at a time.',
      'I work on the software, the postage prices, account setup, customer support and checking the shipping invoices.',
    ],
    links: [{ label: 'eirpost.ie', href: 'https://eirpost.ie' }],
    keywords: ['An Post', 'shipping labels', 'order fulfilment'],
  },
  {
    slug: 'sleeptracker100',
    title: 'SleepTracker100',
    summary:
      'A Raspberry Pi beside the bed that estimates sleep times from overnight audio.',
    kind: 'Sleep tracking on a Raspberry Pi',
    art: {
      src: '/images/art/sleeptracker.webp',
      alt: 'Cyanotype of a Raspberry Pi wired to a microphone, under a sound wave and a crescent moon',
    },
    facts: [
      { label: 'Type', value: 'Personal project' },
      { label: 'Hardware', value: 'Raspberry Pi' },
      { label: 'Software', value: 'Python and Supabase' },
      { label: 'Status', value: 'Recording works. A dashboard is next' },
    ],
    body: [
      'SleepTracker100 is a Raspberry Pi experiment in sleep tracking. It records audio overnight and processes it the next morning to estimate when I fell asleep and when I woke up.',
      'Each night is stored on the Pi and in Supabase. There is also a voice-note feature for recording dreams, with a transcript and a short summary made from it.',
      'The next part is a dashboard for looking back over the stored nights and checking whether the estimates hold up.',
    ],
    photos: [
      {
        src: '/images/photos/SleepTracker_Rasspberry_Pi/SleepTracker_Rasspberry_Pi.webp',
        alt: 'The Raspberry Pi in a printed honeycomb case',
      },
      {
        src: '/images/photos/SleepTracker_Rasspberry_Pi/SleepTracker_Rasspberry_Pi_1.webp',
        alt: 'The printed honeycomb case from above',
      },
    ],
    keywords: ['Raspberry Pi', 'sleep tracking', 'audio processing'],
  },
  {
    slug: 'dcg-alarm-clock',
    title: 'ACWA alarm clock',
    summary:
      'A desk alarm clock designed in SolidWorks for my Leaving Cert DCG project, on an ocean theme.',
    kind: 'Leaving Cert DCG project',
    art: {
      src: '/images/art/dcg.webp',
      alt: 'Cyanotype of a round desk clock on two short legs beside a dive mask and rising air bubbles',
    },
    facts: [
      {
        label: 'Subject',
        value: 'Design and Communication Graphics, Leaving Cert 2023',
      },
      { label: 'Tools', value: 'SolidWorks and hand sketching' },
      { label: 'Size', value: 'Twelve A3 sheets' },
      { label: 'Grade', value: 'H1 in the subject' },
    ],
    body: [
      'The 2023 DCG student assignment was an alarm clock. I started by measuring and modelling an existing one, the Gingko Edge Light clock, in SolidWorks, and worked through how each part was built: revolves, a helix for the thread, a circular pattern for the buttons, an oblique cut for the slanted top.',
      'For my own design I took ocean exploration as the theme. The sheets go from a mood board through sketches of a diving bell, a scuba mask, a wetsuit and a turtle shell, to the shapes, textures and colours that came out of them.',
      'The final design, ACWA, is a round desk clock 145 mm across standing on two angled legs, with the battery and movement held in a rear pocket. It ends in a full set of working drawings, a section, detail views and rendered views.',
    ],
    links: [
      {
        label: 'Full portfolio, 300 dpi PDF (19 MB)',
        href: '/files/dcg-alarm-clock-portfolio-2023.pdf',
      },
    ],
    photosTitle: 'Portfolio sheets',
    photos: [
      sheet(
        '01',
        'Cover sheet with diving photos and a render of the finished clock'
      ),
      sheet(
        '02',
        'Primary research: photos and notes on existing alarm clocks'
      ),
      sheet(
        '03',
        'Secondary research: analogue against digital, features and colour'
      ),
      sheet(
        '04',
        'Compare and contrast sheet on the Gingko Edge Light alarm clock'
      ),
      sheet(
        '05',
        'Hand-drawn study of the Gingko Edge on black card, with the SolidWorks features used'
      ),
      sheet(
        '06',
        'Working drawings and exploded view of the modelled Gingko Edge'
      ),
      sheet('07', 'Exploration of the ocean theme with a mood board'),
      sheet(
        '08',
        'Development sketches: diving bell, scuba mask, wetsuit and turtle shell'
      ),
      sheet(
        '09',
        'Justification for the chosen solution, from dive mask to clock'
      ),
      sheet('10', 'ACWA concept sheet, drawn on blue card'),
      sheet(
        '11',
        'Working drawings, section, details and rendered views of the ACWA clock'
      ),
      sheet('12', 'References'),
    ],
    related: { label: 'Leaving Certificate', to: '/experience#leaving-cert' },
    keywords: [
      'DCG',
      'Design and Communication Graphics',
      'SolidWorks',
      'Leaving Cert project',
      'product design',
    ],
  },
  {
    slug: 'electric-dirt-bike-importing',
    title: 'Electric dirt bike importing',
    summary:
      'Two electric dirt bikes bought direct from the factory in China for close to half the Irish price.',
    kind: 'Buying direct from the factory',
    art: {
      src: '/images/art/dirt-bikes.webp',
      alt: 'Cyanotype of two electric dirt bikes in front of a shipping container, with a dashed shipping route from China to Ireland',
    },
    facts: [
      { label: 'Bikes', value: 'Sur-Ron Light Bee X and Talaria Sting MX4' },
      { label: 'Bought', value: 'Direct from the factory in China' },
      { label: 'Cost', value: 'Close to half the Irish price, with freight' },
      { label: 'Then', value: 'Ridden for a while, then sold on' },
    ],
    body: [
      'I wanted to try a Sur-Ron Light Bee X and a Talaria Sting MX4, but the Irish prices looked high. Following the bikes back, the route ran from the factory in China to a European company, then to the United States, back to Europe and on to an Irish shop, with a mark-up at every stop.',
      'So I ordered direct from the factory. They were Chinese-market versions with a Chinese-language display, so I checked the differences before ordering and set them up when they arrived. With freight and import costs included, they came to close to half the local price.',
      'I rode them for a while, since I like dirt bikes anyway, and then sold them on.',
    ],
    diagram: {
      kind: 'routes',
      title: 'Two ways to buy the same bike',
      intro:
        'The route the bikes took to an Irish shop, against ordering them direct.',
      steps: [
        { title: 'Factory in China', text: 'Where the bikes are made.' },
        { title: 'European company', text: 'The first distributor.' },
        { title: 'United States', text: 'Another stop, another mark-up.' },
        { title: 'Europe again', text: 'Back across the Atlantic.' },
        { title: 'Irish shop', text: 'The local price.' },
      ],
      direct: [
        { title: 'Factory in China', text: 'Ordered direct.' },
        { title: 'Freight and import', text: 'Shipping and import costs.' },
        { title: 'Ireland', text: 'Close to half the local price.' },
      ],
      note: 'The catch was the Chinese-market version: a Chinese-language display, checked before ordering.',
    },
    keywords: ['Sur-Ron Light Bee X', 'Talaria Sting MX4', 'direct import'],
  },
  {
    slug: 'cashew',
    title: 'Cashew',
    summary:
      'A contacts app with a memory, made by a team of three during Patch at Dogpatch Labs.',
    kind: 'Contacts app, Patch 2025',
    art: {
      src: '/images/art/cashew.webp',
      alt: 'Cyanotype of a microphone, a sound wave and a phone, with a fan of contact cards',
    },
    facts: [
      { label: 'When', value: 'Summer 2025' },
      { label: 'Programme', value: 'Patch at Dogpatch Labs, Dublin' },
      { label: 'Team', value: 'Three of us' },
      { label: 'Ended with', value: 'Demo day, August 2025' },
    ],
    body: [
      'Cashew was our team project during Patch, the summer programme at Dogpatch Labs in Dublin. After meeting someone, you record a short voice note. Cashew turns it into a contact card and reminds you to follow up.',
      'The programme gave us a fixed deadline to research the idea, build a version people could try and present it at demo day. I worked on user interviews and testing, on deciding what to build next and on the demo-day presentation. Feedback from users and mentors changed the plan as we went.',
    ],
    photos: [
      {
        src: '/images/photos/Patch_baltyboys.webp',
        alt: 'The Patch 2025 group outdoors',
      },
    ],
    related: { label: 'Patch at Dogpatch Labs', to: '/experience#patch' },
    keywords: ['Patch', 'Dogpatch Labs', 'demo day'],
  },
  {
    slug: 'nukacolaradio',
    title: 'Nuka-Cola Radio',
    summary:
      'Retro radios with Bluetooth, sourced from a factory and sold online. A past project, now paused.',
    kind: 'Bluetooth radios, paused',
    art: {
      src: '/images/art/nuka-cola-radio.webp',
      alt: 'Cyanotype of a retro radio with a tuning dial and aerial in front of an open box',
    },
    facts: [
      { label: 'Status', value: 'Paused' },
      {
        label: 'Product',
        value: 'Retro radio with Bluetooth and a rechargeable battery',
      },
      {
        label: 'My part',
        value: 'Sourcing, samples, freight, the shop and support',
      },
    ],
    body: [
      'Nuka-Cola Radio was a small online shop selling retro, game-inspired radios with Bluetooth, radio tuning and rechargeable batteries.',
      'I handled sourcing, sample checks, supplier communication, freight and fulfilment, set up the shop and looked after customer support.',
      'It was a lesson in importing finished electronics, where the work is in checking the product and getting it delivered rather than in making it.',
    ],
    photos: [
      {
        src: '/images/photos/NukaColaRadio/1.webp',
        alt: 'Red retro radio with a gold tuning dial, from the front',
      },
      {
        src: '/images/photos/NukaColaRadio/2.webp',
        alt: 'Red retro radio from a low angle',
      },
      {
        src: '/images/photos/NukaColaRadio/3.webp',
        alt: 'Red retro radio turned to one side',
      },
      {
        src: '/images/photos/NukaColaRadio/4.webp',
        alt: 'Red retro radio with its aerial raised',
      },
      {
        src: '/images/photos/NukaColaRadio/5.webp',
        alt: 'Red retro radio with its aerial raised, from the side',
      },
      {
        src: '/images/photos/NukaColaRadio/6.webp',
        alt: 'Red retro radio from the side, showing the speaker grille',
      },
    ],
    keywords: ['sourcing', 'consumer electronics', 'import'],
  },
]

export const projectBySlug = (slug: string) =>
  projects.find(p => p.slug === slug)
