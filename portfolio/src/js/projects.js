/*
  YOUR PORTFOLIO — add projects here.

  Each project:
    title:   'Project name'
    client:  'Client or brand'
    type:    one of the page's filter names (see `filters` below)
    format:  small label on the tile, e.g. '9:16 · REEL'
    size:    'tall' (9:16), 'wide' (16:9, spans two columns) or 'square'
    thumb:   image path, e.g. '/work/reel-1.jpg' (put files in /public/work/)
    video:   (optional) '/work/reel-1.mp4', or a YouTube / Vimeo link — opens in a player
    link:    (optional) a live site, app store page or case study — opens in a new tab
    desc:    (optional) one line on what the project is and what you built
    concept: (optional) true for self-initiated concept work; shows a CONCEPT tag
    group:   (pages with `groups` only) which section the project sits in, e.g. 'websites' or 'apps'

  Entries with `placeholder: true` are the stand-ins you see now. Replace them with your own.
*/
export const PAGES = {
  'video-editing': {
    title: 'Video editing',
    intro: 'Reels, Shorts, YouTube, podcasts and ads, cut for pace, sound and story.',
    filters: ['Reels & Shorts', 'YouTube', 'Ads', 'Podcasts', 'Motion'],
    projects: [
      { placeholder: true, title: '[Project title]', client: '[Client] · Instagram Reel', type: 'Reels & Shorts', format: '9:16 · REEL', size: 'tall', video: true },
      { placeholder: true, title: '[Project title]', client: '[Client] · YouTube Short', type: 'Reels & Shorts', format: '9:16 · SHORT', size: 'tall', video: true },
      { placeholder: true, title: '[Project title]', client: '[Client] · YouTube video', type: 'YouTube', format: '16:9 · YOUTUBE', size: 'wide', video: true },
      { placeholder: true, title: '[Project title]', client: '[Client] · Launch ad', type: 'Ads', format: '16:9 · AD', size: 'wide', video: true },
      { placeholder: true, title: '[Project title]', client: '[Client] · Podcast clip', type: 'Podcasts', format: 'PODCAST', size: 'square', video: true },
      { placeholder: true, title: '[Project title]', client: '[Client] · Motion graphics', type: 'Motion', format: 'MOTION', size: 'square', video: true },
    ],
  },
  'ai-ads': {
    title: 'AI ads',
    intro: 'Product ads and visuals made with AI image and video tools, then edited to feel real.',
    filters: ['Product ads', 'UGC-style', 'AI visuals', 'Variations'],
    projects: [
      { concept: true, title: 'NOIR ÉTÉ — Bottled midnight', client: 'Luxury fragrance · Hero film', type: 'Product ads', format: '9:16 · 15s FILM', size: 'tall', thumb: '/work/ai-ads/noir-ete/thumb-hero.jpg', video: '/work/ai-ads/noir-ete/hero-15s.mp4', desc: 'AI product film for a fictional perfume: one bottle kept identical across every scene, with AI voiceover and original score.' },
      { concept: true, title: 'NOIR ÉTÉ — 6s bumper', client: 'Luxury fragrance · Cutdown', type: 'Product ads', format: '9:16 · 6s', size: 'tall', thumb: '/work/ai-ads/noir-ete/thumb-cutdown.jpg', video: '/work/ai-ads/noir-ete/cutdown-6s.mp4', desc: 'Short cut of the hero film for Stories and pre-roll.' },
      { concept: true, title: 'NOIR ÉTÉ — Campaign banner', client: 'Luxury fragrance · Web hero', type: 'AI visuals', format: '16:9 · BANNER', size: 'wide', thumb: '/work/ai-ads/noir-ete/thumb-banner.jpg', link: '/work/ai-ads/noir-ete/05_banner_16x9.jpg', desc: 'Website and YouTube banner from the same reference-locked bottle.' },
      { concept: true, title: 'NOIR ÉTÉ — Hero still', client: 'Luxury fragrance · Product shot', type: 'AI visuals', format: '4:5 · STILL', size: 'square', thumb: '/work/ai-ads/noir-ete/thumb-still-hero.jpg', link: '/work/ai-ads/noir-ete/01_hero_4x5.jpg' },
      { concept: true, title: 'NOIR ÉTÉ — The notes', client: 'Luxury fragrance · Ingredient flat-lay', type: 'AI visuals', format: '4:5 · STILL', size: 'square', thumb: '/work/ai-ads/noir-ete/thumb-still-notes.jpg', link: '/work/ai-ads/noir-ete/03_notes_4x5.jpg' },
      { concept: true, title: 'NOIR ÉTÉ — Wear the night', client: 'Luxury fragrance · Mood still', type: 'AI visuals', format: '4:5 · STILL', size: 'square', thumb: '/work/ai-ads/noir-ete/thumb-still-moon.jpg', link: '/work/ai-ads/noir-ete/04_moon_4x5.jpg' },
      { concept: true, title: 'NOIR ÉTÉ — How it was made', client: 'Process · Prompt to final', type: 'AI visuals', format: '16:9 · PROCESS', size: 'wide', thumb: '/work/ai-ads/noir-ete/thumb-process.jpg', link: '/work/ai-ads/noir-ete/noir-ete_process_16x9.jpg', desc: 'Prompt, raw AI output, reference-locked scene and the finished ad, side by side.' },
      { concept: true, title: 'KINETIK — Drop 07 lands', client: 'Sneaker drop · FOOH film', type: 'Product ads', format: '9:16 · 12s FOOH', size: 'tall', thumb: '/work/ai-ads/kinetik/thumb-fooh.jpg', video: '/work/ai-ads/kinetik/fooh-12s.mp4', desc: 'Fake out-of-home ad for a fictional sneaker: a giant shoe crashes into a city plaza. Google Flow clips, trimmed and sound-designed.' },
      { concept: true, title: 'KINETIK — Billboard', client: 'Sneaker drop · OOH mockup', type: 'AI visuals', format: '4:5 · BILLBOARD', size: 'square', thumb: '/work/ai-ads/kinetik/thumb-billboard.jpg', link: '/work/ai-ads/kinetik/billboard_4x5.jpg' },
      { concept: true, title: 'KINETIK — Volt', client: 'Sneaker drop · Colourway', type: 'AI visuals', format: '1:1 · STATIC', size: 'square', thumb: '/work/ai-ads/kinetik/thumb-volt.jpg', link: '/work/ai-ads/kinetik/colourway_volt_1x1.jpg' },
      { concept: true, title: 'KINETIK — Ice', client: 'Sneaker drop · Colourway', type: 'AI visuals', format: '1:1 · STATIC', size: 'square', thumb: '/work/ai-ads/kinetik/thumb-ice.jpg', link: '/work/ai-ads/kinetik/colourway_ice_1x1.jpg' },
      { concept: true, title: 'KINETIK — Ember', client: 'Sneaker drop · Colourway', type: 'AI visuals', format: '1:1 · STATIC', size: 'square', thumb: '/work/ai-ads/kinetik/thumb-ember.jpg', link: '/work/ai-ads/kinetik/colourway_ember_1x1.jpg' },
      { concept: true, title: 'KINETIK — Carousel', client: 'Sneaker drop · 5-slide carousel', type: 'AI visuals', format: '4:5 · CAROUSEL', size: 'square', thumb: '/work/ai-ads/kinetik/thumb-carousel.jpg', link: '/work/ai-ads/kinetik/carousel_01.jpg' },
      { concept: true, title: 'KINETIK — How it was made', client: 'Process · Frame to final', type: 'AI visuals', format: '16:9 · PROCESS', size: 'wide', thumb: '/work/ai-ads/kinetik/thumb-process.jpg', link: '/work/ai-ads/kinetik/kinetik_process_16x9.jpg', desc: 'Reference sneaker, start frame, raw Flow output and the finished cut, side by side.' },
      { concept: true, title: 'LUMÉ — "I almost didn\'t post this"', client: 'Skincare · AI UGC testimonial', type: 'UGC-style', format: '9:16 · 13s UGC', size: 'tall', thumb: '/work/ai-ads/lume/thumb-testimonial.jpg', video: '/work/ai-ads/lume/testimonial.mp4', desc: 'AI creator testimonial for a fictional moisturiser: one consistent creator and product across every shot, native voice, burned-in captions.' },
      { concept: true, title: 'LUMÉ — GRWM', client: 'Skincare · Get ready with me', type: 'UGC-style', format: '9:16 · 13s GRWM', size: 'tall', thumb: '/work/ai-ads/lume/thumb-grwm.jpg', video: '/work/ai-ads/lume/grwm.mp4', desc: 'One-step morning routine cut to a trending-style beat with on-screen text.' },
      { concept: true, title: 'LUMÉ — Hook test B', client: 'Skincare · A/B hook variant', type: 'Variations', format: '9:16 · HOOK TEST', size: 'tall', thumb: '/work/ai-ads/lume/thumb-hook-b.jpg', video: '/work/ai-ads/lume/hook-b.mp4', desc: 'One of three opening hooks cut from the same footage for paid-social A/B testing.' },
      { concept: true, title: 'LUMÉ — Day 14', client: 'Skincare · Creator static', type: 'UGC-style', format: '4:5 · STATIC', size: 'square', thumb: '/work/ai-ads/lume/thumb-static_01_day14_4x5.jpg', link: '/work/ai-ads/lume/static_01_day14_4x5.jpg' },
      { concept: true, title: 'LUMÉ — One jar', client: 'Skincare · Creator static', type: 'UGC-style', format: '4:5 · STATIC', size: 'square', thumb: '/work/ai-ads/lume/thumb-static_02_onejar_4x5.jpg', link: '/work/ai-ads/lume/static_02_onejar_4x5.jpg' },
    ],
  },
  automation: {
    title: 'AI agents & automation',
    intro: 'Agents that answer, qualify and book, and automations that keep your tools in sync.',
    filters: ['Chat & DM agents', 'Lead follow-up', 'CRM', 'Workflows'],
    projects: [
      { placeholder: true, title: '[Project title]', client: '[Client] · Instagram DM agent', type: 'Chat & DM agents', format: 'AGENT', size: 'wide' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Website chat agent', type: 'Chat & DM agents', format: 'AGENT', size: 'square' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Lead follow-up', type: 'Lead follow-up', format: 'WORKFLOW', size: 'square' },
      { placeholder: true, title: '[Project title]', client: '[Client] · CRM sync', type: 'CRM', format: 'WORKFLOW', size: 'wide' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Booking automation', type: 'Workflows', format: 'WORKFLOW', size: 'square' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Reporting bot', type: 'Workflows', format: 'AGENT', size: 'square' },
    ],
  },
  'websites-apps': {
    title: 'Websites & apps',
    intro: 'Fast, custom websites and apps that look premium and turn visitors into enquiries.',
    filters: ['E-commerce', 'Personal brand', 'Product launch', 'Luxury', 'Real estate', 'Restaurant', 'Retail'],
    // Shown as two separate sections, each with its own filters. A project joins a section by its `group`.
    groups: [
      { id: 'websites', title: 'Websites', intro: 'Marketing and brand sites that win enquiries and bookings.' },
      { id: 'apps', title: 'Web apps', intro: 'Working tools a business runs on every day. Open one and try it.' },
    ],
    projects: [
      { title: 'Elza Store', concept: true, desc: 'A full storefront: shop by category, a Style Studio for outfit ideas, and a members page.', client: 'Fashion and accessories store', group: 'websites', type: 'E-commerce', format: 'E-COMMERCE', size: 'wide', thumb: '/work/sites/elza.webp', link: 'https://elza-store.vercel.app' },
      { title: 'Dr. Marlow', concept: true, desc: 'A surgeon\'s personal site with a procedure carousel, a 3D heart you can rotate, and consultation booking.', client: 'Heart surgeon, personal brand site', group: 'websites', type: 'Personal brand', format: 'PERSONAL BRAND', size: 'wide', thumb: '/work/sites/marlow.webp', link: 'https://dr-marlow-heart-surgeon.vercel.app' },
      { title: 'Kesi Orbit', concept: true, desc: 'A launch page that walks through the camera\'s sensor, gimbal and specs, ending at the buy button.', client: 'Pocket gimbal camera, product launch', group: 'websites', type: 'Product launch', format: 'PRODUCT LAUNCH', size: 'wide', thumb: '/work/sites/kesi.webp', link: 'https://kesi-orbit.vercel.app' },
      { title: 'Arc Electric', concept: true, desc: 'A launch site led by a 3D film rendered in Blender, with running costs and test-ride booking.', client: 'Electric cargo moped, with a 3D launch film', group: 'websites', type: 'Product launch', format: 'PRODUCT · 3D', size: 'wide', thumb: '/work/sites/arc.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/arc' },
      { title: 'Velora Jewels', concept: true, desc: 'A jewellery house site opened by a 3D film made in Blender, with the ring collection and private viewings.', client: 'Fine jewellery house, with a 3D film', group: 'websites', type: 'Luxury', format: 'LUXURY · 3D', size: 'wide', thumb: '/work/sites/velora.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/velora' },
      { title: 'Palmgrove Villas', concept: true, desc: 'A villa project site with the three home types, prices, amenities, location and site-visit booking.', client: 'Gated villa project, Coimbatore', group: 'websites', type: 'Real estate', format: 'REAL ESTATE', size: 'wide', thumb: '/work/sites/palmgrove.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/palmgrove' },
      { title: "Fathima's kitchen", concept: true, desc: 'QR menu and table ordering: guests order from their phone, the kitchen sees it live, and the owner edits the menu, sets staff PINs and tracks attendance.', client: 'Restaurant ordering app, guest, kitchen and owner screens', group: 'apps', type: 'Restaurant', format: 'WEB APP · LIVE', size: 'wide', thumb: '/work/sites/qr-menu.webp', link: 'https://qr-menu-ordering-three.vercel.app' },
      { title: 'Stockroom', concept: true, desc: 'A stock app for small shops: stock value and today\'s sales at a glance, low-stock warnings, a ready supplier order list, and one-tap sales and deliveries.', client: 'Shop stock app for small retail', group: 'apps', type: 'Retail', format: 'WEB APP', size: 'wide', thumb: '/work/sites/stockroom.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/stockroom' },
    ],
  },
};
