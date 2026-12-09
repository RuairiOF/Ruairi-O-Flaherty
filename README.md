# ruairioflaherty.ie

Source for my personal website: [www.ruairioflaherty.ie](https://www.ruairioflaherty.ie)

The homepage is a scroll film: a sticky stage draws the exact film frame for the scroll position (48 fps, 1831
frames), and the page arrives with the shot it belongs to. Every other page uses the same paper, ink and cyanotype
system, and every page ends in the same closing section and footer.

## Stack

- React 18, React Router 6 (data router), TypeScript, Vite
- One hand-written CSS system in `src/styles` (no CSS framework, no animation library)
- Every route is prerendered to full HTML at build time and hydrated in the browser
- Montserrat variable, self-hosted (`public/fonts`)

## Run locally

```bash
npm install
npm run dev          # http://localhost:5191
npm run build        # type check, client build, server build, prerender into dist/
npm run preview      # serve dist/ on http://localhost:5192
```

`npm run build` also writes `dist/sitemap.xml`, `dist/robots.txt` and `dist/404.html`.

## Where things live

| What | Where |
|---|---|
| Projects, roles, skills, photos, the AI page | `src/content/*.ts` |
| Homepage chapters and their timing on the film | `src/content/home.ts` |
| Page titles, descriptions, structured data, redirects | `src/seo.ts` |
| The film player (worker decode, frame cache, handover to the closing loop) | `src/film` |
| Film frames, loop, stills, brightness data | `public/film/v12` |
| Cyanotype art | `public/images/art` (made in `~/Projects/site-art/cyanotype`) |
| Share images (1200 x 630) | `public/og`, made by `tools/og/make-og.ts` |
| Server redirects and cache headers | `vercel.json` |

## Adding a project

1. Add an entry to `src/content/projects.ts` (slug, title, kind, summary, years, write-up, facts, gallery). The
   projects page, the project page, the sitemap and the structured data all come from that entry.
2. Make its cyanotype art with `make.py` in `~/Projects/site-art/cyanotype` (see `STYLE.md` there; use `--ratio 3:2`
   and the refs listed in it), check it at full size, and save it as `public/images/art/<name>.webp`.
3. Measure the art's edge colour and add it to `src/content/art.ts`, so the project page band continues the print
   without a seam.
4. Real photos go in `public/images/photos/<project>`; only sharp ones, in order. Then run `npm run images:optimize`
   for the responsive sizes.
5. `npx tsx tools/og/make-og.ts` for the share image, then `npm run build`.
6. The homepage's projects chapter lists every project by itself. For the 3D printing chapter as well, add it to
   `printing.entries` in `src/content/home.ts`.

## Checks

```bash
npm run build && npm run preview
node tools/qa/matrix.mjs http://localhost:5192 /tmp/qa/matrix   # every route at nine viewports
node tools/qa/probe.mjs http://localhost:5192                     # frame accuracy under wheel, trackpad, touch
node tools/qa/shoot.mjs http://localhost:5192 /tmp/qa/shots all   # screenshots of every chapter and page
```

The film export and analysis tools are in `tools/film` (they read the masters in `~/Projects/homepage-film/v12`).
The build log is `docs/build-log.md`.

## Deployment

Vercel builds every push. `main` is the live site; other branches get preview deployments.
