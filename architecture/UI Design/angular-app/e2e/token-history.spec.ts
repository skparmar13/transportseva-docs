import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

for (const code of ['s', 'oa', 'ta', 'tb']) {
  test('participant token history ' + code, async ({ page, baseURL }) => {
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
    await page.goto(portal + '/payments');
    await page.locator('[data-token-history]').click({ timeout: 35000 });
    await expect(page).toHaveURL(portal + '/payments/tokens', { timeout: 30000 });
    const rows = page.locator('[data-token-order]');
    const first = rows.first();
    await expect(first).toContainText('₹', { timeout: 35000 });
    const journey = qa.journeys[actor.role === 'transporter' ? 'transporter-transporter' : 'shipper-owner'];
    const card = rows.filter({ hasText: journey.booking.booking_reference });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(['s', 'ta'].includes(code) ? 'Load poster' : 'Carrier');
    await expect(card.locator('a')).toHaveAttribute('href', portal +
      (actor.role === 'transporter' ? '/requests' : '/bookings') + '?booking=' + journey.booking.uuid);
    const select = page.getByRole('combobox', { name: /Order status/ });
    await select.selectOption('paid');
    await expect(select).toBeEnabled({ timeout: 30000 });
    await expect(first.locator('.status-pill')).toHaveText('Paid');
    await page.locator('.page-toolbar a').click();
    await expect(page).toHaveURL(portal + '/payments', { timeout: 30000 });
  });
}
