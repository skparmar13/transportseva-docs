import {test,expect} from '@playwright/test';

test.use({trace:'off',screenshot:'off',video:'off'});
test('careers drafts are private and only published jobs appear to visitors',async ({page,context,baseURL})=>{
  test.skip(baseURL!=='http://localhost:4300','Local fixtures only');
  await page.addInitScript(()=>localStorage.setItem('transportseva.access_token','fixture-only'));
  let job: Record<string,unknown>|null=null;
  let granted=true;
  await context.route('**/api/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const reply=(data:unknown)=>route.fulfill({json:{success:true,data}});
    if(path==='/api/auth/me') return reply({uuid:'qa-admin',role:'admin',status:'active',full_name:'QA Admin',email:'qa@example.test',
      staff_access:{role_code:'SUPER_ADMIN',ready:true,enforced:false,routes:['access','careers'],permissions:granted?['admin.careers.manage']:[]}});
    if(path==='/api/admin/careers' && req.method()==='POST'){
      expect(req.postDataJSON().status).toBeUndefined();
      job={...req.postDataJSON(),id:'one',status:'Draft',version:1,updatedAt:'2026-12-24T10:00:00Z'};
      return reply({id:'one'});
    }
    if(path==='/api/admin/careers/one' && req.method()==='PATCH'){
      const body=req.postDataJSON();
      expect(body.version).toBe(job?.version);
      job={...job,version:body.version+1,status:body.action==='publish'?'Published':'Closed'};
      return reply({id:'one'});
    }
    if(path.endsWith('/careers')) return reply({page:1,last_page:1,rows:job&&(path.startsWith('/api/admin/')||job.status==='Published')?[job]:[]});
    return reply([]);
  });
  await page.goto('/admin/careers');
  await page.getByRole('button',{name:/Add job opening/}).click();
  for(const [field,value] of Object.entries({'title-en':'QA Dispatcher',dept:'Operations',location:'Delhi',
    'summary-en':'Plan trips','desc-en':'Review open bookings',url:'https://example.test/apply'})){
    await page.locator('#career-'+field).fill(value);
  }
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.getByText('QA Dispatcher',{exact:true})).toBeVisible();
  const visitor=await context.newPage();
  await visitor.goto('/careers');
  await expect(visitor.locator('.empty-state')).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Publish',exact:true}).click();
  const close=page.getByRole('button',{name:'Close role',exact:true});
  await expect(close).toBeVisible();
  await visitor.reload();
  await expect(visitor.locator('.job-card')).toContainText('QA Dispatcher');
  await expect(visitor.locator('.job-card a')).toHaveAttribute('href','https://example.test/apply');
  await close.click();
  await expect(page.getByRole('button',{name:'Reopen'})).toBeVisible();
  await visitor.reload();
  await expect(visitor.locator('.empty-state')).toBeVisible();
  granted=false;
  await page.reload();
  await expect(page).toHaveURL(/\/admin\/access$/);
});
