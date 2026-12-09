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
| Projects on each work page | `src/js/projects.js` (`PAGES`) — set `thumb`, `video` (mp4 / YouTube / Vimeo) or `link`, remove `placeholder` |
| Your video and image files | `public/work/` (then reference them as `/work/your-file.mp4`) |
| Avatar on the ID card | `public/img/avatar.jpg`; the card face is `public/img/card-face.jpg` |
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
- Every thumbnail loads lazily, so a long grid does not slow the first screen.
