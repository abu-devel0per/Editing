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
