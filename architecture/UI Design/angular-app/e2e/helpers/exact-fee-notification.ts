import {expect as baseExpect,Page} from '@playwright/test';
const expect=baseExpect.configure({timeout:60000});
/** Find the exact private fee item across the real notification pages. Titles repeat across bookings. */
export async function exactFeeNotification(page:Page,title:string,statement:string,reversal?:string){
 const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));
 let id='',targetPage=0,lastPage=1;
 for(let cursor=1;cursor<=lastPage&&cursor<=200;cursor++){
  const response=await page.request.get('http://localhost:8080/api/notifications?per_page=20&page='+cursor,{headers:{Accept:'application/json',Authorization:'Bearer '+token}});expect(response.status()).toBe(200);const body=await response.json();expect(Array.isArray(body.data)).toBe(true);lastPage=body.meta.last_page;
  const notice=body.data.find((n:any)=>n.title===title&&n.data?.fee_statement_uuid===statement&&(!reversal||n.data?.fee_reversal_uuid===reversal));if(notice){id=notice.id;targetPage=cursor;break;}
 }
 expect(id,'Exact fee notification must exist for the requested statement and reversal').toMatch(/^[0-9a-f-]{36}$/i);
 for(let cursor=1;cursor<targetPage;cursor++){const next=page.getByRole('button',{name:'Next',exact:true});await expect(next).toBeEnabled();await Promise.all([page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/notifications'&&new URL(r.url()).searchParams.get('page')===String(cursor+1)),next.click()]);}
 const row=page.locator('[data-notification-id="'+id+'"]');await expect(row).toBeVisible();return row;
}
