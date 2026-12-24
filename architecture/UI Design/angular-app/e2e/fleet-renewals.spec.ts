import { test, expect } from '@playwright/test';

test.use({trace:'off',screenshot:'off',video:'off'});
for (const role of ['transporter','truck-owner']) {
  test(role+' opens the vehicle in a renewal reminder', async ({page,baseURL}) => {
    test.skip(baseURL !== 'http://localhost:4300','Local simulated records only');
    await page.addInitScript(()=>localStorage.setItem('transportseva.access_token','fixture-only'));
    const id='12345678-1234-4321-8765-123456789012';
    const notice={id,title:'Fleet document renewal due',message:'QA123 — Insurance valid through 31/12/2026.',
      category:'Document',created_at:'2026-12-24T03:30:00Z',read_at:'2026-12-24T03:31:00Z',
      data:{event_type:'fleet_renewal',asset_type:'vehicle',asset_uuid:id,fleet_compliance_uuid:id,
        stage:'week',documents:['insurance'],asset_label:'QA123',valid_until:'2026-12-31'}};
    await page.route('**/api/**',route=>{
      const path=new URL(route.request().url()).pathname;
      const reply=(data:unknown)=>route.fulfill({json:{success:true,data}});
      if(path==='/api/auth/me') return reply({uuid:'qa',role,status:'active',full_name:'QA Owner',email:'qa@example.test'});
      if(path.startsWith('/api/notifications')) return route.fulfill({json:{success:true,data:path.endsWith('/unread')?[]:[notice],
        meta:{current_page:1,last_page:1,total:1,unread_total:0}}});
      if(path.startsWith('/api/fleet-compliance/')) return reply({current:null,subject:{},keys:['insurance'],history:[]});
      if(path==='/api/marketplace-vehicles/'+id) return reply({uuid:id,registration_number:'QA123',vehicle_type:'32ft Trailer',
        status:'available',is_busy:false,capacity_tons:18,make:'QA',model:'Fleet'});
      return reply([]);
    });
    await page.goto('/'+role+'/notifications');
    const row=page.locator('[data-notification-id="'+id+'"]');
    await expect(row).toContainText('Insurance valid through');
    await row.getByRole('button').click();
    await expect(page).toHaveURL('/'+role+(role==='transporter'?'/fleet/':'/vehicles/')+id);
    await expect(page.getByRole('heading',{name:'QA123'})).toBeVisible();
  });
}
