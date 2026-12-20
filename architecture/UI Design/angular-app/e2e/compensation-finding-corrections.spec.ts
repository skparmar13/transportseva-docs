import { test, expect as baseExpect, Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { prepareReviewedDispatch, attestDispatch } from './helpers/dispatch-evidence';
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 60000, navigationTimeout: 60000 });
test.setTimeout(1200000);
test.describe.configure({ mode: 'serial' });
const expect = baseExpect.configure({ timeout: 60000 }), dir = '.local-runtime/compensation-finding-corrections-20261209';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
let source: any, j: any, checkerCred: any;
const actor = (code: string) => source.actors.find((a: any) => a.code === code);
const save = () => writeFile(`${dir}/journey-20261209.json`, JSON.stringify(j, null, 2));
async function api(page: Page, path: string, method = 'GET', data?: any, status = 200) { const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token')); const r = await page.request.fetch('http://localhost:8080/api/' + path, { method, headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, ...(data ? { data } : {}) }); const b = await r.json(); expect(r.status(), `${path}: ${JSON.stringify(b)}`).toBe(status); return status >= 400 ? b : b.data; }
async function click(page: Page, path: string, action: () => Promise<any>, status = 200) { const [r] = await Promise.all([page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/' + path), action()]); const b = await r.json(); expect(r.status(), JSON.stringify(b)).toBe(status); return b.data; }
async function login(page: Page, code: string) { await page.goto('/auth/login'); await page.locator('input[name=identifier]').fill(actor(code).email); await page.locator('input[name=password]').fill(source.password); await click(page, 'auth/login', () => page.getByRole('button', { name: /^log in$/i }).click()); await expect(page).toHaveURL(`/${actor(code).role}/dashboard`); }
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const ist = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T');
async function staff(page: Page) { await page.goto('/auth/staff/login'); await page.locator('input[name=email]').fill('admin@test.local'); await page.locator('input[name=password]').fill('password123'); await click(page, 'auth/login', () => page.getByRole('button', { name: 'Sign in to staff console', exact: true }).click()); await expect(page).toHaveURL(/\/admin\//); }
async function card(page: Page, code: string, b: any) { const role = code === 'admin' ? 'admin' : actor(code).role; await page.goto('/' + role + '/' + (role === 'transporter' ? 'requests' : 'bookings') + '?booking=' + b.uuid); const c = page.locator('.card').filter({ hasText: b.booking_reference });
  await expect(c).toBeVisible();
  await expect(c.getByRole('button', { name: 'Receipt review ›', exact: true })).toBeVisible();
  for (const label of ["Recovery","Delivery and proof of delivery","Cargo claims","Receipt review"]) {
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
        j[key + 'Vehicle'] = await api(page, 'marketplace-vehicles', 'POST', { registration_number: 'QACOMPCORR091226OA' + number, vehicle_type: '32ft Trailer', make: 'Tata', model: 'QA Compensation Correction ' + key, year_of_make: 2024, capacity_tons: 24 }, 201);
        await save();
    }
    if (!j[key + 'Driver']) {
        j[key + 'Driver'] = await api(page, 'marketplace-drivers', 'POST', { name: 'QA Compensation Correction ' + key + ' Driver', phone: '791209097' + number, license_number: 'QACOMPCORR-DL-091226-' + number }, 201);
        await save();
    }
} }

async function started(page: Page, slot: any, label: string) { await freshBooking(page, slot, label); await login(page, 'oa'); let b = await api(page, 'marketplace-bookings/' + slot.booking.uuid); if (!slot.lr) {
    slot.lr = await api(page, 'marketplace-bookings/' + b.uuid + '/consignment', 'POST', { expected_version: 0, request_uuid: crypto.randomUUID(), document_type: 'LR', number: 'QA/DEL/091226/' + slot.load.load_id, issue_date: today(), issuer_name: 'QA Compensation Correction Carrier', issuer_address: 'Synthetic QA carrier address', consignor_name: 'QA Sender', consignor_address: 'Synthetic Delhi address', consignee_name: 'QA Receiver', consignee_address: 'Synthetic Jaipur address', package_count: 100, package_unit: 'cartons', tax_liable_party: 'not_recorded', attested: true }, 201);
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

test.beforeAll(async()=>{source=JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json','utf8'));checkerCred=JSON.parse(await readFile('.local-runtime/extra-finding-corrections-20261206/second-reviewer.json','utf8'));try{j=JSON.parse(await readFile(dir+'/journey-20261209.json','utf8'));}catch{j={date:'2026-12-09',database:'transportseva',synthetic:true,users:{shipper:actor('s').email,carrier:actor('oa').email},offset:{},separate:{},correction:{},checks:{}};}});
async function cargo(page:Page,who:string,s:any){const c=await card(page,who,s.booking),p=c.locator('app-booking-cargo-claims');await expect(p.getByRole('button',{name:'Refresh cargo claims',exact:true})).toBeEnabled();return p;}
async function exceptional(page:Page,s:any,label:string){await started(page,s,label);if(!s.ready){const r=await receipt(page,s,'final',98,3,2,true);let v=await acknowledge(page,s,r,true,true);if(v.summary.operational_hold)await decision(page,s,'close_exception',true);s.ready=true;await save();}}
async function submitCargo(page:Page,s:any,key:string,amount:string,mode:string){await login(page,'s');if(s[key])return s[key];const p=await cargo(page,'s',s);await p.getByRole('button',{name:'Submit cargo financial claim',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-source]').selectOption(s.final.uuid);await f.locator('input[name=cargo-reference]').fill('QA-CARGO-'+key+'-'+s.load.load_id);await f.locator('input[name=cargo-amount]').fill(amount);await f.locator('select[name=cargo-mode]').selectOption(mode);await f.locator('textarea[name=cargo-reason]').fill('SYNTHETIC QA loss calculation from acknowledged damaged and short cargo; no automatic deduction.');await f.locator('input[name=cargo-evidence]').setInputFiles({name:'SYNTHETIC-QA-LOSS-ESTIMATE.png',mimeType:'image/png',buffer:png});await f.locator('input[name=cargo-attested]').check();s[key]=await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims',()=>f.getByRole('button',{name:'Submit claim for review',exact:true}).click(),201);await save();await expect(p.locator('[data-cargo-claim="'+s[key].uuid+'"]')).toBeVisible();return s[key];}
async function carrier(page:Page,s:any,r:any,position='accepted'){await login(page,'oa');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims');if(v.rows.find((c:any)=>c.uuid===r.uuid)?.response)return v;const p=await cargo(page,'oa',s),row=p.locator('[data-cargo-claim="'+r.uuid+'"]');await row.getByRole('button',{name:'Record carrier position',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-position]').selectOption(position);if(position==='accepted'&&r.settlement_mode==='freight_offset')await f.locator('input[name=cargo-offset-consent]').check();await f.locator('textarea[name=cargo-response-note]').fill('SYNTHETIC QA carrier position on the exact requested amount and evidence.');return click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+r.uuid+'/response',()=>f.getByRole('button',{name:'Save carrier position',exact:true}).click());}
async function adjudicate(page:Page,s:any,r:any,outcome='approved',amount?:string,expected=200){await staff(page);const p=await cargo(page,'admin',s),row=p.locator('[data-cargo-claim="'+r.uuid+'"]');await row.getByRole('button',{name:'Record compensation decision',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-outcome]').selectOption(outcome);if(amount!==undefined)await f.locator('input[name=cargo-award]').fill(amount);await f.locator('input[name=cargo-review-reference]').fill('QA-SIMULATED-CALL-091226');await f.locator('textarea[name=cargo-review-summary]').fill('SYNTHETIC QA simulated phone review of both parties, loss evidence and any prior claim; no real call or money movement.');await f.locator('input[name=cargo-review-attested]').check();await f.locator('input[name=cargo-original-ack]').check();const v=await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+r.uuid+'/decision',()=>f.getByRole('button',{name:'Save compensation decision',exact:true}).click(),expected);if(expected===200){s.booking=await api(page,'marketplace-bookings/'+s.booking.uuid);await save();}return v;}


const slot=()=>j.separate;
const compPath=()=> 'compensation-settlements/'+slot().booking.uuid+'/'+slot().claim.uuid;
async function openComp(page:Page,who:string){if(who==='admin')await staff(page);else if(who==='checker')await checker(page);else await login(page,who);const role=['admin','checker'].includes(who)?'admin':actor(who).role;await page.goto('/'+role+'/compensation?booking='+slot().booking.uuid+'&claim='+slot().claim.uuid);const p=page.locator('[data-compensation="'+slot().claim.uuid+'"]');await expect(p).toBeVisible();await expect(page.getByRole('button',{name:'Refresh',exact:true})).toBeEnabled();return p;}
async function settlementProof(page:Page,note:string){const f=page.locator('[data-comp-form]');await f.locator('textarea[name=comp-note]').fill(note);await f.locator('input[name=comp-file]').setInputFiles({name:'SYNTHETIC-QA-COMPENSATION.png',mimeType:'image/png',buffer:png});await f.locator('input[name=comp-attested]').check();return f;}
async function reportComp(page:Page,key:string,amount:string,parent?:any){const s=slot();if(s[key])return s[key];const p=await openComp(page,'oa');if(parent)await p.locator('[data-comp-report="'+parent.uuid+'"] ').getByRole('button',{name:'Report corrected compensation',exact:true}).click();else await p.getByRole('button',{name:'Report compensation sent',exact:true}).click();const f=await settlementProof(page,'SYNTHETIC QA carrier compensation transfer declaration; no actual bank transaction.');await f.locator('input[name=comp-amount]').fill(amount);const ref='QACOMP091226'+key.toUpperCase()+s.load.load_id.replace(/[^A-Za-z0-9]/g,'');await f.locator('input[name=comp-reference]').fill(ref);const v=await click(page,compPath()+'/reports',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());s[key]={...v.reports[0],synthetic_reference:ref};await save();return s[key];}
async function respondComp(page:Page,key:string,decision='received'){const s=slot(),r=s[key];const p=await openComp(page,'s');let v=await api(page,compPath());if(v.reports.find((x:any)=>x.uuid===r.uuid)?.response)return v;await p.locator('[data-comp-report="'+r.uuid+'"] ').getByRole('button',{name:decision==='received'?'Confirm compensation received':'Dispute compensation receipt',exact:true}).click();const f=await settlementProof(page,'SYNTHETIC QA booking owner checked this exact compensation receipt and relevant evidence.');await f.locator('input[name=comp-password]').fill(source.password);v=await click(page,compPath()+'/reports/'+r.uuid+'/response',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());return v;}
async function reviewComp(page:Page,key:string,outcome:string,amount?:string){const s=slot(),r=s[key];await staff(page);const existing=await api(page,compPath());if(existing.reports.find((x:any)=>x.uuid===r.uuid)?.review)return existing;await page.goto('/admin/compensation');await page.locator('input[name=comp-search]').fill(s.booking.booking_reference);await page.locator('input[name=comp-disputed]').check();await page.getByRole('button',{name:'Apply filters',exact:true}).click();const award=page.locator('[data-comp-award="'+s.claim.uuid+'"]');await expect(award).toBeVisible();await award.getByRole('button',{name:'Open compensation settlement',exact:true}).click();const p=page.locator('[data-compensation="'+s.claim.uuid+'"]');await expect(p).toBeVisible();let v=await api(page,compPath());if(v.reports.find((x:any)=>x.uuid===r.uuid)?.review)return v;const row=p.locator('[data-comp-report="'+r.uuid+'"]');if(!j.compReferenceChecked){await row.getByRole('button',{name:'Review transfer reference',exact:true}).click();let f=page.locator('[data-comp-form]');await f.locator('textarea[name=comp-reveal-reason]').fill('SYNTHETIC QA matching the exact compensation transfer evidence.');await f.locator('input[name=comp-password]').fill('password123');await click(page,compPath()+'/reports/'+r.uuid+'/reveal-reference',()=>f.getByRole('button',{name:'Reveal for 60 seconds',exact:true}).click());await expect(p.locator('[data-comp-revealed]')).toContainText(r.synthetic_reference);await p.getByRole('button',{name:'Hide reference',exact:true}).click();j.compReferenceChecked=true;await save();}await row.getByRole('button',{name:'Review disputed compensation',exact:true}).click();const f=await settlementProof(page,'SYNTHETIC QA simulated phone review with both parties and relevant proof; no real call, bank verification or money movement.');await f.locator('select[name=comp-outcome]').selectOption(outcome);if(amount!==undefined)await f.locator('input[name=comp-confirmed]').fill(amount);await f.locator('select[name=comp-method]').selectOption('documented_investigation');await f.locator('input[name=comp-review-reference]').fill('QA-SIMULATED-COMP-CALL-091226');await f.locator('input[name=comp-password]').fill('password123');return click(page,compPath()+'/reports/'+r.uuid+'/review',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());}

async function checker(page:Page){await page.goto('/auth/staff/login');await page.locator('input[name=email]').fill(checkerCred.email);await page.locator('input[name=password]').fill(checkerCred.password);await click(page,'auth/login',()=>page.getByRole('button',{name:'Sign in to staff console',exact:true}).click());await expect(page).toHaveURL(/\/admin\//);}
const correctionPath=()=> 'compensation-finding-corrections/'+slot().booking.uuid+'/'+slot().claim.uuid+'/'+slot().original.uuid;
async function corrections(page:Page,who:string){const p=await openComp(page,who),c=p.locator('[data-comp-report="'+slot().original.uuid+'"] app-compensation-finding-corrections');await expect(c.getByRole('button',{name:'Refresh finding corrections',exact:true})).toBeEnabled();return c;}
async function correctionProof(c:any,who:string){const f=c.locator('[data-compensation-finding-correction-form]');await f.locator('textarea[name=compensation-finding-correction-reason]').fill('SYNTHETIC QA evidence review and simulated documented contact with both parties. No actual phone call, bank transfer or refund.');await f.locator('input[name=compensation-finding-correction-reference]').fill('QA-COMP-SECOND-ADMIN-091226');await f.locator('input[name=compensation-finding-correction-attested]').check();await f.locator('input[name=compensation-finding-correction-file]').setInputFiles({name:'SYNTHETIC-COMP-CORRECTION.png',mimeType:'image/png',buffer:png});await f.locator('input[name=compensation-finding-correction-password]').fill(who==='checker'?checkerCred.password:'password123');return f;}
async function requestCorrection(page:Page,key:string,amount:string){if(j[key])return j[key];const c=await corrections(page,'admin');await c.getByRole('button',{name:'Request finding correction',exact:true}).click();const f=await correctionProof(c,'admin');await f.locator('input[name=compensation-finding-correction-amount]').fill(amount);const v=await click(page,correctionPath(),()=>f.getByRole('button',{name:'Save finding correction record',exact:true}).click());j[key]=v.rows[0];await save();await expect(c.getByRole('button',{name:'Refresh finding corrections',exact:true})).toBeEnabled();return j[key];}
async function vote(page:Page,p:any,outcome:string,who='checker'){const c=await corrections(page,who),v=await api(page,correctionPath());if(v.rows.find((x:any)=>x.uuid===p.uuid)?.decision)return v;await c.locator('[data-compensation-finding-proposal="'+p.uuid+'"] ').getByRole('button',{name:outcome==='approved'?'Approve finding correction':outcome==='rejected'?'Reject finding correction':'Withdraw correction request',exact:true}).click();const f=await correctionProof(c,who);const n=await click(page,correctionPath()+'/'+p.uuid+'/decision',()=>f.getByRole('button',{name:'Save finding correction record',exact:true}).click());await expect(c.getByRole('button',{name:'Refresh finding corrections',exact:true})).toBeEnabled();return n;}
async function deniedVote(page:Page,p:any,status:number,who:string){const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));const response=await page.request.post('http://localhost:8080/api/'+correctionPath()+'/'+p.uuid+'/decision',{headers:{Accept:'application/json',Authorization:'Bearer '+token},multipart:{outcome:'approved',reason:'SYNTHETIC QA negative permission or dependency approval probe.',case_reference:'QA-COMP-NEGATIVE',attested:'1',current_password:who==='checker'?checkerCred.password:'password123',request_uuid:crypto.randomUUID(),file:{name:'SYNTHETIC-NEGATIVE.png',mimeType:'image/png',buffer:png}}});expect(response.status(),JSON.stringify(await response.json())).toBe(status);}
async function exactNotice(page:Page){const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));let id='',target=1,last=1;for(let n=1;n<=last&&n<=200;n++){const response=await page.request.get('http://localhost:8080/api/notifications?per_page=20&page='+n,{headers:{Accept:'application/json',Authorization:'Bearer '+token}});expect(response.status()).toBe(200);const v=await response.json();last=v.meta.last_page;const found=v.data.find((x:any)=>x.title==='Compensation finding correction approved'&&x.data?.booking_uuid===slot().booking.uuid&&x.data?.compensation_claim_uuid===slot().claim.uuid&&x.data?.compensation_report_uuid===slot().original.uuid);if(found){id=found.id;target=n;break;}}expect(id).toMatch(/^[0-9a-f-]{36}$/i);for(let n=1;n<target;n++)await Promise.all([page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/notifications'&&new URL(r.url()).searchParams.get('page')===String(n+1)),page.getByRole('button',{name:'Next',exact:true}).click()]);return page.locator('[data-notification-id="'+id+'"]');}

test('visible fresh damage award and pending finding correction retain original compensation sources',async({page})=>{
 const s=slot();if(j.initialPassed){await corrections(page,'s');return;}
 if(!j.awardReady){await assets(page);await exceptional(page,s,'SYNTHETIC QA two-admin compensation finding correction');if(!s.claim)s.claim=await submitCargo(page,s,'claim','1500.25','separate_compensation');await carrier(page,s,s.claim,'disputed');await adjudicate(page,s,s.claim,'approved','1500.25');j.awardReady=true;await save();}
 await reportComp(page,'original','1000');await respondComp(page,'original','disputed');const initial=await reviewComp(page,'original','received');expect(initial.amounts.admin_verified).toBe(1000);expect(initial.amounts.outstanding).toBe(500.25);
 const p=await requestCorrection(page,'rejected','600');let c=await corrections(page,'admin'),row=c.locator('[data-compensation-finding-proposal="'+p.uuid+'"]');await expect(row.getByRole('button',{name:'Approve finding correction',exact:true})).toHaveCount(0);await deniedVote(page,p,403,'admin');expect((await api(page,compPath())).amounts.admin_verified).toBe(1000);const rejected=await vote(page,p,'rejected');expect(rejected.current_confirmed).toBe(1000);j.initialPassed=true;j.checks.pending_no_balance_effect_maker_denied_independent_rejection=true;await save();
});

test('visible maker withdrawal and second-admin approval update only effective compensation',async({page})=>{
 expect(j.initialPassed).toBe(true);if(j.approvedPassed){await corrections(page,'oa');return;}
 const withdrawn=await requestCorrection(page,'withdrawn','600');let v=await vote(page,withdrawn,'withdrawn','admin');expect(v.current_confirmed).toBe(1000);const p=await requestCorrection(page,'approved','400');await checker(page);await page.goto('/admin/compensation');await page.locator('input[name=comp-search]').fill(slot().booking.booking_reference);await page.locator('input[name=comp-corrections]').check();await page.getByRole('button',{name:'Apply filters',exact:true}).click();const row=page.locator('[data-comp-award="'+slot().claim.uuid+'"]');await expect(row.locator('[data-comp-correction-pending]')).toBeVisible();await row.getByRole('button',{name:'Open compensation settlement',exact:true}).click();await expect(page.locator('[data-compensation-finding-proposal="'+p.uuid+'"]')).toBeVisible();v=await vote(page,p,'approved');expect(v.current_confirmed).toBe(400);expect(v.current_released).toBe(600);expect(v.version).toBe(1);await openComp(page,'s');const comp=await api(page,compPath());expect(comp.amounts.admin_verified).toBe(400);expect(comp.amounts.recipient_confirmed).toBe(0);expect(comp.amounts.outstanding).toBe(1100.25);expect(comp.reports.find((x:any)=>x.uuid===slot().original.uuid).response.decision).toBe('disputed');expect(comp.reports.find((x:any)=>x.uuid===slot().original.uuid).review.original_finding.confirmed_amount).toBe('1000.00');await expect(page.locator('[data-original-comp-finding]')).toContainText('1,000');j.approvedPassed=true;j.checks.withdrawal_unchanged_second_admin_400_effective_original_1000_retained=true;await save();
});

test('visible linked transfer blocks a pending approval and recipient confirms compensation without freight changes',async({page})=>{
 expect(j.approvedPassed).toBe(true);if(j.linkedPassed){await corrections(page,'s');return;}const pending=await requestCorrection(page,'blocked','600');await reportComp(page,'linked','600',slot().original);const c=await corrections(page,'checker'),row=c.locator('[data-compensation-finding-proposal="'+pending.uuid+'"]');await expect(c.locator('[data-correction-blocked]')).toBeVisible();await expect(row.getByRole('button',{name:'Approve finding correction',exact:true})).toBeDisabled();await deniedVote(page,pending,409,'checker');const v=await vote(page,pending,'rejected');expect(v.current_confirmed).toBe(400);const paid=await respondComp(page,'linked');expect(paid.amounts.admin_verified).toBe(400);expect(paid.amounts.recipient_confirmed).toBe(600);expect(paid.amounts.confirmed).toBe(1000);expect(paid.amounts.outstanding).toBe(500.25);expect(paid.reports.find((x:any)=>x.uuid===slot().linked.uuid).corrects_report_uuid).toBe(slot().original.uuid);const b=await api(page,'marketplace-bookings/'+slot().booking.uuid);expect(b.gross_freight).toBe('17000.00');expect(b.lifecycle.freight.confirmed).toBe(0);expect(b.lifecycle.freight.unpaid).toBe(17000);expect(b.lifecycle.platform_fees.owner.status).toBe('collection_not_recorded');j.linkedPassed=true;j.checks.later_linked_report_blocks_pending_approval_400_plus_600_no_double_count=true;await save();
});

test('visible private proof and exact report bell; admin evidence boundary avoids forbidden requests',async({page})=>{
 expect(j.linkedPassed).toBe(true);const c=await corrections(page,'s'),row=c.locator('[data-compensation-finding-proposal="'+j.approved.uuid+'"]');const[download]=await Promise.all([page.waitForEvent('download'),row.getByRole('button',{name:'Download correction decision proof',exact:true}).click()]);expect(download.suggestedFilename()).toContain('compensation-finding-correction-proof');await page.getByRole('button',{name:'Notifications',exact:true}).click();await page.getByRole('button',{name:'View All Notifications',exact:true}).click();const n=await exactNotice(page);await n.getByRole('button',{name:'Open',exact:true}).click();await expect(page).toHaveURL('/shipper/compensation?booking='+slot().booking.uuid+'&claim='+slot().claim.uuid+'&report='+slot().original.uuid);await expect(page.locator('[data-selected-comp-report=true]')).toHaveCount(1);await expect(page.locator('[data-comp-report]')).toHaveCount(1);await login(page,'ob');await api(page,correctionPath(),'GET',undefined,403);
 await staff(page);const prior=JSON.parse(await readFile('.local-runtime/freight-finding-corrections-20261208/journey-20261208.json','utf8'));const requests:string[]=[];const listener=(r:any)=>{if(r.url().includes('/api/marketplace-bookings/'+prior.booking.uuid+'/'))requests.push(new URL(r.url()).pathname);};page.on('request',listener);const b=await card(page,'admin',prior.booking);await expect(b.locator('[data-operational-evidence-restricted]')).toBeVisible();await expect(b.locator('app-receipt-adjudication').getByRole('button',{name:'Refresh receipt review',exact:true})).toBeEnabled();for(const suffix of ['consignment','transport-documents','delivery','cargo-claims','recovery','extra-charges'])expect(requests.some(p=>p.endsWith('/'+suffix))).toBe(false);page.off('request',listener);
 // A recorded cargo dispute still permits the existing operational evidence panels for this authorised admin.
 const own=await card(page,'admin',slot().booking);await expect(own.locator('app-booking-consignment').getByRole('button',{name:'Refresh LR/GR',exact:true})).toBeEnabled();await expect(own.locator('app-booking-delivery').getByRole('button',{name:'Refresh delivery',exact:true})).toBeEnabled();j.checks.private_download_exact_report_bell_unrelated_denied_and_admin_scope_respected=true;await openComp(page,'s');j.finalView=await api(page,compPath());slot().booking=await api(page,'marketplace-bookings/'+slot().booking.uuid);await save();
});
