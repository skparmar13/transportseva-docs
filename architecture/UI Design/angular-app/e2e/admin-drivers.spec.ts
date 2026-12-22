import {test, expect} from '@playwright/test';

test.use({trace:'off', screenshot:'off', video:'off'});

test('staff switch between driver accounts and fleet records and lose access on revocation', async ({page,baseURL}) => {
  test.skip(baseURL !== 'http://localhost:4300', 'Local simulated staff only');
  await page.addInitScript(() => localStorage.setItem('transportseva.access_token','fixture-only'));
  let granted = true;
  let requests = 0;
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    const reply = (data:unknown) => route.fulfill({json:{success:true,data}});
    if (url.pathname === '/api/auth/me') return reply({
      uuid:'qa-admin',full_name:'QA Admin',email:'qa@example.test',role:'admin',status:'active',
      staff_access:{ready:true,enforced:false,role_code:'SUPER_ADMIN',routes:['access','drivers'],
        permissions:granted ? ['admin.drivers.view'] : []}
    });
    if (url.pathname !== '/api/admin/drivers') return reply([]);
    requests++;
    const source = url.searchParams.get('source');
    const current = Number(url.searchParams.get('page'));
    const search = url.searchParams.get('search') || 'Driver';
    return reply({source,page:current,total:21,last_page:2,rows:[{
      uuid:'one', name:search+' '+current, phone:'9000000000',created_at:'2026-12-22T08:00:00Z',
      ...(source==='fleet' ? {owner:'QA Fleet',license_expiry:'2028-01-01',status:'available'} :
        {email:'driver@example.test',status:'active'})
    }]});
  });
  await page.goto('/admin/drivers');
  await expect(page.getByText('driver@example.test')).toBeVisible();
  await page.getByRole('button',{name:'Fleet drivers'}).click();
  await expect(page.getByText('QA Fleet')).toBeVisible();
  await expect(page.getByText('driver@example.test')).toHaveCount(0);
  await expect(page.getByText('01/01/2028')).toBeVisible();
  const search = page.getByRole('searchbox',{name:'Name or phone'});
  await search.fill('Sample');
  await search.press('Enter');
  await expect(page.getByText('Sample 1',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await expect(page.getByText('Sample 2',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Registered accounts'}).click();
  await expect(page.getByText('Driver 1',{exact:true})).toBeVisible();
  granted = false;
  const before = requests;
  await page.reload();
  await expect(page).toHaveURL(/\/admin\/access$/);
  expect(requests).toBe(before);
});
