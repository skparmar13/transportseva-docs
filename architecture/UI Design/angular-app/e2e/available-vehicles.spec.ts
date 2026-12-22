import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

for (const code of ['s', 'oa', 'ta']) {
  test('available vehicle marketplace ' + code, async ({ page, baseURL }) => {
    test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
    test.setTimeout(150000);
    const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-20261219a.json', 'utf8'));
    const actor = qa.actors.find((a: { code: string }) => a.code === code);
    const portal = '/' + actor.role;
    await page.goto('/auth/login');
    await page.locator('[name=identifier]').fill(actor.email);
    await page.locator('[name=password]').fill(qa.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL(portal + '/dashboard', { timeout: 45000 });
    const url = portal + '/available-vehicles';
    await page.locator('nav a[href="' + url + '"]').click({ timeout: 30000 });
    await expect(page).toHaveURL(url, { timeout: 30000 });
    await expect(page.getByText(/^Results ·/)).toBeVisible({ timeout: 30000 });
    const vehicle = { uuid: 'qa-listing', pickup_city: 'Delhi', drop_city: 'Jaipur', vehicle_type: '32ft Trailer',
      available_on: '2030-01-01', capacity_tons: '18.50', provider_kyc_approved: true };
    let published = false;
    let invited = false;
    // Exercise mutations against local browser fixtures. Never publish a QA truck or contact a real provider.
    await page.route(/\/api\/vehicle-listings(?:[/?]|$)/, async route => {
      const req = route.request();
      const target = new URL(req.url());
      const view = target.searchParams.get('view');
      const reply = (data: unknown) => route.fulfill({ json: { success: true, data } });
      const rows = (items: unknown[]) => reply({ page: 1, last_page: 1, total: items.length, rows: items });
      if (req.method() === 'DELETE') { published = false; return reply(null); }
      if (req.method() === 'POST') {
        if (target.pathname.endsWith('/invitations')) {
          expect(req.postDataJSON().load_uuid).toBe('qa-load');
          invited = true;
        } else {
          expect(req.postDataJSON().vehicle_uuid).toBe('qa-vehicle');
          published = true;
        }
        return reply(null);
      }
      if (target.pathname.endsWith('/loads')) return rows([{ uuid: 'qa-load', load_reference: 'LD-QA', weight_tons: '10', material: 'Steel' }]);
      if (view === 'mine') return rows(published ? [{ ...vehicle, registration_number: 'QA123', visible: true }] : []);
      if (view === 'invitations') return rows([{ ...vehicle, poster_kyc_approved: true, invitation_uuid: 'i', load_uuid: 'qa-load', load_reference: 'LD-QA' }]);
      return rows([vehicle]);
    });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    if (code !== 'oa') {
      await page.locator('input[name=pickup]').fill('Delhi');
      await page.locator('form').getByRole('button', { name: 'Search', exact: true }).click();
      await expect(page.locator('[data-business-kyc]')).toHaveText('Business KYC approved');
      await expect(page.locator('[data-listing]')).toContainText('Carrier');
      await button('Match my loads').click();
      await button('Invite to apply').click();
      await expect(page.getByText(/Invitation sent/)).toBeVisible();
      expect(invited).toBe(true);
    }
    if (code !== 's') {
      await page.route('**/api/marketplace-vehicles', route => route.fulfill({ json: { success: true,
        data: [{ ...vehicle, uuid: 'qa-vehicle', registration_number: 'QA123', status: 'available' }] } }));
      await button('My listings').click();
      await button('List a vehicle').click();
      await page.locator('select[name=vehicle]').selectOption('qa-vehicle');
      await page.locator('input[name=from]').fill('Delhi');
      await page.locator('input[name=to]').fill('Jaipur');
      await button('Publish listing').click();
      await expect(page.locator('[data-listing]')).toContainText('QA123');
      await expect(page.locator('[data-business-kyc]')).toHaveCount(0);
      expect(published).toBe(true);
      await button('Withdraw').click();
      await button('Confirm withdrawal').click();
      await expect(page.getByText('Listing withdrawn.')).toBeVisible();
      expect(published).toBe(false);
      await button('Invitations').click();
      await expect(page.locator('[data-listing] a')).toHaveAttribute('href', portal + '/load-board/qa-load');
      await expect(page.locator('[data-listing]')).toContainText('Load poster');
      await expect(page.locator('[data-business-kyc]')).toHaveText('Business KYC approved');
    }
  });
}
