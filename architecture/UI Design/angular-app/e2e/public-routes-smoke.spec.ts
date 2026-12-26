import { expect, test } from '@playwright/test';

const routes = ['', 'about', 'pricing', 'contact', 'blog', 'blog-post', 'careers', 'help-center',
  'privacy-policy', 'terms-conditions', 'refund-policy', 'newsletter/confirm', 'newsletter/unsubscribe'];

for (const route of routes) {
  test('public route /' + route, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && /ERROR|NG\d{4}/.test(message.text())) errors.push(message.text());
    });
    const response = await page.goto('/' + route);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/' + route);
    const destination = route === 'about' ? '/contact' : '/about';
    await page.locator('a[href="' + destination + '"]:visible').first().click();
    await expect(page).toHaveURL(url => url.pathname === destination);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
