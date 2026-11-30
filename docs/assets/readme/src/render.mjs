/* global process, console, document */
// Renders the README images from art.html at 2x with headless Chrome (puppeteer-core).
// Usage: node docs/assets/readme/src/render.mjs [path-to-chrome]
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(here, '../../../../hack/spike-latency/package.json'));
const puppeteer = require('puppeteer-core');
const chrome = process.argv[2] ?? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.setViewport({ width: 1700, height: 1300, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(resolve(here, 'art.html')).href, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
for (const id of ['banner', 'story', 'arch', 'route', 'privacy']) {
  const el = await page.$(`#${id}`);
  await el.screenshot({ path: resolve(here, `../${id}.png`), omitBackground: true });
  console.log('wrote', id);
}
await browser.close();
