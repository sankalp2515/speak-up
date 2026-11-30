#!/usr/bin/env node
/* global process, console, document, window, requestAnimationFrame, cancelAnimationFrame, performance, Buffer, setTimeout, innerHeight, fetch */
/**
 * Human-paced product demo recorder (Playwright + CDP screencast + FFmpeg).
 * See .claude/skills/human-demo/SKILL.md.
 *
 *  - Animated cursor overlay with click ripples, injected into every page.
 *  - Mouse moves along eased cubic Bézier arcs; 200 ms hover before every click.
 *  - Typing with randomized 45–90 ms keystrokes.
 *  - Scrolling only through a requestAnimationFrame ease-in-out helper (never scrollIntoView jumps).
 *  - 1440×900 at 2× device scale; frames timestamped by Chrome, re-timed to a constant 60 fps MP4.
 *
 * Usage: node scripts/record-demo.mjs <storyboard.mjs> [--out dir] [--profile <chrome user-data-dir>] [--headful]
 * A storyboard exports `default async function (demo)` that calls demo.clip(name, async (d) => { ... }).
 */
import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const W = 1440, H = 900, DPR = 2, FPS = 60;
// Capture width: 2x (2880) is sharpest; 2160 leaves GPU headroom for on-device models while recording.
const CAP_W = Number(process.env.CAPTURE_WIDTH ?? 2160);
// Screen mode encoder: Intel Quick Sync by default (keeps the CPU and the NVIDIA GPU free for on-device models).
const ENCODER = process.env.DEMO_ENCODER === 'x264'
  ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p']
  : ['-c:v', 'h264_qsv', '-global_quality', '18', '-pix_fmt', 'nv12'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---- Overlay injected into every document: cursor, ripple, and the rAF scroll helper ----
const OVERLAY = () => {
  const install = () => {
    if (document.getElementById('hd-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
      #hd-cursor{position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:transform 0s;will-change:transform}
      #hd-cursor svg{width:22px;height:22px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));transform-origin:3px 2px;transition:transform .12s cubic-bezier(.25,1,.5,1)}
      #hd-cursor.down svg{transform:scale(.86)}
      .hd-ripple{position:fixed;z-index:2147483646;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid #FF5B2E;background:rgba(255,91,46,.18);animation:hd-r .55s cubic-bezier(.16,1,.3,1) forwards}
      @keyframes hd-r{to{transform:scale(4.2);opacity:0}}
      html{scroll-behavior:auto!important}`;
    document.documentElement.appendChild(style);
    const c = document.createElement('div');
    c.id = 'hd-cursor';
    c.innerHTML = '<svg viewBox="0 0 22 22"><path d="M3 2l15 9.5-6.6 1.3 3.9 6.7-2.6 1.5-3.9-6.8L4 18.6z" fill="#151412" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    window.__hd = {
      move(x, y) { c.style.transform = `translate(${x - 3}px, ${y - 2}px)`; },
      down(x, y) { c.classList.add('down'); const r = document.createElement('div'); r.className = 'hd-ripple'; r.style.left = `${x}px`; r.style.top = `${y}px`; document.documentElement.appendChild(r); setTimeout(() => r.remove(), 700); },
      up() { c.classList.remove('down'); },
      path(pts, ms) {
        return new Promise((done) => {
          const t0 = performance.now(); const n = pts.length - 1;
          setTimeout(done, ms + 1500); // never hang if frames are throttled
          const step = (now) => { const k = Math.min(1, (now - t0) / ms); const f = k * n; const i = Math.min(n - 1, Math.floor(f)); const u = f - i; const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u; const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u; c.style.transform = `translate(${x - 3}px, ${y - 2}px)`; if (k < 1) requestAnimationFrame(step); else done(); };
          requestAnimationFrame(step);
        });
      },
      scrollTo(target, ms) {
        return new Promise((done) => {
          const from = window.scrollY; const to = Math.max(0, Math.min(target, document.documentElement.scrollHeight - innerHeight));
          const t0 = performance.now(); const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
          setTimeout(done, ms + 1500);
          const step = (now) => { const k = Math.min(1, (now - t0) / ms); window.scrollTo(0, from + (to - from) * ease(k)); if (k < 1) requestAnimationFrame(step); else done(); };
          requestAnimationFrame(step);
        });
      },
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
};

export class Demo {
  constructor(page, cdp, outDir, screen = false) { this.page = page; this.cdp = cdp; this.out = outDir; this.screen = screen; this.vh = H; this.pos = { x: W * 0.62, y: H * 0.55 }; this.frames = null; }

  async ready() { await this.page.waitForFunction(() => !!window.__hd); this.vh = await this.page.evaluate(() => window.innerHeight); await this.page.evaluate(([x, y]) => window.__hd.move(x, y), [this.pos.x, this.pos.y]); }

  /** Move along an eased cubic Bézier arc; duration scales with distance (Fitts-like). */
  async moveTo(x, y, ms) {
    const p0 = { ...this.pos }; const p3 = { x, y };
    const dist = Math.hypot(x - p0.x, y - p0.y);
    const dur = ms ?? Math.min(1100, 320 + dist * 0.55);
    const bend = Math.min(140, dist * 0.22) * (Math.random() < 0.5 ? -1 : 1);
    const nx = -(y - p0.y) / (dist || 1), ny = (x - p0.x) / (dist || 1);
    const p1 = { x: p0.x + (x - p0.x) * 0.3 + nx * bend, y: p0.y + (y - p0.y) * 0.3 + ny * bend };
    const p2 = { x: p0.x + (x - p0.x) * 0.75 + nx * bend * 0.35, y: p0.y + (y - p0.y) * 0.75 + ny * bend * 0.35 };
    // The eased Bézier path is sampled here and animated inside the page by requestAnimationFrame, so the cursor
    // moves at the display's frame rate regardless of automation latency; the real mouse lands at the end.
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const t = easeInOut(i / 48); const u = 1 - t;
      pts.push([u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x, u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y]);
    }
    await this.page.evaluate(([p, d]) => window.__hd.path(p, d), [pts, dur]);
    await this.page.mouse.move(x, y);
    this.pos = { x, y };
  }

  async box(target) {
    const loc = typeof target === 'string' ? this.page.locator(target).first() : target;
    await loc.waitFor({ state: 'visible', timeout: 30000 });
    const b = await loc.boundingBox();
    if (!b) throw new Error(`no box for ${target}`);
    return { loc, b };
  }

  /** Bring an element comfortably into view with the eased rAF scroll (no jumps). */
  async reveal(target, { align = 0.45, ms = 900 } = {}) {
    const { b } = await this.box(target);
    if (b.y > 90 && b.y + b.height < this.vh - 60) return;
    const y = await this.page.evaluate(() => window.scrollY);
    await this.scrollTo(y + b.y - this.vh * align, ms);
  }

  async scrollTo(y, ms = 900) { await this.page.evaluate(([t, d]) => window.__hd.scrollTo(t, d), [y, ms]); await wait(120); }

  async hover(target, { dwell = 200 } = {}) {
    await this.reveal(target);
    const { b } = await this.box(target);
    await this.moveTo(b.x + b.width * rand(0.42, 0.58), b.y + b.height * rand(0.4, 0.6));
    await wait(dwell);
  }

  async click(target, { dwell = 200, after = 450 } = {}) {
    await this.hover(target, { dwell });
    await this.page.evaluate(([x, y]) => window.__hd.down(x, y), [this.pos.x, this.pos.y]);
    await this.page.mouse.down(); await wait(rand(70, 110)); await this.page.mouse.up();
    await this.page.evaluate(() => window.__hd.up());
    await wait(after);
  }

  async type(target, text, { min = 45, max = 90, clear = false } = {}) {
    await this.click(target, { after: 150 });
    if (clear) { await this.page.keyboard.press('Control+A'); await this.page.keyboard.press('Backspace'); await wait(120); }
    for (const ch of text) {
      await this.page.keyboard.type(ch);
      await wait(rand(min, max) + (ch === ' ' ? rand(10, 40) : 0) + (/[.,?]/.test(ch) ? rand(80, 160) : 0));
    }
  }

  /** A "reading beat": hold still so viewers can take in what just happened. */
  async beat(ms = 700) { await wait(ms); }

  /** Screen mode: Windows Desktop Duplication (FFmpeg ddagrab) captures the real display at a constant 60 fps. */
  async screenClip(name, fn) {
    const mp4 = resolve(this.out, `${name}.mp4`);
    const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `ddagrab=output_idx=0:framerate=${FPS}:draw_mouse=0,hwdownload,format=bgra`,
      '-fps_mode', 'cfr', '-r', String(FPS), ...ENCODER, '-movflags', '+faststart', mp4], { stdio: ['pipe', 'ignore', 'inherit'] });
    const t0 = Date.now();
    await wait(700);
    try { await fn(this); await wait(500); } finally {
      ff.stdin.write('q'); ff.stdin.end();
      await new Promise((r) => ff.on('close', r));
    }
    console.log(`clip ${name}: screen capture over ${((Date.now() - t0) / 1000).toFixed(1)} s → ${mp4}`);
    return mp4;
  }

  async clip(name, fn) {
    if (this.screen) return this.screenClip(name, fn);
    const dir = resolve(this.out, `.frames-${name}`);
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    const frames = [];
    const onFrame = async ({ data, metadata, sessionId }) => {
      const file = resolve(dir, `${String(frames.length).padStart(6, '0')}.jpg`);
      frames.push({ t: metadata.timestamp, file });
      writeFileSync(file, Buffer.from(data, 'base64'));
      await this.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
    };
    this.cdp.on('Page.screencastFrame', onFrame);
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1, maxWidth: CAP_W, maxHeight: Math.round(CAP_W * H / W) });
    // Keep the compositor producing frames during still holds (a 1px invisible ticker).
    await this.page.evaluate(() => { const t = document.createElement('div'); t.id = 'hd-tick'; t.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01;z-index:2147483647;pointer-events:none'; document.documentElement.appendChild(t); let i = 0; (function f() { t.style.transform = `translateX(${(i++ % 2)}px)`; window.__hdTick = requestAnimationFrame(f); })(); });
    const t0 = Date.now();
    try { await wait(400); await fn(this); await wait(500); } finally {
      await this.cdp.send('Page.stopScreencast');
      this.cdp.off('Page.screencastFrame', onFrame);
      await this.page.evaluate(() => { cancelAnimationFrame(window.__hdTick); document.getElementById('hd-tick')?.remove(); }).catch(() => undefined);
    }
    // Write frames and an FFmpeg concat list using Chrome's own timestamps, then re-time to constant 60 fps.
    const lines = [];
    frames.forEach((f, i) => {
      const next = frames[i + 1]?.t ?? f.t + 1 / FPS;
      lines.push(`file '${f.file.replace(/\\/g, '/')}'`, `duration ${Math.max(0.001, next - f.t).toFixed(6)}`);
    });
    if (frames.length) lines.push(`file '${frames.at(-1).file.replace(/\\/g, '/')}'`);
    const list = resolve(dir, 'list.txt'); writeFileSync(list, lines.join('\n'));
    const mp4 = resolve(this.out, `${name}.mp4`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `fps=${FPS},scale=${W * DPR}:${H * DPR}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-movflags', '+faststart', mp4]);
    rmSync(dir, { recursive: true, force: true });
    console.log(`clip ${name}: ${frames.length} frames over ${((Date.now() - t0) / 1000).toFixed(1)} s → ${mp4}`);
    return mp4;
  }
}

/**
 * With --profile, Chrome is started directly (only our flags) and Playwright attaches over CDP. Playwright's own
 * launch flags disable Chrome's component updater and optimization-guide features, which hides Gemini Nano.
 */
async function launchOwnChrome(profile, headful, screen) {
  const port = 9333 + Math.floor(Math.random() * 400);
  const chromeArgs = [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--no-first-run', '--no-default-browser-check',
    ...(screen ? ['--kiosk', '--start-fullscreen'] : [`--window-size=${W + 16},${H + 140}`, '--window-position=40,20']), '--hide-scrollbars',
    // Keep rendering at full rate even when the window is covered by other windows (Windows occlusion tracking).
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion', ...(headful ? [] : ['--headless=new']), 'about:blank'];
  const proc = spawn(CHROME, chromeArgs, { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) break; } catch { /* not up yet */ } await wait(250); }
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const context = browser.contexts()[0];
  return { browser, context, proc };
}

export async function launch({ profile, headful = false, outDir, screen = false }) {
  const args = ['--no-first-run', '--no-default-browser-check', `--window-size=${W},${H}`, '--force-device-scale-factor=2', '--hide-scrollbars', '--disable-blink-features=AutomationControlled'];
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36';
  let context; let close;
  if (profile) {
    const own = await launchOwnChrome(profile, headful || screen, screen);
    context = own.context; close = async () => { await own.browser.close().catch(() => undefined); own.proc.kill(); };
  } else {
    const browser = await chromium.launch({ executablePath: CHROME, headless: !headful, args, ignoreDefaultArgs: ['--enable-automation'] });
    context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, userAgent: ua });
    close = () => browser.close();
  }
  await context.addInitScript(OVERLAY);
  const page = context.pages()[0] ?? await context.newPage();
  const cdp = await context.newCDPSession(page);
  // Frame mode: 1440x900 CSS pixels at 2x. Screen mode keeps the display's own size and scale.
  if (!screen) await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
  mkdirSync(outDir, { recursive: true });
  return { context: { close }, page, demo: new Demo(page, cdp, outDir, screen) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const get = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const story = args[0];
  if (!story) { console.error('usage: node scripts/record-demo.mjs <storyboard.mjs> [--out dir] [--profile dir] [--headful] [--screen]'); process.exit(2); }
  const outDir = resolve(get('--out') ?? 'demo-out');
  const { context, demo } = await launch({ profile: get('--profile'), headful: args.includes('--headful'), screen: args.includes('--screen'), outDir });
  try { const mod = await import(pathToFileURL(resolve(story)).href); await mod.default(demo); }
  finally { await context.close(); }
}
