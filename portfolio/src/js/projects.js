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
    filters: ['Websites', 'Web apps', 'Mobile apps', 'Landing pages'],
    projects: [
      { placeholder: true, title: '[Project title]', client: '[Client] · Business website', type: 'Websites', format: 'WEBSITE', size: 'wide' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Mobile app', type: 'Mobile apps', format: 'iOS · ANDROID', size: 'tall' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Booking app', type: 'Web apps', format: 'WEB APP', size: 'tall' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Landing page', type: 'Landing pages', format: 'LANDING', size: 'wide' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Online store', type: 'Websites', format: 'STORE', size: 'square' },
      { placeholder: true, title: '[Project title]', client: '[Client] · Dashboard', type: 'Web apps', format: 'WEB APP', size: 'square' },
    ],
  },
};
