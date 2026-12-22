import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

test('review queue keeps case text private until opened and requires a closure note', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:4300', 'Local UI fixtures only');
  await page.addInitScript(() => localStorage.setItem('transportseva.access_token', 'fixture-only'));
  let status = 'submitted';
  const changes: string[] = [];
  const id = '00000000-0000-4000-8000-000000000123';
  await page.route('**/api/**', route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const reply = (data: unknown) => route.fulfill({json:{success:true, data}});
    if (path === '/api/auth/me') return reply({
      uuid:'qa-reviewer', full_name:'QA Reviewer', email:'reviewer@example.test', role:'admin', status:'active',
      staff_access:{enforced:true,ready:true,role_code:'SUPER_ADMIN',routes:['dashboard','safety-reports','access'],
        permissions:['admin.dashboard.view','support.tickets.manage','marketplace.disputes.resolve']},
    });
    if (path === '/api/admin/dashboard') return reply({
      dashboard_type:'admin', generated_at:'2026-12-22T09:00:00Z', sections:['safety'],
      totals:{submitted_safety_reports:1,safety_reports_under_review:0}, recent_activity:[],
    });
    if (path === '/api/admin/safety-reports') return reply({page:1,last_page:1,total:1,rows:[{
      uuid:id, category:'payment_scam', target_type:'booking', reference:'QA-BK-1', status, created_at:'2026-12-21T09:00:00Z',
    }]});
    if (path === '/api/admin/safety-reports/' + id) {
      if (req.method() === 'PATCH') {
        const body = req.postDataJSON();
        status = body.status;
        changes.push(status);
        if (status === 'closed') expect(body.review_note).toBe('Reviewed the simulated incident.');
        return reply({uuid:id,status});
      }
      return reply({uuid:id,status,description:'Simulated confidential concern',subject_uuid:'subject',target_uuid:'record'});
    }
    return reply([]);
  });
  await page.goto('/admin/dashboard');
  const submitted = page.locator('[data-metric="submitted_safety_reports"]');
  await expect(submitted.locator('.kpi-value')).toHaveText('1');
  await expect(page.locator('[data-metric="pending_bank_reviews"]')).toHaveCount(0);
  const filtered = page.waitForRequest(req => req.url().includes('/api/admin/safety-reports?') &&
    new URL(req.url()).searchParams.get('status') === 'submitted');
  await submitted.click();
  await filtered;
  await expect(page).toHaveURL(/safety-reports\?status=submitted$/);
  const filter = page.getByRole('combobox', {name: 'Status'});
  await expect(filter).toHaveValue('submitted');
  await filter.selectOption('');
  await expect(page).toHaveURL(/\/admin\/safety-reports$/);
  const card = page.locator('article').filter({hasText:'QA-BK-1'});
  await expect(card).toBeVisible();
  await expect(card).not.toContainText('Simulated confidential concern');
  const review = card.getByRole('button', {name:'Review report'});
  await review.click();
  await expect(card).toContainText('Simulated confidential concern');
  await card.getByRole('button', {name:'Start review'}).click();
  await expect(card).toContainText('Under review');
  await review.click();
  const close = card.getByRole('button', {name:'Close report'});
  await expect(close).toBeDisabled();
  await card.locator('textarea').fill('Reviewed the simulated incident.');
  await close.click();
  await expect(card).toContainText('Closed');
  await expect(card).not.toContainText('Simulated confidential concern');
  expect(changes).toEqual(['under_review','closed']);
});

for (const code of ['s', 'oa', 'ta']) {
  test('confidential report for ' + code, async ({ page, baseURL }) => {
    test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
    test.setTimeout(210000);
    const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-20261219a.json', 'utf8'));
    const actor = qa.actors.find((a: { code: string }) => a.code === code);
    const transporter = actor.role === 'transporter';
    const { booking } = qa.journeys[transporter ? 'transporter-transporter' : 'shipper-owner'];
    const portal = '/' + actor.role;
    const bookingUrl = portal + (transporter ? '/requests' : '/bookings') + '?booking=' + booking.uuid;
    await page.goto('/auth/login');
    await page.locator('[name=identifier]').fill(actor.email);
    await page.locator('[name=password]').fill(qa.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL(portal + '/dashboard', { timeout: 45000 });
    await page.goto(portal + '/safety-reports');
    await expect(page.getByRole('heading', { name: 'My safety reports' })).toBeVisible({timeout:30000});
    await expect(page.locator('article').first().or(page.getByText('No matching reports.'))).toBeVisible({timeout:30000});
    let sent = 0;
    await page.route('**/api/account/safety-reports*', route => {
      const req = route.request();
      const row = {uuid: '00000000-0000-4000-8000-000000000001', category:'payment_scam', target_type:'booking',
        reference:booking.booking_reference, created_at:'2026-12-21T10:00:00Z', status:'submitted'};
      if (req.method() === 'POST') {
        sent++;
        expect(req.postDataJSON()).toEqual({target_type:'booking', target_uuid:booking.uuid,
          category:'payment_scam', description:'Simulated safety report for local QA'});
        return route.fulfill({status:201, json:{success:true, data:{uuid:row.uuid}}});
      }
      return route.fulfill({json:{success:true, data:{rows:[row], page:1, last_page:1, total:1}}});
    });
    await page.goto(bookingUrl);
    await expect(page.locator('[data-booking-trip-link]')).toBeVisible({timeout:30000});
    await expect(page.locator('app-safety-report')).toBeAttached();
    await page.locator('[data-report-safety]').click({timeout:30000});
    const modal = page.locator('app-safety-report app-modal');
    await modal.locator('select').selectOption('payment_scam');
    await modal.locator('textarea').fill('Simulated safety report for local QA');
    await modal.locator('[data-submit-safety]').click();
    await modal.getByRole('link', {name:'View my reports'}).click({timeout:30000});
    await expect(page).toHaveURL(portal + '/safety-reports',{timeout:45000});
    await expect(page.locator('article')).toContainText(booking.booking_reference);
    await expect(page.locator('article')).toContainText('Submitted');
    await expect(page.locator('article')).not.toContainText('Simulated safety report');
    expect(sent).toBe(1);
  });
}
