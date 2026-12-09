// The Calloway Residence — procedural villa. Units: metres. +z = street, -z = pool & view.
import * as THREE from 'three';

export function buildHouse(scene, tex) {
  const G = new THREE.Group(); scene.add(G);
  const std = (c, r = .9, m = 0, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x });
  const tiled = (t, rx, ry, x = {}) => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return std(0xffffff, .85, 0, { map: c, ...x }); };

  const M = {
    white: std(0xf4f2ee, .93), ceil: std(0xf7f6f3, .95), soffit: std(0xefece6, .9),
    frame: std(0x222222, .45, .4), black: std(0x1b1b1b, .6), bronze: std(0x7a5a3a, .35, .85),
    brass: std(0xc29a5b, .3, 1), stone: std(0x34312d, .7), marble: std(0xf1efea, .25),
    linen: std(0xe9e4da, 1), sofa: std(0xe4ddd1, 1), rug: std(0xe8e1d4, 1), cushion: std(0xc9b79c, 1),
    leaf: std(0x7f8c63, .95), leafDark: std(0x4f5c3e, .95), trunk: std(0x7d6c5b, .95), soil: std(0x5b4c3e, 1),
    hedge: std(0x5e6b47, 1), earth: std(0xcdbb9b, 1), tile: std(0x9fd8e4, .35),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xe8f1f4, roughness: .04, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x2aa6c4, roughness: .04, metalness: 0, transparent: true, opacity: .78, clearcoat: 1, envMapIntensity: 1.1 }),
    sea: std(0x3f8aa1, .12, .2, { envMapIntensity: 1.3 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.6 }),
    fire: new THREE.MeshStandardMaterial({ color: 0x331a08, emissive: 0xff7a2a, emissiveIntensity: 2.2 }),
    oak: tiled(tex.oak, 1, 1, { roughness: .6 }),
  };
  M.floor = (w, d) => tiled(tex.floor, w / 2.2, d / 2.2, { roughness: .55 });
  M.paving = (w, d) => tiled(tex.lime, w / 2.4, d / 2.4, { roughness: .8 });

  const add = (m) => { m.castShadow = m.receiveShadow = true; G.add(m); return m; };
  const B = (mat, x0, x1, y0, y1, z0, z1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return add(m);
  };
  // walls with openings: holes = [[a,b,lo,hi]] along the wall's long axis
  const wallX = (x0, x1, z0, z1, y0, y1, holes = [], m = M.white) => {
    let x = x0;
    for (const [a, b, lo, hi] of holes) { if (a > x) B(m, x, a, y0, y1, z0, z1); if (lo > y0) B(m, a, b, y0, lo, z0, z1); if (hi < y1) B(m, a, b, hi, y1, z0, z1); x = b; }
    if (x < x1) B(m, x, x1, y0, y1, z0, z1);
  };
  const wallZ = (z0, z1, x0, x1, y0, y1, holes = [], m = M.white) => {
    let z = z0;
    for (const [a, b, lo, hi] of holes) { if (a > z) B(m, x0, x1, y0, y1, z, a); if (lo > y0) B(m, x0, x1, y0, lo, a, b); if (hi < y1) B(m, x0, x1, hi, y1, a, b); z = b; }
    if (z < z1) B(m, x0, x1, y0, y1, z, z1);
  };
  const pane = (w, h, x, y, z, ry = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.glass); p.position.set(x, y, z); p.rotation.y = ry; p.renderOrder = 2; G.add(p); return p; };
  const glazeX = (x0, x1, z, y0, y1, n, skip = []) => {
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) if (!skip.includes(i)) pane(w, y1 - y0, x0 + w * (i + .5), (y0 + y1) / 2, z);
    B(M.frame, x0, x1, y0, y0 + .05, z - .05, z + .05); B(M.frame, x0, x1, y1 - .05, y1, z - .05, z + .05);
    for (let i = 0; i <= n; i++) { const x = x0 + w * i; B(M.frame, x - .03, x + .03, y0, y1, z - .05, z + .05); }
  };
  const glazeZ = (z0, z1, x, y0, y1, n) => {
    const w = (z1 - z0) / n;
    for (let i = 0; i < n; i++) pane(w, y1 - y0, x, (y0 + y1) / 2, z0 + w * (i + .5), Math.PI / 2);
    for (let i = 0; i <= n; i++) { const z = z0 + w * i; B(M.frame, x - .05, x + .05, y0, y1, z - .03, z + .03); }
  };
  const cyl = (mat, r0, r1, h, x, y, z, seg = 24) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.position.set(x, y + h / 2, z); return add(m); };
  const blob = (mat, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return add(m); };

  /* ---------------- site ---------------- */
  const grassTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#8a9868'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = `rgba(${90 + v * 60},${110 + v * 50},${60 + v * 30},.35)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  grassTex.repeat.set(.45, .45);
  const lawnShape = new THREE.Shape([[-70, -65], [70, -65], [70, 26], [-70, 26]].map(([x, y]) => new THREE.Vector2(x, y)));
  lawnShape.holes.push(new THREE.Path([[-8.5, 9.5], [-8.5, 17.5], [6.5, 17.5], [6.5, 9.5]].map(([x, y]) => new THREE.Vector2(x, y))));
  const lawn = new THREE.Mesh(new THREE.ShapeGeometry(lawnShape), std(0xffffff, 1, 0, { map: grassTex }));
  lawn.rotation.x = -Math.PI / 2; lawn.position.y = -.02; lawn.receiveShadow = true; G.add(lawn);
  B(M.earth, -70, -8.5, -30, -.03, -26, 65); B(M.earth, 6.5, 70, -30, -.03, -26, 65); B(M.earth, -8.5, 6.5, -30, -.03, -26, -17.5); B(M.earth, -8.5, 6.5, -30, -.03, -9.5, 65);                         // plateau / cliff edge
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), M.sea);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -14, -2900); G.add(sea);

  // drive, forecourt, terraces
  B(M.paving(5, 22), -2.5, 2.5, -.02, .03, 6, 28);
  B(M.paving(12, 3), -6, 6, -.02, .03, 6, 9);
  const deck = [[-13, 13, -23, -17.5], [-13, 13, -9.5, -6], [-13, -8.5, -17.5, -9.5], [6.5, 13, -17.5, -9.5]];
  deck.forEach(([a, b, c, d]) => B(M.paving(b - a, d - c), a, b, -.02, .03, c, d));
  // pool
  B(M.tile, -8.5, 6.5, -1.6, -1.5, -17.5, -9.5);
  [[-8.5, 6.5, -17.5, -17.35], [-8.5, 6.5, -9.65, -9.5], [-8.5, -8.35, -17.5, -9.5], [6.35, 6.5, -17.5, -9.5]].forEach(([a, b, c, d]) => B(M.tile, a, b, -1.6, -.02, c, d));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(15, 8), M.water);
  water.rotation.x = -Math.PI / 2; water.position.set(-1, -.12, -13.5); G.add(water);
  // low garden walls + hedges
  B(M.white, -13, -3, 0, .9, 8.6, 8.9); B(M.white, 3, 13, 0, .9, 8.6, 8.9);
  B(M.white, -13, 13, 0, .45, -23.4, -23.1); B(M.glass, -13, 13, .45, 1.2, -23.3, -23.2).castShadow = false;
  B(M.hedge, -14, -13.2, 0, 1.4, -24, 8.9); B(M.hedge, 13.2, 14, 0, 1.4, -24, 8.9);

  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const leafMats = [std(0x7c8a62, .95), std(0x8d9873, .95), std(0x6c7a55, .95)];
  const tuft = new THREE.IcosahedronGeometry(1, 2);
  const olive = (x, z, s = 1) => {
    [[.25, .1], [-.2, -.15]].forEach(([lx, lz]) => { const t = cyl(M.trunk, .06 * s, .13 * s, 1.9 * s, x, 0, z, 8); t.rotation.set(lz * .8, 0, -lx * .8); t.position.x += lx * .5 * s; t.position.z += lz * .5 * s; });
    for (let i = 0; i < 16; i++) {
      const a = rnd() * 6.28, r = rnd() * 1.3 * s, m = new THREE.Mesh(tuft, leafMats[i % 3]);
      const k = (.45 + rnd() * .45) * s; m.scale.set(k * 1.2, k * .75, k * 1.2);
      m.position.set(x + Math.cos(a) * r, (2.0 + rnd() * 1.2) * s, z + Math.sin(a) * r); add(m);
    }
  };
  const cypress = (x, z, h = 6) => {
    for (let i = 0; i < 4; i++) { const k = 1 - i * .2; blob(M.leafDark, .62 * k, h * .3 * k, .62 * k, x + (rnd() - .5) * .1, h * (.28 + i * .2), z); }
  };
  olive(-6, 14); olive(6.5, 15, 1.1); olive(-9, 22, .9); olive(8, 24); olive(-11, -20); olive(11, -20, 1.2); olive(12, 3, .9);
  [-12, -12, -12].forEach((x, i) => cypress(x, 2 - i * 4.5, 6 + i * .6)); [12.5, 12.5].forEach((x, i) => cypress(x, -2 - i * 4.5, 6.5));
  cypress(-3.6, 10, 5); cypress(3.6, 10, 5);
  // planters by the door
  B(M.white, -2.5, -1.6, 0, .6, 6.2, 7.6); B(M.leafDark, -2.4, -1.7, .6, 1.1, 6.3, 7.5);
  // loungers + parasol
  const lounger = (x, z) => {
    B(M.oak, x - 1, x + .6, .2, .32, z - .35, z + .35); B(M.linen, x - .98, x + .55, .32, .42, z - .33, z + .33);
    const back = B(M.linen, -.3, .3, -.05, .05, -.33, .33); back.position.set(x + .75, .62, z); back.rotation.z = 1.0;
  };
  lounger(8.5, -12); lounger(8.5, -14); lounger(8.5, -16);
  cyl(M.black, .03, .03, 2.6, 10.5, 0, -14, 8); cyl(M.linen, 1.6, .05, .5, 10.5, 2.2, -14, 24);

  /* ---------------- ground floor (y 0–3.4), footprint x[-10,10] z[-6,6] ---------------- */
  B(M.white, -10, 10, -.35, 0, -6, 6);
  B(M.floor(19.5, 11.5), -9.75, 9.75, 0, .03, -5.75, 5.75);
  // front wall: pivot door + slot window to living
  wallX(-10, 10, 5.75, 6, 0, 3.4, [[-8.5, -3, 2.3, 3.0], [-1.2, 1.2, 0, 3.05], [5, 8.5, 2.3, 3.0]]);
  glazeX(-8.5, -3, 5.87, 2.3, 3.0, 3); glazeX(5, 8.5, 5.87, 2.3, 3.0, 2);
  // bronze pivot door, open ~80°
  const door = new THREE.Group(); door.position.set(-.75, 0, 5.87); door.rotation.y = -1.38; G.add(door);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.02, .09), M.bronze); leaf.position.set(.7, 1.53, 0); leaf.castShadow = true; door.add(leaf);
  const pull = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.4, .06), M.brass); pull.position.set(1.2, 1.3, .08); door.add(pull);
  // back: full-height glazing onto the pool
  glazeX(-9.75, 9.75, -5.87, .03, 3.4, 8);
  // sides
  wallZ(-6, 6, -10, -9.75, 0, 3.4); wallZ(-6, 6, 9.75, 10, 0, 3.4, [[-4.5, -1, .03, 3.1]]);
  glazeZ(-4.5, -1, 9.87, .03, 3.1, 2);
  // roof over single-storey wing + strips + entry canopy
  B(M.white, -10.8, -4, 3.4, 3.72, -6.8, 6.8);
  B(M.white, -4, 10.6, 3.4, 3.6, 5, 6.8); B(M.white, -4, 10.6, 3.4, 3.6, -6.8, -5);
  B(M.white, -3, 3, 3.4, 3.62, 6.8, 9.2);
  B(M.glass, -10.7, -4.1, 3.72, 4.7, -6.75, -6.7).castShadow = false; // roof terrace balustrade
  // downlights
  [[-7, -2], [-7, 2], [-4, -2], [-4, 2], [0.5, 4], [0.5, 0], [0.5, -4]].forEach(([x, z]) => cyl(M.glow, .09, .09, .01, x, 3.38, z, 16));

  // living
  B(M.stone, -9.75, -9.55, 0, 3.4, -2.6, 2.6);
  B(M.black, -9.56, -9.5, .35, 1.05, -1.2, 1.2); B(M.fire, -9.5, -9.48, .45, .75, -.9, .9);
  B(M.stone, -9.55, -8.9, 0, .35, -2.6, 2.6);
  B(M.rug, -8.2, -2.6, .03, .045, -3.4, 3);
  // L-sofa
  B(M.sofa, -4.4, -3.4, .03, .45, -2.6, 2.2); B(M.sofa, -3.45, -3.1, .03, .85, -3, 2.2);
  B(M.sofa, -7.6, -3.1, .03, .45, -3.3, -2.3); B(M.sofa, -7.6, -3.1, .03, .85, -3.6, -3.3);
  [[-4.2, .4, -1.6], [-4.2, .4, .6], [-6.6, .4, -3.0]].forEach(([x, y, z]) => blob(M.cushion, .28, .22, .28, x + .3, y + .25, z));
  cyl(M.marble, .75, .75, .36, -6.1, .03, -.2, 48);
  cyl(M.stone, .22, .3, .24, -6.3, .39, -.4, 20);
  // lounge chairs facing fire
  [[-7.6, 2.3], [-5.6, 2.6]].forEach(([x, z]) => { B(M.oak, x - .45, x + .45, .03, .38, z - .45, z + .45); B(M.linen, x - .42, x + .42, .38, .52, z - .42, z + .42); B(M.linen, x - .45, x + .45, .38, .95, z + .35, z + .5); });
  // floor lamp + plant + art
  cyl(M.black, .015, .015, 1.6, -3.0, .03, 3.3, 8); cyl(M.linen, .22, .28, .35, -3.0, 1.55, 3.3, 24);
  cyl(M.white, .35, .28, .55, -8.8, .03, -4.8, 20); cyl(M.trunk, .04, .05, 1.4, -8.8, .5, -4.8, 8); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(tuft, leafMats[i % 3]); const k = .22 + rnd() * .2; m.scale.set(k, k * 1.3, k); m.position.set(-8.8 + (rnd() - .5) * .9, 1.6 + rnd() * 1.1, -4.8 + (rnd() - .5) * .9); add(m); }
  const art = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#ece5d8'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c8ad8a'; g.beginPath(); g.arc(170, 140, 90, 0, 7); g.fill();
    g.fillStyle = '#3c3a36'; g.fillRect(300, 40, 26, 180); g.fillStyle = '#d7cbb8'; g.fillRect(340, 90, 120, 120);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const canvasM = std(0xffffff, 1, 0, { map: art });
  B(M.oak, -7.6, -3.4, 1.05, 3.05, 5.6, 5.7); const pic = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.9), canvasM); pic.position.set(-5.5, 2.05, 5.59); pic.rotation.y = Math.PI; G.add(pic);
  // hall plinth + sculpture
  B(M.white, -1.1, -.5, .03, 1.0, -.8, -.2); blob(M.stone, .22, .32, .22, -.8, 1.3, -.5);

  // stair: oak treads x[1.9,3.0], z 4.5 → -1.5, rising to 3.6
  for (let i = 0; i < 12; i++) { const z = 4.5 - i * .5; B(M.oak, 1.9, 3.0, (i + 1) * .3 - .07, (i + 1) * .3, z - .5, z); }
  B(M.oak, 3.0, 3.25, 0, 3.4, -1.5, 5.75);                       // oak-clad stair wall
  for (let i = 1; i < 10; i++) { const z = 3.5 - i * .5, y = (i + 1) * .3 + 1; pane(.5, 1.0, 1.88, y, z - .25, Math.PI / 2); }

  // kitchen
  B(M.oak, 9.15, 9.75, 0, 3.0, -5.5, -4.6); B(M.oak, 9.15, 9.75, 0, 3.0, -.8, 4.5);
  B(M.oak, 8.75, 9.75, 0, .9, -4.6, -.8); B(M.marble, 8.7, 9.75, .9, .95, -4.6, -.8); B(M.marble, 9.6, 9.75, .95, 2.4, -4.6, -.8);
  B(M.marble, 5.1, 6.5, 0, .96, -3.4, 1.6);
  for (let i = 0; i < 4; i++) { const z = -2.8 + i * 1.3; cyl(M.oak, .2, .2, .05, 4.55, .72, z, 20); cyl(M.black, .02, .02, .72, 4.55, 0, z, 6); }
  for (let i = 0; i < 3; i++) { const z = -2.4 + i * 1.5; cyl(M.black, .006, .006, 1.2, 5.8, 2.2, z, 4); cyl(M.black, .06, .22, .3, 5.8, 1.9, z, 20); cyl(M.glow, .2, .2, .01, 5.8, 1.89, z, 20); }
  // dining
  B(M.oak, 4.4, 7.8, .72, .78, 3.2, 4.4); B(M.black, 4.6, 4.7, 0, .72, 3.6, 4.0); B(M.black, 7.5, 7.6, 0, .72, 3.6, 4.0);
  [4.9, 6.1, 7.3].forEach(x => [2.75, 4.85].forEach(z => { B(M.linen, x - .23, x + .23, .03, .46, z - .23, z + .23); B(M.linen, x - .23, x + .23, .46, .9, z + (z < 4 ? -.25 : .2), z + (z < 4 ? -.2 : .25)); }));
  cyl(M.glow, .4, .4, .02, 6.1, 2.8, 3.8, 32);

  /* ---------------- upper floor (y 3.6–7), footprint x[-4,12] z[-5,5] + balcony ---------------- */
  B(M.white, -4, 1.9, 3.4, 3.6, -5, 5); B(M.white, 3.0, 12, 3.4, 3.6, -5, 5); B(M.white, 1.9, 3.0, 3.4, 3.6, -5, -1.5);
  B(M.floor(8.8, 9.5), 3.0, 11.75, 3.6, 3.63, -4.75, 4.75); B(M.floor(1.1, 3.3), 1.9, 3.0, 3.6, 3.63, -4.75, -1.5);
  B(M.white, 2, 12, 3.38, 3.6, -8.2, -5);                         // balcony slab (shades the living glass)
  B(M.paving(10, 3), 2, 12, 3.6, 3.63, -8.2, -5);
  B(M.glass, 2, 12, 3.63, 4.7, -8.2, -8.15).castShadow = false; B(M.glass, 11.95, 12, 3.63, 4.7, -8.2, -5).castShadow = false;
  // walls
  wallX(-4, 12, 4.75, 5, 3.6, 7, [[5, 11, 4.4, 6.6]]); glazeX(5, 11, 4.87, 4.4, 6.6, 3);
  wallX(-4, 2, -5, -4.75, 3.6, 7, [[-3, 1, 4.6, 6.6]]); glazeX(-3, 1, -4.87, 4.6, 6.6, 2);
  glazeX(2, 12, -4.87, 3.63, 7, 5, [3]);                            // panel 3 slid open → balcony
  wallZ(-5, 5, -4, -3.75, 3.6, 7); wallZ(-5, 5, 11.75, 12, 3.6, 7);
  wallZ(-4.75, 4.75, 1.6, 1.85, 3.6, 7, [[-4.75, -1.5, 3.6, 3.6]]);
  B(M.oak, 3.0, 3.25, 3.6, 7, -1.0, 4.75);
  // vertical oak screen on the street façade
  const slat = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, 3.4, .14), M.oak, 40);
  for (let i = 0; i < 40; i++) slat.setMatrixAt(i, new THREE.Matrix4().makeTranslation(4.4 + i * .19, 5.3, 5.15));
  slat.castShadow = slat.receiveShadow = true; G.add(slat);
  B(M.white, -4.6, 12.6, 7, 7.4, -8.6, 5.6);                       // flat roof with deep overhang
  // suite furniture
  B(M.oak, 5.4, 9.2, 3.63, 4.9, 3.85, 4.1);                          // headboard wall panel
  B(M.oak, 5.9, 8.7, 3.63, 3.95, 1.1, 3.85); B(M.linen, 6.0, 8.6, 3.95, 4.25, 1.2, 3.8);
  B(M.linen, 5.95, 8.65, 4.1, 4.22, 1.0, 2.3);
  [[6.6, 3.45], [8.0, 3.45]].forEach(([x, z]) => blob(M.white, .55, .14, .28, x, 4.35, z));
  [5.2, 9.4].forEach(x => { B(M.oak, x - .3, x + .3, 3.63, 4.1, 3.2, 3.8); cyl(M.linen, .14, .18, .3, x, 4.1, 3.5, 20); cyl(M.glow, .05, .05, .04, x, 4.38, 3.5, 10); });
  B(M.rug, 5.2, 9.4, 3.63, 3.645, -.6, 3.6);
  B(M.linen, 6.2, 8.4, 3.63, 4.08, .2, .7);
  B(M.oak, 11.15, 11.75, 3.63, 6.6, -3.5, 3.5);
  cyl(M.white, .3, .25, .5, 11.2, 3.63, -4.2, 20); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(tuft, leafMats[i % 3]); const k = .18 + rnd() * .16; m.scale.set(k, k * 1.3, k); m.position.set(11.2 + (rnd() - .5) * .6, 4.5 + rnd() * .8, -4.2 + (rnd() - .5) * .6); add(m); }
  [[4.2, 1], [11.0, -1]].forEach(([x, z]) => cyl(M.glow, .09, .09, .01, x, 6.98, z, 16));
  // balcony loungers
  [[5, -6.8], [9, -6.8]].forEach(([x, z]) => { B(M.oak, x - .9, x + .9, 3.63, 3.95, z - .4, z + .4); B(M.linen, x - .85, x + .85, 3.95, 4.05, z - .38, z + .38); });

  // warm interior lights that come up at dusk
  const warm = [[-6, 2.6, 0], [1, 2.6, 0], [6, 2.6, 0], [7, 6.2, 0]].map(([x, y, z]) => { const l = new THREE.PointLight(0xffdcae, 0, 14, 2); l.position.set(x, y, z); G.add(l); return l; });
  const fireLight = new THREE.PointLight(0xff8a3a, 4, 6, 2); fireLight.position.set(-9, .8, 0); G.add(fireLight);
  return { warm, materials: M };
}

