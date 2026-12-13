// Renders tools/card-face.html to public/img/card-face-v5.jpg (1080 x 1720).
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1720 } });
  await p.goto('file://' + path.join(__dirname, 'card-face.html'));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  await p.locator('.card').screenshot({ path: process.argv[2] || path.join(__dirname, '../public/img/card-face-v5.jpg'), type: 'jpeg', quality: 90 });
  await b.close();
})();
