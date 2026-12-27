// Run after npm run build -- --configuration production --stats-json.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import express from 'express';
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/angular-app/', import.meta.url));
const { outputs } = JSON.parse(readFileSync(dist + 'stats.json', 'utf8'));
const hindi = Object.keys(outputs).find(file => file.endsWith('.js')
  && outputs[file].entryPoint?.endsWith('/translations.hi.ts'));
assert.ok(hindi, 'Expected a separate Hindi browser bundle');
const app = express();
app.use(express.static(dist + 'browser'));
app.get('/auth/login', (_, res) => res.sendFile(dist + 'browser/index.csr.html'));
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let requests = 0;
  let blockHindi = false;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/' + hindi) {
      requests++;
      if (blockHindi) return route.abort();
    }
    return route.continue();
  });
  await page.goto(origin + '/auth/login');
  const toggle = page.locator('.lang-switch');
  await toggle.waitFor();
  const title = page.locator('h1').first();
  const english = await title.innerText();
  assert.equal(requests, 0);
  await toggle.click();
  await page.locator('html[lang="hi"]').waitFor();
  const translated = await title.innerText();
  assert.match(translated, /[\u0900-\u097f]/);
  assert.equal(requests, 1);
  await toggle.click();
  assert.equal(await title.innerText(), english);
  await toggle.click();
  assert.equal(requests, 1);
  await page.reload();
  await toggle.waitFor();
  assert.equal(await title.innerText(), translated);
  assert.equal(await page.locator('html').getAttribute('lang'), 'hi');
  blockHindi = true;
  await page.reload();
  await page.getByText('Hindi could not load.', { exact: false }).waitFor();
  assert.equal(await title.innerText(), english);
  assert.equal(await page.evaluate(() => localStorage.getItem('ts_lang')), 'hi');
  blockHindi = false;
  await page.reload();
  await toggle.waitFor();
  assert.equal(await title.innerText(), translated);
  assert.deepEqual(errors, []);
  console.log('Production login passed English startup, Hindi loading, reuse, saved preference and offline fallback.');
} finally {
  await browser?.close();
  server.close();
}
