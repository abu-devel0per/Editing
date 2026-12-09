import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- renderer ---------- */
const canvas = $('#gl');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.toneMapping = THREE.ACESFilmicToneMapping;
R.outputColorSpace = THREE.SRGBColorSpace; R.localClippingEnabled = true;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(30, 1, .1, 100); cam.position.z = 8;
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 6, 5); scene.add(key);
const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(-4, 2, -5); scene.add(rim);

/* ---------- materials ---------- */
const std = (o) => new THREE.MeshStandardMaterial(o);
const M = {
  shell: new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, roughness: .36, clearcoat: .8, clearcoatRoughness: .22, side: THREE.DoubleSide }),
  base: std({ color: 0x111113, roughness: .5, metalness: .3, side: THREE.DoubleSide }),
  metal: std({ color: 0xd0d0d4, metalness: 1, roughness: .22 }),
  pcb: std({ color: 0x1c1d20, roughness: .55, metalness: .2 }),
  chip: std({ color: 0x0b0b0c, roughness: .25, metalness: .4 }),
  cell: std({ color: 0xa8aaae, metalness: .75, roughness: .32 }),
  ptfe: std({ color: 0xf6f6f4, roughness: .85 }),
  lens: std({ color: 0x050505, roughness: .04, metalness: .6 }),
};
const stripes = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 4; const x = c.getContext('2d');
  x.fillStyle = '#26262a'; x.fillRect(0, 0, 64, 4); x.fillStyle = '#0c0c0e'; for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 4, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
M.rubber = std({ map: stripes, roughness: .7 });

/* ---------- geometry ---------- */
// ellipsoid half-shell: rear hump on top, tapered nose
function shellGeo(top) {
  const g = new THREE.SphereGeometry(1, 160, 64, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z); if (r > 1e-5) { const cx = x / r, cz = z / r; x = r * Math.sign(cx) * Math.abs(cx) ** .78; z = r * Math.sign(cz) * Math.abs(cz) ** .9; }
    x *= .57 * (1 - .1 * z); z *= 1.02; y *= top ? .36 * (1 - .2 * z) : .11; p.setXYZ(i, x, y, z); }
  g.computeVertexNormals(); return g;
}
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const SPLIT = .14, GAP = .032, clipMeshes = [], shellMats = [];
const pl = (x, y, z, c) => new THREE.Plane(new THREE.Vector3(x, y, z), c);
function clipped(geo, planes) { const m = M.shell.clone(); m.clippingPlanes = planes.map(() => new THREE.Plane()); shellMats.push(m);
  const o = new THREE.Mesh(geo, m); o.userData.lp = planes; clipMeshes.push(o); return o; }

const rig = new THREE.Group(), inner = new THREE.Group(); rig.add(inner); scene.add(rig);
const top = shellGeo(true);
const P = {}; // part groups
const part = (k) => (P[k] = new THREE.Group(), inner.add(P[k]), P[k]);

part('btn');
const btnL = clipped(top, [pl(0, 0, 1, -SPLIT - .008), pl(-1, 0, 0, -GAP)]), btnR = clipped(top, [pl(0, 0, 1, -SPLIT - .008), pl(1, 0, 0, -GAP)]);
P.btn.add(btnL, btnR);
part('shell').add(clipped(top, [pl(0, 0, -1, SPLIT)]));
part('wheel');
const wheel = new THREE.Group(); wheel.position.set(0, .2, .48); wheel.rotation.z = Math.PI / 2;
wheel.add(mesh(new THREE.CylinderGeometry(.13, .13, .062, 48), M.rubber),
  mesh(new THREE.CylinderGeometry(.125, .125, .075, 48), M.metal), mesh(new THREE.CylinderGeometry(.02, .02, .16, 12), M.metal));
