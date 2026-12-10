// Demo data so the CRM UI has something to show. Every business here is fictional.
// Wipe it with `node crm.mjs reset --yes` before real use.
import * as C from './core.mjs';

let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const DAY = 864e5, ago = (d) => new Date(Date.now() - d * DAY).toISOString();
const slug = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');

const local = [['Saffron Table', 'restaurants'], ['Bright Smile Dental', 'dental clinics'], ['Ironworks Gym', 'gyms'], ['Luna Hair Studio', 'salons'], ['Casa Verde Interiors', 'interior designers'],
  ['Harbor Bean Cafe', 'cafes'], ['Oakline Realty', 'real estate agencies'], ['Petal & Thread', 'boutiques'], ['Mint Physio', 'clinics'], ['Cedar Grill House', 'restaurants'],
  ['Nova Skin Clinic', 'clinics'], ['Urban Nest Homes', 'real estate agencies'], ['Driftwood Cafe', 'cafes'], ['Glow Lounge', 'salons'], ['Peak Form Fitness', 'gyms'], ['Amber Boutique', 'boutiques']];
const b2b = [['Ledgerly', 'Head of Growth'], ['Quantix Labs', 'Founder'], ['Brightpath Academy', 'Marketing Director'], ['Northwind Logistics', 'COO'], ['Helio Health', 'CMO'],
  ['Stackforge', 'CEO'], ['Verdant Foods', 'Brand Manager'], ['Orbit Travel Co', 'Founder'], ['Paperplane HR', 'Head of Ops'], ['Clearwave Solar', 'Marketing Lead']];
const creators = [['Maya Rios', 'fitness coach'], ['Dev Kapoor', 'tech YouTuber'], ['Sana Malik', 'skincare brand founder'], ['Leo Hart', 'podcast host'], ['Ira Bloom', 'travel creator'],
  ['Kai Mercer', 'business coach'], ['Noor Fashions', 'fashion label'], ['Theo Lane', 'real estate creator'], ['Aria Chen', 'food creator'], ['Ravi Menon', 'finance educator']];
const regions = [['Dubai', 'UAE', 'Dubai, UAE'], ['London', 'UK', 'London, UK'], ['Austin', 'USA', 'Austin, USA'], ['Coimbatore', 'India', 'Coimbatore, India']];
const first = ['Saw your {x} and loved the {y}. Quick idea: {z}. Open to a 10-min look?', 'Hi {n}, your {x} caught my eye. I help {t} with {s}. Want a free sample?'];

