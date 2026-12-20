import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

for (const code of ['s', 'oa', 'ta', 'tb']) {
  test('participant freight ledger ' + code, async ({ page, baseURL }) => {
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
    await page.locator('[data-freight-ledger]').click({ timeout: 35000 });
    await expect(page).toHaveURL(portal + '/payments/freight', { timeout: 30000 });
    const view = page.locator('article').filter({ hasText: /₹/ });
    await expect(page.locator('.totals .kpi-value')).toHaveCount(2, { timeout: 30000 });
    await expect(page.locator('.totals section').filter({ hasText: 'Verified by admin' })).toHaveCount(2);
    await expect(page.locator('.totals section').filter({ hasText: 'Released from review' })).toHaveCount(2);
    const direction = ['s','ta'].includes(code) ? 'Sent' : 'Received';
    await page.getByRole('button', { name: direction, exact: true }).click();
    await expect(view.first()).toContainText(direction, { timeout: 30000 });
    await expect(view.first().locator('a')).toHaveAttribute('href', new RegExp('^' + portal +
      (actor.role === 'transporter' ? '/requests' : '/bookings') + '\\?booking=[a-f0-9-]{36}(&receipt=[a-f0-9-]{36})?$'));
    await expect(page.locator('.page-toolbar').getByRole('link', { name: 'Platform fees', exact: true })).toHaveAttribute('href', portal + '/payments');
    await page.getByRole('button', { name: 'Booking balances' }).click();
    const side = direction === 'Sent' ? 'Payable' : 'Receivable';
    const filter = page.getByRole('button', { name: side, exact: true });
    await filter.click({ timeout: 35000 });
    const card = page.locator('[data-booking-balance]').first();
    await expect(card).toContainText(side, { timeout: 35000 });
    await expect(card).toContainText('Outstanding');
    await expect(card).toContainText('Pending confirmation');
    await expect(card).toContainText('Disputed receipts');
    await expect(card).toContainText('Cargo offset');
    await expect(card.locator('a')).toHaveAttribute('href', new RegExp('^' + portal +
      (actor.role === 'transporter' ? '/requests' : '/bookings') + '\\?booking=[a-f0-9-]{36}$'));
  });
}
