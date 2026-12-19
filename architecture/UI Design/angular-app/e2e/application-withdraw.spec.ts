import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

test('applicant can cancel the prompt or confirm a final withdrawal', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
  const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8'));
  const actor = qa.actors.find((a: { code: string }) => a.code === 'ta');
  const load = { uuid: 'b3c30ff5-cf3b-47c3-959b-85537d5806ce', load_id: 'LD-997742', viewer_is_owner: false,
    pickup_city: 'Delhi', drop_city: 'Jaipur', material: 'QA cartons', budget: 20000, weight_tons: 2,
    vehicle_type: '32ft Trailer', posted_by_role: 'shipper', status: 'applications_received' };
  const app = { uuid: 'fad7ed38-1e29-4015-b13f-508511e7c661', load_uuid: load.uuid, applicant_role: 'transporter',
    applicant_name: 'QA Carrier', vehicle_reg_number: 'QA123', vehicle_type: load.vehicle_type,
    availability: 'Today', quoted_amount: 19000, status: 'negotiating' };
  let writes = 0;
  await page.route('**/api/applications/*/offers**', route => route.fulfill({ json: { success: true, data: [] } }));
  await page.route('**/api/loads/' + load.uuid + '**', route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
      'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': '*' } });
    const path = new URL(req.url()).pathname;
    if (req.method() !== 'GET') {
      expect(req.method()).toBe('POST');
      expect(path).toBe('/api/loads/' + load.uuid + '/applications/' + app.uuid + '/withdraw');
      writes++;
      app.status = 'withdrawn';
      return route.fulfill({ json: { success: true, data: app } });
    }
    return route.fulfill({ json: { success: true, data: path.endsWith('/applications') ? [app] : load } });
  });
  await page.goto('/auth/login');
  await page.locator('[name=identifier]').fill(actor.email);
  await page.locator('[name=password]').fill(qa.password);
  await page.getByRole('button', { name: /^log in$/i }).click();
  await expect(page).toHaveURL('/transporter/dashboard', { timeout: 45000 });
  await page.goto('/transporter/load-board/' + load.uuid);
  const withdraw = page.getByRole('button', { name: 'Withdraw application', exact: true });
  await withdraw.click();
  await expect(page.getByText(/cannot apply again/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(writes).toBe(0);
  await withdraw.click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Withdrawn', { exact: true }).first()).toBeVisible();
  await expect(withdraw).toHaveCount(0);
  expect(writes).toBe(1);
});
