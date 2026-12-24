import {test,expect} from '@playwright/test';

test.use({trace:'off',screenshot:'off',video:'off'});
test('filtered unread inbox recovers from marking the final page read', async ({page,baseURL})=>{
  test.skip(baseURL!=='http://localhost:4300','Local inbox fixtures only');
  await page.addInitScript(()=>localStorage.setItem('transportseva.access_token','fixture-only'));
  let read = false;
  const id = '12345678-1234-4321-8765-123456789012';
  await page.route('**/api/**',route=>{
    const req=route.request(), url=new URL(req.url()), path=url.pathname, params=url.searchParams;
    const reply=(data:unknown)=>route.fulfill({json:{success:true,data}});
    if(path==='/api/auth/me') return reply({uuid:'qa',role:'truck-owner',status:'active',full_name:'QA Owner',email:'qa@example.test'});
    if(path==='/api/notifications/'+id+'/read' && req.method()==='PATCH'){
      read=true;
      return reply({id,read_at:'2026-12-24T03:30:00Z'});
    }
    if(!path.startsWith('/api/notifications')) return reply([]);
    const current=Number(params.get('page')||1);
    const category=params.get('category');
    const matches=category==='Document' && params.get('search')==='QA_42' && path.endsWith('/unread');
    const total=matches?(read?20:21):category?30:41;
    const size=Number(params.get('per_page')||20);
    const last=Math.ceil(total/size);
    const data=current>last?[]:[{id,title:matches?'QA_42 page '+current:'Other notice',category:category||'Trip',
      message:'Fixture only',created_at:'2026-12-24T02:30:00Z',read_at:null}];
    return route.fulfill({json:{success:true,data,meta:{current_page:current,last_page:last,total,unread_total:read?36:37}}});
  });
  await page.goto('/truck-owner/notifications');
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  await expect(button('Mark All as Read')).toBeVisible();
  await page.getByRole('combobox',{name:'All categories'}).selectOption('Document');
  const search=page.getByRole('searchbox',{name:'Search notifications'});
  await search.fill('QA_42');
  await button('Search notifications').click();
  await button('Unread').click();
  const row=page.locator('.notif-row');
  await expect(row).toContainText('QA_42 page 1');
  await expect(button('Mark All as Read')).toHaveCount(0);
  await button('Next').click();
  await expect(row).toContainText('QA_42 page 2');
  await row.getByRole('button',{name:'Mark as Read'}).click();
  await expect(row).toContainText('QA_42 page 1');
  await expect(page.getByText(/Matches: 20.*Unread across inbox: 36/)).toBeVisible();
  await button('Clear filters').click();
  await expect(row).toContainText('Other notice');
  await expect(button('Mark All as Read')).toBeVisible();
});
