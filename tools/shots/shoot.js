// Takes screenshots of the live AI Fault Map for the blog post.
const { chromium, devices } = require('playwright');
const BASE = 'https://davidgaertner.github.io/ai-fault-map/';
const OUT = process.argv[2] || 'shots';
const fs = require('fs'); fs.mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function settle(page) { try { await page.waitForLoadState('networkidle', { timeout: 20000 }); } catch (e) {} await wait(2500); }
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const go = async (hash) => { await page.goto(BASE + '?shot=' + Date.now() + (hash || '')); await settle(page); };
  await go(''); await page.screenshot({ path: `${OUT}/01-opening-view.png` });
  await go('#ca-gc-2026-11'); await page.screenshot({ path: `${OUT}/02-government-of-canada-entry.png` });
  await go('#ca-interac-2026-11'); await page.screenshot({ path: `${OUT}/03-interac-entry.png` });
  // scroll the detail to the claim trail, if there is a heading for it
  await page.evaluate(() => { const h = [...document.querySelectorAll('#detail h3')].find(x => /who said|trail/i.test(x.textContent)); if (h) h.scrollIntoView(); });
  await wait(800); await page.screenshot({ path: `${OUT}/03b-interac-claim-trail.png` });
  await go('#wave-us-unemployment-2026-12');
  await page.screenshot({ path: `${OUT}/04-unemployment-wave.png` });
  // timeline set to 20 July 2026, Hugging Face entry
  await go('#us-huggingface-2026-07');
  await page.getByRole('button', { name: 'United States' }).click(); await wait(1000);
  await page.evaluate(() => {
    const s = document.getElementById('slider');
    const START = Date.UTC(2026, 4, 12), D = Date.UTC(2026, 6, 20);
    s.value = String(Math.round((D - START) / 86400000));
    s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(page); await page.screenshot({ path: `${OUT}/05-timeline-20-july-hugging-face.png` });
  await ctx.close();
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const p2 = await phone.newPage(); await p2.goto(BASE + '?shot=' + Date.now()); await settle(p2);
  await p2.screenshot({ path: `${OUT}/06-phone-view.png` });
  await p2.getByRole('button', { name: 'Map', exact: true }).click(); await settle(p2);
  await p2.screenshot({ path: `${OUT}/06b-phone-map.png` });
  // report what the hash names resolve to, for checking
  console.log(await p2.evaluate(() => document.title));
  await browser.close();
})();
