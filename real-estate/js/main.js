/* Aurelle — scroll-scrubbed walkthrough film of Casa Mata Alta */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const html = document.documentElement;
  const CAPTURE = new URLSearchParams(location.search).has('capture');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  if (CAPTURE) html.classList.add('capture');

  const video = $('#stage'), tour = $('.tour'), hud = $('.hud'), nav = $('.nav');
  const caps = $$('.cap').map(el => ({ el, t: +el.dataset.t, id: el.dataset.cap, finale: el.classList.contains('finale') }));
  const rail = $$('.rail li'), chN = $('.ch-n'), chName = $('.ch-name'), hint = $('.hint'), prog = $('.progress i');
  const order = ['hero', 'house', 'entrance', 'hall', 'living', 'kitchen', 'suite', 'garden', 'finale'];
  const names = { hero: 'Arrival', house: 'The House', entrance: 'Entrance', hall: 'Stair Hall', living: 'Living', kitchen: 'Kitchen', suite: 'Suites', garden: 'Garden', finale: 'Residence' };
  const WIN = 2.1;               // seconds of film either side of a caption's moment
  let dur = 77.4, target = 0, cur = 0, seeking = false, lastCap = '';

  /* ---------- load the film fully into memory so seeking is instant ---------- */
  const src = innerWidth < 900 || (navigator.connection && /2g|3g/.test(navigator.connection.effectiveType || ''))
    ? 'assets/video/tour-960.mp4' : 'assets/video/tour-1280.mp4';
  const pct = $('.pct'), bar = $('.loader-bar b');
  const setPct = p => { pct.textContent = Math.round(p * 100); bar.style.width = p * 100 + '%'; };

  async function load() {
    try {
      const res = await fetch(src);
      const total = +res.headers.get('content-length') || 0;
      if (!res.body || !total) throw 0;
      const reader = res.body.getReader(), chunks = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; setPct(got / total); }
      video.src = URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' }));
    } catch (e) { video.src = src; }          // fallback: let the browser stream it
    await new Promise(r => video.readyState >= 1 ? r() : video.addEventListener('loadedmetadata', r, { once: true }));
    dur = video.duration || dur;
    video.pause();
    setPct(1);
    seek(0);
    await new Promise(r => setTimeout(r, 350));
    html.classList.add('ready');
    window.__ready = true;
  }

  video.addEventListener('seeked', () => { seeking = false; });
  function seek(t) {
    if (seeking || Math.abs(video.currentTime - t) < .012) return;
    seeking = true;
    if (video.fastSeek && !CAPTURE && Math.abs(video.currentTime - t) > 1.5) video.fastSeek(t); else video.currentTime = t;
  }
  // iOS needs a user gesture before a muted video will paint seeks
  addEventListener('touchstart', () => video.play().then(() => video.pause()).catch(() => {}), { once: true, passive: true });

  /* ---------- HUD ---------- */
  function hudAt(t) {
    let active = '', veil = 0;
    caps.forEach(c => {
      const d = (t - c.t) / WIN, o = c.finale ? clamp((t - (c.t - WIN)) / WIN) : clamp(1 - Math.abs(d));
      c.el.style.opacity = o;
      c.el.style.visibility = o > .01 ? 'visible' : 'hidden';
      c.el.style.transform = (c.finale && innerWidth >= 900 ? 'translateX(-50%) ' : '') + `translateY(${(c.finale ? 0 : -d * 30).toFixed(1)}px)`;
      if (Math.abs(t - c.t) < WIN) active = c.id;
      if (c.id !== 'hero' && !c.finale) veil = Math.max(veil, o);
    });
    if (!active) { const past = caps.filter(c => c.t <= t).pop(); active = past ? past.id : 'hero'; }
    if (active !== lastCap) {
      lastCap = active;
      rail.forEach(li => li.classList.toggle('on', li.dataset.r === active));
      const i = Math.min(7, order.indexOf(active));
      chN.textContent = String(i).padStart(2, '0'); chName.textContent = names[active];
    }
    hud.style.setProperty('--veil', veil.toFixed(3));
    hint.style.opacity = 1 - clamp(t / 3);
    prog.style.transform = `scaleX(${(t / dur).toFixed(4)})`;
  }

  // reduced motion: hold on each room's moment instead of playing the film
  const snap = t => caps.reduce((a, c) => Math.abs(c.t - t) < Math.abs(a - t) ? c.t : a, caps[0].t);

  /* ---------- loop ---------- */
  const scrollP = () => clamp(scrollY / (tour.offsetHeight - innerHeight));
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!CAPTURE) {
      target = scrollP() * dur;
      if (reduce) target = snap(target);
      cur += (target - cur) * (reduce ? 1 : 1 - Math.exp(-dt * 6));
      if (html.classList.contains('ready')) seek(cur);
      hudAt(cur);
    }
    const end = tour.offsetHeight - innerHeight;
    hud.classList.toggle('off', scrollY > end - innerHeight * .1);
    nav.classList.toggle('solid', scrollY > end);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  load();

  // frame-exact hook for recording the preview video
  window.__frame = p => new Promise(r => {
    cur = target = p * dur; hudAt(cur);
    if (Math.abs(video.currentTime - cur) < .001) return r();
    video.addEventListener('seeked', () => r(), { once: true }); video.currentTime = cur;
  });

  /* ---------- below the tour ---------- */
  if (window.gsap && !reduce && !CAPTURE) {
    gsap.registerPlugin(ScrollTrigger);
    $$('.reveal').forEach(el => gsap.from(el, { y: 50, autoAlpha: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
    gsap.fromTo('.portrait', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: '.portrait', start: 'top 80%' } });
    $$('[data-count]').forEach(el => {
      const o = { v: 0 }, d = +el.dataset.dec || 0, pre = el.dataset.pre || '', suf = el.dataset.suf || '';
      gsap.to(o, { v: +el.dataset.count, duration: 2, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%' }, onUpdate: () => el.textContent = pre + o.v.toFixed(d) + suf });
    });
  }
})();
