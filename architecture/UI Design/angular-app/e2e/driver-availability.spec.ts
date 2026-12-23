import {test, expect} from '@playwright/test';

test.use({trace:'off', screenshot:'off', video:'off'});

for (const role of ['transporter','truck-owner']) {
  test(role + ' confirms driver availability and respects booking assignments', async ({page,baseURL}) => {
    test.skip(baseURL !== 'http://localhost:4300','Local fixtures only');
    await page.addInitScript(() => localStorage.setItem('transportseva.access_token','fixture-only'));
    const uuid = '12345678-1234-4321-8765-123456789012';
    let status = 'available';
    let busy = false;
    await page.route('**/api/**', route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      const reply = (data:unknown) => route.fulfill({json:{success:true,data}});
      if (path === '/api/auth/me') return reply({uuid:'qa',full_name:'QA Owner',email:'qa@example.test',role,status:'active'});
      if (path.endsWith('/account-links')) return reply({rows:[],page:1,last_page:1,total:0});
      if (path.startsWith('/api/fleet-compliance/')) return reply({current:null,subject:{},keys:['licence'],history:[]});
      if (path === '/api/marketplace-drivers/'+uuid+'/availability') {
        expect(req.method()).toBe('PATCH');
        expect(req.postDataJSON()).toEqual({expected_status:status,status:status==='available'?'inactive':'available'});
        status = req.postDataJSON().status;
        return reply({uuid,status});
      }
      if (path === '/api/marketplace-drivers') return reply([{uuid,name:'QA Driver',phone:'9000000000',
        license_number:'QA-ONLY',experience_years:2,status,is_busy:busy}]);
      return reply([]);
    });
    await page.goto('/'+role+(role==='transporter'?'/fleet':'')+'/drivers/'+uuid);
    const button = (name:string) => page.getByRole('button',{name,exact:true});
    await button('Mark off duty').click();
    await expect(page.getByText(/account link is retained/)).toBeVisible();
    await button('Cancel').click();
    expect(status).toBe('available');
    await button('Mark off duty').click();
    await button('Confirm change').click();
    await button('Mark available').click();
    await button('Confirm change').click();
    await expect(button('Mark off duty')).toBeVisible();
    busy = true;
    await page.reload();
    await expect(page.getByText(/Availability is locked/)).toBeVisible();
    await expect(button('Mark off duty')).toHaveCount(0);
  });
}
