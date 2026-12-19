import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

for (const code of ['s', 'ta']) {
  test('recover accepted offer after an interrupted booking (' + code + ')', async ({ page, baseURL }) => {
    test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
    const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8'));
    const actor = qa.actors.find((a: { code: string }) => a.code === code);
    const load = { uuid: 'b3c30ff5-cf3b-47c3-959b-85537d5806ce', load_id: 'LD-997742', viewer_is_owner: code === 's',
      pickup_city: 'Delhi', drop_city: 'Jaipur', material: 'QA cartons', budget: 20000, weight_tons: 2,
      vehicle_type: '32ft Trailer', posted_by_role: 'shipper', status: 'booked', applications_count: 1 };
    const app = { uuid: 'fad7ed38-1e29-4015-b13f-508511e7c661', load_uuid: load.uuid, applicant_role: 'transporter',
      applicant_name: 'QA Carrier', vehicle_reg_number: 'QA123', vehicle_type: load.vehicle_type,
      availability: 'Today', quoted_amount: 19000, status: 'accepted', accepted_amount: 19000 };
    const booking = { uuid: 'feff5321-2abb-4c95-a043-17822b225388', load_uuid: load.uuid, application_uuid: app.uuid,
      gross_freight: 19000, status: 'awaiting_tokens', commercial_agreement: { required: true, status: 'awaiting_acceptance' },
      owner_token_status: 'awaiting_payment', provider_token_status: 'awaiting_payment',
      owner_token_amount: 1500, provider_token_amount: 1200 };
    await page.goto('/auth/login');
    await page.locator('[name=identifier]').fill(actor.email);
    await page.locator('[name=password]').fill(qa.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL('/' + actor.role + '/dashboard', { timeout: 45000 });
    let writes = 0;
    await page.route(/\/api\/(loads\/|applications\/|marketplace-bookings)/, route => {
      const req = route.request();
      const url = new URL(req.url());
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
        'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': '*' } });
      if (req.method() !== 'GET') {
        expect(req.method()).toBe('POST');
        expect(url.pathname).toBe('/api/loads/' + load.uuid + '/applications/' + app.uuid + '/booking');
        writes++;
        return route.abort('failed');
      }
      if (url.pathname === '/api/marketplace-bookings') {
        expect(url.searchParams.get('load_uuid')).toBe(load.uuid);
        return route.fulfill({ json: { success: true, data: writes ? [booking] : [] } });
      }
      const data = url.pathname.endsWith(load.uuid) ? load : url.pathname.endsWith('/applications') ? [app] : [];
      return route.fulfill({ json: { success: true, data } });
    });
    await page.goto('/' + actor.role + '/load-board/' + load.uuid);
    const retry = page.getByRole('button', { name: 'Complete booking' });
    await expect(retry).toBeVisible();
    await expect(page.getByText('Booking created', { exact: true })).toHaveCount(0);
    await retry.click();
    await expect(page.getByRole('link', { name: 'Review commercial terms' })).toBeVisible();
    await expect(retry).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('Booking created', { exact: true })).toBeVisible();
    booking.commercial_agreement.status = 'agreed';
    if (code === 's') booking.owner_token_status = 'paid';
    else booking.provider_token_status = 'paid';
    await page.reload();
    await expect(page.getByText('Your token is paid. Waiting for the other party.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pay token' })).toHaveCount(0);
    await expect(page.getByText(/Booking confirmed/)).toHaveCount(0);
    booking.owner_token_status = booking.provider_token_status = 'paid';
    booking.status = 'confirmed';
    await page.getByRole('button', { name: 'Check again' }).click();
    await expect(page.getByText('Both tokens paid. Booking confirmed.')).toBeVisible();
    expect(writes).toBe(1);
  });
}
