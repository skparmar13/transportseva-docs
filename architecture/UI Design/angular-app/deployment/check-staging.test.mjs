import assert from 'node:assert/strict';
import test from 'node:test';
import { checkStaging } from './check-staging.mjs';

const web = 'https://web.qa.test';
const api = 'https://api.qa.test';
const env = { NG_ALLOWED_HOSTS: 'web.qa.test', TS_PUBLIC_API_BASE_URL: api + '/api' };
const config = { apiBaseUrl: api + '/api', useBackend: true, paymentProvider: 'cashfree' };
const source = data => 'window.TRANSPORTSEVA_CONFIG = ' + JSON.stringify(data) + ';';
const passes = checks => Object.values(checks).every(Boolean);

test('matching staging configuration passes', () => {
  assert.ok(passes(checkStaging(web, api, env, source(config))));
});
test('unsafe or mismatched public settings fail', () => {
  for (const patch of [{ useBackend: false }, { apiBaseUrl: web }, { paymentProvider: 'mock' }, { apiKey: 'canary' }]) {
    assert.ok(!passes(checkStaging(web, api, env, source({ ...config, ...patch }))));
  }
  for (const patch of [{ NG_ALLOWED_HOSTS: '*' }, { TS_PUBLIC_API_BASE_URL: 'http://localhost/api' }]) {
    assert.ok(!passes(checkStaging(web, api, { ...env, ...patch }, source(config))));
  }
  assert.ok(!passes(checkStaging('http://web.qa.test', api, env, source(config))));
});
test('rejects arbitrary runtime JavaScript without evaluating it', () => {
  assert.ok(!passes(checkStaging(web, api, env, source(config) + 'throw Error();')));
});
