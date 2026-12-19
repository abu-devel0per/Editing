// Splits the reel into what Alight Motion can rebuild natively and what it needs as media.
//   node tools/export_alight.cjs
// Writes:
//   out/alight_text.json   every on-screen text element, sampled on all 832 frames: content, font, size, colour,
//                          centre, scale, rotation, opacity, blur (becomes native, editable Alight text layers)
//   out/plates.mp4         the reel with that text removed: backgrounds, cards, icons, shapes and their motion
//                          (cut into one "elements" clip per scene by tools/make_alight_xml.py)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const FPS = 30, FRAMES = 832;

// Containers whose text becomes Alight text layers. Text inside complex UI (driver cards, script page, file bubble,
// button label) stays part of the element clips, where it belongs to the graphic.
// Faint echo copies that pass BEHIND an element (the play card, the speech bubble): native text would draw on top of
// the elements video, so these few stay baked into it.
const BAKE = '#echo_lines > [data-i]:not([data-i="0"]), #pro_l3';
const TEXT_ROOTS = ['#need_line', '#echo_lines', '#pay_title', '#pay_amt', '#pay_info', '.w', '#cr_word', '#cr_sub', '#price',
  '#sfx_eyebrow', '#sfx_title', '.cardTitle', '#pro_l1', '#pro_l2', '#pro_l3', '#pro_bub', '#best_line', '#pqr_text', '#m_head',
  '#m1', '#m2', '#wordmark'];

async function prepare(page, hideText) {
  return page.evaluate(([roots, hideText, BAKE]) => {
    const css = document.createElement('style');
    css.textContent = '.xhide{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}' +
      '.xm{position:absolute;width:0;height:0;pointer-events:none}';
    document.head.appendChild(css);
    const hasText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    const leaves = new Set();
    roots.forEach(sel => document.querySelectorAll(sel).forEach(r => {
      [r, ...r.querySelectorAll('*')].forEach(el => {
        if (el.closest('.emoji') || el.querySelector('.emoji') || !hasText(el)) return;
        if ([...el.children].some(c => !c.classList.contains('xm') && hasText(c))) return;
        if (el.matches(BAKE)) return;   // stays drawn in the elements video
        leaves.add(el);
      });
    }));
    window.__leaves = [...leaves];
    window.__leaves.forEach((el, i) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'inline') el.style.display = 'inline-block';
      if (cs.position === 'static') el.style.position = 'relative';
      el.dataset.xi = i;
      if (hideText) el.classList.add('xhide');
    });
    window.__mark = () => window.__leaves.forEach(el => {   // markers at the box's top-left, top-right, bottom-left
      if (el.querySelector(':scope > .xm')) return;
      [['0', '0'], ['100%', '0'], ['0', '100%']].forEach(([l, t]) => {
        const m = document.createElement('i'); m.className = 'xm'; m.style.left = l; m.style.top = t; el.appendChild(m);
      });
    });
    window.__mark();
    return window.__leaves.length;
  }, [TEXT_ROOTS, hideText, BAKE]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGE ERROR', e.message));
  await page.goto('file://' + path.join(ROOT, 'src/reel.html'));
  await page.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
  const n = await prepare(page, false);
  console.log('text elements:', n);

  // ---- sample every text element on every frame ----
  const samples = await page.evaluate(([FRAMES, FPS]) => {
    const parseRGBA = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
    const out = window.__leaves.map(el => ({ frames: [] }));
    for (let f = 0; f < FRAMES; f++) {
      window.render(f / FPS);
      window.__mark();    // some scenes rewrite textContent each frame
      window.__leaves.forEach((el, i) => {
        let op = 1, blur = 0, shown = true;
        for (let e = el; e && e !== document.body; e = e.parentElement) {
          const cs = getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden') { shown = false; break; }
          op *= parseFloat(cs.opacity);
          const b = cs.filter.match(/blur\(([\d.]+)px\)/); if (b) blur += parseFloat(b[1]);
        }
        const col = parseRGBA(getComputedStyle(el).color); op *= col.a;
        if (!shown || op < 0.004) { out[i].frames.push(null); return; }
        const ms = el.querySelectorAll(':scope > .xm');
        const p = [...ms].map(m => { const r = m.getBoundingClientRect(); return [r.left, r.top]; });
        const w = el.offsetWidth, h = el.offsetHeight;
        const ux = [p[1][0] - p[0][0], p[1][1] - p[0][1]], uy = [p[2][0] - p[0][0], p[2][1] - p[0][1]];
        const cs = getComputedStyle(el);
        const text = [...el.childNodes].filter(nd => nd.nodeType === 3).map(nd => nd.textContent).join('').replace(/\s+/g, ' ').trim();
        out[i].frames.push({
          x: p[0][0] + (ux[0] + uy[0]) / 2, y: p[0][1] + (ux[1] + uy[1]) / 2,
          sx: Math.hypot(...ux) / Math.max(1, w), sy: Math.hypot(...uy) / Math.max(1, h),
          rot: Math.atan2(ux[1], ux[0]) * 180 / Math.PI,
          op: Math.min(1, op), blur, color: [col.r, col.g, col.b], text,
          size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight), w, h,
        });
      });
    }
    return out.map((o, i) => ({ id: i, frames: o.frames }));
  }, [FRAMES, FPS]);
  fs.writeFileSync(path.join(ROOT, 'out/alight_text.json'), JSON.stringify(samples));
  console.log('sampled', samples.length, 'text elements x', FRAMES, 'frames');

  // ---- render the element plates (same page layout, text made transparent) ----
  await page.reload();
  await page.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
  await prepare(page, true);
  const out = path.join(ROOT, 'out/plates.mp4');
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.1', '-g', '30',
    '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < FRAMES; f++) {
    await page.evaluate(t => { window.render(t); window.__mark(); }, f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  console.log('wrote', out);
  await browser.close();
})();
