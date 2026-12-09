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
      { placeholder: true, title: '[Project title]', client: '[Brand] · Product ad', type: 'Product ads', format: '9:16 · AI AD', size: 'tall', video: true },
      { placeholder: true, title: '[Project title]', client: '[Brand] · UGC-style ad', type: 'UGC-style', format: '9:16 · UGC', size: 'tall', video: true },
      { placeholder: true, title: '[Project title]', client: '[Brand] · Campaign visuals', type: 'AI visuals', format: '16:9 · VISUALS', size: 'wide' },
      { placeholder: true, title: '[Project title]', client: '[Brand] · Ad variations', type: 'Variations', format: '1:1 · SET', size: 'square' },
      { placeholder: true, title: '[Project title]', client: '[Brand] · Product shots', type: 'AI visuals', format: '1:1 · STILLS', size: 'square' },
      { placeholder: true, title: '[Project title]', client: '[Brand] · Launch film', type: 'Product ads', format: '16:9 · AD', size: 'wide', video: true },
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
    filters: ['E-commerce', 'Personal brand', 'Product launch', 'Luxury', 'Real estate'],
    projects: [
      { title: 'Elza Store', concept: true, desc: 'A full storefront: shop by category, a Style Studio for outfit ideas, and a members page.', client: 'Fashion and accessories store', type: 'E-commerce', format: 'E-COMMERCE', size: 'wide', thumb: '/work/sites/elza.webp', link: 'https://elza-store.vercel.app' },
      { title: 'Dr. Marlow', concept: true, desc: 'A surgeon\'s personal site with a procedure carousel, a 3D heart you can rotate, and consultation booking.', client: 'Heart surgeon, personal brand site', type: 'Personal brand', format: 'PERSONAL BRAND', size: 'wide', thumb: '/work/sites/marlow.webp', link: 'https://dr-marlow-heart-surgeon.vercel.app' },
      { title: 'Kesi Orbit', concept: true, desc: 'A launch page that walks through the camera\'s sensor, gimbal and specs, ending at the buy button.', client: 'Pocket gimbal camera, product launch', type: 'Product launch', format: 'PRODUCT LAUNCH', size: 'wide', thumb: '/work/sites/kesi.webp', link: 'https://kesi-orbit.vercel.app' },
      { title: 'Arc Electric', concept: true, desc: 'A launch site led by a 3D film rendered in Blender, with running costs and test-ride booking.', client: 'Electric cargo moped, with a 3D launch film', type: 'Product launch', format: 'PRODUCT · 3D', size: 'wide', thumb: '/work/sites/arc.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/arc' },
      { title: 'Velora Jewels', concept: true, desc: 'A jewellery house site opened by a 3D film made in Blender, with the ring collection and private viewings.', client: 'Fine jewellery house, with a 3D film', type: 'Luxury', format: 'LUXURY · 3D', size: 'wide', thumb: '/work/sites/velora.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/velora' },
      { title: 'Palmgrove Villas', concept: true, desc: 'A villa project site with the three home types, prices, amenities, location and site-visit booking.', client: 'Gated villa project, Coimbatore', type: 'Real estate', format: 'REAL ESTATE', size: 'wide', thumb: '/work/sites/palmgrove.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/palmgrove' },
    ],
  },
};
