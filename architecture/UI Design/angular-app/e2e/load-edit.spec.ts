import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

for (const code of ['s', 'ta']) {
  test(`My Loads edits and stale application conflict with a simulated load API (${code})`, async ({ page }) => {
    const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8'));
    const user = qa.actors.find((actor: { code: string }) => actor.code === code);
    const load = {
      uuid: 'b3c30ff5-cf3b-47c3-959b-85537d5806ce', load_id: 'LD-997742',
      viewer_is_owner: true, status: 'open', applications_count: 0,
      pickup_city: 'Delhi', drop_city: 'Jaipur', pickup_address: 'QA Yard', drop_address: 'QA Gate',
      material: 'QA cartons', vehicle_type: '32ft Trailer', weight_tons: '1.15', budget: '15000.00',
      notes: 'Handle carefully', on_behalf_of_customer: code === 'ta' ? 'QA Customer' : null,
    };
    let writes = 0;
    await page.route('**/api/loads**', async route => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
        'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT',
        'Access-Control-Allow-Headers': '*', } });
      if (req.method() === 'PUT') {
        writes++;
        expect(new URL(req.url()).pathname).toBe('/api/loads/' + load.uuid);
        expect(req.postDataJSON()).toMatchObject({ pickup_address: 'QA Yard', drop_address: 'QA Gate',
          notes: load.notes, on_behalf_of_customer: load.on_behalf_of_customer, weight_tons: 1.15, budget: 16000 });
        if (writes > 1) return route.fulfill({ status: 409, json: { success: false, message: 'Application received' } });
        Object.assign(load, req.postDataJSON());
      }
      const list = new URL(req.url()).pathname === '/api/loads';
      await route.fulfill({ json: { success: true, data: list ? [load] : load,
        meta: { current_page: 1, last_page: 1, total: 1 } } });
    });
    await page.goto('/auth/login');
    await page.locator('[name=identifier]').fill(user.email);
    await page.locator('[name=password]').fill(qa.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL('/' + user.role + '/dashboard', { timeout: 45000 });
    const list = '/' + user.role + '/my-loads';
    await page.goto(list);
    for (const attempt of [1, 2]) {
      await page.getByRole('button', { name: 'Edit', exact: true }).click();
      const budget = page.locator('input[name=budget]');
      await expect(budget).toHaveValue(attempt === 1 ? '15000' : '16000');
      await budget.fill('16000');
      await page.getByRole('button', { name: 'Save Changes' }).click();
      if (attempt === 1) await expect(page).toHaveURL(list);
    }
    await expect(page.locator('app-post-load [role=alert]')).toContainText('unavailable for editing');
    await expect(page.locator('app-post-load form')).toHaveCount(0);
    expect(writes).toBe(2);
    load.status = 'booked';
    await page.goto(list);
    await expect(page.locator('app-my-loads tbody tr')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  });
}
