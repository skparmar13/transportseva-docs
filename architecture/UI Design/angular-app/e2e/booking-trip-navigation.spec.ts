import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

for (const code of ['s', 'oa', 'ta', 'tb']) {
  test('booking to trip and back for ' + code, async ({ page, baseURL }) => {
    test.skip(!['http://localhost:4300', 'http://localhost:4311'].includes(baseURL ?? ''), 'Local QA only');
    await page.route('**/api/**', route => {
      const request = route.request();
      const url = new URL(request.url());
      const read = ['GET', 'OPTIONS', 'HEAD'].includes(request.method());
      const login = request.method() === 'POST' && url.pathname === '/api/auth/login';
      return url.origin === 'http://localhost:8080' && (read || login)
        ? route.continue() : route.abort();
    });
    test.setTimeout(210000);
    const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-20261219a.json', 'utf8'));
    const actor = qa.actors.find((a: { code: string }) => a.code === code);
    const transporter = actor.role === 'transporter';
    const { booking, load } = qa.journeys[transporter ? 'transporter-transporter' : 'shipper-owner'];
    const portal = '/' + actor.role;
    const bookingUrl = portal + (transporter ? '/requests' : '/bookings') + '?booking=' + booking.uuid;
    await page.goto('/auth/login');
    await page.locator('[name=identifier]').fill(actor.email);
    await page.locator('[name=password]').fill(qa.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL(portal + '/dashboard', { timeout: 45000 });
    const lists: string[] = [];
    const panels: string[] = [];
    const origin = Date.now();
    if (process.env['TRIP_TIMING']) {
      for (const event of ['request', 'requestfinished', 'requestfailed'] as const) {
        const log = (req: import('@playwright/test').Request) => {
          const path = new URL(req.url()).pathname;
          if (path.startsWith('/api/')) console.log(Date.now() - origin, event, req.method(), path.replace(/[a-f0-9-]{36}/gi, ':id'));
        };
        if (event === 'request') page.on('request', log);
        else if (event === 'requestfinished') page.on('requestfinished', log);
        else page.on('requestfailed', log);
      }
    }
    page.on('request', req => {
      const url = new URL(req.url());
      if (/\/marketplace-bookings\/[^/]+\/(consignment|transport-documents|commercial-terms|direct-payments|dispatch-checks)$/.test(url.pathname)) panels.push(url.pathname);
      if (req.method() === 'GET' && url.pathname.endsWith('/marketplace-bookings')) lists.push(url.search);
    });
    await page.goto(bookingUrl);
    const card = page.locator('.card-body').filter({ hasText: booking.booking_reference }).first();
    await expect(card).toContainText(load.pickup_city + ' → ' + load.drop_city, { timeout: 60000 });
    await expect(card).toContainText(load.material);
    await expect(card).toContainText(load.load_id);
    await expect(card).toContainText(['s', 'ta'].includes(code) ? 'You posted this load' : 'You are the carrier');
    const trip = card.locator('[data-booking-trip-link]');
    await expect(trip).toHaveAttribute('href', portal + '/trips/' + booking.uuid);
    const expanded = card.getByRole('button', { name: 'Hide Details' });
    await expect(expanded).toBeVisible({ timeout: 60000 });
    const started = Date.now();
    if (process.env['TRIP_TIMING']) console.log(started - origin, 'click trip');
    await trip.click();
    await expect(page).toHaveURL(portal + '/trips/' + booking.uuid, { timeout: 60000 });
    const back = page.locator('[data-trip-booking-link]');
    await expect(back).toHaveAttribute('href', bookingUrl, { timeout: 30000 });
    console.log(code, 'trip opened in', Date.now() - started, 'ms');
    expect(panels, 'automatic panel requests must yield to trip navigation').toEqual([]);
    await back.click();
    await expect(page).toHaveURL(bookingUrl, { timeout: 60000 });
    await expect(expanded).toBeVisible({ timeout: 60000 });
    expect(lists).toHaveLength(0);
    await expect(card.locator('app-booking-commercial-terms')).toBeAttached({ timeout: 10000 });
    if (code === 's') {
      await page.getByRole('button', { name: 'All bookings', exact: true }).click();
      const box = page.getByRole('searchbox', { name: /Booking or load reference/ });
      await box.fill(booking.booking_reference);
      await box.press('Enter');
      await expect(card).toBeVisible({ timeout: 60000 });
      await expect(page.getByRole('status').filter({ hasText: /^Bookings · 1$/ })).toBeVisible();
      expect(new URLSearchParams(lists.at(-1)).get('search')).toBe(booking.booking_reference);
      await box.fill('no-such-booking-zz000');
      await box.press('Enter');
      await expect(page.getByText('No matching bookings')).toBeVisible({ timeout: 30000 });
      await page.getByRole('button', { name: 'Clear', exact: true }).click();
      await expect(box).toHaveValue('');
      await expect(page.locator('[data-booking-trip-link]').first()).toBeVisible({ timeout: 30000 });
    }
  });
}
