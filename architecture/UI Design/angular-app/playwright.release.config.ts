import { defineConfig } from '@playwright/test';

const baseURL = 'http://localhost:4311';
process.env.TS_BROWSER_QA = '1';
process.env.TS_SMS_SANDBOX = 'true';
process.env.TS_EMAIL_OTP_SANDBOX = 'true';
process.env.LARAVEL_STORAGE_PATH = 'C:/laragon/www/ts/transportseva-api/.phpunit.cache/release-browser-files';

export default defineConfig({
  testDir: './e2e',
  testMatch: ['isolated-booking.spec.ts', 'public-routes-smoke.spec.ts'],
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: 'test-results/release-browser',
  reporter: [['list'], ['json', { outputFile: 'test-results/release-browser.json' }]],
  use: { baseURL, channel: 'chrome', headless: true, screenshot: 'off', trace: 'off', video: 'off' },
  webServer: [
    { command: 'node e2e/support/release-server.mjs', url: baseURL + '/auth/login', reuseExistingServer: false },
    {
      command: 'php -d zend_extension=opcache -d opcache.enable_cli=1 -S 127.0.0.1:8098 e2e/support/isolated-booking.php',
      url: 'http://127.0.0.1:8098/up', reuseExistingServer: false,
      env: {
        APP_ENV: 'testing', DB_DATABASE: 'ts_release_browser_20261227_test', DB_HOST: '127.0.0.1',
        DB_URL: '', TS_PAYMENT_PROVIDER: 'mock', CORS_ALLOWED_ORIGINS: baseURL,
        MAIL_MAILER: 'array', QUEUE_CONNECTION: 'null', CACHE_STORE: 'array', SESSION_DRIVER: 'array',
      },
    },
  ],
});
