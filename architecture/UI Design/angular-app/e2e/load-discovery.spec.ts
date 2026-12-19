import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });
for (const code of ['ta', 'oa']) {
  test('load board filters and clears with live local data for ' + code, async ({ page, baseURL }) => {
    test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
    const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8'));
    const actor = qa.actors.find((a: { code: string }) => a.code === code);
    await page.goto('/auth/login');
    await page.locator('[name=identifier]').fill(actor.email);
    await page.locator('[name=password]').fill(qa.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL('/' + actor.role + '/dashboard', { timeout: 45000 });
    const board = page.locator('app-load-board');
    const pageResult = (query: string | null) => page.waitForResponse(r => {
      const url = new URL(r.url());
      return r.request().method() === 'GET' && url.pathname === '/api/loads'
        && url.searchParams.get('board') === 'true' && url.searchParams.get('q') === query;
    });
    const first = pageResult(null);
    await page.goto('/' + actor.role + '/load-board');
    const data = await (await first).json();
    expect(data.success).toBe(true);
    expect(data.data.length).toBeGreaterThan(0);
    expect(data.data.every((load: any) => load.viewer_is_owner === false)).toBeTruthy();
    const row = data.data[0];
    const search = board.getByRole('searchbox');
    await board.getByLabel('Pickup City').fill(row.pickup_city);
    await board.getByLabel('Drop City').fill(row.drop_city);
    await board.getByRole('combobox').selectOption(row.vehicle_type);
    const displayedId = '#' + row.load_id;
    const found = pageResult(displayedId);
    await search.fill(displayedId);
    expect((await (await found).json()).meta.total).toBe(1);
    await expect(board.locator('.load-card')).toHaveCount(1);
    await expect(board.locator('.load-card-id')).toHaveText(displayedId);
    const capacity = board.getByLabel('Max payload (tonnes)');
    const pickupDate = board.getByLabel('Pickup Date');
    await capacity.fill('0');
    await expect(board.getByRole('alert')).toContainText('decimal places');
    const exactWeight = String(row.weight_tons);
    const filtered = (date: string | null) => page.waitForResponse(r => {
      const url = new URL(r.url());
      return r.request().method() === 'GET' && url.pathname === '/api/loads'
        && url.searchParams.get('max_weight_tons') === exactWeight
        && url.searchParams.get('pickup_date') === date && url.searchParams.get('q') === displayedId;
    });
    const match = filtered(null);
    await capacity.fill(exactWeight);
    expect((await (await match).json()).meta.total).toBe(1);
    const day = row.pickup_date || await pickupDate.getAttribute('min');
    const byDate = filtered(day);
    await pickupDate.fill(day!);
    expect((await (await byDate).json()).meta.total).toBe(row.pickup_date ? 1 : 0);
    await pickupDate.fill('');
    await search.fill('QA-no-match-' + Date.now());
    await expect(board.locator('.empty-state')).toBeVisible();
    await board.getByRole('button', { name: 'Clear filters' }).click();
    await expect(search).toHaveValue('');
    await expect(capacity).toHaveValue('');
    await expect(pickupDate).toHaveValue('');
    await expect(board.locator('.load-card')).toHaveCount(data.data.length);
    if (data.meta.last_page > 1) {
      await board.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(board.locator('nav')).toContainText('Page 2 of');
      await board.getByRole('button', { name: 'Previous', exact: true }).click();
      await expect(board.locator('.load-card-id').first()).toHaveText(displayedId);
    }
    const matches = page.waitForResponse(r => r.request().method() === 'GET'
      && new URL(r.url()).pathname === '/api/loads' && new URL(r.url()).searchParams.get('fleet_match') === 'true');
    await board.getByRole('checkbox', { name: 'Matches my fleet' }).check();
    const rows = (await (await matches).json()).data;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((item: any) => item.fleet_match === true && !item.viewer_is_owner)).toBe(true);
    await expect(board.getByText('Matching vehicle available', { exact: true })).toHaveCount(rows.length);
    const target = rows.find((item: any) => !item.viewer_application_status);
    expect(target).toBeDefined();
    const vehicles = page.waitForResponse(r => r.request().method() === 'GET'
      && new URL(r.url()).pathname === '/api/marketplace-vehicles' && new URL(r.url()).searchParams.get('load_uuid') === target.uuid);
    await board.locator('.load-card').filter({ hasText: target.load_id }).getByRole('button').click();
    const fleet = (await (await vehicles).json()).data;
    expect(fleet.length).toBeGreaterThan(0);
    expect(fleet.every((v: any) => v.vehicle_type === target.vehicle_type && !v.is_busy
      && v.status === 'available' && Number(v.matching_capacity_tons) >= Number(target.weight_tons))).toBe(true);
    await page.getByRole('button', { name: 'Apply for this Load' }).click();
    const options = page.locator('select[name=vehicleRegNumber] option:not([disabled])');
    await expect(options).toHaveCount(fleet.length);
    for (const v of fleet) await expect(options.filter({ hasText: v.registration_number })).toHaveCount(1);
  });
}
