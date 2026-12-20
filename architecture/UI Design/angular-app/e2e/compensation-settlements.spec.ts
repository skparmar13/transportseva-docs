import { test, expect as baseExpect, Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { prepareReviewedDispatch, attestDispatch } from './helpers/dispatch-evidence';
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 60000, navigationTimeout: 60000 });
test.setTimeout(1200000);
test.describe.configure({ mode: 'serial' });
const expect = baseExpect.configure({ timeout: 60000 }), dir = '.local-runtime/compensation-settlements-20261205';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
let source: any, j: any;
const actor = (code: string) => source.actors.find((a: any) => a.code === code);
const save = () => writeFile(`${dir}/journey-20261205.json`, JSON.stringify(j, null, 2));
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
        j[key + 'Vehicle'] = await api(page, 'marketplace-vehicles', 'POST', { registration_number: 'QACLAIM051226OA' + number, vehicle_type: '32ft Trailer', make: 'Tata', model: 'QA Cargo Claim ' + key, year_of_make: 2024, capacity_tons: 24 }, 201);
        await save();
    }
    if (!j[key + 'Driver']) {
        j[key + 'Driver'] = await api(page, 'marketplace-drivers', 'POST', { name: 'QA Cargo Claim ' + key + ' Driver', phone: '791205097' + number, license_number: 'QACLAIM-DL-051226-' + number }, 201);
        await save();
    }
} }

