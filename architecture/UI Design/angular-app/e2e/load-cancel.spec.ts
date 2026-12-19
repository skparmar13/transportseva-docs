import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ screenshot: 'off', trace: 'off', video: 'off' });

test('owner cancels a fresh local QA load and sees its retained reason after reload', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:4300', 'Local QA only');
  const qa = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8'));
  await page.goto('/auth/login');
  await page.locator('[name=identifier]').fill(qa.actors.find((a: {code:string}) => a.code === 's').email);
  await page.locator('[name=password]').fill(qa.password);
  await page.getByRole('button', { name: /^log in$/i }).click();
  await expect(page).toHaveURL('/shipper/dashboard', { timeout: 45000 });
  const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token'));
  const response = await page.request.post('http://localhost:8080/api/loads', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    data: { pickup_city: 'Delhi', drop_city: 'Jaipur', material: 'QA cancellation ' + Date.now(),
      weight_tons: 2, budget: 9000, vehicle_type: 'Open Body Truck' },
  });
  expect(response.status()).toBe(201);
  const { data } = await response.json();
  await page.goto('/shipper/load-board/' + data.uuid);
  const cancel = page.getByRole('button', { name: 'Cancel load', exact: true });
  await cancel.click();
  const confirm = page.getByRole('button', { name: 'Confirm cancellation' });
  await expect(confirm).toBeDisabled();
  const reason = 'Synthetic QA cancellation ' + data.load_id;
  await page.locator('[name=cancelReason]').fill(reason);
  await confirm.click();
  await expect(page.getByText(reason, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(reason, { exact: true })).toBeVisible();
  await expect(cancel).toHaveCount(0);
});
