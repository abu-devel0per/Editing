/*
  Interactive 3D lanyard ID card.
  A verlet rope (the strap) hangs from above the screen; the card hangs from its end.
  Drag the card to swing it, tap it to spin it, scroll to give it a nudge.
*/
import * as THREE from 'three';
import cardFaceUrl from '../img/card-face.jpg';   // Vite gives it a content-hashed name, so browsers never keep an old card
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const CARD_W = 1;
const CARD_H = 1.592;
const GAP = 0.34;          // clasp to card top
const STRAP_W = 0.3;
const SEGMENTS = 22;
const GRAVITY = 30;

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function remapUV(geo, w, h) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return geo;
}

function backTexture() {
  const c = document.createElement('canvas'); c.width = 540; c.height = 860;
  const g = c.getContext('2d');
  g.fillStyle = '#111113'; g.fillRect(0, 0, 540, 860);
  g.fillStyle = '#050505'; g.beginPath(); g.roundRect(224, 26, 92, 18, 9); g.fill();
  g.strokeStyle = '#F5F5F7'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.arc(270, 400, 46, Math.PI * 0.15, Math.PI * 1.85); g.stroke();
  g.fillStyle = '#8E8E93'; g.font = '500 15px "JetBrains Mono", monospace'; g.textAlign = 'center';
  g.fillText('E D I T  ·  C R E A T E  ·  A U T O M A T E  ·  B U I L D', 270, 790);
  g.fillStyle = '#F5F5F7'; g.font = '700 30px "Inter Tight Variable", sans-serif';
  g.fillText('abu', 270, 500);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function initLanyard({ hero, stage, slot, onReady, onHover }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return null; }
  if (!renderer.getContext()) return null;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;

  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 200);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-3, 4, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 1.2); rim.position.set(4, 2, -3); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.15));

  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (url, cb) => loader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; cb && cb(t); });

  /* ---------- card */
  const pivot = new THREE.Group(); scene.add(pivot);
  const card = new THREE.Group(); card.position.y = -(GAP + CARD_H / 2); pivot.add(card);
  const shape = roundedRect(CARD_W, CARD_H, 0.065);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 14 });
  bodyGeo.translate(0, 0, -0.007);
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.4, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.15 });
  const body = new THREE.Mesh(bodyGeo, bodyMat); card.add(body);
  const faceGeo = remapUV(new THREE.ShapeGeometry(shape, 14), CARD_W, CARD_H);
  const faceMat = new THREE.MeshPhysicalMaterial({ color: 0xb8b8b8, roughness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.55 });
  const face = new THREE.Mesh(faceGeo, faceMat); face.position.z = 0.0136; card.add(face);
  const backMap = backTexture(); backMap.wrapS = THREE.RepeatWrapping; backMap.repeat.x = -1; backMap.offset.x = 1;
  const back = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({ map: backMap, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.07 }));
  back.rotation.y = Math.PI; back.position.z = -0.0136; card.add(back);

  /* ---------- clasp (dark metal) */
  const metal = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 1, roughness: 0.28 });
  const crimp = new THREE.Mesh(new THREE.BoxGeometry(STRAP_W + 0.03, 0.1, 0.05), metal); crimp.position.y = 0.0; pivot.add(crimp);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 12, 32), metal); ring1.position.y = -0.09; pivot.add(ring1);
  const hook = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.09, 6, 16), metal); hook.position.y = -0.19; pivot.add(hook);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.011, 12, 32), metal); ring2.rotation.y = Math.PI / 2; ring2.position.y = -(GAP + 0.04); pivot.add(ring2);

  const hitTargets = [body, face, back, crimp, hook];

  /* ---------- strap ribbon */
  const ribbonGeo = new THREE.BufferGeometry();
  const verts = new Float32Array((SEGMENTS + 1) * 2 * 3);
  const uvs = new Float32Array((SEGMENTS + 1) * 2 * 2);
  const idx = [];
  for (let i = 0; i < SEGMENTS; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  ribbonGeo.setIndex(idx);
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  const strapMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
  const ribbon = new THREE.Mesh(ribbonGeo, strapMat); scene.add(ribbon);

  let loaded = 0;
  const done = () => { if (++loaded === 2) { onReady && onReady(); } };
  tex(cardFaceUrl, t => { faceMat.map = t; faceMat.emissiveMap = t; faceMat.needsUpdate = true; done(); });
  tex('/img/strap.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; strapMat.map = t; strapMat.needsUpdate = true; done(); });

  /* ---------- physics state */
  const P = [], Q = [];           // positions, previous positions (THREE.Vector3)
  const inv = [];                 // inverse masses
  let segLen = 0.1, cardLen = GAP + CARD_H, anchor = new THREE.Vector3();
  let k = 250, W = 1, H = 1, cardB = new THREE.Vector3(), cardBprev = new THREE.Vector3();
  let yaw = 0, yawV = 0, pointerYaw = 0, t0 = performance.now();
  let dragging = false, grabOff = new THREE.Vector3(), pointerW = new THREE.Vector3(), moved = 0;
  let restX = 0, restTop = 0;

  function toWorld(px, py, out = new THREE.Vector3()) {
    return out.set((px - W / 2) / k, (H / 2 - py) / k, 0);
  }

  function layout(first) {
    const r = stage.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    W = r.width; H = r.height;
    if (!W || !H || !s.height) return;
    k = s.height / CARD_H;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const viewH = H / k;
    camera.position.set(0, 0, (viewH / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    const cx = s.left - r.left + s.width / 2;
    const top = s.top - r.top;
    const rest = toWorld(cx, top);
    restX = rest.x; restTop = rest.y;
    anchor.set(rest.x, H / 2 / k + 0.6, 0);
    const clasp = new THREE.Vector3(rest.x, rest.y + GAP, 0);
    const L = anchor.y - clasp.y;
    segLen = L / SEGMENTS;
    if (first || P.length === 0) {
      P.length = 0; Q.length = 0; inv.length = 0;
      const ang = first ? THREE.MathUtils.degToRad(-28) : 0;      // entrance: start swung out
      for (let i = 0; i <= SEGMENTS; i++) {
        const d = segLen * i;
        const p = new THREE.Vector3(anchor.x + Math.sin(ang) * d, anchor.y - Math.cos(ang) * d, 0);
        P.push(p); Q.push(p.clone()); inv.push(i === 0 ? 0 : (i === SEGMENTS ? 0.35 : 1));
      }
      const c = P[SEGMENTS];
      cardB.set(c.x + Math.sin(ang) * cardLen, c.y - Math.cos(ang) * cardLen, 0); cardBprev.copy(cardB);
    } else {
      // keep the motion, move the whole rig to the new anchor
      const dx = anchor.x - P[0].x, dy = anchor.y - P[0].y;
      for (let i = 0; i <= SEGMENTS; i++) { P[i].x += dx; P[i].y += dy; Q[i].x += dx; Q[i].y += dy; }
      cardB.x += dx; cardB.y += dy; cardBprev.x += dx; cardBprev.y += dy;
    }
  }

  function satisfy(a, b, ia, ib, len) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const w = ia + ib; if (!w) return;
    const diff = (d - len) / d / w;
    a.x += dx * diff * ia; a.y += dy * diff * ia; a.z += dz * diff * ia;
    b.x -= dx * diff * ib; b.y -= dy * diff * ib; b.z -= dz * diff * ib;
  }

  function step(dt) {
    const g = GRAVITY * dt * dt;
    const damp = 0.985;
    for (let i = 1; i <= SEGMENTS; i++) {
      if (dragging && i === SEGMENTS) continue;
      const p = P[i], q = Q[i];
      const vx = (p.x - q.x) * damp, vy = (p.y - q.y) * damp, vz = (p.z - q.z) * 0.9;
      q.copy(p);
      p.x += vx; p.y += vy - g; p.z += vz - p.z * 0.02;
    }
    // card bottom particle (heavy)
    {
      const vx = (cardB.x - cardBprev.x) * 0.99, vy = (cardB.y - cardBprev.y) * 0.99;
      cardBprev.copy(cardB);
      cardB.x += vx; cardB.y += vy - g;
    }
    if (dragging) {
      const c = P[SEGMENTS];
      const target = pointerW.clone().add(grabOff);
      // keep the drag within reach of the strap
      const maxR = segLen * SEGMENTS * 1.18;
      const off = target.clone().sub(anchor);
      if (off.length() > maxR) target.copy(anchor).add(off.setLength(maxR));
      Q[SEGMENTS].copy(c);
      c.lerp(target, 0.45);
    }
    for (let it = 0; it < 14; it++) {
      P[0].copy(anchor);
      for (let i = 0; i < SEGMENTS; i++) {
        const ib = (dragging && i + 1 === SEGMENTS) ? 0 : inv[i + 1];
        // strap only resists stretching
        const a = P[i], b = P[i + 1];
        const d = a.distanceTo(b);
        if (d > segLen) satisfy(a, b, inv[i], ib, segLen);
      }
      satisfy(P[SEGMENTS], cardB, dragging ? 0 : inv[SEGMENTS], 0.35, cardLen);
    }
  }

  const side = new THREE.Vector3(), tan = new THREE.Vector3(), zc = new THREE.Vector3();
  function updateRibbon() {
    let s = 0;
    for (let i = 0; i <= SEGMENTS; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(SEGMENTS, i + 1)];
      tan.subVectors(b, a).normalize();
      side.set(tan.y, -tan.x, 0).normalize();
      // the strap end turns with the card
      const w = Math.pow(i / SEGMENTS, 3);
      const ang = yaw * w;
      zc.set(0, 0, 1);
      side.multiplyScalar(Math.cos(ang)).addScaledVector(zc, Math.sin(ang) * (tan.y < 0 ? 1 : -1));
      const p = P[i];
      const o = i * 6;
      verts[o] = p.x - side.x * STRAP_W / 2; verts[o + 1] = p.y - side.y * STRAP_W / 2; verts[o + 2] = p.z - side.z * STRAP_W / 2;
      verts[o + 3] = p.x + side.x * STRAP_W / 2; verts[o + 4] = p.y + side.y * STRAP_W / 2; verts[o + 5] = p.z + side.z * STRAP_W / 2;
      if (i > 0) s += P[i].distanceTo(P[i - 1]);
      const v = -s / (STRAP_W * 10);
      uvs[i * 4] = 1; uvs[i * 4 + 1] = v; uvs[i * 4 + 2] = 0; uvs[i * 4 + 3] = v;
    }
    ribbonGeo.attributes.position.needsUpdate = true;
    ribbonGeo.attributes.uv.needsUpdate = true;
    ribbonGeo.computeVertexNormals();
    ribbonGeo.computeBoundingSphere();
  }

  function updateCard(time) {
    const c = P[SEGMENTS];
    pivot.position.copy(c);
    const dx = cardB.x - c.x, dy = cardB.y - c.y;
    const roll = Math.atan2(dx, -dy);
    const vx = (c.x - Q[SEGMENTS].x) * 60;
    const idle = Math.sin(time * 0.0007) * 0.22;
    const target = THREE.MathUtils.clamp(-vx * 0.35, -1.1, 1.1) + pointerYaw * 0.35 + idle;
    yawV += (target - yaw) * 0.04;
    yawV *= 0.92;
    yaw += yawV;
    pivot.rotation.set(0, 0, 0);
    pivot.rotateZ(roll);
    pivot.rotateY(yaw);
    pivot.rotateX(THREE.MathUtils.clamp((c.y - Q[SEGMENTS].y) * 4, -0.25, 0.25));
  }

  /* ---------- pointer */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovering = false;
  function pick(e) {
    const r = stage.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(hitTargets, false)[0];
  }
  function worldFromEvent(e) {
    const r = stage.getBoundingClientRect();
    return toWorld(e.clientX - r.left, e.clientY - r.top, pointerW);
  }
  function down(e) {
    if (!visible) return;
    const hit = pick(e);
    if (!hit) return;
    dragging = true; moved = 0;
    worldFromEvent(e);
    grabOff.copy(P[SEGMENTS]).sub(pointerW); grabOff.z = 0;
    if (e.pointerType === 'mouse') e.preventDefault();
    document.documentElement.classList.add('dragging-card');
  }
  function move(e) {
    const r = stage.getBoundingClientRect();
    pointerYaw = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
    if (dragging) { worldFromEvent(e); moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); return; }
    if (e.pointerType === 'mouse') {
      const h = !!pick(e);
      if (h !== hovering) { hovering = h; onHover && onHover(h); }
    }
  }
  function up() {
    if (!dragging) return;
    dragging = false;
    document.documentElement.classList.remove('dragging-card');
    if (moved < 4) yawV += 0.55;   // a tap spins the card
  }
  window.addEventListener('pointerdown', down, { passive: false });
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  /* ---------- loop */
  let visible = true, raf = 0, last = performance.now(), acc = 0;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }, { threshold: 0 });
  io.observe(hero);
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    acc += Math.min(0.05, (now - last) / 1000); last = now;
    const dt = 1 / 120;
    while (acc >= dt) { step(dt); acc -= dt; }
    updateCard(now - t0);
    updateRibbon();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });

  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => layout(false), 120); });
  layout(true);
  raf = requestAnimationFrame(frame);

  return {
    nudge(v) {                      // scroll velocity → a little swing
      const f = THREE.MathUtils.clamp(v, -40, 40) * 0.0009;
      cardBprev.x -= f * 1.4;
      for (let i = SEGMENTS - 6; i <= SEGMENTS; i++) Q[i].x -= f * ((i - SEGMENTS + 6) / 6);
      yawV += f * 0.6;
    },
    relayout: () => layout(false),
  };
}
