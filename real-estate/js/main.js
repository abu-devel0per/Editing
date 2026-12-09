/* Aurelle — scroll-driven camera walkthrough of The Calloway Residence */
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildHouse, ROUTE } from './house.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const CAPTURE = new URLSearchParams(location.search).has('capture');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth < 900;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const html = document.documentElement;
if (CAPTURE) html.classList.add('capture');

/* ---------- renderer ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { html.classList.add('no-webgl', 'ready'); }

if (renderer) {
  renderer.setPixelRatio(CAPTURE ? 1 : Math.min(devicePixelRatio, small() ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdfe8ec, 140, 1100);
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .08, 5000);

  /* ---------- assets ---------- */
  const manager = new THREE.LoadingManager();
  const pct = $('.pct'), bar = $('.loader-bar b');
  manager.onProgress = (u, l, t) => { const p = Math.round(l / t * 100); pct.textContent = p; bar.style.width = p + '%'; };
  const tl = new THREE.TextureLoader(manager), aniso = renderer.capabilities.getMaxAnisotropy();
  const loadTex = f => tl.load('assets/tex/' + f, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, aniso); });
  const tex = { floor: loadTex('oak-floor.jpg'), lime: loadTex('limestone.jpg'), oak: loadTex('oak.jpg') };
  new RGBELoader(manager).load('assets/sky.hdr', hdr => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = hdr; scene.backgroundIntensity = 1;
  });
  // neutral studio light for reflections/fill so white stays white (sky stays as backdrop)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .62;

  // soft contact shadows (desktop)
  let composer = null;
  if (!small()) {
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 4, type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    ao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 16 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    ao.blendIntensity = .9;
    const ov = ao.overrideVisibility.bind(ao);   // keep glass & water out of the AO buffers
    ao.overrideVisibility = () => { ov(); scene.traverse(o => { if (o.isMesh && o.material && o.material.transparent) o.visible = false; }); };
    composer.addPass(ao); composer.addPass(new OutputPass());
  }
  const draw = () => composer ? composer.render() : renderer.render(scene, camera);

  /* ---------- lights ---------- */
  const sun = new THREE.DirectionalLight(0xfff3e2, 4.2);
  const sunDay = new THREE.Vector3(-26, 34, -20), sunDusk = new THREE.Vector3(-46, 6, -50);
  sun.position.copy(sunDay); sun.target.position.set(0, 0, -3);
  sun.castShadow = true;
  const S = sun.shadow; S.mapSize.set(small() ? 1024 : 2048, small() ? 1024 : 2048);
  Object.assign(S.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
  S.camera.updateProjectionMatrix(); S.bias = -.0004; S.normalBias = .035; S.radius = 3;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0xd9cdb8, .25));
  const cDay = new THREE.Color(0xfff3e2), cDusk = new THREE.Color(0xffa766);

  /* ---------- route ---------- */
  const N = ROUTE.length;
  const posCurve = new THREE.CatmullRomCurve3(ROUTE.map(k => new THREE.Vector3(...k.p)), false, 'centripetal');
  let prevYaw = 0;
  const angPts = ROUTE.map((k, i) => {
    const d = new THREE.Vector3(...k.l).sub(new THREE.Vector3(...k.p));
    let yaw = Math.atan2(d.x, d.z);
    if (i) { while (yaw - prevYaw > Math.PI) yaw -= 2 * Math.PI; while (yaw - prevYaw < -Math.PI) yaw += 2 * Math.PI; }
    prevYaw = yaw;
    return new THREE.Vector3(yaw, Math.atan2(d.y, Math.hypot(d.x, d.z)), 0);
  });
  const angCurve = new THREE.CatmullRomCurve3(angPts, false, 'catmullrom', .5);
  const W = ROUTE.slice(0, -1).map(k => k.w || 1), Wsum = W.reduce((a, b) => a + b, 0);
  const capIdx = {}; ROUTE.forEach((k, i) => k.cap && (capIdx[k.cap] = i));

  // scroll progress (0–1) → fractional keyframe index, easing into each stop
  const toRaw = p => {
    let s = clamp(p) * Wsum, i = 0;
    while (i < W.length - 1 && s > W[i]) { s -= W[i]; i++; }
    const f = clamp(s / W[i]), e = .5 - .5 * Math.cos(Math.PI * f);
    return i + f * .3 + e * .7;
  };

  /* ---------- HUD ---------- */
  const caps = $$('.cap').map(el => ({ el, k: capIdx[el.dataset.cap] }));
  const rail = $$('.rail li'), plan = $('.plan'), me = $('.plan .me'), where = $('.where'), floorLbl = $('.floor');
  const rooms = $$('.plan .room'), hint = $('.hint'), prog = $('.progress i'), hud = $('.hud'), nav = $('.nav');
  const names = { hero: 'Arrival', entrance: 'Entrance', hall: 'Gallery Hall', living: 'Living', kitchen: 'Kitchen', suite: 'Suite', terrace: 'Terrace', finale: 'Residence' };
  let lastCap = '';

  const tourEl = $('.tour');
  const scrollP = () => clamp(scrollY / (tourEl.offsetHeight - innerHeight));
  let target = 0, cur = 0, mx = 0, my = 0, smx = 0, smy = 0, house, warm;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

  const dir = new THREE.Vector3(), look = new THREE.Vector3();
  function update(raw) {
    // reduced motion: hold at the nearest room instead of gliding
    if (reduce) raw = Object.values(capIdx).reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a, 0);
    const t = raw / (N - 1);
    const pos = posCurve.getPoint(t), ang = angCurve.getPoint(t);
    const yaw = ang.x - smx * .08, pitch = ang.y - smy * .05;
    camera.position.copy(pos);
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(look.copy(pos).add(dir));

    // light: day → golden hour over the terrace finale
    const dusk = smooth(10.2, 12, raw);
    sun.position.lerpVectors(sunDay, sunDusk, dusk);
    sun.color.lerpColors(cDay, cDusk, dusk);
    sun.intensity = 4.2 - dusk * 1.6;
    scene.backgroundIntensity = 1 - dusk * .28;
    renderer.toneMappingExposure = 1.05 - dusk * .1;
    warm && warm.forEach(l => l.intensity = dusk * 1.6);

    // captions
    let active = '', veil = 0;
    caps.forEach(({ el, k }) => {
      const d = raw - k, o = clamp(1 - Math.abs(d) / .42);
      el.style.opacity = o;
      el.style.transform = (el.classList.contains('finale') && !small() ? 'translateX(-50%) ' : '') + `translateY(${(-d * 46).toFixed(1)}px)`;
      el.style.visibility = o > 0 ? 'visible' : 'hidden';
      if (Math.abs(d) < .5) active = el.dataset.cap;
      if (!/hero|finale/.test(el.dataset.cap)) veil = Math.max(veil, o);
    });
    if (!active) { const past = caps.filter(c => c.k <= raw + .5).pop(); active = past ? past.el.dataset.cap : 'hero'; }
    if (active !== lastCap) {
      lastCap = active;
      rail.forEach(li => li.classList.toggle('on', li.dataset.r === active));
      rooms.forEach(r => r.classList.toggle('on', r.dataset.room === active));
      where.textContent = names[active];
    }
    hud.style.setProperty('--veil', veil.toFixed(3));
    hint.style.opacity = 1 - clamp(raw / .25);

    // minimap: real camera position + heading
    const upper = pos.y > 3.5;
    plan.classList.toggle('upper', upper); floorLbl.textContent = upper ? 'Upper floor' : 'Ground floor';
    me.setAttribute('transform', `translate(${clamp(pos.x, -14, 14).toFixed(2)} ${clamp(pos.z, -24, 10).toFixed(2)}) rotate(${(Math.atan2(Math.cos(yaw), Math.sin(yaw)) * 180 / Math.PI).toFixed(1)})`);
    prog.style.transform = `scaleX(${(raw / (N - 1)).toFixed(4)})`;
  }

  /* ---------- loop ---------- */
  let last = performance.now(), visible = true;
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!CAPTURE) {
      target = scrollP();
      cur += (target - cur) * (reduce ? 1 : 1 - Math.exp(-dt * 4.5));
      smx += (mx - smx) * (1 - Math.exp(-dt * 2)); smy += (my - smy) * (1 - Math.exp(-dt * 2));
    }
    const past = scrollY > tourEl.offsetHeight;
    hud.classList.toggle('off', scrollY > tourEl.offsetHeight - innerHeight * .6);
    nav.classList.toggle('solid', scrollY > tourEl.offsetHeight - innerHeight);
    if (!past) { update(toRaw(cur)); draw(); }
    requestAnimationFrame(frame);
  }

  manager.onLoad = () => {
    ({ warm } = house = buildHouse(scene, tex));
    scene.traverse(o => { if (o.material && o.material.transparent) o.castShadow = false; });
    update(toRaw(cur = target = scrollP()));
    renderer.compile(scene, camera);
    draw();
    html.classList.add('ready');
    window.__ready = true;
    requestAnimationFrame(frame);
  };

  // capture hook for frame-exact video recording
  window.__frame = p => { cur = target = p; update(toRaw(p)); draw(); };

  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    composer && composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 64 : camera.aspect < 1.4 ? 52 : 45;
    camera.updateProjectionMatrix();
  });
  dispatchEvent(new Event('resize'));
}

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
