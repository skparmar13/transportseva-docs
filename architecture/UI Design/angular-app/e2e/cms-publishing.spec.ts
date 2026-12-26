import {test,expect} from '@playwright/test';

test.use({trace:'off',screenshot:'off',video:'off'});
test('cms drafts are private and only published articles appear to visitors',async ({page,context,baseURL})=>{
  test.skip(baseURL!=='http://localhost:4300','Local fixtures only');
  await page.addInitScript(()=>localStorage.setItem('transportseva.access_token','fixture-only'));
  let job = {id:'one',title:'Freight story',language:'English',body:'<p>Trip details</p>',section:'Industry',type:'Blog Post',status:'Draft',version:1,updated:'2026-12-25T01:00:00Z'};
  let granted=true;
  await context.route('**/api/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const reply=(data:unknown)=>route.fulfill({json:{success:true,data}});
    if(path==='/api/auth/me') return reply({uuid:'qa-admin',role:'admin',status:'active',full_name:'QA Admin',email:'qa@example.test',
      staff_access:{role_code:'SUPER_ADMIN',ready:true,enforced:false,routes:['access','cms'],permissions:granted?['admin.cms.manage']:[]}});

    if(path==='/api/admin/cms/one' && req.method()==='PATCH'){
      const body=req.postDataJSON();
      expect(body.version).toBe(job?.version);
      job={...job,version:body.version+1,status:body.action==='publish'?'Published':'Draft'};
      return reply({id:'one'});
    }
    if(path.endsWith('/cms')) return reply({page:1,last_page:1,rows:job&&(path.startsWith('/api/admin/')||job.status==='Published')?[job]:[]});
    return reply([]);
  });
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/admin/cms');
  const row=page.locator('tr').filter({hasText:'Freight story'});
  await expect(row).toBeVisible();
  const visitor=await context.newPage();
  await visitor.goto('/blog-post?id=one');
  await expect(visitor.getByText('Article unavailable')).toBeVisible();
  await row.getByRole('button',{name:'Publish',exact:true}).click();
  const withdraw=row.getByRole('button',{name:'Unpublish',exact:true});
  await expect(withdraw).toBeVisible();
  await visitor.goto('/blog');
  await expect(visitor.getByText('Freight story')).toBeVisible();
  await visitor.locator('.blog-readmore').click();
  await expect(visitor.locator('article')).toHaveText('Trip details');
  await withdraw.click();
  await expect(row.getByRole('button',{name:'Publish',exact:true})).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText('Article unavailable')).toBeVisible();
});
