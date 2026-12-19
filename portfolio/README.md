# Abu — portfolio

Dark, single-person freelance portfolio: home page with the 3D lanyard ID card, plus one work page per service.

## Run

```bash
npm install
npm run dev      # local dev server
npm run build    # static site in dist/ (upload anywhere: Vercel, Netlify, any host)
```

## Edit your content

| What | Where |
|---|---|
| Email, WhatsApp, Instagram, LinkedIn | `src/js/config.js` (`CONTACT`) |
| AI ads campaigns | `src/js/projects.js` → `PAGES['ai-ads'].campaigns` (film, stills, tagline, colour per campaign). Each shows as a folder in that order and opens full screen (`src/js/campaigns.js`); `work/ai-ads.html#<id>` links straight to one. Files in `public/work/ai/<campaign>/`. Gemini output carries a sparkle watermark in the bottom-right: remove it before adding files |
| Projects on each work page | `src/js/projects.js` (`PAGES`) — set `thumb`, `video` (mp4 / YouTube / Vimeo) or `link`, remove `placeholder` |
| Your video and image files | `public/work/` (then reference them as `/work/your-file.mp4`) |
| Avatar on the ID card | `src/img/avatar.jpg`; the card face is `src/img/card-face.jpg` (rendered from `tools/card-face.html` with `node tools/render-card-face.cjs`) |
| Home page text | `index.html` |

Anything in `[brackets]` is a placeholder waiting for your real info.
The contact form opens the visitor's mail app addressed to `CONTACT.email`.

## Live site

https://abu-portfolio-ten.vercel.app (Vercel project `abu-portfolio`)

## Adding work without slowing the site down

- **Videos (editing, AI ads):** upload the full video to YouTube (unlisted is fine) or Vimeo and paste the link as `video`.
  The site then streams it from YouTube/Vimeo only when someone taps play, and shows YouTube's own thumbnail.
  Only put short clips (under ~10 MB, compressed MP4) in `public/work/`.
- **Thumbnails:** JPG or WebP, about 900 px on the long side, under 200 KB.
- **Websites & apps / automations:** a screenshot as `thumb` and the live site, app store page or a demo video as `link`/`video`.
  Websites & apps has two filters only, `Websites` and `Web apps`. Automation cards can open a screenshot viewer with `shots: [{ src, alt }]`; the outreach CRM screens use fictional demo data, so no real lead details are shown.
- **Back button:** every overlay (AI ads folder, image viewer, work-page player or screenshot viewer, mobile menu) is one history step via `layer()` in `src/js/common.js`, so Back or a back swipe closes it instead of leaving the site. Use `layer()` for any new overlay.
- Every thumbnail loads lazily, so a long grid does not slow the first screen.

## Notes for Claude Code sessions

- This folder is a Vite site: `cd portfolio && npm install && npm run build` (output in `portfolio/dist`).
- Hosting: Vercel project **abu-portfolio** (team `themessmate`), root directory `portfolio`,
  build `npm run build`, output `dist`. Production address: https://abu-portfolio-ten.vercel.app
- Pushing to GitHub does **not** update the live site by itself. After committing, create a
  production deployment of that commit with the Vercel connector (`create_deployment` with a
  `gitSource` of this repo, the branch and the commit sha, `target: "production"`), then check it
  reaches READY.
- Contact details live in `src/js/config.js`; portfolio projects in `src/js/projects.js`
  (fields explained at the top of that file). Thumbnails go in `public/work/`.
- **Several Claude sessions publish this site.** Before a production deploy, check which commit is live
  (Vercel `get_deployment` on `abu-portfolio-ten.vercel.app`) and merge that branch into yours, so you
  never take someone else's work, or the current ID card, off the live site.
- The ID card images (`src/img/card-face.jpg`, `src/img/badge.webp`, `src/img/avatar.jpg`) are imported
  through Vite, so every build gives them a content-hashed name and browsers can never show an old card.
  To change the card, edit `tools/card-face.html` and run `node tools/render-card-face.cjs`.
  Do not bring back `public/img/card-face.jpg`, `badge.webp` or `avatar.jpg`: those were the old cartoon card.
- Keep facts honest: no invented client names, numbers or results. Self-initiated work gets `concept: true`.