P.wheel.add(wheel, mesh(new THREE.BoxGeometry(.066, .02, .56), M.chip, 0, .17, .44));
part('pcb');
const sh = new THREE.Shape(); { const w = .34, d = .66, r = .12; sh.moveTo(-w + r, -d); sh.lineTo(w - r, -d); sh.quadraticCurveTo(w, -d, w, -d + r); sh.lineTo(w, d - r); sh.quadraticCurveTo(w, d, w - r, d); sh.lineTo(-w + r, d); sh.quadraticCurveTo(-w, d, -w, d - r); sh.lineTo(-w, -d + r); sh.quadraticCurveTo(-w, -d, -w + r, -d); }
const board = mesh(new THREE.ExtrudeGeometry(sh, { depth: .025, bevelEnabled: false }), M.pcb, 0, .16, 0); board.rotation.x = Math.PI / 2; board.position.y = .185;
P.pcb.add(board, mesh(new RoundedBoxGeometry(.2, .035, .2, 2, .01), M.chip, 0, .2, -.15), mesh(new RoundedBoxGeometry(.1, .03, .14, 2, .008), M.chip, .18, .2, .25),
  mesh(new THREE.BoxGeometry(.09, .03, .06), M.metal, -.18, .2, .3), mesh(new THREE.BoxGeometry(.12, .045, .07), M.metal, 0, .2, -.6),
  mesh(new THREE.BoxGeometry(.05, .04, .05), M.metal, -.2, .2, .45), mesh(new THREE.BoxGeometry(.05, .04, .05), M.metal, .2, .2, .45));
part('cell').add(mesh(new RoundedBoxGeometry(.46, .09, .66, 3, .03), M.cell, 0, .08, -.2));
part('sensor');
const sen = mesh(new THREE.CylinderGeometry(.07, .08, .05, 32), M.chip, 0, -.05, .12); P.sensor.add(sen, mesh(new THREE.CylinderGeometry(.035, .035, .055, 24), M.lens, 0, -.05, .12));
part('base');
const baseM = mesh(shellGeo(false), M.base); const lensD = mesh(new THREE.CircleGeometry(.055, 32), M.lens, 0, -.1215, .12); lensD.rotation.x = Math.PI / 2;
const lensR = mesh(new THREE.RingGeometry(.058, .068, 40), M.metal, 0, -.1213, .12); lensR.rotation.x = Math.PI / 2;
P.base.add(baseM, lensD, lensR, mesh(new RoundedBoxGeometry(.13, .035, .04, 2, .012), M.chip, 0, -.03, -.985));
part('feet');
const ring = new THREE.Shape(); ring.absellipse(0, 0, .42, .8, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absellipse(0, 0, .37, .74, 0, Math.PI * 2); ring.holes.push(hole);
const feet = mesh(new THREE.ExtrudeGeometry(ring, { depth: .012, bevelEnabled: false, curveSegments: 64 }), M.ptfe, 0, -.088, 0); feet.rotation.x = Math.PI / 2; P.feet.add(feet);

// contact shadow
const shTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const shadow = mesh(new THREE.PlaneGeometry(1.8, 2.8), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }), 0, -.14, 0);
shadow.rotation.x = -Math.PI / 2; rig.add(shadow);

/* ---------- exploded layout + labels ---------- */
const PARTS = [ // bottom -> top
  ['feet', 'Glide feet', '100% virgin PTFE', -1.05, [.42, -.09, 0]],
  ['base', 'Base frame', 'Magnesium alloy, 11 g', -.65, [-.6, -.06, 0]],
  ['sensor', 'Halo sensor', '26,000 DPI, tracks on glass', -.3, [.08, -.05, .12]],
  ['cell', 'Battery', '600 mAh, 70 days', .05, [-.23, .08, -.2]],
  ['pcb', 'Logic board', '8 kHz polling, 32-bit core', .42, [.34, .19, 0]],
  ['wheel', 'MagFlow wheel', 'Steel core, 1,000 lines/s', .82, [-.04, .2, .48]],
  ['shell', 'Unibody shell', 'Recycled polycarbonate', 1.22, [.52, .16, -.4]],
  ['btn', 'Split buttons', 'Silent optical, 40 M clicks', 1.62, [-.42, .25, .5]],
];
const CEN = PARTS.reduce((a, p) => a + p[3], 0) / PARTS.length;
const labWrap = $('#labels'), svg = $('#leaders');
const LAB = PARTS.map((p, i) => { const el = document.createElement('div'), side = p[4][0] < 0 ? 'l' : 'r';
  el.className = 'lab ' + side; el.innerHTML = `<b>${p[1]}</b><span>${p[2]}</span>`; labWrap.appendChild(el);
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'), dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', 2.5);
  svg.append(ln, dot); return { el, ln, dot, side, a: new THREE.Vector3(...p[4]), k: p[0] }; });
