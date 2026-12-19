import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

test('shipper has read-only access to another open load and cannot enter the carrier portal', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
  const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8'));
  const actor = qa.actors.find((a: { code: string }) => a.code === 's');
  await page.goto('/auth/login');
  await page.locator('[name=identifier]').fill(actor.email);
  await page.locator('[name=password]').fill(qa.password);
  await page.getByRole('button', { name: /^log in$/i }).click();
  await expect(page).toHaveURL('/shipper/dashboard', { timeout: 45000 });
  const id = 'b3c30ff5-cf3b-47c3-959b-85537d5806ce';
  const requests: string[] = [];
  await page.route('**/api/loads/' + id + '**', route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
      'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': '*' } });
    requests.push(req.method() + ' ' + new URL(req.url()).pathname);
    return route.fulfill({ json: { success: true, data: { uuid: id, load_id: 'LD-997742', viewer_is_owner: false,
      pickup_city: 'Delhi', drop_city: 'Jaipur', material: 'QA cartons', budget: 20000, weight_tons: 2,
      vehicle_type: '32ft Trailer', posted_by_role: 'shipper', status: 'open' } } });
  });
  await page.goto('/shipper/load-board/' + id);
  await expect(page.locator('app-load-details h1')).toContainText('LD-997742');
  await expect(page.getByRole('button', { name: /apply for this load|cancel load/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Back to Loads/ })).toHaveAttribute('href', '/shipper/my-loads');
  await page.goto('/transporter/load-board/' + id);
  await expect(page).toHaveURL('/shipper/dashboard');
  expect(requests).toEqual(['GET /api/loads/' + id]);
});
