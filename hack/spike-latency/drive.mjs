// Drives a separate Chrome profile on D: (needs >=22 GB free) to run the spike page.
// Usage: node drive.mjs <check|init|run> ; keeps the browser open between steps via a ws endpoint file.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
const PROFILE = 'D:\\ChromeNano';
const WS_FILE = './.ws-endpoint';
const URL = 'http://localhost:5173/';
const step = process.argv[2] || 'check';

// Chrome is launched separately (plain flags, so component updates for the Nano model stay on):
//   chrome.exe --user-data-dir=D:\ChromeNano --remote-debugging-port=9222 --no-first-run
const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null, protocolTimeout: 180000 });
let page = (await browser.pages()).find(p => p.url().startsWith(URL));
if (!page) { page = await browser.newPage(); await page.goto(URL, { waitUntil: 'networkidle0' }); }

if (step === 'diag') { await page.reload({ waitUntil: 'networkidle0' }); }
const btn = { check: '#check', init: '#init', run: '#run', diag: '#diag' }[step];
await page.bringToFront();
// Raw CDP mouse click at the button's centre (= user activation); avoids puppeteer's
// scrollIntoView wait, which hangs when the window is occluded.
if (step === 'diag') {
  await page.evaluate(s => { setTimeout(() => document.querySelector(s).onclick(), 0); }, btn); // no user activation needed once downloaded
} else {
  const box = await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, btn);
  await page.mouse.click(box.x, box.y);
}
const doneWhen = { check: r => r.availability, init: r => r.status === 'ready' || r.status === 'init-error', run: r => r.status === 'done' || r.status === 'run-error', diag: r => r.status === 'done' || r.status === 'run-error' }[step];
const limit = step === 'init' ? 50 * 60 : 15 * 60;
for (let s = 0; s < limit; s++) {
  const r = await page.evaluate(() => window.__results);
  if (doneWhen(r)) { console.log(JSON.stringify(r, null, 1)); break; }
  if (s % 30 === 0) console.log(`[${step}] t=${s}s status=${r.status} progress=${r.progress ?? '-'}`);
  await new Promise(res => setTimeout(res, 1000));
}
browser.disconnect();
