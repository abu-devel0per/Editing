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
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(30, 1, .1, 100); cam.position.z = 8;
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .03).texture;
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 5); scene.add(key);
const rim = new THREE.DirectionalLight(0xffffff, 2.2); rim.position.set(-5, 3, -4); scene.add(rim);

/* ---------- textures (procedural) ---------- */
const cnv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// fine grain for anodised / bead-blasted metal
const grain = tex(cnv(256, 256, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 150 + Math.random() * 70; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }));
grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(4, 4);
// knurling for motor rings
const knurl = tex(cnv(256, 8, (x, w) => { x.fillStyle = '#888'; x.fillRect(0, 0, w, 8); x.fillStyle = '#222'; for (let i = 0; i < w; i += 4) x.fillRect(i, 0, 2, 8); }));
knurl.wrapS = THREE.RepeatWrapping; knurl.repeat.set(6, 1);
// engraved lens ring
const ringTex = tex(cnv(512, 512, (x, w) => { x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, w, w); x.translate(w / 2, w / 2);
  x.fillStyle = '#d8d8dc'; x.font = '600 26px Helvetica, Arial'; x.textAlign = 'center';
  const txt = 'KESI ORBIT  ·  20mm  F/2.0  ·  1" STACKED CMOS  ·  ', n = txt.length;
  for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * Math.PI * 2); x.fillText(txt[i], 0, -205); x.restore(); } }), true);
// engraved rear branding
const backTex = tex(cnv(256, 768, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(200,200,205,.75)'; x.textAlign = 'center';
  x.font = '700 64px Helvetica, Arial'; x.fillText('kesi', w / 2, 300); x.font = '500 18px Helvetica, Arial'; x.fillText('O R B I T', w / 2, 340);
  x.font = '12px Helvetica, Arial'; x.fillStyle = 'rgba(200,200,205,.5)'; ['Designed in Rotterdam', 'Model KO-1  ·  5V ⎓ 3A', 'Serial K0R8-2741-0093'].forEach((t, i) => x.fillText(t, w / 2, 640 + i * 20)); }), true);
