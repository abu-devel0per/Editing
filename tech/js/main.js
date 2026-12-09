import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), fmt = n => n.toLocaleString('en-US');

/* ---------- renderer ---------- */
const canvas = $('#gl');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
R.setPixelRatio(Math.min(devicePixelRatio, 1.75));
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
  glass: phys({ color: 0x0b0b10, metalness: 0, roughness: 0, clearcoat: 1, iridescence: .7, iridescenceIOR: 1.3, transparent: true, opacity: .55, envMapIntensity: 2 }),
  coat: phys({ color: 0x06060c, metalness: .1, roughness: .04, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [220, 680] }),
  sensor: phys({ color: 0x9fa0b0, metalness: 1, roughness: .12, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [150, 900] }),
  ceramic: std({ color: 0xc9b98f, roughness: .55, metalness: .1 }),
  pcb: std({ color: 0x15261c, roughness: .5, metalness: .25 }),
  chip: std({ color: 0x0a0a0b, roughness: .3, metalness: .5 }),
  gold: std({ color: 0xd9a441, metalness: 1, roughness: .3 }),
  cell: std({ color: 0x8a8d93, metalness: .8, roughness: .3, roughnessMap: grain }),
  copper: std({ color: 0xb8653a, metalness: 1, roughness: .35 }),
  cap: std({ color: 0x0e0e10, metalness: .5, roughness: .3 }),
  led: std({ color: 0xffffff, emissive: 0x6effa0, emissiveIntensity: 2 }),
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
const back = part('back'); back.add(rbox(.62, 1.9, .19, .09, M.body, 0, -.35, -.095));
{ const d = rplane(.5, 1.5, .02, new THREE.MeshBasicMaterial({ map: backTex, transparent: true, depthWrite: false }), 0, -.35, -.1915); d.rotation.y = Math.PI; back.add(d); }
part('port').add(rbox(.13, .05, .07, .02, M.dark, 0, -1.3, -.02), mesh(new THREE.BoxGeometry(.2, .012, .12), M.pcb, 0, -1.25, -.02), mesh(new THREE.BoxGeometry(.08, .02, .03), M.steel, 0, -1.27, .03));
part('thermal').add(mesh(new THREE.BoxGeometry(.44, .86, .008), M.copper, 0, -.55, -.135));
part('battery').add(rbox(.46, .92, .12, .03, M.cell, 0, -.74, -.07), mesh(new THREE.BoxGeometry(.3, .006, .08), M.copper, 0, -.27, -.07));
const board = part('board'); board.add(mesh(new THREE.BoxGeometry(.48, .95, .02), M.pcb, 0, -.25, .06));
[[0, -.05, .12, .12], [.13, -.32, .07, .1], [-.12, -.36, .08, .08], [0, -.55, .16, .06], [-.13, .08, .06, .06]].forEach(([x, y, w, h]) => board.add(mesh(new THREE.BoxGeometry(w, h, .02), M.chip, x, y, .078)));
for (let i = 0; i < 6; i++) board.add(mesh(new THREE.BoxGeometry(.012, .05, .004), M.gold, -.2 + i * .016, -.68, .072));
const front = part('front'); front.add(rbox(.62, 1.9, .19, .09, M.body, 0, -.35, .095));
for (let i = 0; i < 5; i++) front.add(cyl(.006, .01, M.dark, -.06 + i * .03, -1.05, .19, 'z', 8));
part('buttons').add(cyl(.07, .02, M.dark, 0, -.6, .19, 'z'), mesh(new THREE.TorusGeometry(.068, .008, 12, 48), M.red, 0, -.6, .2), cyl(.035, .016, M.dark, 0, -.84, .19, 'z'));
part('display').add(rplane(.5, .68, .05, M.display, 0, .17, .192), mesh(new THREE.BoxGeometry(.5, .68, .01), M.chip, 0, .17, .186));
part('cover').add(rplane(.54, .74, .07, M.cover, 0, .17, .197));
// gimbal (detailed, split into stator / rotor caps)
const screws = (g, r, n, y, axis, cy = 0) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
  g.add(axis === 'x' ? cyl(.011, .012, M.steel, y, cy + c, s, 'x', 10) : cyl(.011, .012, M.steel, c, y, s, 'y', 10)); } };