/* Camera route. pos/look in metres; cap = caption id shown at that stop; w = scroll weight of the segment that follows. */
export const ROUTE = [
  { p: [24, 15, 30], l: [-7, 0, 3], cap: 'hero', w: 1.5 },
  { p: [8, 3.4, 23], l: [0, 2.4, 6], w: 1.1 },
  { p: [.45, 1.65, 10.5], l: [.3, 1.7, 5], cap: 'entrance', w: 1.0 },
  { p: [.45, 1.65, 3.0], l: [.2, 1.3, -12], cap: 'hall', w: 1.0 },
  { p: [-1.0, 1.6, .4], l: [-9, 1.1, -.3], cap: 'living', w: 1.1 },
  { p: [1.1, 1.7, -3.9], l: [8.5, .9, .6], cap: 'kitchen', w: .8 },
  { p: [1.0, 1.7, 1.4], l: [1.2, 1.6, 8], w: .8 },
  { p: [2.42, 1.75, 5.25], l: [2.25, 3.4, 0], w: .7 },
  { p: [2.45, 3.3, 1.4], l: [2.45, 5.2, -4], w: .7 },
  { p: [2.45, 5.2, -2.4], l: [6, 4.9, -4.6], w: .8 },
  { p: [4.4, 5.2, -3.4], l: [8.2, 4.3, 1.6], cap: 'suite', w: 1.0 },
  { p: [7.3, 5.25, -7.0], l: [-1, -1, -26], cap: 'terrace', w: 1.4 },
  { p: [-16, 14, -38], l: [1, 2.5, -6], cap: 'finale' },
];
