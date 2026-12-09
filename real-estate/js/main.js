/* Aurelle Estates — scroll tour */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const scenes = $$('.scene');
  const names = { arrival: 'Arrival', entry: 'Gallery Hall', living: 'Living', kitchen: 'Kitchen', suite: 'Suite', terrace: 'Terrace' };
  let current = '';

  const setRoom = r => {
    if (r === current) return;
    current = r;
    $$('.rail li, .minimap [data-r]').forEach(el => el.classList.toggle('on', el.dataset.r === r));
    $('.mm-name').textContent = names[r];
  };
  setRoom('arrival');

  // Nav turns solid once the tour is over
  const nav = $('.nav');
  const onScroll = () => nav.classList.toggle('solid', scrollY > $('.residences').offsetTop - 80);
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Reduced motion: static rooms, no pin, no zoom ---------- */
  if (reduce || !window.gsap) {
    document.documentElement.classList.add('loaded');
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setRoom(e.target.dataset.room)), { threshold: .5 });
    scenes.forEach(s => io.observe(s));
    $$('.minimap [data-r]').forEach(el => el.addEventListener('click', () =>
      $(`.scene[data-room="${el.dataset.r}"]`).scrollIntoView()));
    $$('[data-count]').forEach(el => el.textContent = (el.dataset.pre || '') + el.dataset.count + (el.dataset.suf || ''));
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* ---------- Portal origins: map an image point to screen px (object-fit: cover) ---------- */
  const setOrigins = () => {
    const W = innerWidth, H = innerHeight;
    scenes.forEach(sc => {
      const p = sc.dataset.portal; if (!p) return;
      const [px, py] = p.split(',').map(Number);
      const img = $('img', sc);
      const iw = img.naturalWidth || 3, ih = img.naturalHeight || 2;
      const s = Math.max(W / iw, H / ih), rw = iw * s, rh = ih * s;
      const x = Math.min(W, Math.max(0, (W - rw) / 2 + rw * px / 100));
      const y = Math.min(H, Math.max(0, (H - rh) / 2 + rh * py / 100));
      gsap.set($('.media', sc), { transformOrigin: `${x}px ${y}px` });
    });
  };
  setOrigins();
  $$('.scene img').forEach(img => img.complete || img.addEventListener('load', setOrigins, { once: true }));
  ScrollTrigger.addEventListener('refreshInit', setOrigins);

  /* ---------- Tour timeline ---------- */
  const HOLD = 1, TRANS = 1.15, N = scenes.length;
  const marks = [];
  const tl = gsap.timeline({ defaults: { ease: 'none' } });

  scenes.forEach((sc, i) => {
    const t = i * (HOLD + TRANS);
    marks.push(t);
    const media = $('.media', sc), ghost = $('.ghost', sc);
    const label = $('.label', sc) || $('.finale', sc);

    // slow dolly while you stand in the room
    tl.fromTo(media, { scale: 1 }, { scale: 1.08, duration: HOLD }, t);
    // ghost numeral drifts faster than the room = depth
    if (ghost) tl.fromTo(ghost, { yPercent: 40 }, { yPercent: -40, duration: HOLD + TRANS * 2 }, t - TRANS);

    if (i === 0) {
      tl.to('.scroll-cue', { autoAlpha: 0, duration: .2 }, 0)
        .to('.hero', { y: -90, autoAlpha: 0, duration: .6, ease: 'power2.in' }, .35);
    } else if (label) {
      const bits = label.classList.contains('finale') ? label.children : $$('.num, h2, dl > div', label);
      tl.from(bits, { y: 70, autoAlpha: 0, stagger: .07, duration: .45, ease: 'power3.out' }, t - .2);
      if (i < N - 1) tl.to(label, { y: -50, autoAlpha: 0, duration: .35, ease: 'power2.in' }, t + HOLD + .05);
    }

    if (i < N - 1) {
      const next = scenes[i + 1], nm = $('.media', next);
      // zoom through the portal (door, glass, stair, window)
      tl.to(media, { scale: 5.5, duration: TRANS, ease: 'power3.in' }, t + HOLD)
        .to(sc, { autoAlpha: 0, duration: TRANS * .4, ease: 'power1.in' }, t + HOLD + TRANS * .6)
        .fromTo(next, { autoAlpha: 0 }, { autoAlpha: 1, duration: TRANS * .45, ease: 'power1.out' }, t + HOLD + TRANS * .55)
        .fromTo(nm, { scale: 1.45 }, { scale: 1, duration: TRANS * .45, ease: 'power3.out', immediateRender: false }, t + HOLD + TRANS * .55);
    }
  });
  tl.to({}, { duration: .7 }); // linger on the sunset

  const bar = $('.progress i');
  tl.eventCallback('onUpdate', () => {
    const time = tl.time();
    let idx = 0;
    marks.forEach((m, k) => { if (time >= m - TRANS * .35) idx = k; });
    setRoom(scenes[idx].dataset.room);
    gsap.set(bar, { scaleX: tl.progress() });
  });

  const st = ScrollTrigger.create({
    animation: tl, trigger: '.tour', pin: true, scrub: 1.1, anticipatePin: 1,
    start: 'top top', end: () => '+=' + innerHeight * N * 1.45
  });

  // minimap: click a room to walk there
  $$('.minimap [data-r]').forEach(el => el.addEventListener('click', () => {
    const k = scenes.findIndex(s => s.dataset.room === el.dataset.r);
    const y = st.start + (marks[k] + HOLD * .35) / tl.duration() * (st.end - st.start);
    scrollTo({ top: y, behavior: 'smooth' });
  }));

  // subtle look-around with the pointer
  if (fine) {
    const imgs = $$('.scene .media img');
    gsap.set(imgs, { scale: 1.05 });
    const xTo = imgs.map(im => gsap.quickTo(im, 'x', { duration: 1.2, ease: 'power3' }));
    const yTo = imgs.map(im => gsap.quickTo(im, 'y', { duration: 1.2, ease: 'power3' }));
    addEventListener('pointermove', e => {
      const dx = (e.clientX / innerWidth - .5) * -24, dy = (e.clientY / innerHeight - .5) * -16;
      xTo.forEach(f => f(dx)); yTo.forEach(f => f(dy));
    });
  }

  /* ---------- Intro ---------- */
  const intro = () => {
    document.documentElement.classList.add('loaded');
    gsap.timeline({ delay: .55 })
      .from('.scene:first-child .media img', { scale: 1.25, duration: 2.4, ease: 'expo.out' }, 0)
      .from('.hero h1 span', { yPercent: 110, autoAlpha: 0, stagger: .12, duration: 1.4, ease: 'expo.out' }, .2)
      .from('.hero .eyebrow, .hero-meta, .scroll-cue', { y: 20, autoAlpha: 0, stagger: .1, duration: 1, ease: 'power3.out' }, .5)
      .from('.nav > *, .minimap, .rail', { y: -14, autoAlpha: 0, stagger: .06, duration: .9, ease: 'power3.out' }, .6);
  };
  const first = $('.scene img');
  let started = false;
  const go = () => { if (!started) { started = true; setTimeout(intro, 900); } };
  first.complete ? go() : first.addEventListener('load', go);
  setTimeout(go, 2500);

  /* ---------- Below the tour ---------- */
  $$('.reveal').forEach(el => gsap.from(el, {
    y: 60, autoAlpha: 0, duration: 1.2, ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 88%' }
  }));
  gsap.fromTo('.portrait', { clipPath: 'inset(100% 0 0 0)' }, {
    clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'expo.inOut',
    scrollTrigger: { trigger: '.portrait', start: 'top 80%' }
  });
  gsap.fromTo('.portrait img', { scale: 1.3 }, { scale: 1, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: '.portrait', start: 'top 80%' } });
  gsap.to('.contact-bg img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.contact', scrub: true } });

  $$('[data-count]').forEach(el => {
    const o = { v: 0 }, d = +el.dataset.dec || 0, pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    gsap.to(o, {
      v: +el.dataset.count, duration: 2, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
      onUpdate: () => el.textContent = pre + o.v.toFixed(d) + suf
    });
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
