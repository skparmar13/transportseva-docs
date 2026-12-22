import {test,expect} from '@playwright/test';

test.use({trace:'off',screenshot:'off',video:'off'});

test('manage route catalogue and revoke access', async ({page,baseURL}) => {
  test.skip(baseURL !== 'http://localhost:4300','Local fixtures only');
  await page.addInitScript(() => localStorage.setItem('transportseva.access_token','fixture-only'));
  let granted = true;
  let row: Record<string,unknown> | null = null;
  await page.route('**/api/**', route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const reply = (data:unknown) => route.fulfill({json:{success:true,data}});
    if (path === '/api/auth/me') return reply({
      uuid:'qa-admin',full_name:'QA Admin',email:'qa@example.test',role:'admin',status:'active',
      staff_access:{ready:true,enforced:false,role_code:'SUPER_ADMIN',routes:['access','routes'],
        permissions:granted ? ['admin.routes.manage'] : []}
    });
    if (path === '/api/admin/routes' && req.method() === 'POST') {
      row = {...req.postDataJSON(),id:9,version:1,status:'Active'};
      return reply({id:9});
    }
    if (path === '/api/admin/routes/9' && req.method() === 'PATCH') {
      const body = req.postDataJSON();
      expect(body.version).toBe(row?.version);
      row = {...row,...body,version:body.version+1};
      return reply({id:9});
    }
    if (path === '/api/admin/routes') return reply({rows:row?[row]:[],page:1,last_page:1,total:row?1:0,all:row?1:0,active:row?.status==='Active'?1:0});
    return reply([]);
  });
  const button = (name:string) => page.getByRole('button',{name,exact:true});
  await page.goto('/admin/routes');
  await page.getByRole('button',{name:/Add route/i}).click();
  await page.locator('input#route-origin').fill('Mumbai');
  await page.locator('input#route-destination').fill('Pune');
  await page.locator('#route-distance').fill('150');
  await page.locator('#route-transit').fill('4 hours');
  await button('Save').click();
  await expect(page.getByText('RT-9')).toBeVisible();
  await button('Edit').click();
  await page.locator('#route-distance').fill('155');
  await button('Save').click();
  await expect(page.getByText('155 km')).toBeVisible();
  await button('Archive').click();
  await button('Activate').click();
  await expect(button('Archive')).toBeVisible();
  granted = false;
  await page.reload();
  await expect(page).toHaveURL(/\/admin\/access$/);
});