const yawS = part('yawS'); yawS.add(cyl(.2, .12, M.motor, 0, .68, 0, 'y', 64), cyl(.21, .02, M.steel, 0, .61, 0, 'y', 64), mesh(new THREE.TorusGeometry(.13, .025, 12, 48), M.copper, 0, .73, 0)); yawS.children[2].rotation.x = Math.PI / 2;
const yawC = part('yawC'); yawC.add(cyl(.15, .04, M.cap, 0, .76, 0, 'y', 64)); screws(yawC, .18, 6, .745);
const gim = new THREE.Group(); dev.add(gim);
const arm = part('arm', gim); arm.add(rbox(.5, .09, .17, .04, M.body, .2, .82, 0), rbox(.1, .64, .17, .045, M.body, .46, 1.1, 0), mesh(new THREE.BoxGeometry(.004, .5, .12), M.steel, .512, 1.12, 0));
const tiltS = part('tiltS', gim); tiltS.add(cyl(.16, .12, M.motor, .35, 1.36, 0, 'x', 64), cyl(.168, .018, M.steel, .28, 1.36, 0, 'x', 64));
const tiltC = part('tiltC', gim); tiltC.add(cyl(.11, .02, M.cap, .415, 1.36, 0, 'x', 64)); screws(tiltC, .135, 6, .418, 'x', 1.36);
const head = part('head', gim), headInner = new THREE.Group(); head.add(headInner);
headInner.add(rbox(.5, .5, .5, .14, M.body, 0, 0, 0), cyl(.05, .02, M.cap, -.25, 0, 0, 'x'), mesh(new THREE.TorusGeometry(.2, .01, 12, 64), M.steel, 0, 0, .25));
for (let i = 0; i < 5; i++) headInner.add(mesh(new THREE.BoxGeometry(.006, .018, .16), M.dark, -.251, -.08 + i * .04, -.04));
for (let i = 0; i < 3; i++) headInner.add(cyl(.008, .01, M.dark, -.04 + i * .04, .251, -.1, 'y', 10));
headInner.add(cyl(.012, .006, M.led, .15, .15, .251, 'z', 12));
const sensor = part('sensor', headInner), optics = part('optics', headInner), barrel = part('barrel', headInner), glassP = part('glass', headInner);
sensor.add(mesh(new THREE.BoxGeometry(.3, .3, .016), M.ceramic, 0, 0, .08), mesh(new THREE.BoxGeometry(.2, .15, .006), M.sensor, 0, 0, .09));
optics.add(cyl(.04, .02, M.chip, 0, 0, .26, 'z', 32), cyl(.09, .014, M.coat, 0, 0, .28, 'z', 48), cyl(.105, .014, M.coat, 0, 0, .31, 'z', 48));
barrel.add(cyl(.17, .09, M.dark, 0, 0, .29, 'z', 64), mesh(new THREE.RingGeometry(.11, .168, 64), M.ring, 0, 0, .336));
glassP.add(mesh(new THREE.CircleGeometry(.112, 48), M.glass, 0, 0, .337), cyl(.114, .005, M.steel, 0, 0, .334, 'z', 64));

// contact shadow
const shTex = tex(cnv(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
const shadow = mesh(new THREE.PlaneGeometry(1.6, .9), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }), 0, -1.31, 0); shadow.rotation.x = -Math.PI / 2; dev.add(shadow);

