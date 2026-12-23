import {test,expect} from '@playwright/test';

test.use({trace:'off', screenshot:'off', video:'off'});
for (const role of ['transporter','truck-owner']) {
  test(role+' can inspect expiry dates and open the correct profile',async ({page,baseURL})=>{
    test.skip(baseURL!=='http://localhost:4300','Local simulated records only');
    await page.addInitScript(()=>localStorage.setItem('transportseva.access_token','fixture-only'));
    await page.route('**/api/**',route=>{
      const path = new URL(route.request().url()).pathname;
      const reply = (data:unknown)=>route.fulfill({json:{success:true,data}});
      if (path==='/api/auth/me') return reply({uuid:'qa',role,status:'active',full_name:'QA Owner',email:'qa@example.test'});
      if (path==='/api/fleet-compliance/readiness') return reply({
        today:'2026-12-23',warning_through:'2027-01-22',rows:[
          {uuid:'driver',kind:'driver',label:'QA Driver',state:'expired',ready:false,availability:'available',next_expiry:'2026-12-22',expiries:{licence:'2026-12-22'}},
          {uuid:'vehicle',kind:'vehicle',label:'QA123',state:'expiring',ready:true,availability:'available',next_expiry:'2026-12-23',expiries:{rc:'2026-12-23'}}
        ]
      });
      return reply([]);
    });
    await page.goto('/'+role+'/fleet-readiness');
    await expect(page.getByRole('heading',{name:'Fleet readiness',exact:true})).toBeVisible();
    await expect(page.locator('article')).toHaveCount(2);
    await expect(page.getByRole('link',{name:'QA Driver'})).toHaveAttribute('href', '/'+role+(role==='transporter'?'/fleet':'')+'/drivers/driver');
    await page.getByRole('button',{name:/Expires within 30 days/}).click();
    await expect(page.locator('article')).toHaveCount(1);
    await expect(page.locator('article li')).toContainText('23/12/2026');
    await expect(page.getByRole('link',{name:'QA123'})).toHaveAttribute('href','/'+role+(role==='transporter'?'/fleet':'/vehicles')+'/vehicle');
    await page.getByRole('button',{name:/Documents blocking readiness/}).click();
    await expect(page.locator('article li')).toContainText('Expired');
    await page.getByRole('searchbox',{name:'Search fleet'}).fill('other');
    await expect(page.getByText('No matching vehicles or drivers.')).toBeVisible();
  });
}
