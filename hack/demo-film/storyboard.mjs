// Storyboard for the demo film's app clips. Run:
//   node scripts/record-demo.mjs hack/demo-film/storyboard.mjs --out hack/demo-film/public/clips [--profile <Chrome profile with Gemini Nano>]
// Writes clips/*.mp4 and clips/spoken.json (the exact lines Sam chose, so his voice can match the screen).
/* global document, console, indexedDB */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const APP = 'https://speakup-als.web.app/app/';

const ONLY = process.env.CLIPS ? process.env.CLIPS.split(',') : null;

export default async function story(demo) {
  const { page } = demo;
  const clip = demo.clip.bind(demo);
  demo.clip = async (name, fn) => (ONLY && !ONLY.includes(name) ? null : clip(name, fn));
  const spoken = {};
  const tileText = async (sel) => (await page.locator(`${sel} .tile__text`).first().innerText()).trim();
  const repliesReady = () => page.waitForFunction(() => document.querySelectorAll('.tiles .tile:not(.skeleton)').length >= 3 && !document.body.innerText.includes('Drafting'), null, { timeout: 40000 });
  const badge = () => page.evaluate(() => [...document.querySelectorAll('.badge')].map((b) => b.textContent.trim()).join(' | '));

  // ---- Setup, not recorded: a speaker with Sam's profile and a couple of lines he has said ----
  await page.goto(APP, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.setItem('speakup.onboarded', '1'));
  await page.waitForTimeout(1500);
  await page.goto(`${APP}#/`, { waitUntil: 'load' });
  await page.waitForSelector('#said', { timeout: 40000 });
  await demo.ready();
  // Fresh drafts on camera: empty the reply cache (only that store) so nothing is served as "Cached".
  console.log('reply cache:', await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('speakup');
    r.onerror = () => res('error');
    r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains('suggestionCache')) { db.close(); res('none'); return; }
      const tx = db.transaction('suggestionCache', 'readwrite'); tx.objectStore('suggestionCache').clear(); tx.oncomplete = () => { db.close(); res('cleared'); }; };
  })));
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#said', { timeout: 40000 }); await demo.ready();
  // On-device first: wait for the model to be loaded (the badge says "Gemini Nano ready").
  await page.waitForFunction(() => /Gemini Nano ready/.test(document.body.innerText), null, { timeout: 180000 }).catch(() => console.log('Nano not ready; recording continues'));
  const sam = page.locator('button:has-text("Try it as Sam")');
  if (await sam.count()) { await sam.first().click(); await page.waitForTimeout(4000); }
  for (const [q, line] of [['How are you feeling?', 'Tired, but the doctor was pleased.'], ['Can we talk about it later?', 'Not right now, love. After the cricket.']]) {
    await page.fill('#said', q); await page.keyboard.press('Enter');
    await repliesReady().catch(() => undefined);
    await page.fill('#draft', line);
    await page.locator('button:has-text("Speak")').first().click();
    await page.waitForTimeout(4500);
  }
  await page.goto(`${APP}#/`, { waitUntil: 'load' }); await page.waitForSelector('#said', { timeout: 40000 }); await page.waitForTimeout(1500); await demo.ready();
  console.log('setup done; status:', await badge());

  // ---- 1. The same moment, fixed: question → four replies → tap → speak ----
  await page.locator('button:has-text("New conversation")').first().click().catch(() => undefined);
  await demo.clip('talk-fixed', async (d) => {
    if ((await page.locator('.who button:has-text("Priya")').getAttribute('aria-pressed')) !== 'true') await d.click('.who button:has-text("Priya")', { after: 300 });
    await d.type('#said', 'How was the clinic?', { clear: true });
    await d.beat(250); await page.keyboard.press('Enter');
    await repliesReady(); await d.beat(1400);
    const sel = (await page.locator('.tile:has(.tile__own)').count()) ? '.tile:has(.tile__own)' : '.tiles .tile';
    spoken.fixed = await tileText(sel);
    await d.click(sel, { after: 500 });
    await d.click('button:has-text("Speak")', { after: 2600 });
  });
  console.log('talk-fixed:', await badge(), spoken.fixed);

  // ---- 2. Choose the meaning: question → Not now → re-draft → your words → speak → show to them ----
  await page.locator('button:has-text("New conversation")').first().click().catch(() => undefined);
  await demo.clip('talk-choose', async (d) => {
    await d.type('#said', 'Should we watch the cricket tonight?', { clear: true });
    await d.beat(250); await page.keyboard.press('Enter');
    await repliesReady(); await d.beat(1100);
    await d.click('.intents button:has-text("Not now")', { after: 600 });
    await repliesReady(); await d.beat(1300);
    const own = page.locator('.tile:has(.tile__own)');
    if (await own.count()) { await d.hover('.tile:has(.tile__own) .tile__own', { dwell: 900 }); }
    const sel = (await own.count()) ? '.tile:has(.tile__own)' : '.tiles .tile';
    spoken.choose = await tileText(sel);
    await d.click(sel, { after: 500 });
    await d.click('button:has-text("Speak")', { after: 2400 });
    const show = page.locator('button:has-text("Show to them")');
    if (await show.count()) { await d.click(show.first(), { after: 2200 }); await page.keyboard.press('Escape'); await d.beat(500); }
  });
  console.log('talk-choose:', await badge(), spoken.choose);

  // ---- 3. Prepare the night before ----
  await page.goto(`${APP}#/prepare`, { waitUntil: 'load' }); await page.waitForSelector('.prep__sit', { timeout: 40000 }); await page.waitForTimeout(1200); await demo.ready();
  if (!ONLY || ONLY.includes('prepare')) {
    for (let i = 0; i < 6; i++) { const del = page.locator('button[aria-label^="Delete the answer to"]'); if (!(await del.count())) break; await del.first().click(); await page.waitForTimeout(400); }
  }
  await demo.clip('prepare', async (d) => {
    await d.click('.prep__sit:has-text("Clinic appointment")', { after: 700 });
    await d.click('button:has-text("Next question")', { after: 900 });
    await d.type('#answer', 'worse lying flat. i wake up 2 or 3 times a night. better propped up on pillows', { min: 40, max: 75, clear: true });
    await d.beat(700);
    await d.click('.refine button:has-text("Clearer")', { after: 300 });
    await page.locator('.alt').first().waitFor({ timeout: 40000 }); await d.beat(1600);
    await d.click('.alt', { after: 900 });
    await d.click('button:text-matches("Save to my words|Update my answer")', { after: 1800 });
  });

  // ---- 4. At the clinic: the prepared answer comes first ----
  await page.goto(`${APP}#/`, { waitUntil: 'load' }); await page.waitForSelector('#said', { timeout: 40000 }); await page.waitForTimeout(1500); await demo.ready();
  await page.locator('button:has-text("New conversation")').first().click().catch(() => undefined);
  await demo.clip('prepared', async (d) => {
    if ((await page.locator('.who button:has-text("Doctor")').getAttribute('aria-pressed')) !== 'true') await d.click('.who button:has-text("Doctor")', { after: 300 });
    await d.type('#said', 'How is your breathing at night?', { clear: true });
    await d.beat(250); await page.keyboard.press('Enter');
    await page.locator('.tile__prep').first().waitFor({ timeout: 70000 }); await d.beat(1600);
    spoken.prepared = await tileText('.tile:has(.tile__prep)');
    await d.click('.tile:has(.tile__prep)', { after: 500 });
    await d.click('button:has-text("Speak")', { after: 2600 });
  });

  // ---- 5. Help ----
  await demo.clip('help', async (d) => {
    await d.beat(500);
    await d.click('.help-btn', { dwell: 350, after: 3200 });
  });

  writeFileSync(resolve(demo.out, 'spoken.json'), JSON.stringify({ ...spoken, status: await badge() }, null, 2));
  console.log('spoken', spoken);
}
