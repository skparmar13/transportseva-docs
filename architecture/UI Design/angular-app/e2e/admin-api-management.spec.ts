import {test,expect} from '@playwright/test';

test.use({trace:'off',screenshot:'off',video:'off'});

test('admin issues, rotates and revokes a simulated integration key', async ({page,baseURL}) => {
  test.skip(baseURL !== 'http://localhost:4300','Local simulated credentials only');
  await page.addInitScript(() => localStorage.setItem('transportseva.access_token','fixture-only'));
  let version = 0;
  let granted = true;
  await page.route('**/api/**', route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const reply = (data:unknown) => route.fulfill({json:{success:true,data}});
    if (path === '/api/auth/me') return reply({
      uuid:'qa-admin',full_name:'QA Admin',email:'qa@example.test',role:'admin',status:'active',
      staff_access:{ready:true,enforced:false,role_code:'SUPER_ADMIN',routes:['access','api'],
        permissions:granted ? ['admin.api.manage'] : []}
    });
    if (!path.startsWith('/api/admin/api-credentials')) return reply([]);
    if (req.method() === 'POST') {
      expect(req.postDataJSON()).toEqual({name:'Demo',environment:'Sandbox'});
      version = 1;
      return reply({id:'one',secret:'fixture-first'});
    }
    if (req.method() === 'PATCH') {
      expect(req.postDataJSON()).toEqual({version,action:version===1?'rotate':'revoke'});
      version++;
      return reply(version===2 ? {id:'one',secret:'fixture-second'} : {id:'one'});
    }
    return reply({page:1,last_page:1,total:version?1:0,active:version===3?0:1,rows:version?[{
      id:'one',name:'Demo',prefix:'masked',environment:'Sandbox',created_at:'2026-12-22T08:00:00Z',
      last_used_at:null,status:version===3?'Revoked':'Active',version
    }]:[]});
  });
  await page.goto('/admin/api');
  const dialog = page.getByRole('dialog');
  const confirm = (name:string) => dialog.getByRole('button',{name,exact:true}).click();
  await page.getByRole('button',{name:/Create API key/}).click();
  await page.locator('#api-name').fill('Demo');
  await confirm('Create API key');
  await expect(dialog.locator('code')).toHaveText('fixture-first');
  await confirm('Done');
  await expect(page.getByText('fixture-first')).toHaveCount(0);
  await page.getByRole('button',{name:'Rotate'}).click();
  await confirm('Rotate');
  await expect(dialog.locator('code')).toHaveText('fixture-second');
  await confirm('Done');
  await page.getByRole('button',{name:'Revoke'}).click();
  await confirm('Revoke');
  await expect(page.getByText('Revoked',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Rotate'})).toHaveCount(0);
  granted = false;
  await page.reload();
  await expect(page).toHaveURL(/\/admin\/access$/);
});
