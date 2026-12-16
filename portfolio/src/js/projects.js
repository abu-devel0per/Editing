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
    badge:   (optional) your own tag text instead, e.g. 'Own build' for tools you built and use yourself
    shots:   (optional) [{ src, alt }] screenshots that open in a viewer (instead of video or link)

  Entries with `placeholder: true` are the stand-ins you see now. Replace them with your own.
*/
export const PAGES = {
  'video-editing': {
    title: 'Video editing',
    intro: 'Reels, Shorts, YouTube, podcasts and ads, cut for pace, sound and story.',
    filters: ['Reels & Shorts', 'YouTube', 'Ads', 'Podcasts', 'Motion'],
    projects: [
      { title: 'Let it hurt', client: 'Talking-head reel · animated captions', type: 'Reels & Shorts', format: '9:16 · REEL', size: 'tall',
        thumb: '/work/edit/heartbreak-reel.webp?v=1', video: '/work/edit/heartbreak-reel.mp4?v=1',
        desc: 'A reel on getting over a breakup, with captions built as phone UI: a search bar, a toggle and a healing progress bar.' },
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
    /*
      AI ads are shown as campaign folders, in this order; clicking a folder opens the campaign. Each campaign:
        id, no, brand, product, tagline, desc, color (accent for that campaign),
        film:   '/work/ai/<id>/film.mp4' (9:16 MP4, under ~5 MB) + poster  — leave out if there is no film
        lead:   an image shown in the film's place when there is no film
        stills: [{ src: full size, thumb: small size, alt, ratio: 'r45' (4:5) | 'r34' (3:4) | 'r23' (2:3) | 'r11' (1:1) | 'r916' (9:16) }]
      Files live in public/work/ai/<id>/. Paths end in ?v=N: raise N when you replace a file, since browsers keep these for a week.
    */
    campaigns: [
      { id: 'cobalt', no: '01', brand: 'Cobalt Edition', product: 'Sneaker drop', concept: true, color: '#F5D33B',
        tagline: 'Drop is live.',
        desc: 'A street sneaker release: a product film and four drop posters, each with its own hand-made type, from brush lettering to bold sticker caps.',
        film: '/work/ai/shoe/film.mp4?v=2', poster: '/work/ai/shoe/poster.webp?v=2',
        stills: [
          { src: '/work/ai/shoe/drop.webp?v=2', thumb: '/work/ai/shoe/drop-s.webp?v=2', ratio: 'r34', alt: 'Cobalt sneaker mid-jump on a lit street, yellow brush lettering: Drop is live' },
          { src: '/work/ai/shoe/riseup.webp?v=2', thumb: '/work/ai/shoe/riseup-s.webp?v=2', ratio: 'r34', alt: 'Two feet in cobalt sneakers against the sky: Rise up' },
          { src: '/work/ai/shoe/droplive.webp?v=2', thumb: '/work/ai/shoe/droplive-s.webp?v=2', ratio: 'r34', alt: 'A hand holding cobalt sneakers on a blue lettered background: Drop live' },
          { src: '/work/ai/shoe/streets.webp?v=2', thumb: '/work/ai/shoe/streets-s.webp?v=2', ratio: 'r34', alt: 'A crouching man in cobalt sneakers on a court: Built for the streets' },
          { src: '/work/ai/shoe/frame.webp?v=2', thumb: '/work/ai/shoe/frame-s.webp?v=2', ratio: 'r34', alt: 'A cobalt sneaker caught in a web inside a giant gold frame: Drop is live' },
        ] },
      { id: 'milkkit', no: '02', brand: 'Milkkit', product: 'Milk chocolate', concept: true, color: '#D39A63',
        tagline: 'Peace in every bite.',
        desc: 'A chocolate brand built from the wrapper up: a product film, a calm face in a rush-hour crowd, street snacking and a nine-frame lifestyle set.',
        film: '/work/ai/chocolate/film.mp4?v=2', poster: '/work/ai/chocolate/poster.webp?v=2',
        stills: [
          { src: '/work/ai/chocolate/peace.webp?v=2', thumb: '/work/ai/chocolate/peace-s.webp?v=2', ratio: 'r34', alt: 'A woman with eyes closed holding a Milkkit bar in a crowd: Peace in every bite' },
          { src: '/work/ai/chocolate/smoother.webp?v=2', thumb: '/work/ai/chocolate/smoother-s.webp?v=2', ratio: 'r34', alt: 'Low-angle shot of a man holding out a Milkkit bar against the sky: Smoother than limits' },
          { src: '/work/ai/chocolate/slaps.webp?v=2', thumb: '/work/ai/chocolate/slaps-s.webp?v=2', ratio: 'r34', alt: 'A woman biting a Milkkit bar on the street: Choco slaps' },
          { src: '/work/ai/chocolate/routine.webp?v=2', thumb: '/work/ai/chocolate/routine-s.webp?v=2', ratio: 'r34', alt: 'Milkkit bar and stacked chocolate pieces: Break the routine' },
          { src: '/work/ai/chocolate/grid.webp?v=2', thumb: '/work/ai/chocolate/grid-s.webp?v=2', ratio: 'r34', alt: 'Nine-frame Milkkit lifestyle grid in chocolate brown tones' },
        ] },
      { id: 'xenon', no: '03', brand: 'Xenon', product: 'Mirrorless camera', concept: true, color: '#FF5A4E',
        tagline: 'Only the wild can capture this.',
        desc: 'A camera launch told through a tiger in a fur coat, a sheep in aviators, a camera the size of a building and a free-fall catch.',
        film: '/work/ai/camera/film.mp4?v=2', poster: '/work/ai/camera/poster.webp?v=2',
        stills: [
          { src: '/work/ai/camera/wild.webp?v=2', thumb: '/work/ai/camera/wild-s.webp?v=2', ratio: 'r45', alt: 'Tiger in a red fur coat holding a Xenon camera: Only the wild can capture this' },
          { src: '/work/ai/camera/angles.webp?v=2', thumb: '/work/ai/camera/angles-s.webp?v=2', ratio: 'r45', alt: 'Sheep in aviator sunglasses with a Xenon camera in a barn: No bad angles' },
          { src: '/work/ai/camera/larger.webp?v=2', thumb: '/work/ai/camera/larger-s.webp?v=2', ratio: 'r45', alt: 'A giant Xenon camera on a waterfront promenade at sunset: Every frame, larger than life' },
          { src: '/work/ai/camera/frame.webp?v=2', thumb: '/work/ai/camera/frame-s.webp?v=2', ratio: 'r23', alt: 'First-person free fall into a canyon, reaching for a Xenon camera: Never miss a frame' },
        ] },
      { id: 'offhours', no: '04', brand: 'Offhours Coffee', product: 'Specialty coffee', concept: true, color: '#9DB8FF',
        tagline: 'Before the world wakes up.',
        desc: 'One bag, one cup, four moments: sunrise on a balcony, a rooftop evening with friends, a coastal detour and a quiet late night at the desk.',
        film: '/work/ai/coffee/film.mp4?v=2', poster: '/work/ai/coffee/poster.webp?v=2',
        stills: [
          { src: '/work/ai/coffee/wakes.webp?v=2', thumb: '/work/ai/coffee/wakes-s.webp?v=2', ratio: 'r11', alt: 'Man with an Offhours cup on a city balcony at sunrise: Before the world wakes up' },
          { src: '/work/ai/coffee/pack.webp?v=2', thumb: '/work/ai/coffee/pack-s.webp?v=2', ratio: 'r11', alt: 'Offhours House Blend No. 01 bag and cup on a café table' },
          { src: '/work/ai/coffee/conversation.webp?v=2', thumb: '/work/ai/coffee/conversation-s.webp?v=2', ratio: 'r11', alt: 'Four friends laughing on a rooftop with Offhours cups: One more conversation' },
          { src: '/work/ai/coffee/longway.webp?v=2', thumb: '/work/ai/coffee/longway-s.webp?v=2', ratio: 'r11', alt: 'A couple by their car on a coastal road with Offhours coffee: Take the long way home' },
          { src: '/work/ai/coffee/midnight.webp?v=2', thumb: '/work/ai/coffee/midnight-s.webp?v=2', ratio: 'r11', alt: 'A woman working late at her desk with an Offhours cup: Your own kind of midnight' },
        ] },
      { id: 'fireflash', no: '05', brand: 'Fireflash', product: 'Energy drink', concept: true, color: '#FF8A1F',
        tagline: 'Stay charged.',
        desc: 'A product film, the can, then nine 9:16 story ads, each a different place to reach for it: the skate park, the court, the locker room, a claw machine.',
        film: '/work/ai/energy/film.mp4?v=2', poster: '/work/ai/energy/poster.webp?v=2',
        stills: [
          { src: '/work/ai/energy/can.webp?v=2', thumb: '/work/ai/energy/can-s.webp?v=2', ratio: 'r916', alt: 'Fireflash energy drink can with orange lightning bolts on a dark background' },
          { src: '/work/ai/energy/charged.webp?v=2', thumb: '/work/ai/energy/charged-s.webp?v=2', ratio: 'r916', alt: 'A woman drinking Fireflash through a ring of splashing liquid: Stay charged' },
          { src: '/work/ai/energy/flash.webp?v=2', thumb: '/work/ai/energy/flash-s.webp?v=2', ratio: 'r916', alt: 'A Fireflash can held up at a skate park: Feel the flash' },
          { src: '/work/ai/energy/surge.webp?v=2', thumb: '/work/ai/energy/surge-s.webp?v=2', ratio: 'r916', alt: 'Fireflash can on a glowing podium with lightning: Power surge' },
          { src: '/work/ai/energy/game.webp?v=2', thumb: '/work/ai/energy/game-s.webp?v=2', ratio: 'r916', alt: 'Fireflash can on a basketball court at sunset: Stay in the game' },
          { src: '/work/ai/energy/style.webp?v=2', thumb: '/work/ai/energy/style-s.webp?v=2', ratio: 'r916', alt: 'A Fireflash can reflected in a pair of glasses: Ignite your style' },
          { src: '/work/ai/energy/day.webp?v=2', thumb: '/work/ai/energy/day-s.webp?v=2', ratio: 'r916', alt: 'A woman on a skateboard drinking Fireflash: Charge your day' },
          { src: '/work/ai/energy/ready.webp?v=2', thumb: '/work/ai/energy/ready-s.webp?v=2', ratio: 'r916', alt: 'Fireflash can in a lit gym locker: Be ready' },
          { src: '/work/ai/energy/catch.webp?v=2', thumb: '/work/ai/energy/catch-s.webp?v=2', ratio: 'r916', alt: 'A claw machine grabbing a Fireflash can: Catch the energy' },
          { src: '/work/ai/energy/control.webp?v=2', thumb: '/work/ai/energy/control-s.webp?v=2', ratio: 'r916', alt: 'Fireflash cans in a basket of tennis balls on a clay court: Stay in control' },
        ] },
    ],
  },
  automation: {
    title: 'AI agents & automation',
    intro: 'Five AI agents that find leads, reach out and keep my CRM in order.',
    /*
      The automation page shows the five agents of my outreach CRM as cards (no screenshots).
      note:   the line at the top that says what the system is for
      flow:   the four stages shown in the note
      agents: { name, icon ('crm' | 'maps' | 'mail' | 'linkedin' | 'social'), when, purpose, workflow: [steps], benefits: [lines] }
    */
    note: {
      tag: 'Own build · in daily use',
      title: 'Built for my own outreach.',
      text: 'These five agents run my personal client outreach every day. They find businesses that need video, AI ads, automation or a website, write to them, and keep my CRM in order. I step in when a lead wants a price or a call.',
    },
    flow: ['Find', 'Organise', 'Reach out', 'I close'],
    agents: [
      { name: 'CRM Manager', icon: 'crm', when: 'Every 3 hours',
        purpose: 'The team lead of the other four. It never messages anyone: it keeps the CRM clean and every agent on track.',
        workflow: ['Merges duplicate leads found by two agents', 'Picks the one best channel for each lead', 'Checks every agent ran its shift and fixes what it safely can', 'Writes me a short daily brief'],
        benefits: ['No business is contacted twice', 'A missed shift or a bounce spike is flagged straight away', 'One brief a day on what works and what to change'] },
      { name: 'Google Maps Leads', icon: 'maps', when: 'Every morning',
        purpose: 'Finds local businesses on Google Maps that have a clear gap I can help with.',
        workflow: ['Searches Maps region by region, category by category', 'Skips chains, closed and low-rated places', 'Checks each website for email, WhatsApp, Instagram and booking', 'Adds the lead to the CRM with a fit score and a reason'],
        benefits: ['30 to 50 fresh, reachable leads every morning', 'Each lead comes with a reason, like "450 reviews but no website"', 'Only real contacts from the business\'s own pages, never guessed'] },
      { name: 'Maps Outreach', icon: 'mail', when: 'Every 2 hours',
        purpose: 'Writes to the Google Maps leads by email, WhatsApp or Instagram.',
        workflow: ['Opens with the gap it found and one free offer', 'Sends email from Gmail in the lead\'s working hours', 'Gets WhatsApp and Instagram messages ready for my one-tap send', 'Follows up on day 3, 7 and 14 and reads every reply'],
        benefits: ['Cold email runs on its own, 9 am to 6 pm their time', 'Every follow-up adds something new, never "just checking in"', 'Price and call requests come straight to me'] },
      { name: 'LinkedIn Outreach', icon: 'linkedin', when: '5 shifts a day',
        purpose: 'Finds people on LinkedIn who are asking for help right now.',
        workflow: ['Finds recent posts asking for an editor, developer or automation help', 'Filters out recruiters and job boards', 'Studies the company and writes a personal connection note', 'Writes the first message and follow-ups once they accept'],
        benefits: ['Warm leads who asked publicly in the last 7 days', 'Every note fits LinkedIn\'s 200-character limit', 'Stays well under LinkedIn\'s limits: at most 20 requests a day'] },
      { name: 'Instagram & Threads', icon: 'social', when: '5 shifts a day',
        purpose: 'Finds creators and brands on Instagram and Threads, then drafts a personal DM.',
        workflow: ['Finds Threads posts asking for a Reels editor, ads or a website', 'Reads the profile and recent posts', 'Checks whether the brand is running Meta ads', 'Drafts a DM about their content, ready for my tap'],
        benefits: ['Buyer-intent posts from the last 14 days come first', 'Each DM mentions their business or a recent post', 'I send every DM myself, so the account stays safe'] },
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
      { title: 'Morrow', concept: true, desc: 'A habit tracker: today\'s habits, your current streak, weekly consistency and a 7-day chart. Opens with sample data so you can try it.', client: 'Habit tracking app', type: 'Web apps', format: 'WEB APP', size: 'wide', thumb: '/work/sites/morrow.webp', link: 'https://morrow-habit-studio.vercel.app' },
    ],
  },
};