$('#exlist').innerHTML = PARTS.slice().reverse().map(p => `<li><b>${p[1]}</b>${p[2]}</li>`).join('');

/* ---------- scroll keyframes ---------- */
const E = { io: t => t * t * (3 - 2 * t), out: t => 1 - Math.pow(1 - t, 3), back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };
const KEYS = ['x', 'y', 's', 'rx', 'ry', 'ex', 'op'];
let K = [], sec = {}, vh = innerHeight, mob = false;
function build() {
  vh = innerHeight; mob = innerWidth < 800;
  const top = id => { const e = document.getElementById(id); return { t: e.getBoundingClientRect().top + scrollY, h: e.offsetHeight }; };
  ['hero', 'design', 'features', 'stats', 'colors', 'inside', 'specs'].forEach(id => sec[id] = top(id));
  const v = (d, m) => mob ? m : d, { hero: H, design: D, features: F, colors: C, inside: I, specs: S, stats: T } = sec;
  K = []; let cur = { x: 0, y: v(-.42, -.3), s: 1, rx: .5, ry: -.65, ex: 0, op: 1 };
  const k = (y, o = {}, e = 'io') => { cur = { ...cur, ...o }; const l = K[K.length - 1]; K.push({ y: l ? Math.max(y, l.y + 1) : y, st: cur, e }); };
  k(0);
  k(H.t + H.h - vh, { y: v(-.05, -.1), s: v(1.25, 1.1), rx: 1.3, ry: 0 });
  k(D.t, { x: v(.42, 0), y: v(0, -.38), s: v(1.05, .95), rx: 1.32, ry: -.25 });
  k(D.t + D.h - vh, { ry: .35 }, 'io');
  const st = [ // feature steps
    { y: v(-.05, .4), s: v(1.9, 1.5), rx: .62, ry: -.4 },
    { y: v(0, .42), s: v(1.15, .95), rx: -1.15, ry: .35 },
    { y: v(0, .42), s: v(1.45, 1.1), rx: .08, ry: -1.57 },
    { y: v(0, .42), s: v(1.4, 1.1), rx: .32, ry: -3.65 },
  ];
  st.forEach((o, i) => { k(F.t + i * vh, o); k(F.t + i * vh + .45 * vh, { ry: o.ry + .12 }); });
  k(F.t + F.h - vh * .8, {});
  k(T.t - vh * .35, { y: -1.3, op: 0, ry: -3.3 });
  k(C.t - vh * .6, { x: 0, y: v(-.22, -.08), s: v(1.3, 1.05), rx: .5, ry: -2.2, op: 0 });
  k(C.t, { op: 1, ry: -.7 }, 'out');
  k(C.t + C.h - vh, { ry: .9 });
  k(I.t, { y: v(-.1, .05), s: v(1.05, 1), rx: .5, ry: -.75 });
  k(I.t + vh * 1.05, { ex: 1, s: v(.78, .74), y: v(-.02, .2), ry: -.55 });
  k(I.t + vh * 1.95, { ry: -.3 });
  k(I.t + vh * 2.65, { ex: 0, s: v(1.05, 1), y: v(.03, .14), ry: -.62 }, 'back');
  k(I.t + I.h - vh, { ry: -.5 });
  k(S.t - vh * .45, {});
  k(S.t - vh * .05, { op: 0, y: .9 });
}
function sample(y) {
  if (y <= K[0].y) return K[0].st;
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1]; if (y < b.y) {
    let p = (y - a.y) / Math.max(1, b.y - a.y); if (RM) p = p < .5 ? 0 : 1; p = E[b.e](p);
    const o = {}; KEYS.forEach(n => o[n] = a.st[n] + (b.st[n] - a.st[n]) * p); return o; } }
  return K[K.length - 1].st;
}

