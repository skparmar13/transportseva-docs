import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

for (const [code, status, action] of [['s', 'expired', 'Repost'], ['ta', 'booked', 'Duplicate']]) {
  test(action + ' creates a separate load after review and rejects non-owner links', async ({ page, baseURL }) => {
    test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
    const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8'));
    const user = qa.actors.find((actor: { code: string }) => actor.code === code);
    const source = {
      uuid: 'b3c30ff5-cf3b-47c3-959b-85537d5806ce', load_id: 'LD-997742',
      viewer_is_owner: true, status, applications_count: 2, pickup_date: '2025-01-01',
      pickup_city: 'Delhi', drop_city: 'Jaipur', pickup_address: 'QA Yard', drop_address: 'QA Gate',
      material: 'QA cartons', vehicle_type: '32ft Trailer', weight_tons: '1.15', budget: '15000.00',
      notes: 'Private instructions', on_behalf_of_customer: 'QA Customer',
    };
    const writes: unknown[] = [];
    await page.route('**/api/loads**', async route => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
        'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': '*' } });
      const path = new URL(req.url()).pathname;
      if (req.method() !== 'GET') {
        writes.push([req.method(), path, req.postDataJSON()]);
        return route.fulfill({ status: 201, json: { success: true, data: {
          ...req.postDataJSON(), uuid: 'fad7ed38-1e29-4015-b13f-508511e7c661', load_id: 'LD-997743', status: 'open' } } });
      }
      await route.fulfill({ json: { success: true, data: path === '/api/loads' ? [source] : source,
        meta: { current_page: 1, last_page: 1, total: 1 } } });
    });
    await page.goto('/auth/login');
    await page.locator('[name=identifier]').fill(user.email);
    await page.locator('[name=password]').fill(qa.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL('/' + user.role + '/dashboard', { timeout: 45000 });
    await page.goto('/' + user.role + '/my-loads');
    await page.getByRole('button', { name: action, exact: true }).click();
    await expect(page.locator('app-post-load h1')).toContainText('New load from LD-997742');
    await expect(page.locator('[name=budget]')).toHaveValue('15000');
    await expect(page.locator('[name=notes]')).toHaveValue('');
    expect(writes).toHaveLength(0);
    await page.locator('[name=budget]').fill('17500');
    await page.getByRole('button', { name: 'Post Load to Marketplace' }).click();
    await expect(page.locator('app-post-load h3')).toContainText('LD-997743');
    expect(writes).toEqual([['POST', '/api/loads', {
      pickup_city: 'Delhi', drop_city: 'Jaipur', pickup_address: 'Delhi', drop_address: 'Jaipur',
      material: 'QA cartons', vehicle_type: '32ft Trailer', weight_tons: 1.15, budget: 17500,
      pickup_date: null, notes: null, on_behalf_of_customer: null,
    }]]);
    source.viewer_is_owner = false;
    await page.goto('/' + user.role + '/my-loads/' + source.uuid + '/copy');
    await expect(page).toHaveURL('/' + user.role + '/my-loads/' + source.uuid + '/copy');
    await expect(page.locator('app-post-load [role=alert]')).toContainText('unavailable to copy');
    await expect(page.locator('app-post-load form')).toHaveCount(0);
  });
}
