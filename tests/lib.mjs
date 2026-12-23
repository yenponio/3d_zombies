// Shared helpers for the headless browser tests (puppeteer-core + Microsoft Edge / Chrome).
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, 'tests', 'out');
fs.mkdirSync(OUT, { recursive: true });

const BROWSERS = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);

export function serveDist(port) {
  const root = path.join(ROOT, 'dist');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  return new Promise(res => {
    const s = http.createServer((req, r) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(root, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
    s.listen(port, '127.0.0.1', () => res(s));
  });
}

export async function launch({ port = 8099, width = 1280, height = 720 } = {}) {
  const server = await serveDist(port);
  const exe = BROWSERS.find(b => fs.existsSync(b));
  const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`, '--mute-audio'], defaultViewport: { width, height } });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.G.state === 'menu', { timeout: 60000 });
  return { browser, page, errors, server, async close() { await browser.close(); server.close(); } };
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function shot(page, name) { await page.screenshot({ path: path.join(OUT, name + '.png') }); }
// wait for game time (frames actually simulated) rather than wall time
export async function waitGame(page, seconds, timeout = 120000) {
  const t0 = await page.evaluate(() => window.__game.G.time);
  await page.waitForFunction((t0, s) => window.__game.G.time >= t0 + s, { timeout, polling: 100 }, t0, seconds);
}
export function check(results, name, ok, detail = '') { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); }