/* ---------- DOM-driven scroll UI ---------- */
const heroCopy = $('.hero-copy'), words = (() => { const el = $('.reveal'); el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' '); return $$('.reveal .w'); })();
const panels = $$('.panel'), dots = $$('.dots i'), headA = $('.ex-head.a'), headB = $('.ex-head.b'), exList = $('#exlist'), ringEl = $('.ring');
let step = -1, snapped = false;
function ui(y, st) {
  const hp = clamp((y - sec.hero.t) / (sec.hero.h - vh));
  heroCopy.style.opacity = 1 - hp * 1.7; heroCopy.style.transform = `translateY(${-hp * 80}px)`;
  const dp = RM ? 1 : clamp((y - sec.design.t + vh * .3) / (sec.design.h - vh * .5));
  words.forEach((w, i) => w.classList.toggle('on', i < dp * words.length));
  const s = clamp(Math.round((y - sec.features.t) / vh), 0, 3);
  if (s !== step) { step = s; panels.forEach((p, i) => p.classList.toggle('on', i === s)); dots.forEach((d, i) => d.classList.toggle('on', i === s)); }
  const f = (y - sec.inside.t) / vh;
  headA.style.opacity = clamp(1 - f / .45); headA.style.transform = `translateY(${-clamp(f / .45) * 40}px)`;
  const done = f > 2.55; headB.classList.toggle('on', done);
  if (done && !snapped) { snapped = true; if (!RM) { ringEl.classList.remove('go'); void ringEl.offsetWidth; ringEl.classList.add('go'); shake = 1; } }
  if (f < 2.3) snapped = false;
  exList.classList.toggle('on', st.ex > .85);
}

/* ---------- loop ---------- */
let sy = scrollY, t0 = performance.now(), shake = 0;
const intro = { v: RM ? 1 : 0 }, tilt = { x: 0, y: 0, tx: 0, ty: 0 };
if (!RM) addEventListener('pointermove', e => { tilt.tx = (e.clientX / innerWidth - .5) * .35; tilt.ty = (e.clientY / innerHeight - .5) * .25; });
const v3 = new THREE.Vector3();
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); build(); }
function frame() {
  const t = (performance.now() - t0) / 1000;
  sy = RM ? scrollY : sy + (scrollY - sy) * .14;
  const st = sample(sy); ui(sy, st);
  canvas.style.opacity = st.op;
  if (st.op < .005) return;
  const hH = Math.tan(THREE.MathUtils.degToRad(15)) * cam.position.z, hW = hH * cam.aspect, unit = Math.min(hW * .62, hH * .5);
  tilt.x += (tilt.tx - tilt.x) * .06; tilt.y += (tilt.ty - tilt.y) * .06;
  const fl = RM ? 0 : Math.sin(t * 1.1) * .025, iv = intro.v;
  shake *= .88;
  rig.position.set(st.x * hW + (Math.random() - .5) * shake * .03, st.y * hH + fl - (1 - iv) * .9, 0);
  rig.scale.setScalar(st.s * unit * (.85 + .15 * iv));
  rig.rotation.set(st.rx + tilt.y, st.ry + tilt.x - (1 - iv) * 1.4, 0);
  // explode
  const ex = st.ex; inner.position.y = -CEN * ex;
  PARTS.forEach(p => P[p[0]].position.y = p[3] * ex);
  P.sensor.position.z = .25 * ex; btnL.position.x = -.2 * ex; btnR.position.x = .2 * ex;
  const press = !RM && step === 2 && sy > sec.features.t + vh * 1.5 && sy < sec.features.t + vh * 2.6 ? Math.max(0, Math.sin(t * 5)) : 0;
  btnL.position.y = -.012 * press; btnR.position.y = -.012 * Math.max(0, Math.sin(t * 5 + Math.PI));
  wheel.rotation.x = -sy * .004 - (step === 0 && !RM ? t * 2.5 : 0);
  shadow.material.opacity = (1 - ex) * clamp(Math.cos(st.rx) * 2) ;
  rig.updateMatrixWorld(true);
  clipMeshes.forEach(o => o.userData.lp.forEach((p, i) => o.material.clippingPlanes[i].copy(p).applyMatrix4(o.matrixWorld)));
  R.render(scene, cam);
  // labels (desktop)
  const on = clamp((ex - .55) / .3) * (mob ? 0 : 1);
  labWrap.style.opacity = on;
  if (on > 0) { const W = innerWidth, Hh = innerHeight, cx = W / 2 + st.x * W / 2;
    LAB.forEach((L, i) => { v3.copy(L.a); P[L.k].localToWorld(v3); v3.project(cam);
      const px = (v3.x + 1) / 2 * W, py = (1 - v3.y) / 2 * Hh, lx = cx + (L.side === 'r' ? 1 : -1) * Math.min(W * .3, 420);
      L.el.style.transform = `translate(${lx + (L.side === 'r' ? 14 : -14)}px,${py}px)`; L.el.style.left = 0; L.el.style.top = 0;
      L.el.style.opacity = clamp(on * 1.4 - i * .04);
      L.ln.setAttribute('x1', px); L.ln.setAttribute('y1', py); L.ln.setAttribute('x2', lx); L.ln.setAttribute('y2', py);
      L.dot.setAttribute('cx', px); L.dot.setAttribute('cy', py); }); }
}