/* ---------- explode layout + labels ---------- */
// [key, name, spec, offset, anchor(local), side]
const PARTS = [ // key, name, spec, explode offset along its own assembly axis, anchor (part-local)
  ['port', 'USB-C module', '10 Gb/s, 27 W', [0, -.55, 0], [0, -1.3, 0]],
  ['back', 'Rear shell', 'Bead-blasted aluminium', [0, 0, -1.0], [-.31, -.6, -.15]],
  ['thermal', 'Heat spreader', 'Copper vapour plate', [0, 0, -.72], [-.22, -.75, -.135]],
  ['battery', 'Battery', '1,300 mAh, 166 min', [0, 0, -.46], [-.23, -.95, -.07]],
  ['board', 'Logic board', 'Dual ISP, 10-bit encode', [0, 0, -.2], [.24, -.45, .07]],
  ['front', 'Front shell', 'Anodised, 0.8 mm wall', [0, 0, .25], [.31, -.95, .15]],
  ['buttons', 'Controls', 'Record + mode keys', [0, 0, .5], [.07, -.6, .2]],
  ['display', 'OLED panel', '2-inch, 700 nits', [0, 0, .72], [.25, .2, .19]],
  ['cover', 'Cover glass', 'Scratch-resistant', [0, 0, .95], [-.27, .4, .197]],
  ['yawS', 'Pan motor', 'Brushless, 360°', [0, .32, 0], [-.2, .68, 0]],
  ['yawC', 'Pan rotor cap', 'Steel, 6 screws', [0, .58, 0], [-.15, .78, 0]],
  ['arm', 'Gimbal arm', 'Machined aluminium', [.22, .82, 0], [.51, 1.05, 0]],
  ['tiltS', 'Tilt motor', '0.005° steps', [.62, .98, 0], [.35, 1.52, 0]],
  ['tiltC', 'Tilt rotor cap', 'Steel, 6 screws', [.92, .98, 0], [.42, 1.36, .11]],
  ['head', 'Camera head', 'Magnesium, sealed', [0, 1.12, 0], [-.25, .14, 0]],
  ['sensor', 'Image sensor', '1-inch stacked CMOS', [0, 0, -.5], [-.15, .1, .08]],
  ['optics', 'Optics', '7 coated elements', [0, 0, .5], [.1, .08, .3]],
  ['barrel', 'Lens barrel', '20 mm f/2.0', [0, 0, .85], [.17, -.08, .29]],
  ['glass', 'Front element', 'Sapphire, AR-coated', [0, 0, 1.15], [.1, -.05, .337]],
];
const BODY = [front, back, arm].map(g => g.children[0].material).concat(headInner.children[0].material);
const EXS = .62, HEADY = 1.36;
function setExplode(ex) {
  PARTS.forEach(p => P[p[0]].position.set(p[3][0] * ex * EXS, p[3][1] * ex * EXS + (p[0] === 'head' ? HEADY : 0), p[3][2] * ex * EXS));
  optics.children.forEach((c, i) => c.position.z = [.26, .28, .31][i] + i * .2 * ex);
}
// centre of the exploded layout (device space), so it stays framed
setExplode(1); dev.updateMatrixWorld(true); const CENV = new THREE.Box3().setFromObject(dev).getCenter(new THREE.Vector3()), CEN = CENV.y - .05; setExplode(0);
const labWrap = $('#labels'), svg = $('#leaders'), NS = 'http://www.w3.org/2000/svg';
const LAB = PARTS.map(p => { const el = document.createElement('div'); el.className = 'lab'; el.innerHTML = `<b>${p[1]}</b><span>${p[2]}</span>`; labWrap.appendChild(el);
  const ln = document.createElementNS(NS, 'polyline'), dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', 2.5); svg.append(ln, dot);
  return { el, ln, dot, a: new THREE.Vector3(...p[4]), k: p[0], px: 0, py: 0, ly: 0, side: '' }; });
$('#exlist').innerHTML = PARTS.map(p => `<li><b>${p[1]}</b>${p[2]}</li>`).join('');

