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
    projects: [],
  },
  automation: {
    title: 'AI agents & automation',
    intro: 'A five-agent outreach system that finds leads, writes to them and keeps the CRM in order.',
    layout: 'agents',
    // shown above the agents: how the five work together
    flow: [
      { k: 'Find', n: ['Google Maps Leads', 'LinkedIn', 'Instagram & Threads'] },
      { k: 'Organise', n: ['CRM Manager'] },
      { k: 'Reach out', n: ['Maps Outreach', 'LinkedIn', 'Instagram & Threads'] },
      { k: 'Close', n: ['Abu takes the call'] },
    ],
    projects: [
      {
        viz: 'crm', type: 'CRM', format: 'AGENT 01 · CRM',
        title: 'CRM Manager',
        role: 'Runs the CRM and keeps the other four agents on track.',
        desc: 'The team lead. It never messages prospects. It removes duplicate leads, picks the one platform each lead is contacted on, checks every agent ran its shift, repairs what it safely can, and writes a short daily brief of what works and what needs attention.',
        benefits: [
          'No lead is contacted twice or by two agents at once',
          'Each lead is reached on its best channel, at most two platforms',
          'A missed shift, a bounce spike or a stuck reply is flagged straight away',
          'A daily brief with the numbers and what to change, backed by the data',
        ],
        tools: [['Outreach CRM', 'custom web app, built on Vercel'], ['Claude', 'reasoning and the daily brief'], ['Scheduled runs', 'every 3 hours, around the clock']],
        cadence: 'Every 3 hours',
      },
      {
        viz: 'maps', type: 'Lead finding', format: 'AGENT 02 · LEADS',
        title: 'Google Maps Leads',
        role: 'Finds local businesses on Google Maps that have a clear gap.',
        desc: 'Searches Google Maps region by region and category by category, skips chains, closed and low-rated places, then checks each website for an email, WhatsApp, Instagram, online booking and mobile quality. Every lead arrives with a fit score and one line on why it is worth contacting.',
        benefits: [
          'Aims for 30 to 50 new, reachable leads every morning',
          'Each lead comes with a reason to reach out, like "450 reviews but no website"',
          'Never guesses an email: only contacts found on the business\'s own pages',
          'Rotates regions and categories by itself, without duplicates',
        ],
        tools: [['Firecrawl', 'Google Maps data and website checks'], ['Outreach CRM', 'adds leads and blocks duplicates'], ['Claude', 'cleans listings and writes the insight']],
        cadence: 'Daily, 6:43 am',
      },
      {
        viz: 'mail', type: 'Outreach', format: 'AGENT 03 · OUTREACH',
        title: 'Maps Outreach',
        role: 'Writes to the Maps leads by email, WhatsApp or Instagram.',
        desc: 'Opens with the gap the leads agent found and one free offer, like a homepage idea or a booking-bot demo. Emails send themselves from Gmail during the recipient\'s working hours; WhatsApp and Instagram messages wait in the CRM, ready to send with one tap. It reads replies, follows up and hands over when a lead wants a price or a call.',
        benefits: [
          'Cold email goes out on its own, only 9 am to 6 pm in the lead\'s time zone',
          'Follow-ups on day 3, 7 and 14, each with something new, never "just checking in"',
          'Bounces and "no thanks" are handled; price and call requests come straight to me',
          'Every message is final and ready, nothing to edit before sending',
        ],
        tools: [['Gmail', 'sends email and reads replies'], ['WhatsApp', 'one-tap send with the text filled in'], ['Instagram', 'DM drafts, copied with one tap'], ['Outreach CRM', 'drafts, sequences and reply log']],
        cadence: 'Every 2 hours',
      },
      {
        viz: 'linkedin', type: 'Outreach', format: 'AGENT 04 · LINKEDIN',
        title: 'LinkedIn Outreach',
        role: 'Finds people on LinkedIn who are asking for help right now.',
        desc: 'Searches recent LinkedIn posts where founders and marketers ask for a video editor, a web developer or an automation expert, filters out recruiters and job boards, and studies the company. Then it writes the connection note, a comment where it fits, the first message after they accept, and the follow-ups.',
        benefits: [
          'Warm leads: people who publicly asked for this service in the last 7 days',
          'Connection notes under LinkedIn\'s 200-character limit, written for each person',
          'Stays well under LinkedIn\'s weekly limits, at most 20 requests a day',
          'I only tap send; every step is logged in the CRM',
        ],
        tools: [['Firecrawl', 'LinkedIn post search and company sites'], ['Gmail', 'reads LinkedIn reply and accept emails'], ['LinkedIn', 'one tap to open and send'], ['Outreach CRM', 'drafts, steps and follow-ups']],
        cadence: '5 shifts a day',
      },
      {
        viz: 'social', type: 'Outreach', format: 'AGENT 05 · SOCIAL',
        title: 'Instagram & Threads',
        role: 'Finds creators and brands on Instagram and Threads, then DMs them.',
        desc: 'Looks for Threads posts where someone asks for a Reels editor, ads or a website, plus creators and D2C brands in the right niches. It reads their profile and recent posts, checks whether the brand is running Meta ads, and drafts a personal DM or Threads reply about their content, not a template.',
        benefits: [
          'Buyer-intent posts from the last 14 days come first: the warmest leads',
          'Each DM mentions their business or a recent post',
          'Skips other freelancers, students and tiny one-off gigs',
          'Drafts wait for my tap, so the account stays safe',
        ],
        tools: [['Firecrawl', 'Threads and Instagram search, profiles'], ['Meta Ad Library', 'is the brand running ads now?'], ['Instagram & Threads', 'one tap to open the DM'], ['Outreach CRM', 'drafts, follow-ups and replies']],
        cadence: '5 shifts a day',
      },
    ],
  },
  'websites-apps': {
    title: 'Websites & apps',
    intro: 'Fast, custom websites and apps that look premium and turn visitors into enquiries.',
    filters: ['Websites', 'Web apps'],
    projects: [
      { title: 'Elza Store', concept: true, desc: 'A full storefront: shop by category, a Style Studio for outfit ideas, and a members page.', client: 'Fashion and accessories store', type: 'Websites', format: 'E-COMMERCE', size: 'wide', thumb: '/work/sites/elza.webp', link: 'https://elza-store.vercel.app' },
      { title: 'Dr. Marlow', concept: true, desc: 'A surgeon\'s personal site with a procedure carousel, a 3D heart you can rotate, and consultation booking.', client: 'Heart surgeon, personal brand site', type: 'Websites', format: 'PERSONAL BRAND', size: 'wide', thumb: '/work/sites/marlow.webp', link: 'https://dr-marlow-heart-surgeon.vercel.app' },
      { title: 'Kesi Orbit', concept: true, desc: 'A launch page that walks through the camera\'s sensor, gimbal and specs, ending at the buy button.', client: 'Pocket gimbal camera, product launch', type: 'Websites', format: 'PRODUCT LAUNCH', size: 'wide', thumb: '/work/sites/kesi.webp', link: 'https://kesi-orbit.vercel.app' },
      { title: 'Arc Electric', concept: true, desc: 'A launch site led by a 3D film rendered in Blender, with running costs and test-ride booking.', client: 'Electric cargo moped, with a 3D launch film', type: 'Websites', format: 'PRODUCT · 3D', size: 'wide', thumb: '/work/sites/arc.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/arc' },
      { title: 'Velora Jewels', concept: true, desc: 'A jewellery house site opened by a 3D film made in Blender, with the ring collection and private viewings.', client: 'Fine jewellery house, with a 3D film', type: 'Websites', format: 'LUXURY · 3D', size: 'wide', thumb: '/work/sites/velora.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/velora' },
      { title: 'Palmgrove Villas', concept: true, desc: 'A villa project site with the three home types, prices, amenities, location and site-visit booking.', client: 'Gated villa project, Coimbatore', type: 'Websites', format: 'REAL ESTATE', size: 'wide', thumb: '/work/sites/palmgrove.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/palmgrove' },
      { title: "Fathima's kitchen", concept: true, desc: 'QR menu and table ordering: guests order from their phone, the kitchen sees it live, and the owner edits the menu, sets staff PINs and tracks attendance.', client: 'Restaurant ordering app, guest, kitchen and owner screens', type: 'Web apps', format: 'WEB APP · LIVE', size: 'wide', thumb: '/work/sites/qr-menu.webp', link: 'https://qr-menu-ordering-three.vercel.app' },
      { title: 'Stockroom', concept: true, desc: 'A stock app for small shops: stock value and today\'s sales at a glance, low-stock warnings, a ready supplier order list, and one-tap sales and deliveries.', client: 'Shop stock app for small retail', type: 'Web apps', format: 'WEB APP', size: 'wide', thumb: '/work/sites/stockroom.webp', link: 'https://the-rare-catalyst-gold.vercel.app/demos/stockroom' },
    ],
  },
};