async function started(page: Page, slot: any, label: string) { await freshBooking(page, slot, label); await login(page, 'oa'); let b = await api(page, 'marketplace-bookings/' + slot.booking.uuid); if (!slot.lr) {
    slot.lr = await api(page, 'marketplace-bookings/' + b.uuid + '/consignment', 'POST', { expected_version: 0, request_uuid: crypto.randomUUID(), document_type: 'LR', number: 'QA/DEL/051226/' + slot.load.load_id, issue_date: today(), issuer_name: 'QA Cargo Claim Carrier', issuer_address: 'Synthetic QA carrier address', consignor_name: 'QA Sender', consignor_address: 'Synthetic Delhi address', consignee_name: 'QA Receiver', consignee_address: 'Synthetic Jaipur address', package_count: 100, package_unit: 'cartons', tax_liable_party: 'not_recorded', attested: true }, 201);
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

test.beforeAll(async()=>{source=JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json','utf8'));try{j=JSON.parse(await readFile(dir+'/journey-20261205.json','utf8'));}catch{j={date:'2026-12-05',database:'transportseva',synthetic:true,users:{shipper:actor('s').email,carrier:actor('oa').email},offset:{},separate:{},correction:{},checks:{}};}});
async function cargo(page:Page,who:string,s:any){const c=await card(page,who,s.booking),p=c.locator('app-booking-cargo-claims');await expect(p.getByRole('button',{name:'Refresh cargo claims',exact:true})).toBeEnabled();return p;}
async function exceptional(page:Page,s:any,label:string){await started(page,s,label);if(!s.ready){const r=await receipt(page,s,'final',98,3,2,true);let v=await acknowledge(page,s,r,true,true);if(v.summary.operational_hold)await decision(page,s,'close_exception',true);s.ready=true;await save();}}
async function submitCargo(page:Page,s:any,key:string,amount:string,mode:string){await login(page,'s');if(s[key])return s[key];const p=await cargo(page,'s',s);await p.getByRole('button',{name:'Submit cargo financial claim',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-source]').selectOption(s.final.uuid);await f.locator('input[name=cargo-reference]').fill('QA-CARGO-'+key+'-'+s.load.load_id);await f.locator('input[name=cargo-amount]').fill(amount);await f.locator('select[name=cargo-mode]').selectOption(mode);await f.locator('textarea[name=cargo-reason]').fill('SYNTHETIC QA loss calculation from acknowledged damaged and short cargo; no automatic deduction.');await f.locator('input[name=cargo-evidence]').setInputFiles({name:'SYNTHETIC-QA-LOSS-ESTIMATE.png',mimeType:'image/png',buffer:png});await f.locator('input[name=cargo-attested]').check();s[key]=await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims',()=>f.getByRole('button',{name:'Submit claim for review',exact:true}).click(),201);await save();await expect(p.locator('[data-cargo-claim="'+s[key].uuid+'"]')).toBeVisible();return s[key];}
async function carrier(page:Page,s:any,r:any,position='accepted'){await login(page,'oa');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims');if(v.rows.find((c:any)=>c.uuid===r.uuid)?.response)return v;const p=await cargo(page,'oa',s),row=p.locator('[data-cargo-claim="'+r.uuid+'"]');await row.getByRole('button',{name:'Record carrier position',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-position]').selectOption(position);if(position==='accepted'&&r.settlement_mode==='freight_offset')await f.locator('input[name=cargo-offset-consent]').check();await f.locator('textarea[name=cargo-response-note]').fill('SYNTHETIC QA carrier position on the exact requested amount and evidence.');return click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+r.uuid+'/response',()=>f.getByRole('button',{name:'Save carrier position',exact:true}).click());}
async function adjudicate(page:Page,s:any,r:any,outcome='approved',amount?:string,expected=200){await staff(page);const p=await cargo(page,'admin',s),row=p.locator('[data-cargo-claim="'+r.uuid+'"]');await row.getByRole('button',{name:'Record compensation decision',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-outcome]').selectOption(outcome);if(amount!==undefined)await f.locator('input[name=cargo-award]').fill(amount);await f.locator('input[name=cargo-review-reference]').fill('QA-SIMULATED-CALL-051226');await f.locator('textarea[name=cargo-review-summary]').fill('SYNTHETIC QA simulated phone review of both parties, loss evidence and any prior claim; no real call or money movement.');await f.locator('input[name=cargo-review-attested]').check();await f.locator('input[name=cargo-original-ack]').check();const v=await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+r.uuid+'/decision',()=>f.getByRole('button',{name:'Save compensation decision',exact:true}).click(),expected);if(expected===200){s.booking=await api(page,'marketplace-bookings/'+s.booking.uuid);await save();}return v;}


const slot=()=>j.separate;
const compPath=()=> 'compensation-settlements/'+slot().booking.uuid+'/'+slot().claim.uuid;
async function openComp(page:Page,who:string){if(who==='admin')await staff(page);else await login(page,who);const role=who==='admin'?'admin':actor(who).role;await page.goto('/'+role+'/compensation?booking='+slot().booking.uuid+'&claim='+slot().claim.uuid);const p=page.locator('[data-compensation="'+slot().claim.uuid+'"]');await expect(p).toBeVisible();await expect(page.getByRole('button',{name:'Refresh',exact:true})).toBeEnabled();return p;}
async function settlementProof(page:Page,note:string){const f=page.locator('[data-comp-form]');await f.locator('textarea[name=comp-note]').fill(note);await f.locator('input[name=comp-file]').setInputFiles({name:'SYNTHETIC-QA-COMPENSATION.png',mimeType:'image/png',buffer:png});await f.locator('input[name=comp-attested]').check();return f;}
async function reportComp(page:Page,key:string,amount:string,parent?:any){const s=slot();if(s[key])return s[key];const p=await openComp(page,'oa');if(parent)await p.locator('[data-comp-report="'+parent.uuid+'"] ').getByRole('button',{name:'Report corrected compensation',exact:true}).click();else await p.getByRole('button',{name:'Report compensation sent',exact:true}).click();const f=await settlementProof(page,'SYNTHETIC QA carrier compensation transfer declaration; no actual bank transaction.');await f.locator('input[name=comp-amount]').fill(amount);const ref='QACOMP051226'+key.toUpperCase()+s.load.load_id.replace(/[^A-Za-z0-9]/g,'');await f.locator('input[name=comp-reference]').fill(ref);const v=await click(page,compPath()+'/reports',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());s[key]={...v.reports[0],synthetic_reference:ref};await save();return s[key];}
async function respondComp(page:Page,key:string,decision='received'){const s=slot(),r=s[key];const p=await openComp(page,'s');let v=await api(page,compPath());if(v.reports.find((x:any)=>x.uuid===r.uuid)?.response)return v;await p.locator('[data-comp-report="'+r.uuid+'"] ').getByRole('button',{name:decision==='received'?'Confirm compensation received':'Dispute compensation receipt',exact:true}).click();const f=await settlementProof(page,'SYNTHETIC QA booking owner checked this exact compensation receipt and relevant evidence.');await f.locator('input[name=comp-password]').fill(source.password);v=await click(page,compPath()+'/reports/'+r.uuid+'/response',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());return v;}
async function reviewComp(page:Page,key:string,outcome:string,amount?:string){const s=slot(),r=s[key];await staff(page);await page.goto('/admin/compensation');await page.locator('input[name=comp-search]').fill(s.booking.booking_reference);await page.locator('input[name=comp-disputed]').check();await page.getByRole('button',{name:'Apply filters',exact:true}).click();const award=page.locator('[data-comp-award="'+s.claim.uuid+'"]');await expect(award).toBeVisible();await award.getByRole('button',{name:'Open compensation settlement',exact:true}).click();const p=page.locator('[data-compensation="'+s.claim.uuid+'"]');await expect(p).toBeVisible();let v=await api(page,compPath());if(v.reports.find((x:any)=>x.uuid===r.uuid)?.review)return v;const row=p.locator('[data-comp-report="'+r.uuid+'"]');if(!j.compReferenceChecked){await row.getByRole('button',{name:'Review transfer reference',exact:true}).click();let f=page.locator('[data-comp-form]');await f.locator('textarea[name=comp-reveal-reason]').fill('SYNTHETIC QA matching the exact compensation transfer evidence.');await f.locator('input[name=comp-password]').fill('password123');await click(page,compPath()+'/reports/'+r.uuid+'/reveal-reference',()=>f.getByRole('button',{name:'Reveal for 60 seconds',exact:true}).click());await expect(p.locator('[data-comp-revealed]')).toContainText(r.synthetic_reference);await p.getByRole('button',{name:'Hide reference',exact:true}).click();j.compReferenceChecked=true;await save();}await row.getByRole('button',{name:'Review disputed compensation',exact:true}).click();const f=await settlementProof(page,'SYNTHETIC QA simulated phone review with both parties and relevant proof; no real call, bank verification or money movement.');await f.locator('select[name=comp-outcome]').selectOption(outcome);if(amount!==undefined)await f.locator('input[name=comp-confirmed]').fill(amount);await f.locator('select[name=comp-method]').selectOption('documented_investigation');await f.locator('input[name=comp-review-reference]').fill('QA-SIMULATED-COMP-CALL-051226');await f.locator('input[name=comp-password]').fill('password123');return click(page,compPath()+'/reports/'+r.uuid+'/review',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());}
test('visible award remains unpaid until booking owner confirms separate compensation',async({page})=>{const s=slot();if(!j.awardReady){await assets(page);await exceptional(page,s,'QA separate compensation settlement evidence');if(!s.claim)s.claim=await submitCargo(page,s,'claim','1500.25','separate_compensation');await carrier(page,s,s.claim,'disputed');await adjudicate(page,s,s.claim,'approved','1500.25');j.awardReady=true;await save();}if(!j.firstConfirmed){await login(page,'oa');const p=await cargo(page,'oa',s);await p.locator('[data-cargo-claim="'+s.claim.uuid+'"] ').getByRole('link',{name:'Compensation payments',exact:true}).click();await expect(page).toHaveURL('/truck-owner/compensation?booking='+s.booking.uuid+'&claim='+s.claim.uuid);let v=await api(page,compPath());expect(v.amounts.outstanding).toBe(1500.25);expect(v.amounts.confirmed).toBe(0);await reportComp(page,'paymentA','500.25');v=await respondComp(page,'paymentA');expect(v.amounts.recipient_confirmed).toBe(500.25);expect(v.amounts.outstanding).toBe(1000);j.firstConfirmed=true;j.checks.award_not_payment_correct_carrier_to_owner_direction=true;await save();}await openComp(page,'s');});
test('visible partial and no-receipt reviews retain disputes and permit fresh linked corrections',async({page})=>{expect(j.firstConfirmed).toBe(true);const s=slot();if(!j.settlementComplete){await reportComp(page,'paymentB','1000');await respondComp(page,'paymentB','disputed');let v=await reviewComp(page,'paymentB','partially_received','600');expect(v.amounts.recipient_confirmed).toBe(500.25);expect(v.amounts.admin_verified).toBe(600);expect(v.amounts.available).toBe(400);await reportComp(page,'paymentC','400',s.paymentB);await respondComp(page,'paymentC','disputed');v=await reviewComp(page,'paymentC','not_received');expect(v.amounts.available).toBe(400);await reportComp(page,'paymentD','400',s.paymentC);v=await respondComp(page,'paymentD');expect(v.amounts.confirmed).toBe(1500.25);expect(v.amounts.recipient_confirmed).toBe(900.25);expect(v.amounts.admin_verified).toBe(600);expect(v.amounts.outstanding).toBe(0);expect(v.reports).toHaveLength(4);expect(v.reports.find((x:any)=>x.uuid===s.paymentB.uuid).response.decision).toBe('disputed');j.settlementComplete=true;j.checks.partial_admin_600_and_no_receipt_release_then_linked_400_confirmed=true;await save();}await openComp(page,'oa');const b=await api(page,'marketplace-bookings/'+s.booking.uuid);expect(b.gross_freight).toBe('17000.00');expect(b.lifecycle.freight.confirmed).toBe(0);expect(b.lifecycle.freight.unpaid).toBe(17000);expect(b.lifecycle.platform_fees.owner.status).toBe('collection_not_recorded');});
test('visible private compensation evidence and bell open the exact award without reference reuse',async({page})=>{expect(j.settlementComplete).toBe(true);const s=slot(),p=await openComp(page,'s');const[download]=await Promise.all([page.waitForEvent('download'),p.locator('[data-comp-report="'+s.paymentB.uuid+'"] ').getByRole('button',{name:'Download review evidence',exact:true}).click()]);expect(download.suggestedFilename()).toContain('compensation-evidence');await page.getByRole('button',{name:'Notifications',exact:true}).click();await page.getByRole('button',{name:'View All Notifications',exact:true}).click();const notice=page.locator('[data-notification-id]').filter({hasText:'Compensation receipt confirmed'}).first();await notice.getByRole('button',{name:'Open',exact:true}).click();await expect(page).toHaveURL('/shipper/compensation?booking='+s.booking.uuid+'&claim='+s.claim.uuid);await expect(page.locator('[data-compensation="'+s.claim.uuid+'"]')).toBeVisible();await login(page,'ob');await api(page,compPath(),'GET',undefined,403);await api(page,compPath()+'/evidence/report/'+s.paymentA.uuid,'GET',undefined,403);j.checks.private_download_and_exact_award_bell_route=true;await save();});
