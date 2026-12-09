# Build log: ruairioflaherty.ie v2 (branch `site-v2`)

The whole site rebuilt around the v12 homepage film. Brief: `~/Projects/homepage-film/v12/site-brief/BUILD-BRIEF.md`.
ROF's own words and rejections: `~/Projects/homepage-film/v12/site-brief/rof-requirements.md` (the checklist).
Live since 2026-12-09 01:07 (ROF: "push it live", `main` fast-forwarded to a3842549); v4 live at ae912c9a (15:13).
Work continues on `site-v2`; `main` is fast-forwarded only to a verified build.

If this turn is cut off: read this file top to bottom, then carry on from "Next" at the end.

## Status

- [x] Read the brief, the requirements, STYLE.md, the film (contact sheets, keyframes at full size), the closing mock,
      the content on `main`, the Sept AI page draft (`~/.openclaw/workspace/Ruairi-O-Flaherty-sparse/src/routes/AI.tsx`,
      uncommitted there) and the NMIS showcase deck text (`~/Projects/nmis-showcase/build_deck.py`).
- [x] Worktree `~/Projects/Ruairi-O-Flaherty-v2` on `site-v2` from `main` 8ec2c82.
- [x] RIFE 2x in-betweens (rife-v4.6, default mode) for all 915 pairs: `/Volumes/Storage/work-site-v2/rife48`.
      Checked at 1:1 on the crane (94/95, 186-193), dive (393/394), glide (491/492), dye (171/172), flood (259/260):
      no smears or doubled edges anywhere, so the whole film runs at 48 fps. UHD and TTA modes looked the same.
- [x] Film export (`tools/film/export_film.py`): 1831 frames as AVIF in `w1920`, `w1280` and the tracked phone crop
      `p544`; loop encodes (AV1 + H.264, wide and phone, posters); chapter stills; `luma.bin` brightness bands.
- [x] Cyanotype art for every project and role (`/Volumes/Storage/work-site-v2/art/run.py`), in `public/art`.
- [x] Foundation: fonts, tokens, shell, navbar, closing and footer, routes, full prerender with hydration guard.
- [x] Homepage film player and chapters, desktop and phone, judged by eye at every chapter.
- [x] Inner pages: Projects, project pages, Experience, Skills, Photos, Contact, AI, 404.
- [x] SEO, Open Graph images, redirects, cache headers.
- [x] QA matrix (`tools/qa/matrix.mjs`), film probe (`tools/qa/probe.mjs`), recording (`tools/qa/record.mjs`).
- [x] Push, preview, QA on the preview, email ROF (sent 2026-12-09 01:05).


## v3: the "10x" pass (started 2026-12-09 01:10)

ROF, after the site went live: "right now it looks okay, but its not good enough still. I want it to be completely and
utterly WOWING end to end, so that a web designer is in utter shock and awe when they see it, not just a website ...
make it 10x better at MINIMUM".

Diagnosis (by eye on the live site at 1440x900): the film is the only remarkable thing. Everything on top of it is a
standard website: white cards over the video, rows of text with a picture beside them, static art, plain lists. Nothing
reacts to the visitor, nothing belongs to the film's world except colour.

The idea: the site behaves like the materials in the film. Images develop like sun prints, water moves when you touch
it, drawings plot themselves, the cursor is a drafting crosshair, and the homepage interface locks onto the footage.

- [x] Foundation: one animation ticker; smooth wheel scrolling (Lenis) driven by it, so the film plays every frame
      between wheel notches; the film prefetches towards Lenis's target (39e59f28).
- [x] Living water: the closing loop on every page refracts and ripples under the cursor or finger (WebGL wave
      simulation drawn over the video only where the water moves) (39e59f28).
