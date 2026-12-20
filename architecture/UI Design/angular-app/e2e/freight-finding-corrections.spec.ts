import { test, expect as baseExpect, Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { prepareReviewedDispatch, attestDispatch } from './helpers/dispatch-evidence';
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 60000, navigationTimeout: 60000 });
test.setTimeout(1200000);
test.describe.configure({ mode: 'serial' });
const expect = baseExpect.configure({ timeout: 60000 }), dir = '.local-runtime/freight-finding-corrections-20261208';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
let source: any, j: any, checkerCred: any;
const actor = (code: string) => source.actors.find((a: any) => a.code === code);
const save = () => writeFile(`${dir}/journey-20261208.json`, JSON.stringify(j, null, 2));
async function api(page: Page, path: string, method = 'GET', data?: any, status = 200) { const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token')); const r = await page.request.fetch('http://localhost:8080/api/' + path, { method, headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, ...(data ? { data } : {}) }); const b = await r.json(); expect(r.status(), `${path}: ${JSON.stringify(b)}`).toBe(status); return status >= 400 ? b : b.data; }
async function click(page: Page, path: string, action: () => Promise<any>, status = 200) { const [r] = await Promise.all([page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/' + path), action()]); const b = await r.json(); expect(r.status(), JSON.stringify(b)).toBe(status); return b.data; }
async function login(page: Page, code: string) { await page.goto('/auth/login'); await page.locator('input[name=identifier]').fill(actor(code).email); await page.locator('input[name=password]').fill(source.password); await click(page, 'auth/login', () => page.getByRole('button', { name: /^log in$/i }).click()); await expect(page).toHaveURL(`/${actor(code).role}/dashboard`); }
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const ist = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T');
async function staff(page: Page) { await page.goto('/auth/staff/login'); await page.locator('input[name=email]').fill('admin@test.local'); await page.locator('input[name=password]').fill('password123'); await click(page, 'auth/login', () => page.getByRole('button', { name: 'Sign in to staff console', exact: true }).click()); await expect(page).toHaveURL(/\/admin\//); }
async function card(page: Page, code: string, b: any) { const role = ['admin','checker'].includes(code) ? 'admin' : actor(code).role; await page.goto('/' + role + '/' + (role === 'transporter' ? 'requests' : 'bookings') + '?booking=' + b.uuid); const c = page.locator('.card').filter({ hasText: b.booking_reference });
  await expect(c).toBeVisible();
  await expect(c.getByRole('button', { name: 'Receipt review ›', exact: true })).toBeVisible();
  for (const label of ["Recovery","Delivery and proof of delivery","Receipt review"]) {
    const open = c.getByRole('button', { name: label + ' ›', exact: true });
    if (await open.isVisible()) await open.click();
  }
  await expect(c.locator(['admin','checker'].includes(code)?'app-receipt-adjudication':'app-booking-recovery').getByRole('button', { name: ['admin','checker'].includes(code)?'Refresh receipt review':'Refresh history', exact: true })).toBeEnabled(); return c; }
async function prepareTargets(page: Page, vehicle: any, driver: any) {
    await login(page, 'oa');
    const until = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + 365 * 86400000));
    const pending: any[] = [];
    for (const [kind, asset] of [['vehicle', vehicle], ['driver', driver]] as const) {
        const v = await api(page, 'fleet-compliance/' + kind + '/' + asset.uuid);
        if (v.current?.status === 'approved')
            continue;
        const multipart: any = { expected_version: String(v.current?.version ?? 0) }, declarations: any = {};
        for (const key of v.keys) {
            declarations[key] = { valid_until: until, exception_requested: false };
            multipart['files[' + key + ']'] = { name: 'SYNTHETIC-QA-' + key + '.png', mimeType: 'image/png', buffer: png };
        }
        multipart.declarations = JSON.stringify(declarations);
        const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token'));
        const r = await page.request.post('http://localhost:8080/api/fleet-compliance/' + kind + '/' + asset.uuid, { headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, multipart });
        const body = await r.json();
        expect(r.status(), JSON.stringify(body)).toBe(201);
        pending.push(body.data);
    }
    if (pending.length) {
        await staff(page);
        for (const v of pending) {
            const documents = Object.fromEntries(Object.keys(v.documents).map(key => [key, { valid_until: until, exempt: false }]));
            await api(page, 'admin/marketplace-kyc/assets/' + v.uuid + '/review', 'POST', { version: v.version, fingerprint: v.fingerprint, decision: 'approved', documents, note: 'SYNTHETIC QA document review for booking recovery only.', evidence_reference: 'QA-DELIVERY-021226', attested: true, verified_payload_tons: 22, gvw_kg: 35000, unladen_kg: 12000, vehicle_type: '32ft Trailer', vehicle_types: ['32ft Trailer'] });
        }
    }
    await login(page, 'oa');
}
async function freshBooking(page: Page, slot: any, label: string) {
    await login(page, 's');
    if (!slot.load) {
        slot.load = await api(page, 'loads', 'POST', { pickup_city: 'Delhi', drop_city: 'Jaipur', material: label, weight_tons: 16, vehicle_type: '32ft Trailer', budget: 20000 }, 201);
        await save();
    }
    await login(page, 'oa');
    if (!slot.application) {
        slot.application = await api(page, 'loads/' + slot.load.uuid + '/applications', 'POST', { applicant_role: 'truck-owner', applicant_name: 'QA Delivery Carrier', vehicle_reg_number: j.originalVehicle.registration_number, vehicle_type: '32ft Trailer', availability: 'QA available today', quoted_amount: 17000 }, 201);
        await save();
    }
    await login(page, 's');
    if (!slot.booking) {
        await api(page, 'loads/' + slot.load.uuid + '/applications/' + slot.application.uuid + '/accept', 'POST');
        slot.booking = await api(page, 'loads/' + slot.load.uuid + '/applications/' + slot.application.uuid + '/booking', 'POST', undefined, 201);
        await save();
    }
    await login(page,'s');
    let terms=await api(page,'marketplace-bookings/'+slot.booking.uuid+'/commercial-terms');
    if(!terms.current.terms.advance_before_dispatch){
      expect(terms.status).not.toBe('agreed');
      await api(page,'marketplace-bookings/'+slot.booking.uuid+'/commercial-terms','POST',{version:terms.current.version,fingerprint:terms.current.fingerprint,acknowledged:true,terms:{...terms.current.terms,advance_before_dispatch:true}},201);
    }
    for (const who of ['s', 'oa']) {
        await login(page, who);
        const t = await api(page, 'marketplace-bookings/' + slot.booking.uuid + '/commercial-terms');
        if (!(who === 's' ? t.current.owner_accepted_at : t.current.provider_accepted_at))
            await api(page, 'marketplace-bookings/' + slot.booking.uuid + '/commercial-terms/accept', 'POST', { version: t.current.version, fingerprint: t.current.fingerprint, acknowledged: true });
    }
    for (const who of ['s', 'oa']) {
        await login(page, who);
        const b = await api(page, 'marketplace-bookings/' + slot.booking.uuid);
        if ((who === 's' ? b.owner_token_status : b.provider_token_status) === 'paid')
            continue;
        const order = await api(page, 'marketplace-bookings/' + b.uuid + '/token-orders', 'POST', {}, 201);
        await api(page, 'marketplace-bookings/' + b.uuid + '/token-orders/' + order.uuid + '/checkout', 'POST');
        await api(page, 'marketplace-bookings/' + b.uuid + '/token-orders/' + order.uuid + '/status');
    }
    await login(page, 'oa');
    slot.booking = await api(page, 'marketplace-bookings/' + slot.booking.uuid);
    if (!slot.booking.workflow.vehicle_assignment)
        slot.booking = await api(page, 'marketplace-bookings/' + slot.booking.uuid + '/workflow', 'POST', { action: 'assign_vehicle', mode: 'Own Fleet', vehicle_reg_number: j.originalVehicle.registration_number });
    if (!slot.booking.workflow.driver_assignment)
        slot.booking = await api(page, 'marketplace-bookings/' + slot.booking.uuid + '/workflow', 'POST', { action: 'assign_driver', driver_uuid: j.originalDriver.uuid });
    await save();
}
async function loading(page: Page, b: any) { await login(page, 'oa'); let fresh = await api(page, 'marketplace-bookings/' + b.uuid); if (!fresh.workflow.loading_completed_at)
    await api(page, 'marketplace-bookings/' + b.uuid + '/workflow', 'POST', { action: 'loading_completed' }); await login(page, 's'); fresh = await api(page, 'marketplace-bookings/' + b.uuid); if (!fresh.workflow.loading_confirmed_at)
    await api(page, 'marketplace-bookings/' + b.uuid + '/workflow', 'POST', { action: 'confirm_loading' }); }
async function assets(page: Page) { await login(page, 'oa'); for (const [key, number] of [['original', 1]] as const) {
    if (!j[key + 'Vehicle']) {
        j[key + 'Vehicle'] = await api(page, 'marketplace-vehicles', 'POST', { registration_number: 'QAFREIGHT081226OA' + number, vehicle_type: '32ft Trailer', make: 'Tata', model: 'QA Freight Correction ' + key, year_of_make: 2024, capacity_tons: 24 }, 201);
        await save();
    }
    if (!j[key + 'Driver']) {
        j[key + 'Driver'] = await api(page, 'marketplace-drivers', 'POST', { name: 'QA Freight Correction ' + key + ' Driver', phone: '791208075' + number, license_number: 'QAFREIGHT-DL-081226-' + number }, 201);
        await save();
    }
} }

async function reviewed(page:Page,who:string,s:any,target?:string){const c=await card(page,who,s.booking);if(target){await page.goto('/'+(who==='admin'?'admin':actor(who).role)+'/'+(actor(who)?.role==='transporter'?'requests':'bookings')+'?booking='+s.booking.uuid+'&receipt='+target);}const p=page.locator('.card').filter({hasText:s.booking.booking_reference}).locator('app-receipt-adjudication');await expect(p.getByRole('button',{name:'Refresh receipt review',exact:true})).toBeEnabled();return p;}
async function report(page:Page,s:any,key:string,amount:string,stage='final',parent?:any){await login(page,'s');if(s[key])return s[key];let c=await card(page,'s',s.booking),p=c.locator('app-booking-direct-payments');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments');if(!v.instruction?.current){await p.getByLabel('Current password to acknowledge or reveal',{exact:true}).fill(source.password);await click(page,'marketplace-bookings/'+s.booking.uuid+'/bank-instructions',()=>p.getByRole('button',{name:'Acknowledge bank instructions',exact:true}).click());}if(parent){const review=await reviewed(page,'s',s,parent.uuid);await review.locator('[data-receipt-review="'+parent.uuid+'"] ').getByRole('button',{name:'Open corrected transfer report',exact:true}).click();p=page.locator('.card').filter({hasText:s.booking.booking_reference}).locator('app-booking-direct-payments');await expect(p.locator('[data-correcting-receipt]')).toBeVisible();}await p.locator('select[name=milestone]').selectOption(stage);if(stage==='mid_trip')await p.locator('select[name=milestone_uuid]').selectOption(s.milestone);await p.locator('#receipt-amount').fill(amount);await p.locator('#receipt-date').fill(today());await p.locator('#receipt-reference').fill('QAFREIGHT081226'+s.load.load_id.replace(/-/g,'')+key.toUpperCase());const out=await click(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments',()=>p.getByRole('button',{name:'Report transfer',exact:true}).click(),201);s[key]=out.receipts.find((r:any)=>r.reference.includes(key.toUpperCase()));await save();return s[key];}
async function dispute(page:Page,s:any,r:any){await login(page,'oa');const v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments');if(v.receipts.find((x:any)=>x.uuid===r.uuid)?.status==='disputed')return;const c=await card(page,'oa',s.booking),row=c.locator('[data-receipt="'+r.uuid+'"]');await row.locator('textarea').fill('SYNTHETIC QA disputed transfer: recipient requests independent review of relevant evidence.');await click(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments/'+r.uuid+'/decision',()=>row.getByRole('button',{name:'Dispute receipt',exact:true}).click());}
async function proofUI(page:Page,s:any,r:any,who:string){await login(page,who);const p=await reviewed(page,who,s,r.uuid),row=p.locator('[data-receipt-review="'+r.uuid+'"]');await row.getByRole('button',{name:'Add transfer evidence',exact:true}).click();const f=p.locator('[data-receipt-review-form]');await f.locator('textarea[name=review-note]').fill('SYNTHETIC QA redacted proof and party position for this exact transfer only.');await f.locator('input[name=review-evidence-attested]').check();await f.locator('input[name=review-file]').setInputFiles({name:'SYNTHETIC-QA-PARTY-PROOF.png',mimeType:'image/png',buffer:png});return click(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication/receipts/'+r.uuid+'/evidence',()=>f.getByRole('button',{name:'Save transfer evidence',exact:true}).click());}
async function finding(page:Page,s:any,r:any,outcome:string,confirmed?:string){await staff(page);let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication','GET');if(v.rows.find((x:any)=>x.uuid===r.uuid)?.resolution)return v;await page.goto('/admin/receipt-reviews');await page.locator('input[name=queue-search]').fill(s.booking.booking_reference);await page.getByRole('button',{name:'Apply filters',exact:true}).click();const q=page.locator('[data-receipt-queue-row="'+r.uuid+'"]');await expect(q).toBeVisible();await q.getByRole('link',{name:'Open receipt review',exact:true}).click();await expect(page).toHaveURL('/admin/bookings?booking='+s.booking.uuid+'&receipt='+r.uuid);let p=page.locator('app-receipt-adjudication');await expect(p.locator('[data-receipt-review="'+r.uuid+'"]')).toBeVisible();if(outcome==='received'){await p.getByRole('button',{name:'Review full transfer reference',exact:true}).click();let f=p.locator('[data-receipt-review-form]');await f.locator('textarea[name=review-reveal-reason]').fill('SYNTHETIC QA matching the exact transaction reference to the submitted proof.');await f.locator('input[name=review-password]').fill('password123');await click(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication/receipts/'+r.uuid+'/reveal-reference',()=>f.getByRole('button',{name:'Reveal reference for 60 seconds',exact:true}).click());await expect(p.locator('[data-revealed-reference]')).toContainText(r.reference);await p.getByRole('button',{name:'Hide transfer reference',exact:true}).click();}await p.getByRole('button',{name:'Record receipt adjudication',exact:true}).click();const f=p.locator('[data-receipt-review-form]');await f.locator('select[name=review-outcome]').selectOption(outcome);if(confirmed!==undefined)await f.locator('input[name=review-confirmed]').fill(confirmed);await f.locator('select[name=review-method]').selectOption('documented_investigation');await f.locator('input[name=review-reference]').fill('QA-SIMULATED-PHONE-081226');await f.locator('textarea[name=review-summary]').fill('SYNTHETIC QA simulated review with both parties and clipped transfer evidence. No real call, transfer or refund executed.');await f.locator('input[name=review-attested]').check();await f.locator('input[name=review-file]').setInputFiles({name:'SYNTHETIC-QA-ADMIN-FINDING.png',mimeType:'image/png',buffer:png});await f.locator('input[name=review-password]').fill('password123');v=await click(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication/receipts/'+r.uuid+'/resolve',()=>f.getByRole('button',{name:'Save receipt finding',exact:true}).click());s.resolution=v.rows.find((x:any)=>x.uuid===r.uuid).resolution;await save();return v;}
async function confirm(page:Page,s:any,r:any){await login(page,'oa');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments');if(v.receipts.find((x:any)=>x.uuid===r.uuid)?.status==='confirmed_received')return v;const c=await card(page,'oa',s.booking);v=await click(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments/'+r.uuid+'/decision',()=>c.locator('[data-receipt="'+r.uuid+'"] ').getByRole('button',{name:'Confirm money received',exact:true}).click());return v;}


async function checker(page:Page){await page.goto('/auth/staff/login');await page.locator('input[name=email]').fill(checkerCred.email);await page.locator('input[name=password]').fill(checkerCred.password);await click(page,'auth/login',()=>page.getByRole('button',{name:'Sign in to staff console',exact:true}).click());await expect(page).toHaveURL(/\/admin\//);}
const correctionPath=(r:any)=>'freight-finding-corrections/'+j.booking.uuid+'/'+r.uuid;
async function panel(page:Page,who:string,r:any){if(who==='admin')await staff(page);else if(who==='checker')await checker(page);else await login(page,who);const c=await card(page,who,j.booking);const p=c.locator('[data-receipt-review="'+r.uuid+'"] app-freight-finding-corrections');await expect(p.getByRole('button',{name:'Refresh finding corrections',exact:true})).toBeEnabled();return p;}
async function correctionProof(p:any,who:string){const f=p.locator('[data-freight-finding-correction-form]');await f.locator('textarea[name=freight-finding-correction-reason]').fill('SYNTHETIC QA independent evidence and simulated both-party contact. No actual bank transfer, phone review or refund.');await f.locator('input[name=freight-finding-correction-reference]').fill('QA-FREIGHT-SECOND-REVIEW-081226');await f.locator('input[name=freight-finding-correction-attested]').check();await f.locator('input[name=freight-finding-correction-file]').setInputFiles({name:'SYNTHETIC-QA-FREIGHT-CORRECTION.png',mimeType:'image/png',buffer:png});await f.locator('input[name=freight-finding-correction-password]').fill(who==='checker'?checkerCred.password:'password123');return f;}
async function requestCorrection(page:Page,r:any,key:string,amount:string){if(j[key])return j[key];const p=await panel(page,'admin',r);await p.getByRole('button',{name:'Request finding correction',exact:true}).click();const f=await correctionProof(p,'admin');await f.locator('input[name=freight-finding-correction-amount]').fill(amount);const v=await click(page,correctionPath(r),()=>f.getByRole('button',{name:'Save finding correction record',exact:true}).click());j[key]=v.rows[0];await save();await expect(p.getByRole('button',{name:'Refresh finding corrections',exact:true})).toBeEnabled();return j[key];}
async function vote(page:Page,r:any,proposal:any,outcome:string){const p=await panel(page,'checker',r),state=await api(page,correctionPath(r));if(state.rows.find((x:any)=>x.uuid===proposal.uuid)?.decision)return state;await p.locator('[data-freight-finding-proposal="'+proposal.uuid+'"] ').getByRole('button',{name:outcome==='approved'?'Approve finding correction':'Reject finding correction',exact:true}).click();const f=await correctionProof(p,'checker');const v=await click(page,correctionPath(r)+'/'+proposal.uuid+'/decision',()=>f.getByRole('button',{name:'Save finding correction record',exact:true}).click());await expect(p.getByRole('button',{name:'Refresh finding corrections',exact:true})).toBeEnabled();return v;}
async function rejectedVote(page:Page,r:any,p:any,status:number,who='checker'){const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));const response=await page.request.post('http://localhost:8080/api/'+correctionPath(r)+'/'+p.uuid+'/decision',{headers:{Accept:'application/json',Authorization:'Bearer '+token},multipart:{outcome:'approved',reason:'SYNTHETIC QA negative maker/checker or dependency test.',case_reference:'QA-NEGATIVE-FREIGHT-081226',attested:'1',current_password:who==='checker'?checkerCred.password:'password123',request_uuid:crypto.randomUUID(),file:{name:'SYNTHETIC-NEGATIVE.png',mimeType:'image/png',buffer:png}}});expect(response.status(),JSON.stringify(await response.json())).toBe(status);}
async function ensureLR(page:Page){if(j.lr)return;await login(page,'oa');j.lr=await api(page,'marketplace-bookings/'+j.booking.uuid+'/consignment','POST',{expected_version:0,request_uuid:crypto.randomUUID(),document_type:'LR',number:'QA/FREIGHT/081226/'+j.load.load_id,issue_date:today(),issuer_name:'QA Freight Correction Carrier',issuer_address:'Synthetic QA carrier address',consignor_name:'QA Sender',consignor_address:'Synthetic Delhi address',consignee_name:'QA Receiver',consignee_address:'Synthetic Jaipur address',package_count:100,package_unit:'cartons',tax_liable_party:'not_recorded',attested:true},201);await save();}
async function exactNotice(page:Page,title:string,r:any){const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));let id='',target=1,last=1;for(let n=1;n<=last&&n<=200;n++){const response=await page.request.get('http://localhost:8080/api/notifications?per_page=20&page='+n,{headers:{Accept:'application/json',Authorization:'Bearer '+token}});expect(response.status()).toBe(200);const v=await response.json();last=v.meta.last_page;const found=v.data.find((x:any)=>x.title===title&&x.data?.booking_uuid===j.booking.uuid&&x.data?.receipt_review_uuid===r.uuid);if(found){id=found.id;target=n;break;}}expect(id).toMatch(/^[0-9a-f-]{36}$/i);for(let n=1;n<target;n++)await Promise.all([page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/notifications'&&new URL(r.url()).searchParams.get('page')===String(n+1)),page.getByRole('button',{name:'Next',exact:true}).click()]);return page.locator('[data-notification-id="'+id+'"]');}

test.beforeEach(async({page})=>{const starts=new Map<any,number>();page.on('request',r=>{if(r.url().includes(':8080/api/'))starts.set(r,Date.now());});page.on('response',r=>{const start=starts.get(r.request());if(start&&(Date.now()-start>5000||r.status()>=400))console.log('[QA HTTP]',r.request().method(),new URL(r.url()).pathname,r.status(),Date.now()-start);});page.on('requestfailed',r=>console.log('[QA request failed]',r.method(),new URL(r.url()).pathname,r.failure()?.errorText));page.on('pageerror',e=>console.log('[QA page error]',e.message));});
test.beforeAll(async()=>{source=JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json','utf8'));checkerCred=JSON.parse(await readFile('.local-runtime/extra-finding-corrections-20261206/second-reviewer.json','utf8'));try{j=JSON.parse(await readFile(dir+'/journey-20261208.json','utf8'));}catch{j={date:'08/12/2026',database:'transportseva',synthetic:true,checks:{}};}});

test('visible second-admin advance correction changes balance and blocks insufficient advance departure',async({page})=>{
 if(j.advancePassed){await panel(page,'s',j.advance);return;}
 console.log('[QA] Fresh freight-correction load, vehicle, driver, bilateral terms and mock tokens');
 await assets(page);await freshBooking(page,j,'SYNTHETIC QA two-admin freight finding corrections');await ensureLR(page);await login(page,'oa');await prepareReviewedDispatch(page,j.booking.uuid,()=>login(page,'oa'));await loading(page,j.booking);
 const r=await report(page,j,'advance','6800','loading_advance');await dispute(page,j,r);await finding(page,j,r,'received');
 const p=await requestCorrection(page,r,'reduceAdvance','4000');
 if(!j.advanceReduced){let c=await panel(page,'admin',r),row=c.locator('[data-freight-finding-proposal="'+p.uuid+'"]');await expect(row.getByRole('button',{name:'Approve finding correction',exact:true})).toHaveCount(0);await rejectedVote(page,r,p,403,'admin');expect((await api(page,correctionPath(r))).current_confirmed).toBe(6800);
 const v=await vote(page,r,p,'approved');expect(v.current_confirmed).toBe(4000);expect(v.current_released).toBe(2800);j.advanceReduced=true;await save();}
 await login(page,'oa');let c=await card(page,'oa',j.booking);await attestDispatch(c);await click(page,'marketplace-bookings/'+j.booking.uuid+'/workflow',()=>c.locator('app-booking-dispatch').getByRole('button',{name:'Start Trip',exact:true}).click(),422);await expect(c.locator('app-booking-dispatch [role=alert]')).toContainText('advance');let b=await api(page,'marketplace-bookings/'+j.booking.uuid);expect(b.status).toBe('confirmed');
 await login(page,'s');const v=await api(page,'marketplace-bookings/'+j.booking.uuid+'/direct-payments');expect(v.amounts.admin_verified).toBe(4000);expect(v.amounts.confirmed_unpaid).toBe(13000);expect(v.receipts.find((x:any)=>x.uuid===r.uuid).status).toBe('disputed');expect(v.receipts.find((x:any)=>x.uuid===r.uuid).resolution.original_finding.confirmed_amount).toBe('6800.00');
 j.checks.pending_unchanged_self_approval_denied_second_approval_and_advance_gate=true;j.advancePassed=true;await save();
});

test('visible restored advance permits departure; departure blocks pending finding approval',async({page})=>{
 expect(j.advancePassed).toBe(true);if(j.departurePassed){await panel(page,'oa',j.advance);return;}
 const p=await requestCorrection(page,j.advance,'restoreAdvance','6800');const restored=await vote(page,j.advance,p,'approved');expect(restored.current_confirmed).toBe(6800);expect(restored.version).toBe(2);
 const pending=await requestCorrection(page,j.advance,'departureProbe','5000');
 await login(page,'oa');let b=await api(page,'marketplace-bookings/'+j.booking.uuid);if(!b.workflow.trip_started_at){const c=await card(page,'oa',j.booking);await attestDispatch(c);b=await click(page,'marketplace-bookings/'+j.booking.uuid+'/workflow',()=>c.locator('app-booking-dispatch').getByRole('button',{name:'Start Trip',exact:true}).click());j.departure=b.workflow.dispatch_check;await save();}expect(b.status).toBe('in_transit');
 const panelEl=await panel(page,'checker',j.advance),row=panelEl.locator('[data-freight-finding-proposal="'+pending.uuid+'"]');await expect(panelEl.locator('[data-correction-blocked]')).toBeVisible();await expect(row.getByRole('button',{name:'Approve finding correction',exact:true})).toBeDisabled();await rejectedVote(page,j.advance,pending,409);const v=await vote(page,j.advance,pending,'rejected');expect(v.current_confirmed).toBe(6800);expect((await api(page,'marketplace-bookings/'+j.booking.uuid)).status).toBe('in_transit');j.checks.pending_does_not_hold_dispatch_and_later_departure_blocks_approval=true;j.departurePassed=true;await save();
});

test('visible mid-trip correction queue and linked fresh transfer preserve milestone capacity',async({page})=>{
 expect(j.departurePassed).toBe(true);if(j.midPassed){await panel(page,'s',j.mid);return;}
 await login(page,'s');if(!j.milestone){const b=await api(page,'marketplace-bookings/'+j.booking.uuid+'/workflow','POST',{action:'add_mid_trip_milestone',amount:1000,trigger:'SYNTHETIC QA midway checkpoint'});j.milestone=b.workflow.mid_trip_milestones[0].id;await save();}
 const r=await report(page,j,'mid','1000','mid_trip');await dispute(page,j,r);await finding(page,j,r,'received');const p=await requestCorrection(page,r,'reduceMid','400');
 if(!j.midReduced){await checker(page);await page.goto('/admin/receipt-reviews');await page.locator('input[name=queue-search]').fill(j.booking.booking_reference);await page.locator('select[name=queue-status]').selectOption('corrections');await page.getByRole('button',{name:'Apply filters',exact:true}).click();const row=page.locator('[data-receipt-queue-row="'+r.uuid+'"]');await expect(row.locator('[data-freight-correction-pending]')).toBeVisible();await row.getByRole('link',{name:'Open receipt review',exact:true}).click();await expect(page).toHaveURL('/admin/bookings?booking='+j.booking.uuid+'&receipt='+r.uuid);const v=await vote(page,r,p,'approved');expect(v.current_confirmed).toBe(400);expect(v.current_released).toBe(600);j.midReduced=true;await save();}
 const child=await report(page,j,'midCorrection','600','mid_trip',r);expect(child.corrects_receipt_uuid).toBe(r.uuid);const v=await confirm(page,j,child);expect(v.amounts.admin_verified).toBe(7200);expect(v.amounts.recipient_confirmed).toBe(600);expect(v.amounts.confirmed_received).toBe(7800);expect(v.amounts.confirmed_unpaid).toBe(9200);await panel(page,'admin',r);const blocked=await api(page,correctionPath(r));expect(blocked.blocked_by).toContain('linked_correction_lineage');expect(blocked.can_request).toBe(false);j.checks.pending_queue_and_mid_trip_400_plus_linked_600_no_double_count=true;j.midPassed=true;await save();
});

test('visible private proof and exact receipt bell show retained history without exposing another booking',async({page})=>{
 expect(j.midPassed).toBe(true);const p=await panel(page,'s',j.mid),row=p.locator('[data-freight-finding-proposal="'+j.reduceMid.uuid+'"]');const[download]=await Promise.all([page.waitForEvent('download'),row.getByRole('button',{name:'Download correction decision proof',exact:true}).click()]);expect(download.suggestedFilename()).toContain('freight-finding-correction-proof');await page.getByRole('button',{name:'Notifications',exact:true}).click();await page.getByRole('button',{name:'View All Notifications',exact:true}).click();const notice=await exactNotice(page,'Freight finding correction approved',j.mid);await expect(notice).toBeVisible();await notice.getByRole('button',{name:'Open',exact:true}).click();await expect(page).toHaveURL('/shipper/bookings?booking='+j.booking.uuid+'&receipt='+j.mid.uuid);await expect(page.locator('[data-selected-receipt=true]')).toBeVisible();await expect(page.locator('[data-original-freight-finding]')).toContainText('1,000');await login(page,'ob');await api(page,correctionPath(j.mid),'GET',undefined,403);await login(page,'s');const v=await api(page,'marketplace-bookings/'+j.booking.uuid+'/direct-payments');j.finalAmounts=v.amounts;j.booking=await api(page,'marketplace-bookings/'+j.booking.uuid);expect(j.booking.gross_freight).toBe('17000.00');expect(j.booking.status).toBe('in_transit');j.checks.private_evidence_exact_bell_original_retained_unrelated_denied=true;await save();
});
