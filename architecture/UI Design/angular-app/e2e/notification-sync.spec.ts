import {test,expect} from '@playwright/test';

test.use({trace:'off',screenshot:'off',video:'off'});
test('read changes follow the signed-in inbox across tabs and clear on logout',async ({page,context,baseURL})=>{
  test.skip(baseURL!=='http://localhost:4300','Local simulated inbox only');
  await context.addInitScript(()=>localStorage.setItem('transportseva.access_token','fixture-only'));
  const id='12345678-1234-4321-8765-123456789012';
  let read=false;
  await context.route('**/api/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const reply=(data:unknown)=>route.fulfill({json:{success:true,data}});
    if(path==='/api/auth/me') return reply({uuid:'qa',role:'truck-owner',status:'active',full_name:'QA Owner',email:'qa@example.test'});
    if(path==='/api/notifications/'+id+'/read' && req.method()==='PATCH'){
      read=true;
      return reply({id,read_at:'2026-12-24T03:30:00Z'});
    }
    if(!path.startsWith('/api/notifications')) return reply([]);
    const rows=read&&path.endsWith('/unread')?[]:[{id,title:'Private QA reminder',message:'Fixture only',
      category:'Document',created_at:'2026-12-24T02:30:00Z',read_at:read?'2026-12-24T03:30:00Z':null}];
    return route.fulfill({json:{success:true,data:rows,meta:{current_page:1,last_page:1,total:rows.length,unread_total:read?0:1}}});
  });
  await page.goto('/truck-owner/notifications');
  await expect(page.locator('.notif-row.unread')).toHaveCount(1);
  const other=await context.newPage();
  await other.goto('/truck-owner/notifications');
  await expect(other.locator('.notif-row.unread')).toHaveCount(1);
  await other.locator('.notif-row').getByRole('button',{name:'Mark as Read'}).click();
  await expect(other.locator('.notif-row.unread')).toHaveCount(0);
  await expect.poll(()=>other.evaluate(()=>localStorage.getItem('transportseva.notifications.changed'))).toBeTruthy();
  await page.bringToFront();
  await expect(page.locator('.notif-row:not(.unread)')).toContainText('Private QA reminder',{timeout:6000});
  await expect(page.locator('button[aria-label="Notifications"] .badge-dot')).toHaveCount(0);
  await other.evaluate(()=>localStorage.removeItem('transportseva.access_token'));
  await expect(page.locator('.notif-row')).toHaveCount(0);
});
