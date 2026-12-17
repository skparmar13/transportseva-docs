import { test, expect } from '@playwright/test';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('home and pricing describe the marketplace in both languages', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('app-home');
  await expect(home.locator('.service-card')).toHaveCount(4);
  await expect(home.locator('#current-loads')).toBeVisible();
  await expect(home.locator('.testimonials')).toBeVisible();
  await expect(home).not.toContainText(/Live GPS|Download App|Lowest Freight|market\./i);
  await home.locator('#solutions a').click();
  const pricing = page.locator('app-pricing');
  await expect(pricing).toContainText('No monthly subscription');
  await expect(pricing).toContainText('directly from the shipper to the carrier');
  await expect(pricing).not.toContainText(/Starter|Enterprise|Professional|pricing\.model/);
  await expect(pricing.locator('.pricing-card a')).toHaveAttribute('href', '/auth/signup');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /without a subscription/);
  await page.locator('.lang-switch:visible').first().click();
  await expect(pricing).toContainText('अपना प्लेटफ़ॉर्म शुल्क');
  await expect(pricing).not.toContainText(/स्टार्टर|एंटरप्राइज़|pricing\.model/);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await pricing.evaluate(el => el.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.goto('/');
  await expect(home).toContainText('लोड पोस्ट करें');
  await expect(home).not.toContainText('market.');
});
