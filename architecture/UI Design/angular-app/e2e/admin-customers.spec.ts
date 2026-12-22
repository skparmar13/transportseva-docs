import {test, expect} from '@playwright/test';

test.use({trace:'off', screenshot:'off', video:'off'});

for (const directory of ['customers', 'transporters']) {
const transporter = directory === 'transporters';
test(directory + ' directory searches, pages and blocks direct access after revocation', async ({page, baseURL}) => {
  test.skip(baseURL !== 'http://localhost:4300', 'Local simulated staff only');
  await page.addInitScript(() => localStorage.setItem('transportseva.access_token', 'fixture-only'));
  let granted = true;
  let requests = 0;
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    const reply = (data:unknown) => route.fulfill({json:{success:true,data}});
    if (url.pathname === '/api/auth/me') return reply({
      uuid:'qa-admin',full_name:'QA Admin',email:'qa@example.test',role:'admin',status:'active',
      staff_access:{ready:true,enforced:false,role_code:'SUPER_ADMIN',routes:['access',directory],
        permissions:granted ? ['admin.' + directory + '.view', ...(transporter ? ['marketplace.bookings.view'] : [])] : []}
    });
    if (url.pathname === '/api/admin/' + directory) {
      requests++;
      const current = Number(url.searchParams.get('page'));
      const search = url.searchParams.get('search');
      const empty = search && search !== 'Sample';
      return reply({page:current,last_page:empty ? 1 : 2,total:empty ? 0 : 21,rows:empty ? [] : [{
        uuid:'record'+current,...(transporter ? {vehicles:8,in_transit:2} : {}), name:(search || (transporter ? 'Fleet' : 'Shipper'))+' '+current,email:'qa@example.test',phone:null,
        status:'active',joined_at:'2026-12-22T08:00:00Z'
      }]});
    }
    return reply([]);
  });
  await page.goto('/admin/' + directory);
  await expect(page.getByText(transporter ? 'Fleet 1' : 'Shipper 1',{exact:true})).toBeVisible();
  if (transporter) {
    await expect(page.locator('[data-label="Vehicles"]')).toHaveText('8');
    await expect(page.locator('[data-label="In transit"]')).toHaveText('2');
  }
  const search = page.getByRole('searchbox', {name:'Name, email or phone'});
  await search.fill('Sample');
  await search.press('Enter');
  await expect(page.getByText('Sample 1',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await expect(page.getByText('Sample 2',{exact:true})).toBeVisible();
  await search.fill('missing');
  await search.press('Enter');
  await expect(page.getByText(transporter ? 'No transporters found.' : 'No customers found.')).toBeVisible();
  await page.getByRole('button',{name:'Clear',exact:true}).click();
  await expect(page.getByText(transporter ? 'Fleet 1' : 'Shipper 1',{exact:true})).toBeVisible();
  granted = false;
  const before = requests;
  await page.reload();
  await expect(page).toHaveURL(/\/admin\/access$/);
  expect(requests).toBe(before);
});
}
