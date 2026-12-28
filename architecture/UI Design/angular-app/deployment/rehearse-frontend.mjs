// Local-only configuration cutover. No deployment credentials or real provider calls.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { checkStaging } from './check-staging.mjs';

const frontend = 'https://web.qa.test';
const template = readFileSync(new URL('./runtime-config.staging.example.js', import.meta.url), 'utf8');
function slot(label) {
  const host = label + '.qa.test';
  const api = 'https://' + host;
  const runtime = template.replace('REPLACE_ME_API_DOMAIN', host);
  const env = { NG_ALLOWED_HOSTS: 'web.qa.test', TS_PUBLIC_API_BASE_URL: api + '/api' };
  return { api, env, runtime };
}
const previous = slot('previous');
const candidate = slot('candidate');
let active;
function activate(release) {
  const checks = checkStaging(frontend, release.api, release.env, release.runtime);
  if (!Object.values(checks).every(Boolean)) throw new Error('Inconsistent release');
  Object.assign(process.env, release.env);
  active = release;
}
activate(previous);
delete process.env.pm_id;
const { reqHandler } = await import('../dist/angular-app/server/server.mjs');
const server = createServer((req, res) => {
  if (req.url === '/runtime-config.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' });
    return res.end(active.runtime);
  }
  // Model the reverse proxy forwarding its fixed public hostname.
  req.headers.host = new URL(frontend).hostname;
  reqHandler(req, res, () => { res.writeHead(404); res.end(); });
});
await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
async function probe(expected) {
  const get = path => fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  const runtime = await get('/runtime-config.js');
  assert.equal(runtime.status, 200);
  assert.equal(runtime.headers.get('cache-control'), 'no-store');
  assert.equal(await runtime.text(), expected.runtime);
  const login = await get('/auth/login');
  assert.equal(login.status, 200);
  assert.match(login.headers.get('x-robots-tag'), /noindex/);
  const html = await login.text();
  const asset = html.match(/src="\/?(main-[\w-]+\.js)"/)?.[1];
  assert.ok(asset, 'Missing hashed application bundle');
  const response = await get('/' + asset);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /javascript/);
  await response.arrayBuffer();
}
try {
  await probe(previous);
  assert.throws(() => activate({ ...candidate, runtime: previous.runtime }), /Inconsistent release/);
  await probe(previous);
  activate(candidate);
  await probe(candidate);
  activate(previous);
  await probe(previous);
  console.log('PASS local configuration switch, mismatch rejection, rollback, login shell and hashed bundle.');
} finally {
  server.close();
  server.closeAllConnections();
}
