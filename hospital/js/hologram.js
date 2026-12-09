/* Hologram heart: a 3D point cloud sampled from the heart photo cut-out,
   rendered additively in red, tilting toward the pointer, repelling under it,
   pulsing on tap and beating at ~72 BPM. Plain Canvas 2D, no dependencies. */
(function () {
  const canvas = document.getElementById('holo');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const bpmEl = document.getElementById('bpm');

  let W = 0, H = 0, DPR = 1, S = 1;
  let N = 0, P, PX, PY, PZ, L, OX, OY;           // points
  const RING = 220, RX = new Float32Array(RING * 2), RY = new Float32Array(RING * 2), RZ = new Float32Array(RING * 2);
  let yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, scrollYaw = 0, auto = 0;
  let px = -9999, py = -9999, inside = false, lastMove = 0;
  let shock = 0, shockX = 0, shockY = 0;
  let visible = true, t0 = performance.now();

  function resize() {
    const r = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    S = Math.min(W, H) * (W < 520 ? 0.4 : 0.35);
  }

  function build(pts) {
    N = pts.length / 4;
    PX = new Float32Array(N); PY = new Float32Array(N); PZ = new Float32Array(N); L = new Float32Array(N);
    OX = new Float32Array(N); OY = new Float32Array(N);
    for (let i = 0; i < N; i++) { PX[i] = pts[i*4]; PY[i] = pts[i*4+1]; PZ[i] = pts[i*4+2]; L[i] = pts[i*4+3]; }
    // two tilted orbit rings of particles
    for (let k = 0; k < 2; k++) for (let i = 0; i < RING; i++) {
      const a = i / RING * Math.PI * 2, j = k * RING + i, rr = k ? 1.22 : 1.08;
      const tilt = k ? 1.25 : 1.4;
      RX[j] = Math.cos(a) * rr; const y = Math.sin(a) * rr * 0.18; const z = Math.sin(a) * rr;
      RY[j] = y * Math.cos(tilt) + (k ? 0.15 : -0.05); RZ[j] = z * Math.sin(tilt) * 0.35;
    }
  }

  // sample the cut-out photo -> a volumetric scan:
  // depth from a distance transform of the real silhouette (so aorta, vessels and
  // ventricles keep their own rounded volume), bright lines from luminance edges
  // (coronary arteries, chamber borders) and a crisp outer rim.
  function fromImage(img) {
    const sw = coarse ? 180 : 250, sh = Math.round(sw * img.naturalHeight / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, sw, sh);
    const d = x.getImageData(0, 0, sw, sh).data, n = sw * sh;
    const M = new Uint8Array(n), Lu = new Float32Array(n), D = new Float32Array(n);
    for (let i = 0; i < n; i++) { M[i] = d[i*4+3] > 140 ? 1 : 0; Lu[i] = (d[i*4] * .3 + d[i*4+1] * .55 + d[i*4+2] * .15) / 255; D[i] = M[i] ? 1e6 : 0; }
    // chamfer distance transform (two passes)
    for (let y = 0; y < sh; y++) for (let xx = 0; xx < sw; xx++) { const i = y*sw+xx; if (!M[i]) continue;
      if (xx > 0) D[i] = Math.min(D[i], D[i-1] + 1); if (y > 0) D[i] = Math.min(D[i], D[i-sw] + 1);
      if (xx > 0 && y > 0) D[i] = Math.min(D[i], D[i-sw-1] + 1.41); if (xx < sw-1 && y > 0) D[i] = Math.min(D[i], D[i-sw+1] + 1.41);
      if (xx === 0 || y === 0 || xx === sw-1 || y === sh-1) D[i] = 1; }
    let maxD = 1;
    for (let y = sh-1; y >= 0; y--) for (let xx = sw-1; xx >= 0; xx--) { const i = y*sw+xx; if (!M[i]) continue;
      if (xx < sw-1) D[i] = Math.min(D[i], D[i+1] + 1); if (y < sh-1) D[i] = Math.min(D[i], D[i+sw] + 1);
      if (xx < sw-1 && y < sh-1) D[i] = Math.min(D[i], D[i+sw+1] + 1.41); if (xx > 0 && y < sh-1) D[i] = Math.min(D[i], D[i+sw-1] + 1.41);
      if (D[i] > maxD) maxD = D[i]; }
    let cx = 0, cy = 0, cnt = 0;
    for (let i = 0; i < n; i++) if (M[i]) { cx += i % sw; cy += (i / sw) | 0; cnt++; }
    cx /= cnt; cy /= cnt;
    const half = Math.max(sw, sh) / 2, pts = [], step = 2;
    for (let y = 1; y < sh - 1; y += step) for (let xx = 1; xx < sw - 1; xx += step) {
      const i = y * sw + xx; if (!M[i]) continue;
      // sobel on luminance -> internal structure lines
      const g = (o) => Lu[o];
      const gx = g(i-sw+1) + 2*g(i+1) + g(i+sw+1) - g(i-sw-1) - 2*g(i-1) - g(i+sw-1);
      const gy = g(i+sw-1) + 2*g(i+sw) + g(i+sw+1) - g(i-sw-1) - 2*g(i-sw) - g(i-sw+1);
      const edge = Math.min(1, Math.hypot(gx, gy) * 1.6);
      const t = D[i] / maxD, depth = Math.sqrt(t) * .34 + .02;
      let lum = .28 + .5 * Math.pow(Lu[i], 1.4);
      if (edge > .32 && D[i] > 2.5) lum = .8 + edge * .4;   // vessels, chamber borders
      if (D[i] < 2.2) lum = 1.2;                              // silhouette rim
      const jx = (Math.random() - .5) * step * .8, jy = (Math.random() - .5) * step * .8;
      const nx = (xx - cx + jx) / half, ny = (y - cy + jy) / half;
      pts.push(nx, ny, depth, lum);
      if (((xx + y) >> 1) % 3 === 0) pts.push(nx, ny, -depth * .85, lum * .45);   // back shell
    }
    return pts;
  }

  // fallback: parametric heart volume if the image can't be read (e.g. file://)
  function fromCurve() {
    const pts = [];
    for (let i = 0; i < 5200; i++) {
      const t = Math.random() * Math.PI * 2, s = Math.sqrt(Math.random());
      const x = 16 * Math.sin(t) ** 3 * s, y = -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t)) * s;
      const z = (Math.random() < .5 ? 1 : -1) * Math.sqrt(1 - s * s) * 6;
      pts.push(x / 18, y / 18 + .05, z / 18, .4 + Math.random() * .6);
    }
    return pts;
  }

  // lub-dub beat envelope, period ~0.83 s (72 BPM)
  function beat(t) {
    const p = (t % 833) / 833;
    return Math.exp(-(((p - .08) / .035) ** 2)) + .6 * Math.exp(-(((p - .26) / .04) ** 2));
  }

  const COLS = ['rgba(170,12,36,', 'rgba(235,30,60,', 'rgba(255,90,110,', 'rgba(255,205,212,'];
  const buckets = [[], [], [], []];

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || !N) return;
    const t = now - t0;
    const idle = now - lastMove > 2200;
    auto = reduce ? 0 : Math.sin(t / 2600) * .4;
    const ty = Math.max(-.6, Math.min(.6, (idle ? auto : tYaw) + scrollYaw)); yaw += (ty - yaw) * 0.06;
    pitch += ((idle ? Math.sin(t / 2400) * .12 : tPitch) - pitch) * 0.06;
    const b = reduce ? 0 : beat(t), sc = S * (1 + b * 0.045);
    if (bpmEl && !reduce && (t % 2000) < 17) bpmEl.textContent = 70 + Math.round(Math.random() * 4);
    shock *= 0.94;

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cx = W / 2, cy = H * (W < 520 ? 0.5 : 0.47), f = 3.2;
    const scan = reduce ? -9 : ((t / 2600) % 1.4) * 2.4 - 1.2;              // scanning band in model space
    const R = Math.min(W, H) * (coarse ? .2 : .16), R2 = R * R;
    for (let k = 0; k < 4; k++) buckets[k].length = 0;

    for (let i = 0; i < N; i++) {
      const x = PX[i], y = PY[i], z = PZ[i];
      const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
      const y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const k = f / (f - z2);
      let sx = cx + x1 * k * sc, sy = cy + y1 * k * sc;
      // pointer repel with spring back
      let tx = 0, ty = 0;
      const dx = sx - px, dy = sy - py, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const d = Math.sqrt(d2) || 1, m = (1 - d / R) ** 2 * R * .55; tx = dx / d * m; ty = dy / d * m; }
      if (shock > .01) { const ex = sx - shockX, ey = sy - shockY, ed = Math.sqrt(ex*ex + ey*ey) || 1; const m = shock * 60 * Math.exp(-ed / (R * 1.6)); tx += ex / ed * m; ty += ey / ed * m; }
      OX[i] += (tx - OX[i]) * .18; OY[i] += (ty - OY[i]) * .18;
      sx += OX[i]; sy += OY[i];
      let lum = L[i] * (0.55 + 0.45 * (z2 + .6));
      if (Math.abs(y - scan) < .035) lum += .6;
      const bk = lum > 1 ? 3 : lum > .62 ? 2 : lum > .36 ? 1 : 0;
      buckets[bk].push(sx, sy, k);
    }
    const flick = reduce ? 1 : .88 + Math.random() * .12;
    const alphas = [.4, .55, .7, .85];
    for (let bk = 0; bk < 4; bk++) {
      const arr = buckets[bk]; ctx.fillStyle = COLS[bk] + (alphas[bk] * flick).toFixed(3) + ')';
      for (let j = 0; j < arr.length; j += 3) { const s = 1.25 * arr[j+2]; ctx.fillRect(arr[j], arr[j+1], s, s); }
    }
    // orbit rings
    const ra = reduce ? 0 : t / 4000;
    ctx.fillStyle = 'rgba(255,80,100,.55)';
    for (let j = 0; j < RING * 2; j++) {
      const a = (j < RING ? ra : -ra * .7);
      const ca = Math.cos(a + yaw * .4), sa = Math.sin(a + yaw * .4);
      const x = RX[j] * ca - RZ[j] * sa * 3, z = RX[j] * sa * .35 + RZ[j] * ca;
      const k = f / (f - z), s = (j % 6 === 0 ? 2.4 : 1.1) * k;
      ctx.fillRect(cx + x * k * S, cy + (RY[j] + .0) * k * S + S * .05, s, s);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function setPointer(e) {
    const r = canvas.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
    const nx = px / r.width - .5, ny = py / r.height - .5;
    tYaw = nx * 1.3; tPitch = -ny * .7; lastMove = performance.now();
  }
  // whole-section tilt on desktop; repel only over the canvas
  const area = canvas.closest('section') || canvas;
  area.addEventListener('pointermove', e => { setPointer(e); if (!inside) { px = py = -9999; } }, { passive: true });
  canvas.addEventListener('pointerenter', () => inside = true);
  canvas.addEventListener('pointerleave', () => { inside = false; px = py = -9999; });
  canvas.addEventListener('pointerdown', e => { setPointer(e); inside = true; shock = 1; shockX = px; shockY = py; if (navigator.vibrate && e.pointerType === 'touch') navigator.vibrate(12); });
  canvas.addEventListener('pointerup', e => { if (e.pointerType === 'touch') setTimeout(() => { inside = false; px = py = -9999; }, 400); });
  canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { shock = 1; shockX = W/2; shockY = H/2; e.preventDefault(); } });
  canvas.tabIndex = 0;

  new IntersectionObserver(es => es.forEach(en => visible = en.isIntersecting), { rootMargin: '100px' }).observe(canvas);
  addEventListener('resize', resize);

  window.holoHeart = { setScroll(p) { scrollYaw = (p - .5) * .7; }, pulse() { shock = 1; shockX = W/2; shockY = H/2; } };

  resize();
  const img = new Image();
  img.onload = () => { let pts; try { pts = fromImage(img); } catch (_) { pts = fromCurve(); } build(pts); };
  img.onerror = () => build(fromCurve());
  img.src = 'img/heart.webp';
  requestAnimationFrame(frame);
})();
