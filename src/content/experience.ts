import type { Role, Study } from './types'

// Work and study, newest first. SRLK is written out in full; the rest are one line each.

export const roles: Role[] = [
  {
    id: 'srlk',
    org: 'SRLK Construction Technologies',
    role: 'Engineering intern, NMIS internship programme',
    when: 'Summer 2026',
    where: 'Aberdeen, Scotland',
    art: {
      src: '/images/art/srlk.webp',
      alt: 'Cyanotype of a syringe extruding a layered wall of paste in a curve, with drafting lines',
    },
    summary:
      'Turned a desktop 3D printer into a paste extruder for clay, as groundwork for 3D-printed construction.',
    body: [
      'My placement with SRLK, through the NMIS Scotland-Ireland offshore wind internship programme, was to build a desktop rig for printing with clay paste. It is groundwork for printing building materials, with possible uses in offshore wind.',
      'There was no reliable conversion kit for the older open-frame Ender 3 I had to work with, so I designed and printed the parts myself: gantry mounts, a piston reservoir and a tapered nozzle. I retuned the firmware so the extruder driver pushes the paste through under pressure.',
      'The mix took testing. At 4 to 1 clay to water the walls slumped, at 10 to 1 the nozzle clogged, and 7.5 to 1 printed cleanly and shrank least as it dried, at a flow of about 0.8 ml a minute.',
      'I wrote the first toolpaths in Python, with safety checks, then moved to Rhino 3D and Grasshopper. The rig printed a vase, a double-skin section of house wall and a set of drying test pieces, and I ran oven trials on them. A viewer I wrote reads each G-code file and measures the printed piece against the model: heights, diagonals, corner angles and roundness.',
      'The next step is a two-motor extruder, with a piston for pressure and an auger at the nozzle. I presented the work at the NMIS Internship Showcase on 20 August 2026.',
    ],
    facts: [
      { label: 'Where', value: 'Aberdeen, Scotland' },
      { label: 'When', value: 'Summer 2026' },
      {
        label: 'Programme',
        value: 'NMIS Scotland-Ireland offshore wind internships',
      },
      { label: 'Tools', value: 'Ender 3, Python, Rhino 3D, Grasshopper' },
    ],
    photos: [
      {
        src: '/images/photos/srlk/srlk-printer.webp',
        alt: 'The converted Ender 3 on a workbench, with the paste reservoir beside it',
      },
      {
        src: '/images/photos/srlk/srlk-wall.webp',
        alt: 'A double-skin wall section printing in clay',
      },
      {
        src: '/images/photos/srlk/srlk-test-pieces.webp',
        alt: 'Clay test pieces lined up on a table after drying',
      },
    ],
  },
  {
    id: 'eirpost',
    org: 'EirPost',
    role: 'Software and operations',
    when: '2025 to now',
    where: 'Ireland',
    art: {
      src: '/images/art/eirpost.webp',
      alt: 'Cyanotype of three taped parcels with a blank label, beside a roll of tape',
    },
    summary:
      'I work on the software, postage prices, account setup and customer support for EirPost, an An Post shipping service for small online shops.',
    link: { label: 'EirPost', to: '/projects/eirpost' },
  },
  {
    id: 'patch',
    org: 'Patch at Dogpatch Labs',
    role: 'Fellow',
    when: 'Summer 2025',
    where: 'Dublin',
    art: {
      src: '/images/art/patch.webp',
      alt: 'Cyanotype of sticky notes, index cards, a marker, a lanyard badge and a presentation clicker',
    },
    summary:
      'Made Cashew with a team of three, from user interviews to demo day.',
    link: { label: 'Cashew', to: '/projects/cashew' },
  },
  {
    id: 'walls',
    org: 'Walls Construction',
    role: 'Site engineer, summer placement',
    when: 'Summer 2024',
    where: 'Dublin',
    art: {
      src: '/images/art/walls.webp',
      alt: 'Cyanotype of a surveying level on a tripod, a levelling staff, a hard hat and a steel beam',
    },
    summary:
      'Surveying and site checks on the UCD O’Connor Centre for Learning, weekly reports, and following up defects with subcontractors.',
    photos: [
      {
        src: '/images/skills/construction-site/Construction_Site.webp',
        alt: 'Reinforcement and formwork on the building site',
      },
      {
        src: '/images/skills/construction-site/Construction_Site1.webp',
        alt: 'Ductwork and pipes under a concrete soffit on site',
      },
    ],
  },
  {
    id: 'carechoice',
    org: 'CareChoice',
    role: 'Catering assistant',
    when: 'Summer 2023',
    where: 'Dublin',
    art: {
      src: '/images/art/carechoice.webp',
      alt: 'Cyanotype of a tray with stacked plates, a ladle, a teapot and two cups',
    },
    summary:
      'Catering at a residential care home, with food hygiene, safeguarding and manual handling training.',
  },
  {
    id: 'institute-of-education',
    org: 'Institute of Education',
    role: 'Exam invigilator',
    when: 'Summer 2022',
    where: 'Dublin',
    art: {
      src: '/images/art/institute-of-education.webp',
      alt: 'Cyanotype of rows of exam desks seen from above, under a clock',
    },
    summary: 'Supervised exams and followed the centre’s exam procedures.',
  },
]

export const studies: Study[] = [
  {
    id: 'ucd',
    title: 'Mechanical engineering',
    org: 'University College Dublin',
    when: 'Since 2023',
    text: 'Now at master’s level. UCD Entrance Scholar.',
    art: {
      src: '/images/art/ucd.webp',
      alt: 'Cyanotype of two meshing gears, a vernier calliper, a ball bearing and a beam with dimension lines',
    },
  },
  {
    id: 'leaving-cert',
    title: 'Leaving Certificate',
    org: 'State Examinations Commission',
    when: '2023',
    text: '589 points. H1 in Physics, Design and Communication Graphics and Computer Science. H2 in Maths, Applied Maths and English.',
  },
]
