import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function origin(value) {
  try {
    const url = new URL(value);
    return url.origin === value && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/.test(value);
  } catch {
    return false;
  }
}

export function checkStaging(frontend, api, env, source) {
  // Inspect the JSON assignment without executing an artifact or logging its contents.
  const match = source.match(/^\s*(?:\/\/[^\n]*\n\s*)*window\.TRANSPORTSEVA_CONFIG\s*=\s*(\{[\s\S]*\})\s*;\s*$/);
  let config;
  try {
    config = match && JSON.parse(match[1]);
  } catch {
    config = null;
  }
  return {
    'Explicit HTTPS origins': origin(frontend) && origin(api),
    'SSR host allowlist': origin(frontend) && env.NG_ALLOWED_HOSTS === new URL(frontend).hostname,
    'SSR API URL': origin(api) && env.TS_PUBLIC_API_BASE_URL === api + '/api',
    'Browser API URL': origin(api) && config?.apiBaseUrl === api + '/api',
    'Backend mode and provider': config?.useBackend === true && config?.paymentProvider === 'cashfree',
    'Public runtime keys only': !!config && Object.keys(config).sort().join(',') === 'apiBaseUrl,paymentProvider,useBackend',
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [frontend, api, file = 'dist/angular-app/browser/runtime-config.js'] = process.argv.slice(2);
  try {
    const checks = checkStaging(frontend, api, process.env, readFileSync(file, 'utf8'));
    for (const [name, passed] of Object.entries(checks)) console.log(passed ? 'PASS' : 'BLOCKED', name);
    if (!Object.values(checks).every(Boolean)) process.exitCode = 1;
  } catch {
    console.error('BLOCKED Unable to inspect the browser runtime artifact.');
    process.exitCode = 1;
  }
}
