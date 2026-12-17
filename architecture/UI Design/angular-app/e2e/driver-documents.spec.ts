import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('linked and revoked drivers see only their current records', async ({ page }) => {
  const journey = JSON.parse(await readFile('.local-runtime/driver-trips-20261215/journey.json', 'utf8'));
  for (const [index, driver] of journey.drivers.entries()) {
    await page.goto('/auth/login');
    await page.locator('input[name=identifier]').fill(driver.email);
    await page.locator('input[name=password]').fill(journey.password);
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL(/\/driver\/trips/);
    await page.goto('/driver/documents');
    if (index === 0) {
      await expect(page.locator('[data-driver-document-record]')).toHaveCount(1);
      await expect(page.locator('[data-driver-document-record]')).toContainText('Original files are not available');
      await expect(page.locator('[data-driver-document-record]')).not.toContainText(driver.record.license_number);
      await expect(page.locator('[data-driver-documents] a[download]')).toHaveCount(0);
    } else {
      await expect(page.locator('[data-driver-documents-empty]')).toBeVisible();
    }
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  }
});
