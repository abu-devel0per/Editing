// Illustrated, animated mock-ups for each agent card on the automation page.
// Pure HTML/CSS (styles in css/agents.css). Business names here are generic on purpose.

const ic = {
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 13.9c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.7-1.1-4.4-3.9-4.5-4.1-.1-.2-1.1-1.4-1.1-2.7s.7-1.9.9-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.6-.1 1.2Z"/></svg>',
  ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  li: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.6 4.7 6V21h-4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/></svg>',
  at: '@',
  threads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17 8.5C16 5.5 14 4 11.5 4 7.5 4 5 7 5 12s2.5 8 6.5 8c3.5 0 6-2 6-5 0-2.5-2-4-5-4-2 0-3.5 1-3.5 2.5S10 16 11.5 16c2.5 0 3.5-2 3.5-5"/></svg>',
};

const VIZ = {
  crm: () => `
  <div class="viz v-crm" aria-hidden="true">
    <div class="win">
      <div class="bar"><i></i><i></i><i></i><span>Outreach CRM</span></div>
      <div class="body">
        <aside>
          <div class="lbl">Agents</div>
          ${['CRM Manager', 'Maps Leads', 'Maps Outreach', 'LinkedIn', 'Instagram'].map((n, i) => `<div class="ag" style="--d:${i * .15}s"><i></i>${n}<b>ok</b></div>`).join('')}
        </aside>
        <div class="board">
          ${[['New', 4], ['Contacted', 3], ['Replied', 2], ['Call', 1]].map(([c, n], j) => `<div class="col"><div class="lbl">${c}</div>${Array.from({ length: n }, (_, i) => `<span class="card c${(i + j) % 3}"></span>`).join('')}</div>`).join('')}
        </div>
      </div>
    </div>
    <div class="toast t1">${ic.check}<div><b>Duplicate merged</b><span>Same phone number, two finders</span></div></div>
    <div class="toast t2"><span class="dot"></span><div><b>Daily brief ready</b><span>What works · Needs you · Changes</span></div></div>
  </div>`,

  maps: () => `
  <div class="viz v-maps" aria-hidden="true">
    <svg class="roads" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
      <path d="M-10 210 C 90 190, 150 240, 230 200 S 360 120, 420 140" />
      <path d="M60 -10 C 80 80, 40 160, 110 310" />
      <path d="M260 -10 C 240 90, 300 170, 280 310" />
      <path class="thin" d="M-10 90 L 420 70" /><path class="thin" d="M-10 150 L 420 250" /><path class="thin" d="M170 -10 L 200 310" />
      <rect class="park" x="300" y="20" width="70" height="44" rx="10"/><rect class="park" x="18" y="236" width="60" height="40" rx="10"/>
    </svg>
    <div class="search">${ic.search}<span>spa · Dubai Marina</span><em>20 found</em></div>
    ${[[18, 34, 'dup'], [30, 58, ''], [48, 28, 'hot'], [62, 62, ''], [78, 40, 'dup'], [40, 76, ''], [86, 72, '']].map(([x, y, k], i) => `<span class="pin ${k}" style="--x:${x}%;--y:${y}%;--d:${i * .25}s">${ic.pin}</span>`).join('')}
    <div class="lead">
      <div class="top"><div class="logo">S</div><div><b>Local day spa</b><span>★ 4.9 · 1,180 reviews</span></div><em>Fit 82</em></div>
      <div class="gap">No online booking: guests have to call</div>
      <div class="ids"><span>${ic.mail}email</span><span>${ic.wa}WhatsApp</span><span>${ic.ig}Instagram</span></div>
      <div class="add">${ic.check}Added to CRM</div>
    </div>
  </div>`,

  mail: () => `
  <div class="viz v-mail" aria-hidden="true">
    <div class="mailwin">
      <div class="bar"><i></i><i></i><i></i><span>New message</span></div>
      <div class="f"><b>To</b>hello@localspa.example</div>
      <div class="f"><b>Subject</b>quick idea for your bookings</div>
      <div class="txt">
        <p>Hi! Your spa has 1,180 five-star reviews, but guests can only book by phone.</p>
        <p class="sk"></p><p class="sk s2"></p>
        <p>Abu<br><u>abu-portfolio-ten.vercel.app</u></p>
      </div>
      <div class="foot"><span class="clock">Sends 9:00–18:00 their time</span><span class="sent">${ic.check}Sent</span></div>
    </div>
    <div class="bub wa"><div class="h">${ic.wa}WhatsApp · draft</div>Hi! I'm Abu, I build booking bots for clinics in Dubai. Happy to send you a free demo?<div class="tap">Tap to send</div></div>
    <div class="bub ig"><div class="h">${ic.ig}Instagram · draft</div>Loved the new treatment room reel ✨ quick idea for…</div>
    <div class="seq">${['Day 0', 'Day 3', 'Day 7', 'Day 14'].map((d, i) => `<span style="--d:${i * .5}s"><i></i>${d}</span>`).join('')}</div>
  </div>`,

  linkedin: () => `
  <div class="viz v-li" aria-hidden="true">
    <div class="post">
      <div class="who"><div class="av">M</div><div><b>Founder · D2C brand</b><span>2d · Buyer intent</span></div><em>${ic.li}</em></div>
      <p><mark>Looking for a video editor</mark> for our weekly podcast. Clips for LinkedIn and YouTube. Recommendations?</p>
      <div class="acts"><span>Like</span><span>Comment</span><span>Repost</span></div>
    </div>
    <div class="note">
      <div class="h">${ic.li}Add a note to your invitation</div>
      <div class="txt">Saw you're after a podcast editor. I cut weekly shows into clips for LinkedIn and YouTube, happy to share examples.<i class="caret"></i></div>
      <div class="ft"><span class="cnt">118/200</span><span class="btn">Copy &amp; open LinkedIn</span></div>
    </div>
    <div class="steps">${['Connect', 'Accepted', 'Message', 'Follow-up'].map((s, i) => `<span style="--d:${i * .6}s"><i></i>${s}</span>`).join('')}</div>
  </div>`,

  social: () => `
  <div class="viz v-soc" aria-hidden="true">
    <div class="thread">
      <div class="who"><div class="av"></div><b>skincare.studio</b><em>${ic.threads}</em></div>
      <p>need a reels editor for our skincare brand, 3 videos a week 🙏</p>
      <div class="meta"><span class="ads">Meta ads: running</span><span>4h</span></div>
    </div>
    <div class="phone">
      <div class="ph-top"><div class="av"></div><div><b>skincare.studio</b><span>Instagram</span></div></div>
      <div class="msgs">
        <div class="m them">Posted a new routine reel today</div>
        <div class="m me">Hi! Saw your Threads post. Your routine reels get great comments; tighter hooks and captions could lift them. Happy to edit one free so you can see?</div>
        <div class="typing"><i></i><i></i><i></i></div>
      </div>
      <div class="ph-foot"><span>Draft · waiting for Abu's tap</span><b>Send</b></div>
    </div>
  </div>`,
};

export const agentViz = k => (VIZ[k] || (() => ''))();