export function buildDemo(db) {
  const mk = (it, agent) => { const r = C.addLead(db, it, agent); if (r.lead) r.lead.demo = true; return r.lead; };
  local.forEach(([co, cat], i) => { const [city, country, region] = regions[i % 4]; const d = slug(co) + '.example';
    mk({ company: co, category: cat, type: 'local', city, country, region, services: [pick(['websites', 'ai-ads', 'automation', 'editing']), ...(rnd() > .6 ? ['ai-ads'] : [])],
      fit: 55 + Math.floor(rnd() * 45), rating: +(3.8 + rnd() * 1.2).toFixed(1), reviews: 20 + Math.floor(rnd() * 600),
      insight: pick(['No website, only an Instagram link', 'Site is slow and not mobile friendly', 'Posts weekly but no video ads', 'Takes bookings by phone only', 'Great reviews, weak online presence']),
      ids: { email: rnd() > .25 ? 'hello@' + d : '', website: rnd() > .3 ? d : '', phone: rnd() > .3 ? '+971 50 ' + (1000000 + i * 7919) : '', instagram: rnd() > .35 ? '@' + slug(co) : '', mapsPlaceId: 'demo-place-' + i } }, 'maps-leads'); });
  b2b.forEach(([co, role], i) => { const [city, country, region] = regions[(i + 1) % 4];
    mk({ name: pick(['Ana', 'James', 'Priya', 'Omar', 'Sofia', 'Daniel', 'Meera', 'Lucas']) + ' ' + pick(['Shah', 'Cole', 'Nair', 'Haddad', 'Reyes', 'Park']), company: co, role, type: 'b2b', city, country, region,
      services: [pick(['automation', 'websites', 'ai-ads'])], fit: 60 + Math.floor(rnd() * 40), insight: pick(['Hiring SDRs; manual lead follow-up', 'Launching new product next quarter', 'Posts about scaling support', 'Website built on an old template']),
      ids: { linkedin: 'https://linkedin.com/in/' + slug(co) + '-demo', email: rnd() > .5 ? 'team@' + slug(co) + '.example' : '', website: slug(co) + '.example' } }, 'linkedin-outreach'); });
  creators.forEach(([n, niche], i) => { const [city, country, region] = regions[(i + 2) % 4];
    mk({ name: n, category: niche, type: 'creator', city, country, region, services: [pick(['editing', 'editing', 'ai-ads'])], fit: 50 + Math.floor(rnd() * 50), followers: 5000 + Math.floor(rnd() * 240000),
      insight: pick(['Long-form podcast, no short clips', 'Reels posted but inconsistent edits', 'Selling a course, no ads running', 'Good hooks, weak captions']),
      ids: { instagram: '@' + slug(n), threads: rnd() > .5 ? '@' + slug(n) : '', email: rnd() > .6 ? slug(n) + '@gmail.example' : '' } }, 'social-outreach'); });
  // duplicates the finders tried to add twice (shows the dedup log)
  mk({ company: 'Saffron Table Restaurant', city: 'Dubai', ids: { instagram: '@saffrontable' } }, 'social-outreach');
  mk({ company: 'Ledgerly', ids: { website: 'https://www.ledgerly.example/about' } }, 'maps-leads');
  mk({ name: 'Maya Rios', ids: { threads: 'https://threads.net/@mayarios' } }, 'maps-leads');

  // simulate history with backdated activity
  const flows = ['new', 'contacted', 'contacted', 'contacted', 'replied', 'interested', 'call', 'proposal', 'won', 'lost', 'no_response'];
  db.leads.forEach((l, i) => {
    const age = 2 + Math.floor(rnd() * 26); l.createdAt = ago(age + 1);
    const target = i < 3 ? 'new' : pick(flows); if (target === 'new' || !l.channel) return;
    const ch = l.channel, ag = l.owner, n = target === 'contacted' ? 1 + Math.floor(rnd() * 3) : target === 'no_response' ? 4 : 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < n; k++) { const t = C.touch(db, l.id, ag, ch, 'out', first[k % 2].replace('{x}', l.category || 'work').replace('{y}', 'style').replace('{z}', 'a 15s AI ad').replace('{n}', (l.name || l.company).split(' ')[0]).replace('{t}', 'brands like yours').replace('{s}', l.services[0]), { variant: k ? null : pick(['v1-compliment', 'v2-free-sample', 'v3-loom-audit']) }); t.at = ago(age - k * 3 > 0 ? age - k * 3 : 0.2); }
    if (['replied', 'interested', 'call', 'proposal', 'won', 'lost'].includes(target)) { const t = C.touch(db, l.id, ag, ch, 'in', pick(['Sounds interesting, what would it cost?', 'Can you send examples?', 'We have someone for this, thanks', 'Yes, let\'s talk this week']), { sentiment: target === 'lost' ? 'neg' : 'pos' }); t.at = ago(Math.max(0.1, age - 4)); }
    if (['interested', 'call', 'proposal', 'won'].includes(target)) C.setStage(db, l.id, target, { value: pick([400, 650, 900, 1200, 1800, 2500]), agent: 'abu' });
    if (target === 'no_response') { l.stage = 'no_response'; l.closedAt = ago(age - 12 > 0 ? age - 12 : 1); }
    if (target === 'contacted' && rnd() > .5) l.nextDue = ago(0.1);
    l.lastTouchAt = ago(Math.max(0.1, age - 4));
  });
  db.leads.filter((l) => l.stage === 'replied').slice(0, 3).forEach((l, i) => C.handoff(db, l.id, ['Asked for pricing', 'Wants a call this week', 'Asked a question outside the playbook'][i], l.owner));
  db.leads.filter((l) => l.stage === 'new' && l.owner).slice(0, 4).forEach((l, i) => C.addDraft(db, l.id, 'seed', l.channel,
    `Hi ${(l.name || l.company).split(' ')[0]}, came across ${l.company || 'your page'} and noticed: ${(l.insight || 'great work').toLowerCase()}. I make ${l.services[0] === 'websites' ? 'fast, mobile-first websites' : l.services[0] === 'automation' ? 'AI agents that answer and follow up leads 24/7' : l.services[0] === 'ai-ads' ? 'AI video ads that cost a fraction of a shoot' : 'scroll-stopping Reels edits'}. Could I send a free 30-second sample made for ${l.company || 'you'}?`, 'first', ['v1-compliment', 'v2-free-sample'][i % 2]));
  db.drafts.forEach((d) => (d.agent = db.leads.find((l) => l.id === d.leadId).owner));
  db.chat.forEach((m) => (m.demo = true));
  db.events.forEach((e, i) => { e.at = ago(Math.max(0, 6 - i * 0.03)); });
  C.say(db, 'crm-manager', 'abu', 'Morning Abu. 3 leads need you today and 4 drafts are waiting. Instagram is replying best for creators this week.');
  C.say(db, 'abu', 'all', 'Focus on marketing agencies in London and Dubai this week. Lead with AI ads and white-label editing.');
  C.say(db, 'linkedin-outreach', 'abu', 'Got it. I will prioritise agency founders and heads of growth in London and Dubai.');
  db.reports.push({ demo: true, id: 'R0000', at: new Date().toISOString(), agent: 'crm-manager', title: 'Weekly brief (demo)', body: '**Instagram is out-replying LinkedIn 2:1 for creators** — keep creators on Instagram first.\n\n- 3 leads need you: pricing questions and a call request.\n- 3 duplicates were blocked (same business found on Maps and Instagram); each stayed with one agent.\n- Email to local businesses in Dubai has the highest reply rate this week — raise the email cap from 40 to 50.\n- Next: rotate 2 no-response leads to their second channel after cooldown.' });
  db.chat.forEach((m) => (m.demo = true));
  db.drafts.forEach((d) => (d.status = 'pending'));
}