// live viewfinder UI on the screen
const scr = cnv(400, 540, () => {}), scrX = scr.getContext('2d'), scrTex = tex(scr, true);
function drawScreen(sec) {
  const x = scrX, w = 400, h = 540, g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f4a36b'); g.addColorStop(.45, '#e9756a'); g.addColorStop(.62, '#6b4a78'); g.addColorStop(1, '#1d1a2e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,236,200,.95)'; x.beginPath(); x.arc(250, 285, 38, 0, 7); x.fill();
  [['#3c2d4a', 300, .006], ['#241c33', 340, .011], ['#14111f', 390, .016]].forEach(([c, y0, f]) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= w; i += 8) x.lineTo(i, y0 + Math.sin(i * f * 3 + y0) * 26 + Math.sin(i * f * 9) * 10); x.lineTo(w, h); x.fill(); });
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(w * i / 3, 0); x.lineTo(w * i / 3, h); x.moveTo(0, h * i / 3); x.lineTo(w, h * i / 3); x.stroke(); }
  x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, w, 54); x.fillStyle = '#fff'; x.font = '600 22px Helvetica, Arial'; x.textAlign = 'left'; x.fillText('4K 60', 18, 35);
  x.textAlign = 'right'; x.fillText('▮▮▮▯', w - 18, 35); x.textAlign = 'center';
  const t = `00:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.roundRect(w / 2 - 78, h - 74, 156, 40, 20); x.fill();
  x.fillStyle = '#ff3b30'; x.beginPath(); x.arc(w / 2 - 54, h - 54, 7, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillText(t, w / 2 + 10, h - 46);
  x.strokeStyle = '#ffd60a'; x.lineWidth = 3; const fx = 200, fy = 250, s = 46; x.beginPath();
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { x.moveTo(fx + a * s, fy + b * s - b * 14); x.lineTo(fx + a * s, fy + b * s); x.lineTo(fx + a * s - a * 14, fy + b * s); }); x.stroke();
  scrTex.needsUpdate = true;
}
drawScreen(0);

/* ---------- materials ---------- */
const phys = o => new THREE.MeshPhysicalMaterial(o), std = o => new THREE.MeshStandardMaterial(o);
const M = {
  body: phys({ color: 0x1c1c1e, metalness: .55, roughness: .5, roughnessMap: grain, clearcoat: .25, clearcoatRoughness: .4 }),
  dark: std({ color: 0x0c0c0d, metalness: .3, roughness: .45 }),
  motor: std({ color: 0x2a2a2d, metalness: .9, roughness: .35, bumpMap: knurl, bumpScale: 1.5 }),
  steel: std({ color: 0xd4d4d8, metalness: 1, roughness: .18 }),
  red: std({ color: 0xff3b30, roughness: .35, emissive: 0x550000 }),
  ring: std({ map: ringTex, metalness: .6, roughness: .35 }),
  glass: phys({ color: 0xffffff, metalness: 0, roughness: 0, transmission: 1, thickness: .05, ior: 1.52, iridescence: .6, iridescenceIOR: 1.3, transparent: true, opacity: .25, envMapIntensity: 1.6 }),
  coat: phys({ color: 0x06060c, metalness: .1, roughness: .04, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [220, 680] }),
  sensor: phys({ color: 0x9fa0b0, metalness: 1, roughness: .12, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [150, 900] }),
  ceramic: std({ color: 0xc9b98f, roughness: .55, metalness: .1 }),
  pcb: std({ color: 0x15261c, roughness: .5, metalness: .25 }),
  chip: std({ color: 0x0a0a0b, roughness: .3, metalness: .5 }),
  gold: std({ color: 0xd9a441, metalness: 1, roughness: .3 }),
  cell: std({ color: 0x8a8d93, metalness: .8, roughness: .3, roughnessMap: grain }),
  copper: std({ color: 0xb8653a, metalness: 1, roughness: .35 }),
  display: new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false }),
  cover: phys({ color: 0x000000, metalness: 0, roughness: .02, clearcoat: 1, transparent: true, opacity: .18 }),
};

/* ---------- model ---------- */
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const cyl = (r, h, m, x, y, z, axis = 'y', seg = 48) => { const o = mesh(new THREE.CylinderGeometry(r, r, h, seg), m, x, y, z); if (axis === 'z') o.rotation.x = Math.PI / 2; if (axis === 'x') o.rotation.z = Math.PI / 2; return o; };
const rbox = (w, h, d, r, m, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 5, r), m, x, y, z);
const rplane = (w, h, r, m, x, y, z) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ShapeGeometry(s, 12), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return mesh(g, m, x, y, z); };

const rig = new THREE.Group(), inner = new THREE.Group(), dev = new THREE.Group(); rig.add(inner); inner.add(dev); scene.add(rig);
const P = {};
const part = (k, parent = dev) => { const g = new THREE.Group(); parent.add(g); P[k] = g; return g; };

// handle: split shells + internals
part('back').add(rbox(.62, 1.9, .19, .09, M.body, 0, -.35, -.095), rbox(.12, .045, .06, .02, M.dark, 0, -1.3, -.02));
part('battery').add(rbox(.46, .92, .12, .03, M.cell, 0, -.74, -.07), mesh(new THREE.BoxGeometry(.3, .006, .08), M.copper, 0, -.27, -.07));
const board = part('board'); board.add(mesh(new THREE.BoxGeometry(.48, .95, .02), M.pcb, 0, -.25, .06));
[[0, -.05, .12, .12], [.13, -.32, .07, .1], [-.12, -.36, .08, .08], [0, -.55, .16, .06], [-.13, .08, .06, .06]].forEach(([x, y, w, h]) => board.add(mesh(new THREE.BoxGeometry(w, h, .02), M.chip, x, y, .078)));
for (let i = 0; i < 6; i++) board.add(mesh(new THREE.BoxGeometry(.012, .05, .004), M.gold, -.2 + i * .016, -.68, .072));
const front = part('front'); front.add(rbox(.62, 1.9, .19, .09, M.body, 0, -.35, .095));
front.add(cyl(.07, .02, M.dark, 0, -.6, .19, 'z'), mesh(new THREE.TorusGeometry(.068, .008, 12, 48), M.red, 0, -.6, .2), cyl(.035, .016, M.dark, 0, -.84, .19, 'z'));
for (let i = 0; i < 5; i++) front.add(cyl(.006, .01, M.dark, -.06 + i * .03, -1.05, .19, 'z', 8));
{ const d = rplane(.5, 1.5, .02, new THREE.MeshBasicMaterial({ map: backTex, transparent: true, depthWrite: false }), 0, -.35, -.1915); d.rotation.y = Math.PI; P.back.add(d); }
part('screen').add(rplane(.5, .68, .05, M.display, 0, .17, .192), rplane(.54, .74, .07, M.cover, 0, .17, .195));
// gimbal
part('yaw').add(cyl(.16, .1, M.motor, 0, .66, 0), cyl(.17, .02, M.steel, 0, .6, 0), cyl(.12, .04, M.dark, 0, .73, 0));
const gim = new THREE.Group(); dev.add(gim);
part('arm', gim).add(rbox(.44, .07, .14, .03, M.body, .17, .78, 0), rbox(.08, .5, .14, .035, M.body, .36, 1.0, 0));
part('tilt', gim).add(cyl(.12, .1, M.motor, .27, 1.2, 0, 'x'), cyl(.125, .015, M.steel, .21, 1.2, 0, 'x'));
const head = part('head', gim), headInner = new THREE.Group(); head.add(headInner);
headInner.add(rbox(.38, .38, .38, .1, M.body, 0, 0, 0), cyl(.04, .02, M.dark, -.19, 0, 0, 'x'));
const lens = part('lens', headInner), optics = part('optics', headInner), sensor = part('sensor', headInner);
lens.add(cyl(.135, .08, M.dark, 0, 0, .22, 'z', 64), mesh(new THREE.RingGeometry(.085, .132, 64), M.ring, 0, 0, .261), mesh(new THREE.CircleGeometry(.086, 48), M.glass, 0, 0, .262), cyl(.088, .005, M.steel, 0, 0, .259, 'z', 64));
optics.add(cyl(.082, .012, M.coat, 0, 0, .235, 'z', 48), cyl(.07, .012, M.coat, 0, 0, .21, 'z', 48), cyl(.03, .02, M.chip, 0, 0, .19, 'z', 32));
sensor.add(mesh(new THREE.BoxGeometry(.26, .26, .015), M.ceramic, 0, 0, .06), mesh(new THREE.BoxGeometry(.17, .13, .006), M.sensor, 0, 0, .07));

// contact shadow
const shTex = tex(cnv(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
const shadow = mesh(new THREE.PlaneGeometry(1.6, .9), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }), 0, -1.31, 0); shadow.rotation.x = -Math.PI / 2; dev.add(shadow);

/* ---------- explode layout + labels ---------- */
// [key, name, spec, offset, anchor(local), side]
const PARTS = [
  ['optics', 'Optics', '7 multi-coated elements', [0, 0, .8], [.08, .05, .23], 'r'],
  ['lens', 'Lens', '20 mm f/2.0, sapphire front', [0, 0, .42], [.13, -.05, .24], 'r'],
  ['head', 'Camera head', 'Magnesium, sealed', [0, 1.3, 0], [-.19, .12, .05], 'l'],
  ['sensor', 'Image sensor', '1-inch stacked CMOS', [0, 0, -.55], [-.13, .1, .06], 'l'],
  ['tilt', 'Tilt motor', 'Brushless, 0.005° steps', [1.0, 1.15, 0], [.32, 1.27, 0], 'r'],
  ['arm', 'Gimbal arm', 'Machined aluminium', [.5, .72, 0], [.4, .98, 0], 'r'],
  ['yaw', 'Pan motor', '360° continuous', [0, .42, 0], [-.16, .66, 0], 'l'],
  ['screen', 'Touchscreen', '2-inch OLED, 700 nits', [0, 0, .85], [-.25, .4, .195], 'l'],
  ['front', 'Front shell', 'Anodised aluminium', [0, 0, .38], [.31, -.75, .15], 'r'],
  ['board', 'Logic board', 'Dual ISP, 10-bit encode', [0, 0, -.18], [.24, -.25, .07], 'r'],
  ['battery', 'Battery', '1,300 mAh, 166 min', [0, 0, -.55], [-.23, -.9, -.07], 'l'],
  ['back', 'Rear shell', 'USB-C, heat-spreading', [0, 0, -.95], [-.31, -.95, -.15], 'l'],
];
const BODY = [front, P.back, P.arm].map(g => g.children[0].material).concat(headInner.children[0].material);
const CEN = .4;
const labWrap = $('#labels'), svg = $('#leaders'), NS = 'http://www.w3.org/2000/svg';
const LAB = PARTS.map(p => { const el = document.createElement('div'); el.className = 'lab ' + p[5]; el.innerHTML = `<b>${p[1]}</b><span>${p[2]}</span>`; labWrap.appendChild(el);
  const ln = document.createElementNS(NS, 'polyline'), dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', 2.5); svg.append(ln, dot);
  return { el, ln, dot, side: p[5], a: new THREE.Vector3(...p[4]), k: p[0], px: 0, py: 0, ly: 0 }; });
$('#exlist').innerHTML = PARTS.map(p => `<li><b>${p[1]}</b>${p[2]}</li>`).join('');

/* ---------- scroll keyframes ---------- */
const E = { io: t => t * t * (3 - 2 * t), out: t => 1 - Math.pow(1 - t, 3), back: t => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };
const KEYS = ['x', 'y', 's', 'rx', 'ry', 'ex', 'op', 'fy', 'wob', 'lit', 'pan'];
let K = [], sec = {}, vh = innerHeight, mob = false;
function build() {
  vh = innerHeight; mob = innerWidth < 800;
  const top = id => { const e = document.getElementById(id); return { t: e.getBoundingClientRect().top + scrollY, h: e.offsetHeight }; };
  ['hero', 'inside', 'moves', 'numbers', 'specs', 'buy'].forEach(id => sec[id] = top(id));
  const v = (d, m) => mob ? m : d, { hero: H, inside: I, moves: M2, numbers: N, specs: S, buy: B } = sec;
  const max = document.documentElement.scrollHeight - vh;
  K = []; let cur = { x: 0, y: v(-.3, -.2), s: v(.56, .52), rx: .08, ry: -.55, ex: 0, op: 1, fy: .05, wob: 0, lit: 1, pan: 0 };
  const k = (y, o = {}, e = 'io') => { cur = { ...cur, ...o }; const l = K[K.length - 1]; K.push({ y: l ? Math.max(y, l.y + 1) : y, st: cur, e }); };
  k(0);
  k(H.t + H.h - vh, { y: v(-.1, -.05), s: v(.7, .6), ry: .45 });
  k(I.t, { y: v(-.08, .02), s: v(.68, .58), rx: .16, ry: -.65 });
  k(I.t + vh * .9, { ex: 1, s: v(.74, .42), y: v(-.08, .36), ry: -.5, rx: .26 });
  k(I.t + vh * 1.45, { ry: -.22 });
  k(I.t + vh * 2.05, { ex: 0, s: v(.56, .5), y: v(.14, .18), ry: -.45, rx: .1 }, 'back');
  k(I.t + I.h - vh, { ry: -.15 });
  const st = [ // highlights: lens, gimbal (pan / tilt / roll), screen
    { x: v(.24, 0), y: v(0, .5), s: v(2.3, 1.7), fy: 1.15, rx: .05, ry: -.42, wob: 0, pan: 0 },
    { x: v(.24, 0), y: v(-.05, .36), s: v(1.35, .85), fy: .85, rx: .14, ry: -.75, wob: 1, pan: 1 },
    { x: v(.24, 0), y: v(-.04, .34), s: v(1.02, .85), fy: .15, rx: 0, ry: .05, wob: 0, pan: 0 },
  ];
  st.forEach((o, i) => { k(M2.t + i * vh, o); k(M2.t + i * vh + .5 * vh, { ry: o.ry + .1 }); });
  k(M2.t + M2.h - vh, {});
  k(N.t - vh * .3, { y: -1.4, op: 0, ry: 2.6, x: 0 });
  k(S.t - vh * .5, { x: v(-.42, 0), y: v(-.04, .46), s: v(.74, .36), rx: .1, ry: -2.6, op: 0, fy: .05, lit: 0 });
  k(S.t, { op: 1, ry: -.55 }, 'out');
  k(S.t + S.h - vh, { ry: .45 });
  k(B.t - vh * .5, { op: 0, y: v(.5, .6) });
  k(B.t - vh * .2, { x: 0, y: v(.4, .36), s: v(.44, .44), rx: .08, ry: -2.2, op: 0, lit: 1 });
  k(Math.max(B.t, max - 2), { op: 1, ry: -.5 }, 'out');
  k(max + 400, { ry: -.3 });
}
function sample(y) {
  if (y <= K[0].y) return K[0].st;
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1]; if (y < b.y) {
    let p = (y - a.y) / Math.max(1, b.y - a.y); if (RM) p = p < .5 ? 0 : 1; p = E[b.e](p);
    const o = {}; KEYS.forEach(n => o[n] = a.st[n] + (b.st[n] - a.st[n]) * p); return o; } }
  return K[K.length - 1].st;
}

/* ---------- DOM-driven scroll UI ---------- */
const heroCopy = $('.hero-copy'), heroFoot = $('.hero-foot'), panels = $$('.panel'), dots = $$('.dots i'), headA = $('.ex-head.a'), promise = $('.promise'), exList = $('#exlist'), ringEl = $('.ring'), spot = $('#spot');
let step = -1, snapped = false, shake = 0;
function ui(y, st) {
  const hp = clamp((y - sec.hero.t) / (sec.hero.h - vh));
  heroCopy.style.opacity = 1 - hp * 1.6; heroCopy.style.transform = `translateY(${-hp * 90}px) scale(${1 - hp * .06})`; heroFoot.style.opacity = 1 - hp * 3;
  const f = (y - sec.inside.t) / vh;
  headA.style.opacity = clamp(f < .5 ? 1 - Math.abs(f - .05) * 2.2 : 0); headA.style.transform = `translateY(${-clamp(f / .5) * 40}px)`;
  const done = f > 1.95 && f < 3.2; promise.classList.toggle('on', done);
  if (done && !snapped) { snapped = true; if (!RM) { ringEl.classList.remove('go'); void ringEl.offsetWidth; ringEl.classList.add('go'); shake = 1; } }
  if (f < 1.7) snapped = false;
  const s = clamp(Math.round((y - sec.moves.t) / vh), 0, 2);
  if (s !== step) { step = s; panels.forEach((p, i) => p.classList.toggle('on', i === s)); dots.forEach((d, i) => d.classList.toggle('on', i === s)); }
  exList.classList.toggle('on', st.ex > .85);
  spot.style.setProperty('--sx', `${50 + st.x * 50}%`); spot.style.setProperty('--sy', `${52 - st.y * 40}%`);
}

/* ---------- loop ---------- */
let sy = scrollY, lastSec = -1;
const t0 = performance.now(), intro = { v: RM ? 1 : 0 }, tilt = { x: 0, y: 0, tx: 0, ty: 0 }, sweep = { v: RM ? 0 : 1 }, v3 = new THREE.Vector3();
if (!RM) addEventListener('pointermove', e => { tilt.tx = (e.clientX / innerWidth - .5) * .3; tilt.ty = (e.clientY / innerHeight - .5) * .18; });
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); build(); }
function layoutLabels(on, st) {
  labWrap.style.opacity = on; if (on <= 0) return;
  const W = innerWidth, Hh = innerHeight, cx = W / 2 + st.x * W / 2, off = Math.min(W * .3, 460);
  LAB.forEach(L => { v3.copy(L.a); P[L.k].localToWorld(v3); v3.project(cam); L.px = (v3.x + 1) / 2 * W; L.py = (1 - v3.y) / 2 * Hh; });
  ['l', 'r'].forEach(side => { const g = LAB.filter(L => L.side === side).sort((a, b) => a.py - b.py);
    g.forEach((L, i) => L.ly = i ? Math.max(L.py, g[i - 1].ly + 50) : Math.max(L.py, 80));
    const over = g.length ? g[g.length - 1].ly - (Hh - 60) : 0; if (over > 0) g.forEach(L => L.ly -= over);
    g.forEach((L, i) => { const lx = cx + (side === 'r' ? off : -off), ex = lx + (side === 'r' ? -24 : 24);
      L.el.style.transform = `translate(${lx + (side === 'r' ? 12 : -12)}px,${L.ly}px)`; L.el.style.opacity = clamp(on * 1.3 - i * .03);
      L.ln.setAttribute('points', `${L.px},${L.py} ${ex},${L.ly} ${lx},${L.ly}`); L.dot.setAttribute('cx', L.px); L.dot.setAttribute('cy', L.py); }); });
}
function frame() {
  const t = (performance.now() - t0) / 1000;
  sy = RM ? scrollY : sy + (scrollY - sy) * .12;
  const st = sample(sy); ui(sy, st);
  canvas.style.opacity = st.op;
  if (st.op < .005) return;
  if (!RM && Math.floor(t) !== lastSec) { lastSec = Math.floor(t); drawScreen(lastSec); }
  const hH = Math.tan(THREE.MathUtils.degToRad(15)) * cam.position.z, hW = hH * cam.aspect, unit = Math.min(hW * .62, hH * .5);
  tilt.x += (tilt.tx - tilt.x) * .06; tilt.y += (tilt.ty - tilt.y) * .06; shake *= .88;
  const fl = RM ? 0 : Math.sin(t * 1.1) * .03, iv = intro.v;
  rig.position.set(st.x * hW + (Math.random() - .5) * shake * .04, st.y * hH + fl - (1 - iv) * .6, 0);
  rig.scale.setScalar(st.s * unit * (.8 + .2 * iv));
  rig.rotation.set(st.rx + tilt.y, st.ry + tilt.x - (1 - iv) * 1.2, 0);
  // explode
  const ex = st.ex; inner.position.y = -st.fy - CEN * ex;
  PARTS.forEach(p => P[p[0]].position.set(p[3][0] * ex, p[3][1] * ex + (p[0] === 'head' ? 1.2 : 0), p[3][2] * ex));
  shadow.material.opacity = 1 - ex;
  // gimbal demo: body shakes, head stays level while the gimbal pans and tilts
  const w = RM ? 0 : st.wob, pn = RM ? 0 : st.pan, sh = (Math.sin(t * 3.1) * .7 + Math.sin(t * 7.3) * .3) * .2 * w, nod = Math.sin(t * 2.3) * .14 * w;
  dev.rotation.set(nod, 0, sh); headInner.rotation.set(-nod + Math.sin(t * 1.3) * .32 * pn, 0, -sh); gim.rotation.y = Math.sin(t * .9) * .75 * pn;
  // cinematic light: intro sweep + brighter in dark scenes
  key.position.set(3 - sweep.v * 9, 5, 5); key.intensity = (1.6 + st.lit * 1.6) * (1 - sweep.v * .6);
  rim.intensity = 2.2 + st.lit * 3; R.toneMappingExposure = 1.05 + st.lit * .25;
  R.render(scene, cam);
  rig.updateMatrixWorld(true);
  layoutLabels(clamp((ex - .55) / .3) * (mob ? 0 : 1), st);
}

/* ---------- finishes ---------- */
const FIN = { obsidian: [0x1c1c1e, .55, .5], titanium: [0xa7a9ad, .85, .38] };
$$('.sw').forEach(b => b.addEventListener('click', () => {
  $$('.sw').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
  const [c, metal, rough] = FIN[b.dataset.c], col = new THREE.Color(c), d = RM ? 0 : .8;
  [...new Set(BODY)].forEach(m => { gsap.to(m.color, { r: col.r, g: col.g, b: col.b, duration: d, ease: 'power2.inOut' }); gsap.to(m, { metalness: metal, roughness: rough, duration: d }); });
}));

/* ---------- theme + reveals (GSAP / ScrollTrigger) ---------- */
$$('section[data-theme]').forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 50%', end: 'bottom 50%', onToggle: e => e.isActive && (document.body.dataset.theme = s.dataset.theme) }));
const fmt = n => n.toLocaleString('en-US');
ScrollTrigger.create({ trigger: '#numbers', start: 'top 75%', once: true, onEnter: () => $$('[data-n]').forEach(b => {
  const o = { v: 0 }, n = +b.dataset.n; if (RM) return b.textContent = fmt(n);
  gsap.to(o, { v: n, duration: 1.8, ease: 'power3.out', onUpdate: () => b.textContent = fmt(Math.round(o.v)) }); }) });
if (!RM) {
  gsap.from('.hero-copy .eyebrow, .hero-copy .lede, .hero-foot', { y: 30, opacity: 0, duration: 1.2, stagger: .15, ease: 'power3.out', delay: .9 });
  gsap.from('.mask span', { yPercent: 105, duration: 1.4, ease: 'power4.out', delay: .5 });
  gsap.to(sweep, { v: 0, duration: 2.8, ease: 'power2.inOut', delay: .2 });
  $$('#numbers h2, .specs-in h2, .cta-in h2').forEach(h => gsap.from(h, { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 90%', toggleActions: 'play none none reverse' } }));
  gsap.to(intro, { v: 1, duration: 2.2, ease: 'power3.out', delay: .1 });
  ScrollTrigger.batch('.stats > div, .spec > div', { start: 'top 88%', once: true,
    onEnter: els => gsap.from(els, { y: 30, opacity: 0, duration: .9, stagger: .07, ease: 'power3.out' }) });
}
resize(); addEventListener('resize', resize); addEventListener('load', () => { build(); ScrollTrigger.refresh(); });
gsap.ticker.add(frame);
