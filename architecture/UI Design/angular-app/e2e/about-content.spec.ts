import { test, expect } from '@playwright/test';

test('About displays published content and restores the platform overview on withdrawal', async ({ page }) => {
  let published = true;
  await page.route('**/api/public/cms*', route => route.fulfill({json: {success: true, data: {
    page: 1, last_page: 1, rows: published ? [{id: 'about', type: 'Public Page', section: 'About page',
      language: 'English', status: 'Published', title: 'Our freight platform', summary: 'Company overview',
      body: '<p>Published company story</p>', seoTitle: 'TransportSeva company profile'}] : []
  }}}));
  await page.goto('/pricing');
  await page.locator('a[href="/about"]:visible').first().click();
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Our freight platform');
  await expect(page.locator('.managed-page-body')).toHaveText('Published company story');
  await expect(page).toHaveTitle('TransportSeva company profile');
  published = false;
  await page.goto('/pricing');
  await page.locator('a[href="/about"]:visible').first().click();
  await expect(page.getByRole('heading', {name: 'How TransportSeva works'})).toBeVisible();
  await expect(page.locator('.managed-page-body')).toHaveCount(0);
  await expect(page).toHaveTitle('About TransportSeva');
});