/* ---------- colorways ---------- */
const FIN = { snow: [0xf2f2f0, 0x111113], onyx: [0x232326, 0x0a0a0b] };
$$('.sw').forEach(b => b.addEventListener('click', () => {
  $$('.sw').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
  const [s, ba] = FIN[b.dataset.c].map(c => new THREE.Color(c));
  shellMats.forEach(m => gsap.to(m.color, { r: s.r, g: s.g, b: s.b, duration: RM ? 0 : .8, ease: 'power2.inOut' }));
  gsap.to(M.base.color, { r: ba.r, g: ba.g, b: ba.b, duration: RM ? 0 : .8 });
}));

/* ---------- theme + reveals (GSAP / ScrollTrigger) ---------- */
$$('[data-theme]').forEach(s => { if (s === document.body) return;
  ScrollTrigger.create({ trigger: s, start: 'top 50%', end: 'bottom 50%', onToggle: e => e.isActive && (document.body.dataset.theme = s.dataset.theme) }); });
const fmt = n => n.toLocaleString('en-US');
ScrollTrigger.create({ trigger: '#stats', start: 'top 75%', once: true, onEnter: () => $$('[data-n]').forEach(b => {
  const o = { v: 0 }, n = +b.dataset.n; if (RM) return b.textContent = fmt(n);
  gsap.to(o, { v: n, duration: 1.8, ease: 'power3.out', onUpdate: () => b.textContent = fmt(Math.round(o.v)) }); }) });
if (!RM) {
  gsap.from('.hero-copy > *', { y: 40, opacity: 0, duration: 1.2, stagger: .1, ease: 'power3.out', delay: .15 });
  gsap.to(intro, { v: 1, duration: 2, ease: 'power3.out', delay: .1 });
  ScrollTrigger.batch('.spec > div, .stats > div, .about-g > div', { start: 'top 88%', once: true,
    onEnter: els => gsap.from(els, { y: 30, opacity: 0, duration: .9, stagger: .07, ease: 'power3.out' }) });
}

resize(); addEventListener('resize', resize); addEventListener('load', () => { build(); ScrollTrigger.refresh(); });
gsap.ticker.add(frame);