/* ---------- scroll keyframes ---------- */
const E = { io: t => t * t * (3 - 2 * t), out: t => 1 - Math.pow(1 - t, 3), back: t => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };
const KEYS = ['x', 'y', 's', 'rx', 'ry', 'rz', 'ex', 'op', 'fy', 'wob', 'pan', 'cz', 'cy', 'roll'];
let K = [], sec = {}, vh = innerHeight, mob = false;
function build() {
  vh = innerHeight; mob = innerWidth < 800;
  const top = id => { const e = document.getElementById(id); return { t: e.getBoundingClientRect().top + scrollY, h: e.offsetHeight }; };
  ['hero', 'inside', 'moves', 'numbers', 'specs', 'buy'].forEach(id => sec[id] = top(id));
  const v = (d, m) => mob ? m : d, { hero: H, inside: I, moves: M2, numbers: N, specs: S, buy: B } = sec;
  const max = document.documentElement.scrollHeight - vh;
  const hH0 = Math.tan(Math.PI / 12) * 8, unit0 = Math.min(hH0 * innerWidth / vh * .62, hH0 * .5), pxw = vh / (2 * hH0);
  const fit = (top, bot, cap) => { const s = Math.min(cap, Math.max(80, bot - top) * .84 / (2.95 * unit0 * pxw)); return { y: 1 - (top + bot) / vh - .21 * s * unit0 * pxw / vh * 2 * .5, s }; };
  const vpTop = (el, scrollAt) => el.getBoundingClientRect().top + scrollY - scrollAt;
  const stickyTop = el => el.getBoundingClientRect().top - el.closest('.sticky').getBoundingClientRect().top;
  const ctaFit = fit(60, vpTop($('.cta-in h2'), max) - 24, v(.5, .62));
  const specFit = mob ? fit(60, stickyTop($('.specs-in')) - 12, .66) : { y: -.02, s: .95 };
  const PI2 = Math.PI / 2;
  K = []; let cur = { x: v(.4, 0), y: v(-.06, -.4), s: v(.98, .86), rx: .06, ry: -.65, rz: 0, ex: 0, op: 1, fy: .05, wob: 0, pan: 0, cz: 1, cy: 0, roll: 0 };
  const k = (y, o = {}, e = 'io') => { cur = { ...cur, ...o }; const l = K[K.length - 1]; K.push({ y: l ? Math.max(y, l.y + 1) : y, st: cur, e }); };
  k(0);
  k(H.t + H.h - vh, { x: 0, y: v(-.2, -.14), s: v(.8, .86), ry: .35, rx: .1, cz: .96, cy: .25 });
  k(I.t, { y: v(-.32, -.14), s: v(.7, .82), rx: .16, ry: -.5, cz: .96, cy: .2 });
  // partial (~60%) explode on a slanted three-quarter view; every part stays on its assembly axis
  k(I.t + vh * .95, { ex: 1, rz: v(-.32, -.18), s: v(.72, .5), y: v(-.07, .3), x: v(-.1, 0), ry: v(-.95, -.9), rx: v(.3, .28), cz: .95, cy: .15 });
  k(I.t + vh * 1.5, { ry: v(-.7, -.7), rz: v(-.26, -.14), cz: .91 });
  k(I.t + vh * 2.1, { ex: 0, rz: 0, s: v(.66, .72), y: v(.22, .2), x: 0, ry: -.45, rx: .1, cz: 1.03, cy: -.3 }, 'back');
  k(I.t + I.h - vh, { ry: -.15, cz: 1, cy: -.2 });
  const st = [ // highlights: lens, gimbal (pan / tilt / roll), screen
    { x: v(.24, 0), y: v(0, .5), s: v(2.5, 1.8), fy: 1.36, rx: .05, ry: -.42, wob: 0, pan: 0, cz: .92, cy: .1, roll: 0 },
    { x: v(.24, 0), y: v(-.2, .3), s: v(1.4, .95), fy: .95, rx: .14, ry: -.75, wob: 1, pan: 1, cz: 1, cy: .3, roll: .02 },
    { x: v(.24, 0), y: v(-.08, .34), s: v(1.05, .9), fy: .15, rx: 0, ry: .05, wob: 0, pan: 0, cz: 1, cy: 0, roll: 0 },
  ];
  st.forEach((o, i) => { k(M2.t + i * vh, o); k(M2.t + i * vh + .5 * vh, { ry: o.ry + .12, cz: o.cz - .03 }); });
  k(M2.t + M2.h - vh, {});
  // numbers stand alone: the camera pulls back into the dark and fades, then returns for the specs
  k(N.t - vh * .15, { op: 0, cz: 1.5, ry: .6, y: v(-.02, .3) });
  k(N.t + N.h - vh * .7, { op: 0, x: v(-.42, 0), y: specFit.y, s: specFit.s, fy: .05, rx: .1, ry: -1.6, cz: 1.15, cy: 0, roll: 0 });
  k(S.t, { op: 1, ry: -.5, cz: 1, y: specFit.y, s: specFit.s }, 'out');
  k(S.t + S.h - vh, { ry: .45 });
  k(max - vh * .15, { x: 0, y: ctaFit.y, s: ctaFit.s, rx: .08, ry: -.5 });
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
const heroCopy = $('.hero-copy'), nums = $$('[data-n]'), panels = $$('.panel'), dots = $$('.dots i'), headA = $('.ex-head.a'), promise = $('.promise'), exList = $('#exlist'), ringEl = $('.ring'), spot = $('#spot');
let step = -1, snapped = false, pop = 0;
function ui(y, st) {
  const hp = clamp((y - sec.hero.t) / (sec.hero.h - vh));
  heroCopy.style.opacity = 1 - hp * 1.6; heroCopy.style.transform = `translate(${-hp * (mob ? 0 : 120)}px,${-hp * 60}px)`;
  const np = RM ? 1 : E.out(clamp((y - sec.numbers.t + vh * .5) / (vh * .85))); nums.forEach(b => b.textContent = fmt(Math.round(+b.dataset.n * np)));
  const f = (y - sec.inside.t) / vh;
  headA.style.opacity = clamp(f < .5 ? 1 - Math.abs(f - .05) * 2.2 : 0); headA.style.transform = `translateY(${-clamp(f / .5) * 40}px)`;
  const done = f > 1.95 && f < 3.2; promise.classList.toggle('on', done);
  if (done && !snapped) { snapped = true; if (!RM) { ringEl.classList.remove('go'); void ringEl.offsetWidth; ringEl.classList.add('go'); pop = 1; } }
  if (f < 1.7) snapped = false;
  const s = clamp(Math.round((y - sec.moves.t) / vh), 0, 2);
  if (s !== step) { step = s; panels.forEach((p, i) => p.classList.toggle('on', i === s)); dots.forEach((d, i) => d.classList.toggle('on', i === s)); }
  exList.classList.toggle('on', st.ex > .85);
}

/* ---------- loop ---------- */
let sy = scrollY, lastSec = -1, sv = 0;
const t0 = performance.now(), intro = { v: RM ? 1 : 0 }, tilt = { x: 0, y: 0, tx: 0, ty: 0 }, sweep = { v: RM ? 0 : 1 }, v3 = new THREE.Vector3();
if (!RM) addEventListener('pointermove', e => { tilt.tx = (e.clientX / innerWidth - .5) * .3; tilt.ty = (e.clientY / innerHeight - .5) * .18; });
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); build(); }
function layoutLabels(on, st) {
  if (on <= 0) { if (labWrap.style.opacity !== '0') labWrap.style.opacity = 0; return; }
  labWrap.style.opacity = on;
  const W = innerWidth, Hh = innerHeight, cx = W / 2 + st.x * W / 2, off = Math.min(W * .27, 400);
  LAB.forEach(L => { v3.copy(L.a); P[L.k].localToWorld(v3); v3.project(cam); L.px = (v3.x + 1) / 2 * W; L.py = (1 - v3.y) / 2 * Hh;
    const s = L.px < cx ? 'l' : 'r'; if (s !== L.side) { L.side = s; L.el.className = 'lab ' + s; } });
  ['l', 'r'].forEach(side => { const g = LAB.filter(L => L.side === side).sort((a, b) => a.py - b.py);
    g.forEach((L, i) => L.ly = i ? Math.max(L.py, g[i - 1].ly + 44) : Math.max(L.py, 76));
    const over = g.length ? g[g.length - 1].ly - (Hh - 40) : 0; if (over > 0) g.forEach(L => L.ly -= over);
    g.forEach(L => { const lx = cx + (side === 'r' ? off : -off), ex = lx + (side === 'r' ? -28 : 28);
      L.el.style.transform = `translate(${side === 'r' ? lx + 10 : lx - 220}px,${L.ly}px)`; L.el.style.opacity = on;
      L.ln.setAttribute('points', `${L.px},${L.py} ${ex},${L.ly} ${lx},${L.ly}`); L.dot.setAttribute('cx', L.px); L.dot.setAttribute('cy', L.py); }); });
}
let lastOp = -1, spx = 0, spy = 0;
function frame() {
  const t = (performance.now() - t0) / 1000, dr = gsap.ticker.deltaRatio(60);
  const prev = sy; sy = RM ? scrollY : sy + (scrollY - sy) * (1 - Math.pow(1 - .16, dr));
  if (Math.abs(scrollY - sy) < .1) sy = scrollY;
  sv += (clamp(sy - prev, -60, 60) - sv) * .08; if (RM) sv = 0;
  const st = sample(sy); ui(sy, st);
  if (Math.abs(st.op - lastOp) > .002) { canvas.style.opacity = st.op; lastOp = st.op; }
  // spotlight follows the camera (transform only, no repaint)
  const tx = st.x * innerWidth / 2, ty = -st.y * innerHeight * .4;
  if (Math.abs(tx - spx) + Math.abs(ty - spy) > .5) { spx += (tx - spx) * .2; spy += (ty - spy) * .2; spot.style.transform = `translate3d(${spx}px,${spy}px,0)`; }
  if (st.op < .005) return;
  if (!RM && Math.floor(t) !== lastSec) { lastSec = Math.floor(t); drawScreen(lastSec); }
  cam.position.set(0, st.cy, 8 * st.cz); cam.lookAt(0, st.cy * .5, 0); cam.rotateZ(st.roll);
  const hH = Math.tan(THREE.MathUtils.degToRad(15)) * 8, hW = hH * cam.aspect, unit = Math.min(hW * .62, hH * .5);
  tilt.x += (tilt.tx - tilt.x) * .05; tilt.y += (tilt.ty - tilt.y) * .05; pop *= .9;
  const fl = RM ? 0 : Math.sin(t * 1.1) * .025, iv = intro.v;
  rig.position.set(st.x * hW, st.y * hH + fl - (1 - iv) * .6, 0);
  rig.scale.setScalar(st.s * unit * (.8 + .2 * iv) * (1 + pop * .035));
  rig.rotation.set(st.rx + tilt.y + sv * .002, st.ry + tilt.x - (1 - iv) * 1.2 + sv * .006, 0);
  // explode (horizontal on desktop via rz)
  const ex = st.ex; inner.rotation.z = st.rz; dev.position.set(-CENV.x * ex, -st.fy - CEN * ex, 0);
  setExplode(ex);
  shadow.material.opacity = (1 - ex) * (1 - Math.abs(st.rz));
  // gimbal demo: body shakes, head stays level while the gimbal pans and tilts
  const w = RM ? 0 : st.wob, pn = RM ? 0 : st.pan, sh = (Math.sin(t * 3.1) * .7 + Math.sin(t * 7.3) * .3) * .2 * w, nod = Math.sin(t * 2.3) * .14 * w;
  dev.rotation.set(nod, 0, sh); gim.rotation.y = Math.sin(t * .9) * .75 * pn;
  if (ex <= 0) headInner.rotation.set(-nod + Math.sin(t * 1.3) * .32 * pn, 0, -sh);
  key.position.set(3 - sweep.v * 9, 5, 5); key.intensity = (1.6 + lit.v * 1.2) * (1 - sweep.v * .6);
  rim.intensity = 2.2 + lit.v * 2.5; R.toneMappingExposure = 1 + lit.v * .1;
  R.render(scene, cam);
  rig.updateMatrixWorld(true);
  layoutLabels(clamp((ex - .6) / .3) * (mob ? 0 : 1), st);
}

