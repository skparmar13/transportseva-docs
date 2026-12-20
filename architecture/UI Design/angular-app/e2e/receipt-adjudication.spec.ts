import { test, expect as baseExpect, Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { prepareReviewedDispatch, attestDispatch } from './helpers/dispatch-evidence';
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 60000, navigationTimeout: 60000 });
test.setTimeout(1200000);
test.describe.configure({ mode: 'serial' });
const expect = baseExpect.configure({ timeout: 60000 }), dir = '.local-runtime/receipt-adjudication-20261204';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
let source: any, j: any;
const actor = (code: string) => source.actors.find((a: any) => a.code === code);
const save = () => writeFile(`${dir}/journey-20261204.json`, JSON.stringify(j, null, 2));
async function api(page: Page, path: string, method = 'GET', data?: any, status = 200) { const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token')); const r = await page.request.fetch('http://localhost:8080/api/' + path, { method, headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, ...(data ? { data } : {}) }); const b = await r.json(); expect(r.status(), `${path}: ${JSON.stringify(b)}`).toBe(status); return status >= 400 ? b : b.data; }
async function click(page: Page, path: string, action: () => Promise<any>, status = 200) { const [r] = await Promise.all([page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/' + path), action()]); const b = await r.json(); expect(r.status(), JSON.stringify(b)).toBe(status); return b.data; }
async function login(page: Page, code: string) { await page.goto('/auth/login'); await page.locator('input[name=identifier]').fill(actor(code).email); await page.locator('input[name=password]').fill(source.password); await click(page, 'auth/login', () => page.getByRole('button', { name: /^log in$/i }).click()); await expect(page).toHaveURL(`/${actor(code).role}/dashboard`); }
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const ist = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T');
async function staff(page: Page) { await page.goto('/auth/staff/login'); await page.locator('input[name=email]').fill('admin@test.local'); await page.locator('input[name=password]').fill('password123'); await click(page, 'auth/login', () => page.getByRole('button', { name: 'Sign in to staff console', exact: true }).click()); await expect(page).toHaveURL(/\/admin\//); }
async function card(page: Page, code: string, b: any) { const role = code === 'admin' ? 'admin' : actor(code).role; await page.goto('/' + role + '/' + (role === 'transporter' ? 'requests' : 'bookings') + '?booking=' + b.uuid); const c = page.locator('.card').filter({ hasText: b.booking_reference });
  await expect(c).toBeVisible();
  await expect(c.getByRole('button', { name: 'Receipt review ›', exact: true })).toBeVisible();
  for (const label of ["Recovery","Delivery and proof of delivery","Receipt review"]) {
    const open = c.getByRole('button', { name: label + ' ›', exact: true });
    if (await open.isVisible()) await open.click();
  }
  await expect(c.locator('app-booking-recovery').getByRole('button', { name: 'Refresh history', exact: true })).toBeEnabled(); return c; }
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
async function amend(page: Page, b: any) { const c = await card(page, 'oa', b), p = c.locator('app-booking-consignment'); await p.getByRole('button', { name: 'Amend LR/GR', exact: true }).click(); await p.locator('textarea[name=amendment_reason]').fill('SYNTHETIC QA approved replacement vehicle and driver amendment.'); await p.locator('input[name=lr-attested]').check(); const lr = await click(page, 'marketplace-bookings/' + b.uuid + '/consignment', () => p.getByRole('button', { name: 'Issue document version', exact: true }).click(), 201); await expect(p.getByRole('button', { name: 'Amend LR/GR', exact: true })).toBeEnabled(); return lr; }
async function propose(page: Page, b: any, vehicle: any, driver: any, transit = false) {
    const c = await card(page, 'oa', b), p = c.locator('app-booking-recovery');
    await p.getByRole('button', { name: 'Propose vehicle / driver change', exact: true }).click();
    const f = p.locator('[data-recovery-form]');
    await f.getByRole('combobox', { name: 'Registered vehicle', exact: true }).selectOption(vehicle.uuid);
    await f.getByRole('combobox', { name: 'Registered driver', exact: true }).selectOption(driver.uuid);
    await f.getByLabel('Reason for the change', { exact: true }).fill('SYNTHETIC QA vehicle failure requires a documented replacement.');
    if (transit) {
        await f.getByLabel('Handover time (IST)', { exact: true }).fill(ist());
        await f.getByLabel('Handover location', { exact: true }).fill('Synthetic QA transfer yard');
        await f.getByLabel('Packages transferred (all LR/GR packages)', { exact: true }).fill('100');
        await f.getByLabel('Cargo condition, seals and handover note', { exact: true }).fill('All 100 synthetic cartons and seals accounted for at the QA yard.');
        await f.getByRole('checkbox').first().check();
    }
    await f.locator('input[type=file]').setInputFiles({ name: 'SYNTHETIC-QA-REPLACEMENT.png', mimeType: 'image/png', buffer: png });
    await f.getByRole('checkbox').last().check();
    const v = await click(page, 'marketplace-bookings/' + b.uuid + '/assignment-changes', () => f.getByRole('button', { name: 'Submit replacement proposal', exact: true }).click(), 201);
    await expect(p.locator('[data-assignment-change="' + v.uuid + '"]')).toBeVisible();
    return v;
}
async function approve(page: Page, b: any, proposal: any) { await login(page, 's'); const c = await card(page, 's', b), p = c.locator('[data-assignment-change="' + proposal.uuid + '"]'); await p.locator('textarea').fill('SYNTHETIC QA booking owner checked the new assignment and evidence.'); const v = await click(page, 'marketplace-bookings/' + b.uuid + '/assignment-changes/' + proposal.uuid + '/decision', () => p.getByRole('button', { name: 'Approve replacement', exact: true }).click()); await expect(c.locator('app-booking-recovery').getByRole('button', { name: 'Refresh history', exact: true })).toBeEnabled(); return v.changes.find((x: any) => x.uuid === proposal.uuid); }


async function assets(page: Page) { await login(page, 'oa'); for (const [key, number] of [['original', 1]] as const) {
    if (!j[key + 'Vehicle']) {
        j[key + 'Vehicle'] = await api(page, 'marketplace-vehicles', 'POST', { registration_number: 'QARECEIPT041226OA' + number, vehicle_type: '32ft Trailer', make: 'Tata', model: 'QA Receipt Review ' + key, year_of_make: 2024, capacity_tons: 24 }, 201);
        await save();
    }
    if (!j[key + 'Driver']) {
        j[key + 'Driver'] = await api(page, 'marketplace-drivers', 'POST', { name: 'QA Receipt Review ' + key + ' Driver', phone: '791204075' + number, license_number: 'QARECEIPT-DL-041226-' + number }, 201);
        await save();
    }
} }

async function started(page: Page, slot: any, label: string) { await freshBooking(page, slot, label); await login(page, 'oa'); let b = await api(page, 'marketplace-bookings/' + slot.booking.uuid); if (!slot.lr) {
    slot.lr = await api(page, 'marketplace-bookings/' + b.uuid + '/consignment', 'POST', { expected_version: 0, request_uuid: crypto.randomUUID(), document_type: 'LR', number: 'QA/DEL/041226/' + slot.load.load_id, issue_date: today(), issuer_name: 'QA Receipt Review Carrier', issuer_address: 'Synthetic QA carrier address', consignor_name: 'QA Sender', consignor_address: 'Synthetic Delhi address', consignee_name: 'QA Receiver', consignee_address: 'Synthetic Jaipur address', package_count: 100, package_unit: 'cartons', tax_liable_party: 'not_recorded', attested: true }, 201);
    await save();
} if (!b.workflow.trip_started_at) {
    await prepareReviewedDispatch(page, b.uuid, () => login(page, 'oa'));
    await loading(page, b);
    await login(page, 'oa');
    const c = await card(page, 'oa', b);
    await attestDispatch(c);
    b = await click(page, 'marketplace-bookings/' + b.uuid + '/workflow', () => c.locator('app-booking-dispatch').getByRole('button', { name: 'Start Trip', exact: true }).click());
    slot.originalDeparture = b.workflow.dispatch_check;
    slot.booking = b;
    await save();
} expect(b.workflow.delivery_policy_version).toBe(1); return b; }

async function receipt(page: Page, slot: any, key: string, received: number, damaged = 0, short = 0, final = false, basis = 'packages', challenge = false) { console.log('[QA] Recording ' + key + ' evidence'); await login(page, challenge ? 's' : 'oa'); if (slot[key])
    return slot[key]; const c = await card(page, challenge ? 's' : 'oa', slot.booking), p = c.locator('app-booking-delivery'); await p.getByRole('button', { name: challenge ? 'Raise post-delivery exception' : 'Record delivery receipt', exact: true }).click(); const f = p.locator('[data-delivery-form]'); const basisSelect = f.locator('select[name=delivery-basis]'); if (await basisSelect.isEnabled())
    await basisSelect.selectOption(basis);
else
    await expect(basisSelect).toHaveValue(basis); if (!challenge) {
    await f.locator('input[name=delivery-received]').fill(String(received));
    await f.locator('input[name=delivery-final]').setChecked(final);
} await f.locator('input[name=delivery-damaged]').fill(String(damaged)); await f.locator('input[name=delivery-short]').fill(String(short)); await f.locator('input[name=delivery-reference]').fill('QA-DEL-' + key + '-' + slot.load.load_id); await f.locator('input[name=delivery-receiver]').fill('Synthetic QA consignee'); await f.locator('input[name=delivery-time]').fill(ist()); await f.locator('input[name=delivery-location]').fill('Synthetic Jaipur receipt yard'); await f.locator('textarea[name=delivery-note]').fill('SYNTHETIC QA actual cargo counted with condition and separate incident evidence where required.'); await f.locator('input[name=delivery-file]').setInputFiles({ name: 'SYNTHETIC-QA-DELIVERY.png', mimeType: 'image/png', buffer: png }); if (damaged || short || challenge)
    await f.locator('input[name=delivery-evidence]').setInputFiles({ name: 'SYNTHETIC-QA-CONDITION.png', mimeType: 'image/png', buffer: png }); await f.locator('input[name=delivery-attested]').check(); slot[key] = await click(page, 'marketplace-bookings/' + slot.booking.uuid + '/delivery/records', () => f.getByRole('button', { name: 'Save delivery evidence', exact: true }).click(), 201); await save(); await expect(p.locator('[data-delivery-record="' + slot[key].uuid + '"]')).toBeVisible(); return slot[key]; }

async function acknowledge(page: Page, slot: any, r: any, final = false, exception = false) { await login(page, 's'); let v = await api(page, 'marketplace-bookings/' + slot.booking.uuid + '/delivery'); if (v.records.find((x: any) => x.uuid === r.uuid)?.status === 'confirmed')
    return v; const c = await card(page, 's', slot.booking), row = c.locator('[data-delivery-record="' + r.uuid + '"]'); await row.locator('[data-delivery-note]').fill('SYNTHETIC QA booking owner counted cargo and reviewed attached evidence.'); if (exception)
    await row.getByRole('checkbox').check(); v = await click(page, 'marketplace-bookings/' + slot.booking.uuid + '/delivery/records/' + r.uuid + '/review', () => row.getByRole('button', { name: final ? (exception ? 'Acknowledge final POD with exceptions' : 'Accept clean final POD') : 'Confirm partial receipt', exact: true }).click()); slot.booking = await api(page, 'marketplace-bookings/' + slot.booking.uuid); await save(); return v; }

async function decision(page: Page, slot: any, action: string, release = false, finding?: boolean) { console.log('[QA] Admin ' + action); await staff(page); const c = await card(page, 'admin', slot.booking), p = c.locator('app-booking-delivery'); await p.getByRole('button', { name: 'Record cargo review decision', exact: true }).click(); const f = p.locator('[data-delivery-admin-form]'); await f.locator('select[name=delivery-admin-action]').selectOption(action); if (finding !== undefined)
    await f.locator('select[name=delivery-finding]').selectOption(String(finding)); await f.locator('textarea[name=delivery-admin-summary]').fill('SYNTHETIC QA simulated phone review of both parties and evidence; original freight and fees unchanged.'); if (release)
    await f.locator('input[name=delivery-financial-release]').check(); await f.locator('input[name=delivery-gross-ack]').check(); await f.locator('input[name=delivery-review-attested]').check(); const v = await click(page, 'marketplace-bookings/' + slot.booking.uuid + '/delivery/admin-decision', () => f.getByRole('button', { name: 'Save cargo review decision', exact: true }).click()); slot.booking = await api(page, 'marketplace-bookings/' + slot.booking.uuid); await save(); return v; }


test.beforeAll(async()=>{source=JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json','utf8'));try{j=JSON.parse(await readFile(dir+'/journey-20261204.json','utf8'));}catch{j={date:'2026-12-04',database:'transportseva',synthetic:true,users:{payer:actor('s').email,recipient:actor('oa').email},full:{},partial:{},none:{},checks:{}};}});
async function reviewed(page:Page,who:string,s:any,target?:string){const c=await card(page,who,s.booking);if(target){await page.goto('/'+(who==='admin'?'admin':actor(who).role)+'/'+(actor(who)?.role==='transporter'?'requests':'bookings')+'?booking='+s.booking.uuid+'&receipt='+target);}const p=page.locator('.card').filter({hasText:s.booking.booking_reference}).locator('app-receipt-adjudication');await expect(p.getByRole('button',{name:'Refresh receipt review',exact:true})).toBeEnabled();return p;}
async function operational(page:Page,s:any,label:string,complete=true){await started(page,s,label);if(complete&&!s.cleanComplete){const r=await receipt(page,s,'pod',100,0,0,true);await acknowledge(page,s,r,true,false);s.cleanComplete=true;await save();}}
async function report(page:Page,s:any,key:string,amount:string,stage='final',parent?:any){await login(page,'s');if(s[key])return s[key];let c=await card(page,'s',s.booking),p=c.locator('app-booking-direct-payments');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments');if(!v.instruction?.current){await p.getByLabel('Current password to acknowledge or reveal',{exact:true}).fill(source.password);await click(page,'marketplace-bookings/'+s.booking.uuid+'/bank-instructions',()=>p.getByRole('button',{name:'Acknowledge bank instructions',exact:true}).click());}if(parent){const review=await reviewed(page,'s',s,parent.uuid);await review.locator('[data-receipt-review="'+parent.uuid+'"] ').getByRole('button',{name:'Open corrected transfer report',exact:true}).click();p=page.locator('.card').filter({hasText:s.booking.booking_reference}).locator('app-booking-direct-payments');await expect(p.locator('[data-correcting-receipt]')).toBeVisible();}await p.locator('select[name=milestone]').selectOption(stage);await p.locator('#receipt-amount').fill(amount);await p.locator('#receipt-date').fill(today());await p.locator('#receipt-reference').fill('QARECEIPT041226'+s.load.load_id.replace(/-/g,'')+key.toUpperCase());const out=await click(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments',()=>p.getByRole('button',{name:'Report transfer',exact:true}).click(),201);s[key]=out.receipts.find((r:any)=>r.reference.includes(key.toUpperCase()));await save();return s[key];}
async function dispute(page:Page,s:any,r:any){await login(page,'oa');const v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments');if(v.receipts.find((x:any)=>x.uuid===r.uuid)?.status==='disputed')return;const c=await card(page,'oa',s.booking),row=c.locator('[data-receipt="'+r.uuid+'"]');await row.locator('textarea').fill('SYNTHETIC QA disputed transfer: recipient requests independent review of relevant evidence.');await click(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments/'+r.uuid+'/decision',()=>row.getByRole('button',{name:'Dispute receipt',exact:true}).click());}
async function proofUI(page:Page,s:any,r:any,who:string){await login(page,who);const p=await reviewed(page,who,s,r.uuid),row=p.locator('[data-receipt-review="'+r.uuid+'"]');await row.getByRole('button',{name:'Add transfer evidence',exact:true}).click();const f=p.locator('[data-receipt-review-form]');await f.locator('textarea[name=review-note]').fill('SYNTHETIC QA redacted proof and party position for this exact transfer only.');await f.locator('input[name=review-evidence-attested]').check();await f.locator('input[name=review-file]').setInputFiles({name:'SYNTHETIC-QA-PARTY-PROOF.png',mimeType:'image/png',buffer:png});return click(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication/receipts/'+r.uuid+'/evidence',()=>f.getByRole('button',{name:'Save transfer evidence',exact:true}).click());}
async function finding(page:Page,s:any,r:any,outcome:string,confirmed?:string){await staff(page);let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication','GET');if(v.rows.find((x:any)=>x.uuid===r.uuid)?.resolution)return v;await page.goto('/admin/receipt-reviews');await page.locator('input[name=queue-search]').fill(s.booking.booking_reference);await page.getByRole('button',{name:'Apply filters',exact:true}).click();const q=page.locator('[data-receipt-queue-row="'+r.uuid+'"]');await expect(q).toBeVisible();await q.getByRole('link',{name:'Open receipt review',exact:true}).click();await expect(page).toHaveURL('/admin/bookings?booking='+s.booking.uuid+'&receipt='+r.uuid);let p=page.locator('app-receipt-adjudication');await expect(p.locator('[data-receipt-review="'+r.uuid+'"]')).toBeVisible();if(outcome==='received'){await p.getByRole('button',{name:'Review full transfer reference',exact:true}).click();let f=p.locator('[data-receipt-review-form]');await f.locator('textarea[name=review-reveal-reason]').fill('SYNTHETIC QA matching the exact transaction reference to the submitted proof.');await f.locator('input[name=review-password]').fill('password123');await click(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication/receipts/'+r.uuid+'/reveal-reference',()=>f.getByRole('button',{name:'Reveal reference for 60 seconds',exact:true}).click());await expect(p.locator('[data-revealed-reference]')).toContainText(r.reference);await p.getByRole('button',{name:'Hide transfer reference',exact:true}).click();}await p.getByRole('button',{name:'Record receipt adjudication',exact:true}).click();const f=p.locator('[data-receipt-review-form]');await f.locator('select[name=review-outcome]').selectOption(outcome);if(confirmed!==undefined)await f.locator('input[name=review-confirmed]').fill(confirmed);await f.locator('select[name=review-method]').selectOption('documented_investigation');await f.locator('input[name=review-reference]').fill('QA-SIMULATED-PHONE-041226');await f.locator('textarea[name=review-summary]').fill('SYNTHETIC QA simulated review with both parties and clipped transfer evidence. No real call, transfer or refund executed.');await f.locator('input[name=review-attested]').check();await f.locator('input[name=review-file]').setInputFiles({name:'SYNTHETIC-QA-ADMIN-FINDING.png',mimeType:'image/png',buffer:png});await f.locator('input[name=review-password]').fill('password123');v=await click(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication/receipts/'+r.uuid+'/resolve',()=>f.getByRole('button',{name:'Save receipt finding',exact:true}).click());s.resolution=v.rows.find((x:any)=>x.uuid===r.uuid).resolution;await save();return v;}
async function confirm(page:Page,s:any,r:any){await login(page,'oa');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments');if(v.receipts.find((x:any)=>x.uuid===r.uuid)?.status==='confirmed_received')return v;const c=await card(page,'oa',s.booking);v=await click(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments/'+r.uuid+'/decision',()=>c.locator('[data-receipt="'+r.uuid+'"] ').getByRole('button',{name:'Confirm money received',exact:true}).click());return v;}

test('visible full receipt review preserves original dispute and separates admin verification',async({page})=>{const s=j.full;if(j.fullPassed){await login(page,'s');await reviewed(page,'s',s);return;}await assets(page);await operational(page,s,'QA receipt adjudication full received');const r=await report(page,s,'original','500');await dispute(page,s,r);if(!s.evidencePayer){await proofUI(page,s,r,'s');s.evidencePayer=true;await save();}if(!s.evidenceRecipient){await proofUI(page,s,r,'oa');s.evidenceRecipient=true;await save();}await finding(page,s,r,'received');await login(page,'s');const v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments');expect(v.amounts.admin_verified).toBe(500);expect(v.amounts.recipient_confirmed).toBe(0);expect(v.amounts.confirmed_unpaid).toBe(16500);expect(v.receipts.find((x:any)=>x.uuid===r.uuid).status).toBe('disputed');expect(v.receipts.find((x:any)=>x.uuid===r.uuid).resolution.outcome).toBe('received');const denied=await api(page,'marketplace-bookings/'+s.booking.uuid+'/direct-payments','POST',{amount:'500',transfer_date:today(),reference:r.reference,milestone:'final',instruction_version:v.instruction.version,request_uuid:crypto.randomUUID()},422);expect(JSON.stringify(denied)).toContain('already');const c=await card(page,'s',s.booking);await expect(c.locator('[data-life-admin-verified]')).toContainText('500');j.checks.full_500_admin_verified_not_recipient_confirmed_and_original_retained=true;j.fullPassed=true;await save();});

test('visible partial receipt finding releases only remainder and links a corrected transfer',async({page})=>{const s=j.partial;expect(j.fullPassed).toBe(true);if(j.partialPassed){await login(page,'s');await reviewed(page,'s',s);return;}await operational(page,s,'QA receipt adjudication partial received');const r=await report(page,s,'original','1000');await dispute(page,s,r);await finding(page,s,r,'partially_received','400');const corrected=await report(page,s,'corrected','600','final',r);expect(corrected.corrects_receipt_uuid).toBe(r.uuid);let v=await confirm(page,s,corrected);expect(v.amounts.admin_verified).toBe(400);expect(v.amounts.recipient_confirmed).toBe(600);expect(v.amounts.confirmed_received).toBe(1000);expect(v.amounts.awaiting_or_disputed).toBe(0);expect(v.amounts.confirmed_unpaid).toBe(16000);await login(page,'s');v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication');expect(v.rows.find((x:any)=>x.uuid===r.uuid).correction_available).toBe(0);j.checks.partial_400_verified_600_released_and_corrected_not_double_counted=true;j.partialPassed=true;await save();});

test('visible no-receipt advance restores milestone and retains private evidence and exact bell routing',async({page})=>{const s=j.none;expect(j.partialPassed).toBe(true);if(!j.nonePassed){await operational(page,s,'QA receipt adjudication unreceived advance',false);const r=await report(page,s,'original','6800','loading_advance');await dispute(page,s,r);await finding(page,s,r,'not_received');const corrected=await report(page,s,'corrected','6800','loading_advance',r);const v=await confirm(page,s,corrected);expect(v.amounts.admin_verified).toBe(0);expect(v.amounts.recipient_confirmed).toBe(6800);expect(v.amounts.confirmed_unpaid).toBe(10200);await operational(page,s,'QA receipt adjudication unreceived advance',true);j.nonePassed=true;await save();}await login(page,'ob');await api(page,'marketplace-bookings/'+s.booking.uuid+'/receipt-adjudication','GET',undefined,403);await login(page,'s');const p=await reviewed(page,'s',s,s.original.uuid),row=p.locator('[data-receipt-review="'+s.original.uuid+'"]');const[download]=await Promise.all([page.waitForEvent('download'),row.getByRole('button',{name:'Download review evidence',exact:true}).click()]);expect(download.suggestedFilename()).toContain('receipt-review-evidence');await page.getByRole('button',{name:'Notifications',exact:true}).click();await page.getByRole('button',{name:'View All Notifications',exact:true}).click();const notice=page.locator('[data-notification-id]').filter({hasText:'Disputed receipt adjudicated'}).first();await notice.getByRole('button',{name:'Open',exact:true}).click();await expect(page).toHaveURL('/shipper/bookings?booking='+s.booking.uuid+'&receipt='+s.original.uuid);await expect(page.locator('[data-selected-receipt=true]')).toBeVisible();j.checks.unreceived_6800_released_then_new_advance_confirmed_and_original_reference_retained=true;j.checks.private_evidence_and_exact_receipt_notification=true;await save();});