- [x] Sun-print art: every cyanotype develops from blank paper, shadows first, the first time it is seen, and ripples
      like a print in the rinse tray under the cursor (one shared WebGL context, copied to each image's canvas)
      (0a86d7a5).
- [x] Shared-element transitions: a project's art morphs from the list into the project page (0a86d7a5).
- [x] Homepage: the seven printed columns in the last shot are the seven projects: a parts list with balloons, and
      leaders tracked onto each column through the shot (6d623f0f); the printing chapter's newest entry has a leader
      to the nozzle with the layer it is printing (1d3b1868). Depth and pitch instruments were already there.
      The hero name plot was dropped (see decisions).
- [x] Experience: SRLK gets a toolpath preview: ROF's house wall section and a fluted vase (one spiral) that print
      themselves layer by layer once in view, drag to turn, a layer scrubber, readouts measured from the path
      (ee2f95af, then the wall redrawn to his real piece). Time-based rather than scroll-linked: scroll-linked
      finished most of the print with the bed still below the fold.
- [x] Photos: a square loupe at 2.5x on mouse pointers, and each photo flies into the viewer and back as a view
      transition, with focus returned to the last photo shown (88d468b6, edc69e23).
- [x] Links: text links plot their underline from the left and retract to the right (942b9bbc).
- [ ] Skills connection drawing, Projects index with art following the cursor, drafting cursor, paper grain: not
      built (see decisions).
- [x] QA: matrix, interaction checks, film probe, shots at 1440, 1745@1.1 and phone; then fast-forward `main`.

## v4: smooth and crisp (started 2026-12-09 11:13)

ROF: "the website is really laggy, so fix that as well" and "it doesnt look crisp as it shjold? like it says 1080p
but looks like 480p when the camera moves down". The film session's bar: at about 50 Mbit/s from cold, the exact
frame at least 95% of the time on a steady wheel, a trackpad and touch, never more than two frames off in steady
scrolling; at about 20 Mbit/s it stays close and settles exact; detail at least at CRF 16 level, phones included;
no lower resolution or smaller frames first to buy speed; nothing hard-coded to the cut.

- [x] Smoothness, measured with Chrome traces at 1745x859@1.1 and 393x793@3 (`tools/qa/trace.mjs`).
- [x] Film delivery rebuilt on H.264 and WebCodecs, AVIF only as the fallback ("Film delivery" above).
- [x] Ready for a new cut: every point in the film is a keyframe or a share of a clip ("A new cut of the film").
- [x] The final masters (`out_v12j`, 906 frames) shipped as `public/film/v12j`, with everything keyed to frames re-run.
- [x] QA, ship, email ROF.

## Facts gathered (sources)

- Content on `main` (`src/content/cv.ts`, `components/homefilm/work.ts`, `copy.ts`) is the base. LaserLane stays out.
- SRLK, in ROF's deck wording (`nmis-showcase/build_deck.py`, "Script v4: user's own words"): older open-frame Ender 3;
  no reliable conversion kit, so he designed and printed the parts in CAD (gantry mounts, piston reservoir, tapered
  nozzle); firmware retuned so the extruder driver pushes paste under pressure; mix study 4:1 slumps, 10:1 clogs,
  7.5:1 prints well and shrinks least; flow 0.8 ml/min; Python G-code with safety checks, then Rhino3D + Grasshopper
  from mid-internship; printed a vase, a double-skin house wall and drying test pieces; oven trials; a viewer reads each
  G-code file and measures the piece (heights, diagonals, corner angles, roundness) against the model; next step a
  two-motor extruder (piston for pressure, auger at the nozzle). Showcase 20 Aug 2026. Memory note: never mention how
  Rhino was sourced. Programme: NMIS offshore wind internship (Scotland-Ireland), host SRLK, Aberdeen.
- Cashew (not described anywhere on `main`): ROF's ChatGPT history (`~/Projects/chatgpt-idea-mining/out/merged.json`)
  says it was a contacts app with a memory: record a short voice recap after meeting someone, it becomes a contact card
  and reminds you to follow up; team of three at Patch, Demo Day 14 Aug 2025. Used in one plain sentence; flagged to
  ROF in the email.
- Leaving Cert 589 points and UCD Entrance Scholar were added by ROF himself (commit 0fd2335, Sept 2025). The GPA in
  the requirements file is not on the site and stays off. Degree wording stays "Mechanical engineering at UCD" (no
  title or year) until ROF confirms; asked in the email.
- Private: phone, address, date of birth and pay appear in his notes. Never published.

## Design spec

### The idea
The site is the drawing set for the film's world. The film goes from white marble on a Greek cliff, to a cyanotype
plan of it, to the sea floor where a cobalt rover prints a column, and up to the light. Every page uses the same
three materials: warm paper with ink, flat cobalt and Prussian cyanotype, and hairline drafting marks. Photos of
ROF's real work stay real photos; the cyanotype art is the illustration for each project and role. Every page ends
the same way: it surfaces into the closing section, the K8 loop with contact details and the one footer.

### Palette (one, everywhere)
`--paper #f4f3ef` page, `--paper-2 #ebe9e2` quiet fills, `--ink #0b1b3a` text, `--ink-2` ink at 70% for secondary text
(contrast checked 4.5:1 on paper), `--cobalt #1747c8` links and flat planes, `--prussian #071c45` deep cyanotype,
the cyanotype ramp from `site-art/cyanotype/style.py` (`#0a3682 #1055ad #377eca #8bb8e6 #cfe1f2`) for art-adjacent
fills, hairlines at ink 14% on paper and white 24% on blue. No gradients on text, no glass, no soft shadows.

### Type (one scale)
Montserrat variable (ROF's choice), self-hosted woff2, latin subset (covers í, ’, €). Sentence case only, no
monospace, no all-caps labels, tabular figures for readouts and dates. Fluid sizes, capped so nothing turns into
"random massive text":
| Role | Size | Weight / line height / tracking |
|---|---|---|
| Page title (H1, homepage name and every inner page) | clamp(40px .. 72px) | 600 / 1.02 / -0.03em |
| Section heading (H2) | clamp(28px .. 44px) | 600 / 1.08 / -0.02em |
| Sub heading (H3) | clamp(20px .. 24px) | 600 / 1.25 / -0.01em |
| Lead | clamp(18px .. 22px) | 450 / 1.5 |
| Body | 17px | 400 / 1.65, measure 64ch |
| Small and UI | 14-15px | 500 / 1.45 |
| Readout | 13px | 500, tabular |
The name always renders in full: no overflow clipping on headings, line height never under 1.0, reveal masks padded.

### Grid and spacing
12 columns, content max 1440px, gutter `clamp(20px, 4.2vw, 72px)`, column gap 24px. Section spacing
`clamp(96px, 12vw, 176px)`. Navbar 72px (60px on phones), fixed, same on every page. Sharp corners everywhere
(radius 0). Breakpoints: 640, 900, 1200, 1600.

### Drafting marks (used sparingly, always with a job)
Registration crosshair, dimension line with ticks, scale bar, leader line, dashed toolpath, hairline frame. They
draw on (stroke-dashoffset or scaleX) when their content arrives. Never "Fig 00" labels, never decoration with no
content attached.

### Motion rules
- Only transform, opacity and clip-path animate; nothing changes layout; nothing in the background moves on a click.
- Durations: 160ms hover, 320ms UI, 640ms entrances. Ease out `cubic-bezier(.2,.7,.1,1)`. Scroll-linked motion is
  linear in scroll, with no smoothing behind the scroll.
- Entrances "plot in": a hairline draws, then the text rises 14px and fades in, line by line; images develop (a
  plotter line sweeps across and the image is revealed behind it). Once per element, triggered per element.
- Page transitions: the navbar never moves. The new page is revealed by a crisp plotter wipe (View Transitions where
  supported, an entrance-only fallback elsewhere). No flat colour washes.
- `prefers-reduced-motion`: no scroll film (stills per chapter), no reveals, no wipes; everything readable at once.
- Every effect holds 60 fps on a mid laptop; measured, not assumed.

### Homepage
The scroll film is the page. A sticky full-screen stage draws the exact frame for the scroll position (48 fps, no
blending, no easing), and the page UI arrives with the shot it belongs to and clears before the next move. Text sits
in the calm left side the film leaves for it.
| Film | Page |
|---|---|
| K1 colonnade, eye level | Name (H1) and a plain line: mechanical engineering student at UCD, then something lighter. No scroll cue. |
| A crane up and over | Hero clears as the camera lifts. Bottom-left readout: height above the sea, rising. |
| K2 overhead, T1 dye blooms, lines draw (K3) | "Who I am": short paragraph and a title-block of plain facts. Its drafting frame, crosshairs, dimension ticks and a scale bar in the readout draw on with the film's white lines (frames ~195-232). Clears before the flood reaches the left. |
| T2 the sea rinses the print | Film only. Readout switches to water depth as the sea floods in. |
| K4 seabed from above, B1 dive, K4B, B2 glide to the nozzle | Readout: camera depth. |
| K5 nozzle, C the arm prints the half-built column in real time, the nozzle running along the top of its wall | "Printing": SRLK (summer 2026, paste extrusion, Aberdeen), ROF's 3D and Printbot, arriving as the nozzle runs along the wall, with a leader to the nozzle flagged with its layer (one layer: the column stays half built to the end). |
| K6, D pull back along the row: six finished columns and the half-built one the arm is still printing (K7) | "Projects": the index of work, one line each, a leader from each row to one of the seven columns (the half-built one's drops onto its rim from above, so no leader crosses a column). |
| E tilt up, K8 the surface | Closing rises: contact on the calm blue; the scrubbed last frame hands over to the playing loop with no flicker. "Back to the surface" rewinds to the top. |
Bottom-right: a scale-bar style progress line with chapter ticks (click to jump). Navbar and readouts switch between
white and ink from per-frame brightness data, with hysteresis, so they never flicker.

### Inner pages (same care as the homepage)
- Page head on paper: H1 and a lead, a hairline rule that draws on.
- Projects: an editorial index, one wide row per project (title, one plain line, role and years, the cyanotype art
  developing on scroll and on hover). Content is data, so a new project is one entry plus one `make.py` image.
- Project page: the project's cyanotype art as a full-width band with the title in its quiet left third, a title
  block (role, when, status, links), the write-up, highlights, a drawn diagram where there are steps (Printbot, the
  bikes), the real photo gallery in an even grid with a lightbox, next project.
- Experience: SRLK first and in full (what he designed and built, the problems, Rhino/Grasshopper briefly, Aberdeen
  lightly), then each role as a row with its art; education (UCD, entrance scholar, Leaving Cert as on `main`).
- Skills: no icon cards. Each discipline is a row of plain tools with the projects and roles where they were used,
  and a viewer that shows real images of that work, swapping with a plotter wipe as you move down the list.
- Photos: only sharp, well-composed shots, in an even grid with a keyboard lightbox.
- Contact: the closing section as a page.
- AI (default for open question 2): one short page from his Sept asks, linked from the footer and Projects.
- 404: plain, on paper, with a way back.

### Film delivery
- Frames: one cut at a time in `public/film/<cut>` (`FILM_BASE` in `src/film/assets.ts`), now `v12j`: 906 masters,
  1811 frames at 48 fps (even = master, odd = RIFE in-between as RIFE makes it, no sharpening). Profiles `w1920`,
  `w1280` and the phone crop `p544` (544 x 1080, panned by `tools/film/track.py`). Tablets in portrait use `w1920`
  with the same track applied at draw time.
- Main delivery, H.264 (`tools/film/encode_film.py`): x264 veryslow, CRF 21 (`w1920`) and 20 (`w1280`, `p544`), the
  same settings across the whole film; closed groups of 32 frames, one file per group
  (`public/film/<cut>/h264-<hash>/<profile>/NNN.bin`, listed in `src/content/film-h264.json`). A chroma QP offset of
  -3 and a lower CRF over the blueprint drawing were tried and left out (see the log, 14:05). A worker
  (`src/film/h264.worker.ts`) fetches the groups in the order the reader will reach them (timed through the pacing
  table), fetches key frames alone (range requests) for groups the reader will only pass, decodes with WebCodecs
  (hardware where there is one) and hands bitmaps over; above 480 frames a second it decodes every second
  (fourth...) frame, never in the group the reader lands in. A download is stopped only when it has become useless
  (behind a reader moving away from it), or for the reader's own group or, after 300 ms at rest, the group it lands
  in (see the log, 15:05). The player keeps a window of decoded frames around the reader and draws only in the shared
  tick.
- Fallback: AVIF per frame (`tools/film/export_film.py`, q52/q52/q56) where WebCodecs H.264 is missing or fails. No
  loader screen either way: the first frame is an `<img>` poster preloaded in the HTML.
- Pacing from `film_v12.json` (`motion_px_per_frame`, `change_per_frame`): scroll per frame proportional to visual
  speed, smoothed, with a floor for locked-off stretches, plus holds where chapters need reading time.
- Proof: a frame-accuracy probe (wanted vs drawn frame every animation frame, long tasks), under wheel, trackpad and
  touch flicks.

## Decisions (with reasons)

1. Stack stays React 18 + Vite + react-router (static Vercel deploy), but Tailwind, GSAP, lucide and the React Bits
   components go: one hand-written CSS system is easier to keep consistent, and the JS stays small.
2. Every route is prerendered to full HTML at build time and hydrated, so the first paint has the real page with no
   loader, and search engines read the content.
3. Frames stay in the repo under `public/film/<cut>` with year-long immutable cache headers (a new cut gets a new
   folder); Vercel has no output size or file-count limit for git deploys (64 GB build disk, 45 min build).
4. The closing section (K8 loop + contact + footer) ends every page, so the footer is identical everywhere.
5. v3 left out, on purpose: the plotted hero name (the brief bans long entrance animations and the name must always
   render in full); a drafting cursor (cursor gimmicks are on the banned list with Magnet-style effects); paper grain
   (a trend texture that would soften the cyanotypes and photos); a Skills connection graph and a cursor-following
   Projects index (Skills already swaps real photos with a plotter wipe, and the Projects rows already develop,
   rinse and fly into their pages, so both would repeat an idea rather than add one).

## Log

- 2026-12-08 22:35 Read everything. Film assembly finished 22:33 (another session only re-encodes an email copy).
- 22:45 RIFE run, 3 min 55 s. 22:55 AVIF calibration: Pillow q52 ~= sharp q56; w1920 averages ~90-120 KB.
- 23:05 Export and art batches running in the background.
- 23:56 First full build committed (f9a5e7b4): film player (worker decode, LRU, exact frame per scroll position),
  homepage chapters, every inner page, the closing on every page, View Transitions plotter wipe. Pushed; the Vercel
  preview built READY (the project has Vercel SSO on previews, so QA there needs a temporary automation bypass).
- 2026-12-09 00:07 Phone pass (393x793@3) and fixes (4812bdce): top shade behind the phone hero, the about sheet
  without its fact table on phones, readout units kept on one line, the closing stacks "Back to the surface" above
  the contact block (phones: at the top, in ink), project bands keep the art clear of the title on a matching ground
  colour (`src/content/art.ts`), and the client only hydrates when the prerendered path matches (the preview server
  serves index.html for unknown paths, which caused React #418 on `/nope`).
- 00:12 Share images for every page (`tools/og/make-og.ts`: film stills for the main pages, the art band for
  projects, ink on the bright-water frame for Photos), 301 redirects and year-long film/font caching in
  `vercel.json` (data.json and luma.bin one hour), 232 unused images removed (LaserLane, old homepage, logos,
  carrier logos, skills screenshots, unsharp gallery shots), README rewritten, STYLE.md subjects updated with two
  new refs (`printbot_2`, `dirtbikes_1`) and the prompts kept as `subjects-site-v2.json`.
- 00:22 QA matrix, 135 page loads (9 viewports x 15 routes): no console errors or warnings, no failed requests, no
  4xx/5xx, no horizontal overflow, one h1 per page, alt on every image, max CLS 0.0003. Screenshots showed three
  layout problems, all fixed (7c9b5711): portrait tablets (hero over the columns, Who I am over the busy plan, chapter
  names overlapping under the scale), phones on their side (sheets running under the navbar and readouts, project
  title below the fold, contact block on the bright surface), and the AI page art's develop line escaping its frame
  on narrow screens (`position: static`).
- 00:30 Film probe: wheel notches landed on an undecoded frame 30-55% of the time (one tick late, within a frame or
  two). The player now predicts the next three notch landings in scroll pixels through the pacing and decodes those
  first: exact on 94-100% of wheel steps, 97-98% of trackpad swipe frames, ~91% of touch-flick frames, exact at rest
  always, no long tasks.

- 00:40 Interaction checks (`tools/qa/interact.mjs`): all pass. Rotation exposed a real fault, fixed (f6d018bc): turning a
  phone mid-film kept the pixel offset and so jumped chapters; the player now keeps the same point of the film and
  asks for frames again after the worker restarts. Frame-exact recording of the homepage scroll
  (`tools/qa/record.mjs`, virtual clock for CSS animations and the loop).
- 00:41 Preview (Vercel ran the full build and prerender in 17 s). Temporary automation bypass created for QA. On the
  preview: every page 200, /nope 404, /study, /study/ and /study.html 200 and untouched, the three old addresses 301,
  cache headers as set; matrix at 1440, 1745, phone and reduced motion with no errors (the only console line is
  Chrome reporting the 404 status of the 404 page itself).
- 00:59 Film over the real network: this Mac's Wi-Fi gave 10-22 Mbit/s, and a fast first scroll outran the download
  (worst miss up to 491 frames). The loader now fetches the frames right around the reader, then a coarse layer
  across the whole film with downloads reserved for it, then the window ahead at the scroll's stride, and coarse
  frames stand in until the exact one arrives (236de2d0, 1534472c). Worst miss on the preview now about 40-50
  frames on a cold fast scroll; exact at rest always; fast-connection results unchanged.
- 01:02 Interaction checks on the preview (1534472c): all pass. Bypass revoked: the project has no bypass entries
  again and the preview answers 302 to the Vercel sign-in. Email to ROF with the preview link, the ten default
  questions, six images and a 36 s scroll recording.
- 01:07 ROF: "push it live". `main` fast-forwarded to a3842549; production verified.
- 01:10 to 02:40 The v3 pass (checklist above). Notes worth keeping:
  - Sun prints: the develop runs 2 s (1.5 s on a hero) with a 1.2 ease so the bloom is visible; the WebGL copy uses
    Catmull-Rom sampling below 1.25x and a biased mip blend above it, matching the browser's own image at 1x.
  - Column tracking (`tools/film/track_columns.py`, `track_nozzle.py`): OpenCV on the source frames, written to
    `src/content/columns.json` and `nozzle.json` in film pixels; `FilmPlayer.toScreen` maps them onto the page.
  - Leaders share one elbow so they never cross; hit areas are half the gap to the next column.
  - Phones and portrait screens keep the paper parts list without leaders (white over the bright robot failed).
  - The toolpath preview prints in 7 s at a steady nozzle speed; reduced motion shows the finished piece, still.
  - The photo viewer image is sized to the photo (no letterbox), so the view transition lands exactly; the navbar
    and plotter line are kept out of the photo transition so the navbar never flashes over the viewer.
- 02:40 QA on the production build: interaction checks all pass with no console output; film probe 100% exact on
  wheel and trackpad, 99.6% on a fast spin, touch flicks 89.8% exact (98.1% within one frame), exact at rest, no
  long tasks; shots at 1440x900@2, 1745x859@1.1 and 393x793@3 clean with no console errors, warnings or failed
  requests. The first matrix run flagged the loupe's empty image (fixed in edc69e23). `tools/qa/shoot.mjs` now
  takes full-page shots at CSS scale (the phone Experience page is 8,690 px, over Chrome's 16,384 px capture limit
  at 3x).
- 02:55 The toolpath wall now follows ROF's own piece (his Rhino model and the mid-print photo in the NMIS deck):
  a rounded ring of two skins 16 mm apart tied by one continuous wave, 24 layers of 1.5 mm to 36 mm, matching
  the 24 layers and 35.7 mm his metrology viewer measured. The vase stays as the illustrative spiral. Second matrix
  run on the loupe fix: 135 loads across 9 viewports and 15 routes, max CLS 0.0003, max LCP 880 ms, no problems.
- 03:00 Each toolpath piece now fills the sheet (the wall sat low under the vase's headroom) and the view eases
  between them; the height dimension keeps its room on the right; the bed fade stays inside the canvas; phones get
  a 5:4 sheet (99a9dc35). The photo flight cleans up on a skipped or timed-out transition too.
- 03:05 Final QA. Interaction checks 17 of 17 with a clean console (twice). One earlier run logged a route
  transition timing out in its DOM update; see 03:40 for what it is.
  Chrome also warns that the font preload went unused when a second full page load in the same tab gets the font
  from its memory cache; first loads are clean and visitors move between pages client-side, so the preload stays.
  Final matrix on this build: 135 loads, max CLS 0.0003, median LCP 20 ms, max LCP 900 ms, no problems.
- 03:20 The full-page shots at 1745x859 caught two WebGL warnings on /projects once: the rinse and the closing
  water sized their wave grids from the box's aspect, so a box squeezed to a sliver (as during a full-page capture)
  asked for a texture taller than the GPU allows. Both grids are now bounded (prints at most 320 cells along the
  long side, the closing water at most four times as tall as wide); squeezing either box to 1-2 px wide now logs
  nothing, and normal boxes get exactly the grid they had.
- 03:30 Shipped. `site-v2` pushed; Vercel built the same bundles as the local build that was checked
  (index-d12f71bc, style-36ebc2ea, vendor-7d19331b). `main` fast-forwarded a3842549..363c170b; production READY.
  On www: all 14 routes 200, /nope 404, /study, /study/ and /study.html 200 and untouched, /about,
  /projects/sleeptracket100 and /projects/laserlane 301, the bare domain 308 to www, assets immutable, film frames
  served. Full-page shots at 1440x900@2, 1745x859@1.1 and 393x793@3 with no console output; film probe 99-100% exact
  on a steady wheel at 1440 and 1920 (92-99.5% at 1745x859, always within two frames), 84-98% on a fast spin (96-100%
  within one frame), phone flicks 95% (98% within one frame), exact at rest, no long tasks.
- 03:40 The rare "Transition was aborted because of timeout in DOM update": seen in 3 of 13 interaction runs, always
  in the step that takes screenshots while a page transition runs (`interact.mjs` now labels each message with its
  step). Six instrumented runs of the same steps logged every transition: DOM update 35-141 ms, finished in 0.7-0.8 s,
  and the same step alone, with or without screenshots, never showed it. It comes from capturing frames during the
  transition, not from the site.
- 11:13 v4 (section above). Before, on the live build (f2f27b02), with the film probe from a cold cache and Chrome
  throttled (`QA_THROTTLE_MBPS`): at 50 Mbit/s the AVIF loader pulled only 18 Mbit/s, and a steady wheel drew the
  exact frame 55.6% of the time (worst 6 frames off), a fast spin 50.7%, a trackpad 99.7%, phone touch flicks 20.4%
  (worst 43); at 20 Mbit/s 14.3% steady (worst 17), 20.0% spun, 95.9% trackpad, 16.1% phone flicks (worst 63). The
  film session saw 4.9% steady on the live site over its own line. Detail kept by the AVIF frames against the
  masters (`tools/film/retention.py`): 88.9% luma and 62.0% colour, 88.1% and 53.7% in the blueprint drawing.
- 11:58 Traces before (`tools/qa/trace.mjs`): a 21 s homepage scroll at 1745x859@1.1 forced about 3,000 style and
  layout passes (1.1 s) from reads inside animation frames, the renderer ran at 88% CPU decoding AVIF, and opening a
  project or a photo held one frame for 200 ms while its shaders compiled.
- 11:40 to 13:25 Fixes: the film on H.264 in a worker ("Film delivery" above); no style reads inside animation
  frames (the sun prints and the closing water read `object-position` once, not every frame, and the navbar colour is
  measured in a new read slot of the ticker, before anything on the frame writes); shaders compile off the page's
  thread (`KHR_parallel_shader_compile`, each effect starts once its program is ready); the overlays follow the frame
  actually drawn, also when it lands after the scroll stops (the leaders and the nozzle dot could sit a frame behind).
- 13:24 Final masters from the film session (`out_v12j`, 906 frames; clips A 0-137, T1 138-232, T2 233-327,
  B1 328-451, B2 452-558, C 559-661, D 662-791, E 792-905; K6P and K7P read as K6 and K7). The column now stays half
  built to the end, with the arm still printing on it. Re-run on them: RIFE (all 905 pairs), pacing, the phone crop
  track (sheet checked), the H.264 and AVIF encodes, stills, luma bands, column and nozzle tracks; `public/film/v12`
  removed, `public/film/v12j` added (the loop is unchanged and copied over). Overlays: the parts-list leaders land on
  the rims of the seven columns, nearest first; a leader whose path would cut through the half-built column runs
  above it and drops onto its own; the nozzle callout holds layer 96 (it no longer counts up) and stays through the
  K6 hold, retracting as the camera pulls back. No visible copy said the column was finished; two code comments did
  and were reworded.
- 13:55 Shots of every chapter at 1745x859@1.1, 1440x900@2 and 393x793@3, checked by eye: overlays on their marks,
  no console errors.
- 14:05 The blueprint (ROF asked: 48 fps 276-654). The H.264 keeps 100.7% of the masters' luma detail there against
  95.8% elsewhere, and 63.8% of the colour detail against 67.7%; 4:2:0 itself holds only about 69% of the colour
  detail there (82-85% elsewhere), so the blueprint does not trail. A chroma QP offset of -3 added 5 points of colour
  detail for 8% more bytes, and one CRF step lower over the blueprint (an x264 zone) one more point for 14% more
  bytes there; both cost frame accuracy at 20 Mbit/s (mean miss 4.0-4.1 frames against 2.8-3.7), so both are left
  out. No sharpening (ROF: "just leave it"). Detail kept across the film: 96.8% luma and 66.9% colour on desktop
  (`w1920`), 97.4% and 70.4% on phones (`p544`), against 88.9% and 62.0% for the AVIF frames.
- 14:13 Film probe on the final build, cold cache. 50 Mbit/s: steady wheel 100% exact at 1440x900@2, 1745x859@1.1
  and 1920x1080 (worst 0), trackpad and upwards 100%, fast spin 93.9-100% (always within one frame), phone touch
  flicks 99.5% (worst 1), slow drag 100%; a jump to the end or back to the top is exact within 28-64 ms; the film
  takes 67-69 MB in 37 s on desktop, 12.9 MB on a phone. 20 Mbit/s: phone flicks 99.5% (worst 1), drag 100%; desktop
  trackpad and upwards 100%; steady wheel 61% exact (mean 2.8-3.7 frames off, 95th percentile 13-16, worst 23-43 over
  runs); a fast spin outruns the line (12% exact, up to 125 frames behind mid-spin: at that speed even the key frames
  alone need more than 20 Mbit/s); every test is exact the moment the scroll stops. The AVIF fallback
  (`QA_FILM=avif`) at 50 Mbit/s: steady 36.5% (worst 8), trackpad 99.4%, phone flicks 26.2% (worst 16); it is only
  for browsers without WebCodecs H.264. WebKit (Playwright, Safari's engine): H.264 in hardware, 203 of 205 frames
  exact on a desktop wheel, 33 of 33 on a phone.
- 14:25 Traces of the live build and this one back to back, twice each (timings on this Mac swing up to 2x between
  sessions, so only back-to-back runs are compared). Homepage scroll at 1745x859@1.1: style 1,050 to 370 ms, forced
  style and layout 3,045 passes (1.1 s) to 1,325 (0.21 s), script 1,620 to 1,100 ms, renderer CPU 88% to 24% (GPU
  15% to 30%, where the decode now runs), worst frame 19 ms in both. At 393x793@3: style 780 to 350 ms, forced 2,520
  passes (0.81 s) to 1,535 (0.28 s), script 1,460 to 1,220 ms, renderer CPU 54% to 19%, worst frame 33-35 ms in both.
  Opening a project and a photo: style 207 to 120 ms, forced 720 passes (220 ms) to 523 (98 ms); the 200 ms shader
  stall shows only on a first visit (later runs of the old build had the shaders cached) and is gone.
- 14:35 QA matrix: 135 page loads (9 viewports, 15 routes), no problems, max CLS 0.0003, median LCP 20 ms, max LCP
  996 ms. Interaction checks 17 of 17 with a clean console. ESLint, Prettier and tsc clean.
- 14:50 Shipped dbed8e70: `site-v2` pushed, Vercel built the same bundles as the checked build (index-c14629af,
  style-5d6c8fae, vendor-7d19331b, h264.worker-63de7c8d), `main` fast-forwarded f2f27b02..dbed8e70. On www: the 14
  routes 200, /nope 404, /study, /study/ and /study.html unchanged byte for byte, the three old addresses 301, the bare
  domain 308, film chunks and frames immutable, `data.json` and `luma.bin` one hour, range requests 206.
- 15:05 The probe on production, over this Mac's Wi-Fi (about 20 Mbit/s in all, 3-8 Mbit/s on one connection), got
  13% exact on a steady wheel at 1745x859, up to 700 frames behind; phones were fine (99%). A request log
  (`tools/qa/netlog.mjs`, new) showed the worker stopping its own downloads: from 9.9 s to 14.6 s of a 15 s scroll
  not one finished. The group the glide lands in counted as landed 150 ms after
  each notch and stopped another download, and the next notch stopped it in turn; and a whole group was started
  whenever the estimate said it would only just arrive in time, then dropped when the reader passed it. Locally at
  10 Mbit/s with 60 ms latency: 53 of 82 downloads stopped, 7.6 MB in 19 s. Fixed: a download stops only when it is
  useless (behind a reader moving away from it), or for the reader's own group or, after 300 ms at rest, the group
  it lands in, and then only if it is at least two groups from both; the landing group is fetched whole only after
  300 ms at rest; a whole group for a moving reader must fit in 60% of the time before the reader leaves it. Same
  scroll after: at 10 Mbit/s 3 of 43 stopped, 19.3 MB, worst 48 frames off (was 121); at 20 Mbit/s none stopped, 73%
  exact (was 63%), worst 16 (was 39). Probe at 50 Mbit/s unchanged (steady wheel, trackpad and upwards 100% at all
  three desktop sizes, fast spin 96-100%, phone flicks 98-100% and never more than one frame off in three repeats);
  at 20 Mbit/s steady wheel 62% exact with the worst 16 frames off (was 43), fast spin worst 31 (was 125), exact the
  moment the scroll stops. Interaction checks 17 of 17.
- 15:13 Live: ae912c9a (`site-v2` pushed, Vercel built the same bundles as the checked build: index-5d4dc36a,
  h264.worker-78ce22c8, style-5d6c8fae, vendor-7d19331b; `main` fast-forwarded dbed8e70..ae912c9a). On www the same
  checks as at 14:50 pass. Over this Mac's Wi-Fi (28-34 Mbit/s on one connection by then): no downloads stopped, a
  steady wheel at 1745x859 88% exact with the worst 16 frames off (13% and 703 before the fix), trackpad and upwards
  100%, a fast spin 36% (worst 140), phone flicks 98.5% (worst 1), exact the moment the scroll stops; throttled to
  20 Mbit/s on top, 62% exact, worst 29, no downloads stopped. Email to ROF with the before and after figures
  (Gmail 1a25b5de09f3e355).

## How to check the build

- `npm run build`, then `npx vite preview --port 5192 --strictPort` (stop it afterwards; check
  `lsof -nP -iTCP -sTCP:LISTEN` and the COMMAND before killing anything).
- `node tools/qa/shoot.mjs http://localhost:5192 /tmp/v2qa/shots [home|pages|all] 1440x900@2 393x793@3` shoots every
  chapter and page and lists console errors, warnings, failed requests and 4xx/5xx. `SHOTS=hero,about` narrows it.
- Headless Chromium needs `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`; the homepage never reaches
  networkidle (frames keep streaming), so wait for `load`.
- `window.__film.probe` holds the frame-accuracy probe (wanted vs drawn frame per tick, long tasks).
- `QA_THROTTLE_MBPS=20 node tools/qa/probe.mjs <url> [WxH@dpr ...]` measures the film's frame accuracy from a cold
  cache; `tools/qa/netlog.mjs <url>` lists every film download (and any stopped) on a real or throttled line, which
  is the check that matters on production; `tools/qa/trace.mjs` takes Chrome traces of every page.

## A new cut of the film

Everything tied to a point in the film is a keyframe or a share of a clip (`tools/film/cut.py`, `src/film/timeline.ts`
`at`), so a new cut moves the overlays, pacing, crop track and camera readout with its clips. Steps, with the
homepage-film venv (`~/Projects/homepage-film/.venv/bin/python`):
1. Point `FILM_MASTERS` / `FILM_JSON` (defaults in `tools/film/seq48.py` and `cut.py`) at the new masters; rename
   keyframes in `cut.ALIASES` if the film session renamed any.
2. New folder: `FILM_BASE` in `src/film/assets.ts` and the stills URLs in `src/styles/home.css` (the build fails if
   they disagree). Copy `loop/` from the old folder if the loop is unchanged; delete the old folder.
3. `tools/film/rife.sh <masters> <rife-out>`, then `pacing.py`, `track.py --sheet` (look at it), `encode_film.py`,
   `export_film.py`, `encode_loop.py [--stills]`, `luma_bands.py`, `track_columns.py`, `track_nozzle.py --start
   --tip --box` (read off the printing shot by eye), and `retention.py` on `w1920.mp4` and `p544.mp4` for the
   detail kept.
4. Check every chapter by eye (`tools/qa/shoot.mjs`), and the probe at 50 and 20 Mbit/s, before shipping.

## Next
- Wait for ROF's answers to the ten questions in the email (font, AI page, October video, degree wording, SRLK
  wording, film feel, EirPost wording, closing, adding projects, photos incl. Cashew source and SRLK photos).
- `main` follows `site-v2` by fast-forward only, after the checks in "How to check the build" pass.
- Slow lines: below about 10 Mbit/s a steady wheel on desktop stays within a group (32 frames) at best, because whole
  1080p groups cannot keep up (see 15:05). Smaller frames first are ruled out (ROF); what is left is spending idle
  time on key frames further ahead.
