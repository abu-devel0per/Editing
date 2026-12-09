(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  if (!hasGsap) html.classList.remove('js');

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (hasGsap) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }
  if (hasGsap && !reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); const el = id.length > 1 ? $(id) : $('#top');
    if (!el) return; e.preventDefault(); closeSheet();
    if (lenis) lenis.scrollTo(el, { offset: id === '#top' ? 0 : -10, duration: 1.4 }); else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    if (id === '#contact') setTimeout(() => $('.ct-form input')?.focus({ preventScroll: true }), 1200);
  }));

  /* ---------- mobile sheet ---------- */
  const menuBtn = $('.menu-btn'), sheet = $('#sheet');
  function closeSheet() { if (!sheet || sheet.hidden) return; sheet.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn?.addEventListener('click', () => { const open = sheet.hidden; sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  /* ---------- custom cursor ---------- */
  if (fine && !reduce) {
    html.classList.add('has-cursor');
    const cur = $('.cursor'), dot = $('.c-dot'), ring = $('.c-ring'), label = $('.c-label');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; cur.classList.remove('hide'); }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.add('hide'));
    addEventListener('pointerdown', () => cur.classList.add('down')); addEventListener('pointerup', () => cur.classList.remove('down'));
    (function loop() {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      dot.style.transform = `translate(${mx}px,${my}px)`; ring.style.transform = `translate(${rx}px,${ry}px)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', e => {
      const lab = e.target.closest('[data-cursor]'), link = e.target.closest('a,button,label,input,select,textarea');
      cur.classList.toggle('label', !!(lab && lab.dataset.cursor && lab.dataset.cursor !== 'Move'));
      cur.classList.toggle('hover', !!link || !!(lab && lab.dataset.cursor === 'Move'));
      if (lab) label.textContent = lab.dataset.cursor;
    });
    // magnetic buttons
    $$('.magnetic').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.transition = 'transform .25s ease-out'; el.style.transform = `translate(${dx * .22}px,${dy * .32}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transition = 'transform .7s cubic-bezier(.22,1.6,.36,1)'; el.style.transform = ''; });
    });
  }

  /* ---------- procedures fan carousel ---------- */
  const cards = $$('.fc'), fan = $('.fan'), status = $('#fan-status');
  let active = 2, linear = false, fanST = null, spread = (reduce || !hasGsap) ? 1 : 0;
  function layout(animate) {
    const n = cards.length, half = n >> 1, mob = innerWidth <= 760, sp = mob ? 118 : 215;
    cards.forEach((c, i) => {
      const k = linear ? i - active : ((i - active + n + half) % n) - half, a = Math.abs(k);
      const v = { x: k * sp * spread, y: a * a * 22 * spread + (k === 0 ? -46 * spread : 0), rotation: k * 11 * spread, scale: 1 - a * .03 * spread };
      c.style.zIndex = 10 - a; c.setAttribute('aria-hidden', a > 1 ? 'true' : 'false'); c.tabIndex = a > 1 ? -1 : 0;
      if (!hasGsap) { c.style.transform = `translate(${v.x}px,${v.y}px) rotate(${v.rotation}deg) scale(${v.scale})`; return; }
      animate && !reduce ? gsap.to(c, { ...v, duration: 1, ease: 'expo.out', overwrite: true }) : gsap.set(c, v);
    });
    $$('.fan-dots i').forEach((d, i) => d.classList.toggle('on', i === active));
    if (status) status.textContent = `${cards[active].querySelector('.t').firstChild.textContent}, ${active + 1} of ${cards.length}`;
  }
  const go = d => {
    if (fanST) { const n = cards.length, i = Math.max(0, Math.min(n - 1, active + d)); scrollToY(fanST.start + (fanST.end - fanST.start) * i / (n - 1)); return; }
    active = (active + d + cards.length) % cards.length; layout(true);
  };
  const scrollToY = y => lenis ? lenis.scrollTo(y, { duration: .9 }) : scrollTo({ top: y, behavior: 'smooth' });
  $('.prev')?.addEventListener('click', () => go(-1)); $('.next')?.addEventListener('click', () => go(1));
  let sx = null, moved = false;
  fan?.addEventListener('pointerdown', e => { sx = e.clientX; moved = false; });
  fan?.addEventListener('pointermove', e => { if (sx !== null && Math.abs(e.clientX - sx) > 8) moved = true; });
  addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
  cards.forEach((c, i) => c.addEventListener('click', e => {
    if (moved) { e.preventDefault(); moved = false; return; }
    if (i !== active) { e.preventDefault(); active = i; layout(true); }
  }));
  fan?.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  layout(false);
  addEventListener('resize', () => layout(false));

  /* ---------- form ---------- */
  const form = $('.ct-form');
  form?.addEventListener('submit', e => {
    e.preventDefault(); let ok = true;
    $$('[required]', form).forEach(f => { const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value)); f.setAttribute('aria-invalid', bad); if (bad && ok) { f.focus(); ok = false; } });
    const msg = $('.form-msg', form), first = form.elements.name.value.trim().split(' ')[0];
    msg.textContent = ok ? `Thank you, ${first}. This preview doesn't send requests; on the live site the clinic would call you within one working day.` : 'Please fill in your name, phone and a valid email.';
    if (ok) form.reset();
  });

  /* ---------- floating bars (no GSAP needed) ---------- */
  const topbar = $('.topbar'), dock = $('.dock'), hero = $('.hero'), contact = $('#contact'), bar = $('.progress i');
  function bars() {
    const past = hero.getBoundingClientRect().bottom < 60;
    const atContact = contact.getBoundingClientRect().top < innerHeight * .75;
    const tr = $('#technology').getBoundingClientRect(), inTech = innerWidth <= 760 && tr.top < innerHeight * .6 && tr.bottom > innerHeight * .4;
    topbar.classList.toggle('show', past); dock.classList.toggle('show', past && !atContact && !inTech);
    const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  }
  addEventListener('scroll', bars, { passive: true }); bars();

  if (!hasGsap) return;

  /* ---------- hero intro ---------- */
  const counters = $$('[data-count]');
  const countUp = () => counters.forEach(el => {
    const o = { v: 0 }, n = +el.dataset.count;
    gsap.to(o, { v: n, duration: 2, ease: 'power3.out', onUpdate: () => el.textContent = Math.round(o.v).toLocaleString('en-GB') + el.dataset.suffix });
  });
  if (reduce) { $$('.rv').forEach(el => el.style.cssText = 'opacity:1;transform:none'); }
  else {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.hero h1 .line>span', { yPercent: 110, duration: 1.3, stagger: .1 }, .15)
      .to('.hero .rv', { opacity: 1, y: 0, duration: 1.1, stagger: .08 }, .3)
      .from('.portrait-wrap', { y: 90, opacity: 0, duration: 1.6 }, .1)
      .from('.badge', { scale: .7, opacity: 0, duration: 1, stagger: .15, ease: 'back.out(1.8)' }, .9)
      .from('.nav', { y: -20, opacity: 0, duration: 1 }, 0)
      .add(countUp, .6);
    // idle float for badges
    gsap.to('.b1', { y: -10, duration: 2.6, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2 });
    gsap.to('.b2', { y: 8, duration: 3.1, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2.2 });

    // generic reveals
    $$('.rv').filter(el => !el.closest('.hero')).forEach(el => gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
    if (innerWidth > 760) gsap.from('.wc', { y: 60, duration: 1, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: '.when', start: 'top 70%' } });
  }

  // fan spreads open as it scrolls into view
  if (!reduce) ScrollTrigger.create({ trigger: '.fan', start: 'top 95%', end: 'top 40%', scrub: 1, onUpdate: s => { spread = s.progress; layout(false); } });

  const mm = gsap.matchMedia();
  mm.add({ desk: '(min-width: 761px)', mob: '(max-width: 760px)' }, c => {
    if (reduce) return;
    const { desk } = c.conditions;
    if (desk) {
      // hero recedes like a card being pushed back
      gsap.to('.hero', { scale: .93, opacity: .6, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.portrait-wrap', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hcopy', { y: -90, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

      // technology: pinned, hologram turns with scroll, callouts arrive one by one
      const tl = gsap.timeline({ scrollTrigger: { trigger: '.tech-in', pin: true, start: 'top top', end: '+=150%', scrub: .8, onUpdate: s => window.holoHeart && holoHeart.setScroll(s.progress) } });
      tl.from('.ring', { scale: .6, opacity: 0, stagger: .1, duration: .6 }, 0)
        .from('.holo', { scale: .75, opacity: 0, duration: .5 }, 0)
        .from('.co', { opacity: 0, y: 40, stagger: .35, duration: .4 }, .25)
        .to('.r3', { rotation: 90, duration: 2 }, 0);

    } else {
      // procedures: section holds while each scroll step brings in exactly one card
      linear = true; active = 0; layout(false);
      const n = cards.length;
      fanST = ScrollTrigger.create({ trigger: '.sv', pin: true, start: 'top top', end: () => '+=' + (n - 1) * innerHeight * .45, anticipatePin: 1,
        snap: { snapTo: 1 / (n - 1), duration: { min: .25, max: .6 }, delay: .05, ease: 'power2.inOut', directional: true },
        onUpdate: s => { const i = Math.round(s.progress * (n - 1)); if (i !== active) { active = i; layout(true); } } });
      ScrollTrigger.create({ trigger: '.tech', start: 'top bottom', end: 'bottom top', onUpdate: s => window.holoHeart && holoHeart.setScroll(s.progress * .6) });
      gsap.from('.co', { opacity: 0, y: 30, stagger: .12, duration: .9, ease: 'expo.out', scrollTrigger: { trigger: '.orb', start: 'top 80%' } });
    }
    // when: vertical scroll drives the cards sideways, then releases to the next section
    const row = $('.row'), whenEl = $('.when'); whenEl.classList.add('pinned');
    const dist = () => Math.max(0, row.scrollWidth - innerWidth + (desk ? 120 : 24));
    if (desk) {
      const ht = gsap.timeline({ scrollTrigger: { trigger: '.when-in', pin: true, start: 'top top', end: () => '+=' + dist(), scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
      ht.to(row, { x: () => -dist(), ease: 'none' }, 0).to('.wm', { xPercent: -25, ease: 'none' }, 0);
    } else {
      // mobile: one card per scroll step, eased to a stop whatever the swipe speed
      const wcs = $$('.wc', row), n = wcs.length; let cur = -1;
      const toCard = i => { if (i === cur) return; cur = i; const x = -Math.min(dist(), wcs[i].offsetLeft - 20);
        gsap.to(row, { x, duration: .8, ease: 'power3.out', overwrite: true }); gsap.to('.wm', { xPercent: -25 * i / (n - 1), duration: .8, ease: 'power3.out', overwrite: true }); };
      ScrollTrigger.create({ trigger: '.when-in', pin: true, start: 'top top', end: () => '+=' + (n - 1) * innerHeight * .45, anticipatePin: 1, invalidateOnRefresh: true,
        snap: { snapTo: 1 / (n - 1), duration: { min: .25, max: .6 }, delay: .05, ease: 'power2.inOut', directional: true },
        onUpdate: s => toCard(Math.round(s.progress * (n - 1))) });
      toCard(0);
    }
    return () => { whenEl.classList.remove('pinned'); linear = false; fanST = null; active = 2; gsap.set(row, { x: 0 }); layout(false); };
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