/* ---------- theme: dark site = white camera, light site = dark camera ---------- */
const lit = { v: 1 }, BTN = $('.theme-tg');
const LOOK = { dark: { body: 0xebebe8, metal: .08, rough: .4, motor: 0xd6d6d9, cap: 0xf4f4f2 }, light: { body: 0x1c1c1e, metal: .55, rough: .5, motor: 0x2a2a2d, cap: 0x0e0e10 } };
function setTheme(th, instant) {
  document.body.dataset.theme = th; BTN.setAttribute('aria-label', `Switch to ${th === 'dark' ? 'light' : 'dark'} theme`);
  try { localStorage.setItem('kesi-theme', th); } catch (e) {}
  const L = LOOK[th], d = instant || RM ? 0 : .9, tw = (c, hex) => { const k = new THREE.Color(hex); gsap.to(c, { r: k.r, g: k.g, b: k.b, duration: d, ease: 'power2.inOut' }); };
  [...new Set(BODY)].forEach(m => { tw(m.color, L.body); gsap.to(m, { metalness: L.metal, roughness: L.rough, duration: d }); });
  tw(M.motor.color, L.motor); tw(M.cap.color, L.cap); gsap.to(lit, { v: th === 'dark' ? 1 : 0, duration: d });
}
let saved = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; try { saved = localStorage.getItem('kesi-theme') || saved; } catch (e) {}
setTheme(saved, true);
BTN.addEventListener('click', () => setTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark'));

/* ---------- theme + reveals (GSAP / ScrollTrigger) ---------- */
if (!RM) {
  gsap.from('.hero-copy .eyebrow, .hero-copy .lede, .hero-copy .sub, .hero-copy .ctas', { y: 30, opacity: 0, duration: 1.2, stagger: .15, ease: 'power3.out', delay: .9 });
  gsap.from('.mask span', { yPercent: 105, duration: 1.4, ease: 'power4.out', delay: .5 });
  gsap.to(sweep, { v: 0, duration: 2.8, ease: 'power2.inOut', delay: .2 });
  $$('#numbers h2, .specs-in h2, .cta-in h2').forEach(h => gsap.from(h, { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 90%', toggleActions: 'play none none reverse' } }));
  gsap.to(intro, { v: 1, duration: 2.2, ease: 'power3.out', delay: .1 });
  gsap.from('.spec > div', { y: 36, opacity: 0, stagger: .12, ease: 'none', scrollTrigger: { trigger: '#specs', start: 'top 75%', end: 'top 5%', scrub: 1 } });
  gsap.from('.stats > div', { y: 60, opacity: 0, stagger: .15, ease: 'none', scrollTrigger: { trigger: '#numbers', start: 'top 85%', end: 'top 25%', scrub: 1 } });
  gsap.to('.promise h2', { letterSpacing: '-0.02em', ease: 'none', scrollTrigger: { trigger: '#inside', start: '60% bottom', end: 'bottom bottom', scrub: 1 } });
}
/* ---------- section stepping: one gesture = one section, eased glide ---------- */
let stops = [], si = 0, busy = false, ours = false, lockUntil = 0, idleT, ty0 = null;
const now = () => performance.now();
function buildStops() {
  const { inside: I, moves: M2, numbers: N, specs: S } = sec, max = document.documentElement.scrollHeight - vh;
  stops = [0, I.t + vh * .05, I.t + vh * 1.2, I.t + vh * 2.3, M2.t + vh * .1, M2.t + vh * 1.1, M2.t + vh * 2.1, N.t + vh * .4, S.t + vh * .35, max].map(y => Math.round(Math.min(y, max)));
}
const nearest = y => stops.reduce((b, s, i) => Math.abs(s - y) < Math.abs(stops[b] - y) ? i : b, 0);
const ANCHOR = { top: 0, inside: 1, moves: 4, specs: 8, buy: 9 };
function goTo(i, instant) {
  si = clamp(i, 0, stops.length - 1); busy = true; ours = true;
  const o = { y: scrollY }, d = instant || RM ? 0 : clamp(Math.abs(stops[si] - scrollY) / vh * .55, .9, 1.6);
  gsap.to(o, { y: stops[si], duration: d, ease: 'power2.inOut', overwrite: true, onUpdate: () => scrollTo(0, o.y),
    onComplete: () => { busy = false; lockUntil = now() + 380; setTimeout(() => ours = false, 60); } });
}
const stepBy = dir => { if (busy || now() < lockUntil) { lockUntil = Math.max(lockUntil, now() + 140); return; } goTo(si + dir); };
addEventListener('wheel', e => { if (e.ctrlKey) return; e.preventDefault(); if (Math.abs(e.deltaY) < 3) return; stepBy(e.deltaY > 0 ? 1 : -1); }, { passive: false });
addEventListener('touchstart', e => { ty0 = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => { if (ty0 !== null && !e.target.closest('input,textarea')) e.preventDefault(); }, { passive: false });
addEventListener('touchend', e => { if (ty0 === null) return; const dy = ty0 - e.changedTouches[0].clientY; ty0 = null; if (Math.abs(dy) > 36) { lockUntil = 0; stepBy(dy > 0 ? 1 : -1); } });
addEventListener('keydown', e => { if (e.target.closest('input,textarea')) return;
  const k = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (k) { e.preventDefault(); lockUntil = 0; stepBy(e.shiftKey && e.key === ' ' ? -1 : k); }
  if (e.key === 'Home') { e.preventDefault(); goTo(0); } if (e.key === 'End') { e.preventDefault(); goTo(stops.length - 1); } });
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const id = a.getAttribute('href').slice(1); if (id in ANCHOR) { e.preventDefault(); goTo(ANCHOR[id]); } }));
// scrollbar drag, find-in-page etc.: settle on the nearest section once scrolling stops
addEventListener('scroll', () => { if (ours) return; clearTimeout(idleT); idleT = setTimeout(() => { if (!busy) goTo(nearest(scrollY)); }, 200); }, { passive: true });

function relayout() { resize(); buildStops(); si = nearest(scrollY); if (Math.abs(stops[si] - scrollY) > 2) goTo(si, true); }
resize(); buildStops(); si = nearest(scrollY); addEventListener('resize', relayout); addEventListener('load', () => { build(); ScrollTrigger.refresh(); buildStops(); });
gsap.ticker.add(frame);
