import { test, expect as baseExpect, Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { prepareReviewedDispatch, attestDispatch } from './helpers/dispatch-evidence';
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 60000, navigationTimeout: 60000 });
test.setTimeout(1200000);
test.describe.configure({ mode: 'serial' });
const expect = baseExpect.configure({ timeout: 60000 }), dir = '.local-runtime/cargo-award-reversals-20261213';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
let source: any, j: any, checkerCred: any;
const actor = (code: string) => source.actors.find((a: any) => a.code === code);
const save = () => writeFile(`${dir}/journey-20261213.json`, JSON.stringify(j, null, 2));
async function api(page: Page, path: string, method = 'GET', data?: any, status = 200) { const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token')); const r = await page.request.fetch('http://localhost:8080/api/' + path, { method, headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, ...(data ? { data } : {}) }); const b = await r.json(); expect(r.status(), `${path}: ${JSON.stringify(b)}`).toBe(status); return status >= 400 ? b : b.data; }
async function click(page: Page, path: string, action: () => Promise<any>, status = 200) { const [r] = await Promise.all([page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/' + path), action()]); const b = await r.json(); expect(r.status(), JSON.stringify(b)).toBe(status); return b.data; }
async function login(page: Page, code: string) { await page.goto('/auth/login'); await page.locator('input[name=identifier]').fill(actor(code).email); await page.locator('input[name=password]').fill(source.password); await click(page, 'auth/login', () => page.getByRole('button', { name: /^log in$/i }).click()); await expect(page).toHaveURL(`/${actor(code).role}/dashboard`); }
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const ist = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T');
async function staff(page: Page) { await page.goto('/auth/staff/login'); await page.locator('input[name=email]').fill('admin@test.local'); await page.locator('input[name=password]').fill('password123'); await click(page, 'auth/login', () => page.getByRole('button', { name: 'Sign in to staff console', exact: true }).click()); await expect(page).toHaveURL(/\/admin\//); }
async function card(page: Page, code: string, b: any) { const role = code === 'admin' ? 'admin' : actor(code).role; await page.goto('/' + role + '/' + (role === 'transporter' ? 'requests' : 'bookings') + '?booking=' + b.uuid); const c = page.locator('.card').filter({ hasText: b.booking_reference });
  await expect(c).toBeVisible();
  await expect(c.getByRole('button', { name: 'Receipt review ›', exact: true })).toBeVisible();
  for (const label of ["Recovery","Delivery and proof of delivery","Cargo claims"]) {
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
        j[key + 'Vehicle'] = await api(page, 'marketplace-vehicles', 'POST', { registration_number: 'QACARGOREV131226OA' + number, vehicle_type: '32ft Trailer', make: 'Tata', model: 'QA Cargo Reversal ' + key, year_of_make: 2024, capacity_tons: 24 }, 201);
        await save();
    }
    if (!j[key + 'Driver']) {
        j[key + 'Driver'] = await api(page, 'marketplace-drivers', 'POST', { name: 'QA Cargo Reversal ' + key + ' Driver', phone: '791213097' + number, license_number: 'QACARGOREV-DL-131226-' + number }, 201);
        await save();
    }
} }

async function started(page: Page, slot: any, label: string) { await freshBooking(page, slot, label); await login(page, 'oa'); let b = await api(page, 'marketplace-bookings/' + slot.booking.uuid); if (!slot.lr) {
    slot.lr = await api(page, 'marketplace-bookings/' + b.uuid + '/consignment', 'POST', { expected_version: 0, request_uuid: crypto.randomUUID(), document_type: 'LR', number: 'QA/DEL/131226/' + slot.load.load_id, issue_date: today(), issuer_name: 'QA Cargo Reversal Carrier', issuer_address: 'Synthetic QA carrier address', consignor_name: 'QA Sender', consignor_address: 'Synthetic Delhi address', consignee_name: 'QA Receiver', consignee_address: 'Synthetic Jaipur address', package_count: 100, package_unit: 'cartons', tax_liable_party: 'not_recorded', attested: true }, 201);
    await save();
} if (!b.workflow.trip_started_at) {
    await prepareReviewedDispatch(page, b.uuid, () => login(page, 'oa'));
    await loading(page, b);
    await login(page, 'oa');
    const c = await card(page, 'oa', b);
    await expect(c.locator('app-booking-dispatch [data-dispatch-ready]')).toContainText('checks passed');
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

test.beforeAll(async()=>{source=JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json','utf8'));checkerCred=JSON.parse(await readFile('.local-runtime/extra-finding-corrections-20261206/second-reviewer.json','utf8'));try{j=JSON.parse(await readFile(dir+'/journey-20261213.json','utf8'));}catch{j={date:'2026-12-13',database:'transportseva',synthetic:true,users:{shipper:actor('s').email,carrier:actor('oa').email},offset:{},separate:{},dependent:{},checks:{}};}});
async function cargo(page:Page,who:string,s:any){const c=await card(page,who,s.booking),p=c.locator('app-booking-cargo-claims');await expect(p.getByRole('button',{name:'Refresh cargo claims',exact:true})).toBeEnabled();return p;}
async function exceptional(page:Page,s:any,label:string){await started(page,s,label);if(!s.ready){const r=await receipt(page,s,'final',98,3,2,true);let v=await acknowledge(page,s,r,true,true);if(v.summary.operational_hold)await decision(page,s,'close_exception',true);s.ready=true;await save();}}
async function submitCargo(page:Page,s:any,key:string,amount:string,mode:string){await login(page,'s');if(s[key])return s[key];const p=await cargo(page,'s',s);await p.getByRole('button',{name:'Submit cargo financial claim',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-source]').selectOption(s.final.uuid);await f.locator('input[name=cargo-reference]').fill('QA-CARGO-'+key+'-'+s.load.load_id);await f.locator('input[name=cargo-amount]').fill(amount);await f.locator('select[name=cargo-mode]').selectOption(mode);await f.locator('textarea[name=cargo-reason]').fill('SYNTHETIC QA loss calculation from acknowledged damaged and short cargo; no automatic deduction.');await f.locator('input[name=cargo-evidence]').setInputFiles({name:'SYNTHETIC-QA-LOSS-ESTIMATE.png',mimeType:'image/png',buffer:png});await f.locator('input[name=cargo-attested]').check();s[key]=await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims',()=>f.getByRole('button',{name:'Submit claim for review',exact:true}).click(),201);await save();await expect(p.locator('[data-cargo-claim="'+s[key].uuid+'"]')).toBeVisible();return s[key];}
async function carrier(page:Page,s:any,r:any,position='accepted'){await login(page,'oa');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims');if(v.rows.find((c:any)=>c.uuid===r.uuid)?.response)return v;const p=await cargo(page,'oa',s),row=p.locator('[data-cargo-claim="'+r.uuid+'"]');await row.getByRole('button',{name:'Record carrier position',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-position]').selectOption(position);if(position==='accepted'&&r.settlement_mode==='freight_offset')await f.locator('input[name=cargo-offset-consent]').check();await f.locator('textarea[name=cargo-response-note]').fill('SYNTHETIC QA carrier position on the exact requested amount and evidence.');return click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+r.uuid+'/response',()=>f.getByRole('button',{name:'Save carrier position',exact:true}).click());}
async function adjudicate(page:Page,s:any,r:any,outcome='approved',amount?:string,expected=200){await staff(page);const p=await cargo(page,'admin',s),row=p.locator('[data-cargo-claim="'+r.uuid+'"]');await row.getByRole('button',{name:'Record compensation decision',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-outcome]').selectOption(outcome);if(amount!==undefined){const field=f.locator('input[name=cargo-award]');if(await field.isEditable())await field.fill(amount);else expect(Number(await field.inputValue())).toBe(Number(amount));}await f.locator('input[name=cargo-review-reference]').fill('QA-SIMULATED-CALL-131226');await f.locator('textarea[name=cargo-review-summary]').fill('SYNTHETIC QA simulated phone review of both parties, loss evidence and any prior claim; no real call or money movement.');await f.locator('input[name=cargo-review-attested]').check();await f.locator('input[name=cargo-original-ack]').check();const v=await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+r.uuid+'/decision',()=>f.getByRole('button',{name:'Save compensation decision',exact:true}).click(),expected);if(expected===200){s.booking=await api(page,'marketplace-bookings/'+s.booking.uuid);await save();}return v;}



async function checker(page:Page){await page.goto('/auth/staff/login');await page.locator('input[name=email]').fill(checkerCred.email);await page.locator('input[name=password]').fill(checkerCred.password);await click(page,'auth/login',()=>page.getByRole('button',{name:'Sign in to staff console',exact:true}).click());await expect(page).toHaveURL(/\/admin\//);}
const reversalPath=(s:any)=>'cargo-award-reversals/'+s.booking.uuid+'/'+s.claim.uuid;
async function setup(page:Page,s:any,label:string,mode:string,amount:string){await assets(page);await exceptional(page,s,'SYNTHETIC QA cargo reversal '+label);if(!s.claim)s.claim=await submitCargo(page,s,'claim',amount,mode);if(!s.awarded){await carrier(page,s,s.claim,mode==='freight_offset'?'accepted':'disputed');await adjudicate(page,s,s.claim,'approved',amount);s.awarded=true;await save();}}
async function panel(page:Page,s:any,who:string){if(who==='admin')await staff(page);else if(who==='checker')await checker(page);else await login(page,who);const role=['admin','checker'].includes(who)?'admin':actor(who).role;await page.goto('/'+role+'/'+(role==='transporter'?'requests':'bookings')+'?booking='+s.booking.uuid+'&cargo_claim='+s.claim.uuid);const p=page.locator('[data-cargo-claim="'+s.claim.uuid+'"] app-cargo-award-reversals');await expect(p.getByRole('button',{name:'Refresh award reversals',exact:true})).toBeEnabled();return p;}
async function proof(p:any,who:string){const f=p.locator('[data-cargo-reversal-form]');await f.locator('textarea[name=cargo-reversal-reason]').fill('SYNTHETIC QA original award, source proof and dependent-record review with simulated documented both-party contact. No actual call, transfer or refund.');await f.locator('input[name=cargo-reversal-reference]').fill('QA-CARGO-REVERSAL-131226');await f.locator('input[name=cargo-reversal-attested]').check();await f.locator('input[name=cargo-reversal-file]').setInputFiles({name:'SYNTHETIC-CARGO-REVERSAL.png',mimeType:'image/png',buffer:png});await f.locator('input[name=cargo-reversal-password]').fill(who==='checker'?checkerCred.password:'password123');return f;}
async function requestReversal(page:Page,s:any,key:string){if(s[key])return s[key];const p=await panel(page,s,'admin');await p.getByRole('button',{name:'Request award reversal',exact:true}).click();const f=await proof(p,'admin');const v=await click(page,reversalPath(s),()=>f.getByRole('button',{name:'Save award reversal record',exact:true}).click());s[key]=v.rows[0];await save();await expect(p.getByRole('button',{name:'Refresh award reversals',exact:true})).toBeEnabled();return s[key];}
async function vote(page:Page,s:any,r:any,outcome:string,who='checker'){const p=await panel(page,s,who),v=await api(page,reversalPath(s));if(v.rows.find((x:any)=>x.uuid===r.uuid)?.decision)return v;await p.locator('[data-cargo-reversal-request="'+r.uuid+'"] ').getByRole('button',{name:outcome==='approved'?'Approve award reversal':outcome==='rejected'?'Reject award reversal':'Withdraw reversal request',exact:true}).click();const f=await proof(p,who);const n=await click(page,reversalPath(s)+'/'+r.uuid+'/decision',()=>f.getByRole('button',{name:'Save award reversal record',exact:true}).click());await expect(p.getByRole('button',{name:'Refresh award reversals',exact:true})).toBeEnabled();return n;}
async function deniedVote(page:Page,s:any,r:any,status:number,who:string){const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));const response=await page.request.post('http://localhost:8080/api/'+reversalPath(s)+'/'+r.uuid+'/decision',{headers:{Accept:'application/json',Authorization:'Bearer '+token},multipart:{outcome:'approved',reason:'SYNTHETIC QA negative self-approval or dependency probe.',case_reference:'QA-CARGO-NEGATIVE',attested:'1',current_password:who==='checker'?checkerCred.password:'password123',request_uuid:crypto.randomUUID(),file:{name:'SYNTHETIC-NEGATIVE.png',mimeType:'image/png',buffer:png}}});expect(response.status(),JSON.stringify(await response.json())).toBe(status);}
async function compensation(page:Page,s:any,who:string){await login(page,who);await page.goto('/'+actor(who).role+'/compensation?booking='+s.booking.uuid+'&claim='+s.claim.uuid);const p=page.locator('[data-compensation="'+s.claim.uuid+'"]');await expect(p).toBeVisible();await expect(page.getByRole('button',{name:'Refresh',exact:true})).toBeEnabled();return p;}
async function reportCompensation(page:Page,s:any){if(s.report)return s.report;const p=await compensation(page,s,'oa');await p.getByRole('button',{name:'Report compensation sent',exact:true}).click();const f=p.locator('[data-comp-form]');await f.locator('input[name=comp-amount]').fill('100');await f.locator('input[name=comp-reference]').fill('QACARGOREV131226'+s.load.load_id.replaceAll('-',''));await f.locator('textarea[name=comp-note]').fill('SYNTHETIC QA carrier report while award reversal is pending; no actual bank transfer.');await f.locator('input[name=comp-file]').setInputFiles({name:'SYNTHETIC-COMP-REPORT.png',mimeType:'image/png',buffer:png});await f.locator('input[name=comp-attested]').check();const v=await click(page,'compensation-settlements/'+s.booking.uuid+'/'+s.claim.uuid+'/reports',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());s.report=v.reports[0];await save();return s.report;}
async function confirmCompensation(page:Page,s:any){const p=await compensation(page,s,'s');let v=await api(page,'compensation-settlements/'+s.booking.uuid+'/'+s.claim.uuid);if(v.reports.find((x:any)=>x.uuid===s.report.uuid)?.response)return v;await p.locator('[data-comp-report="'+s.report.uuid+'"] ').getByRole('button',{name:'Confirm compensation received',exact:true}).click();const f=p.locator('[data-comp-form]');await f.locator('textarea[name=comp-note]').fill('SYNTHETIC QA recipient checked exact compensation receipt; no actual bank verification.');await f.locator('input[name=comp-file]').setInputFiles({name:'SYNTHETIC-COMP-RECIPIENT.png',mimeType:'image/png',buffer:png});await f.locator('input[name=comp-attested]').check();await f.locator('input[name=comp-password]').fill(source.password);return click(page,'compensation-settlements/'+s.booking.uuid+'/'+s.claim.uuid+'/reports/'+s.report.uuid+'/response',()=>f.getByRole('button',{name:'Save settlement evidence',exact:true}).click());}
async function exactNotice(page:Page,s:any,proposal:string){const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));let id='',target=1,last=1;for(let cursor=1;cursor<=last&&cursor<=200;cursor++){const r=await page.request.get('http://localhost:8080/api/notifications?per_page=20&page='+cursor,{headers:{Accept:'application/json',Authorization:'Bearer '+token}});expect(r.status()).toBe(200);const v=await r.json();last=v.meta.last_page;const found=v.data.find((x:any)=>x.title==='Cargo award reversal approved'&&x.data?.booking_uuid===s.booking.uuid&&x.data?.cargo_claim_uuid===s.claim.uuid&&x.data?.cargo_reversal_uuid===proposal);if(found){id=found.id;target=cursor;break;}}expect(id).toMatch(/^[0-9a-f-]{36}$/i);for(let cursor=1;cursor<target;cursor++)await Promise.all([page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/notifications'&&new URL(r.url()).searchParams.get('page')===String(cursor+1)),page.getByRole('button',{name:'Next',exact:true}).click()]);return page.locator('[data-notification-id="'+id+'"]');}

test('visible offset reversal requires another admin; rejection and withdrawal preserve money; approval restores unpaid freight',async({page})=>{
 const s=j.offset;if(j.offsetPassed){await panel(page,s,'s');return;}await setup(page,s,'freight offset','freight_offset','2000');await login(page,'s');expect((await api(page,'marketplace-bookings/'+s.booking.uuid)).lifecycle.freight.unpaid).toBe(15000);
 const rejected=await requestReversal(page,s,'rejected');const own=await panel(page,s,'admin');await expect(own.locator('[data-cargo-reversal-request="'+rejected.uuid+'"] ').getByRole('button',{name:'Approve award reversal',exact:true})).toHaveCount(0);await deniedVote(page,s,rejected,403,'admin');let v=await vote(page,s,rejected,'rejected');expect(v.effective_awarded_amount).toBe(2000);
 const withdrawn=await requestReversal(page,s,'withdrawn');v=await vote(page,s,withdrawn,'withdrawn','admin');expect(v.effective_awarded_amount).toBe(2000);const approved=await requestReversal(page,s,'approved');await checker(page);await page.goto('/admin/cargo-award-reversals');await page.locator('input[name=cargo-reversal-search]').fill(s.booking.booking_reference);await page.getByRole('button',{name:'Apply filters',exact:true}).click();const row=page.locator('[data-cargo-reversal-queue="'+approved.uuid+'"]');await expect(row).toBeVisible();await row.getByRole('link',{name:'Open award reversal',exact:true}).click();await expect(page).toHaveURL('/admin/bookings?booking='+s.booking.uuid+'&cargo_claim='+s.claim.uuid+'&cargo_reversal='+approved.uuid);await expect(page.locator('[data-cargo-reversal-request="'+approved.uuid+'"]')).toBeVisible();v=await vote(page,s,approved,'approved');expect(v.reversed).toBe(true);expect(v.original_awarded_amount).toBe('2000.00');expect(v.effective_awarded_amount).toBe(0);await login(page,'s');const b=await api(page,'marketplace-bookings/'+s.booking.uuid);expect(b.lifecycle.freight.unpaid).toBe(17000);expect(b.lifecycle.freight.confirmed).toBe(0);expect(b.status).toBe('completed');s.final=b;j.offsetPassed=true;j.checks.offset_pending_self_denied_rejected_withdrawn_and_independent_approval=true;await save();
});

test('visible separate compensation reversal cancels an unpaid obligation while retaining the original award',async({page})=>{
 expect(j.offsetPassed).toBe(true);const s=j.separate;if(j.separatePassed){await panel(page,s,'oa');return;}await setup(page,s,'separate compensation','separate_compensation','1500.25');const p=await requestReversal(page,s,'approved');const v=await vote(page,s,p,'approved');expect(v.reversed).toBe(true);expect(v.effective_awarded_amount).toBe(0);const comp=await compensation(page,s,'oa');await expect(comp.locator('[data-comp-award-reversed]')).toContainText('1,500.25');await expect(comp.getByRole('button',{name:'Report compensation sent',exact:true})).toHaveCount(0);const value=await api(page,'compensation-settlements/'+s.booking.uuid+'/'+s.claim.uuid);expect(value.amounts.status).toBe('award_reversed');expect(value.amounts.awarded).toBe(0);expect(value.amounts.outstanding).toBe(0);expect(value.amounts.confirmed).toBe(0);expect(value.original_awarded_amount).toBe('1500.25');const b=await api(page,'marketplace-bookings/'+s.booking.uuid);expect(b.lifecycle.freight.unpaid).toBe(17000);expect(b.gross_freight).toBe('17000.00');s.final=b;s.compensation=value;j.separatePassed=true;j.checks.unpaid_separate_award_reversed_without_money_or_freight_change=true;await save();
});

test('visible compensation reporting during a pending reversal blocks approval and keeps the original obligation',async({page})=>{
 expect(j.separatePassed).toBe(true);const s=j.dependent;if(j.dependentPassed){await panel(page,s,'s');return;}await setup(page,s,'dependent compensation','separate_compensation','1500.25');const p=await requestReversal(page,s,'rejected');await reportCompensation(page,s);const c=await panel(page,s,'checker'),row=c.locator('[data-cargo-reversal-request="'+p.uuid+'"]');await expect(c.locator('[data-cargo-reversal-blocked]')).toContainText('Compensation reports already exist');await expect(row.getByRole('button',{name:'Approve award reversal',exact:true})).toBeDisabled();await deniedVote(page,s,p,409,'checker');const rejected=await vote(page,s,p,'rejected');expect(rejected.reversed).toBe(false);expect(rejected.effective_awarded_amount).toBe(1500.25);const received=await confirmCompensation(page,s);expect(received.amounts.recipient_confirmed).toBe(100);expect(received.amounts.outstanding).toBe(1400.25);s.compensation=received;s.final=await api(page,'marketplace-bookings/'+s.booking.uuid);j.dependentPassed=true;j.checks.later_compensation_report_blocks_approval_and_receipt_stays_payable=true;await save();
});

test('visible private proof and exact reversal bell preserve older active awards and receipt findings',async({page})=>{
 expect(j.dependentPassed).toBe(true);const s=j.offset,c=await panel(page,s,'s'),row=c.locator('[data-cargo-reversal-request="'+s.approved.uuid+'"]');const[download]=await Promise.all([page.waitForEvent('download'),row.getByRole('button',{name:'Download reversal decision proof',exact:true}).click()]);expect(download.suggestedFilename()).toContain('cargo-award-reversal-proof');await page.getByRole('button',{name:'Notifications',exact:true}).click();await page.getByRole('button',{name:'View All Notifications',exact:true}).click();const n=await exactNotice(page,s,s.approved.uuid);await n.getByRole('button',{name:'Open',exact:true}).click();await expect(page).toHaveURL('/shipper/bookings?booking='+s.booking.uuid+'&cargo_claim='+s.claim.uuid+'&cargo_reversal='+s.approved.uuid);await expect(page.locator('[data-selected-cargo-claim=true]')).toHaveCount(1);await expect(page.locator('[data-selected-cargo-reversal=true]')).toHaveCount(1);await expect(page.locator('[data-cargo-reversal-request]')).toHaveCount(1);await login(page,'ob');await api(page,reversalPath(s),'GET',undefined,403);await api(page,reversalPath(s)+'/evidence/request/'+s.approved.uuid,'GET',undefined,403);
 const old=JSON.parse(await readFile('.local-runtime/compensation-finding-corrections-20261209/journey-20261209.json','utf8'));await login(page,'s');const oldComp=await api(page,'compensation-settlements/'+old.separate.booking.uuid+'/'+old.separate.claim.uuid);expect(oldComp.amounts.confirmed).toBe(1000);expect(oldComp.amounts.outstanding).toBe(500.25);await staff(page);const oldHistory=await api(page,'cargo-award-reversals/'+old.separate.booking.uuid+'/'+old.separate.claim.uuid);expect(oldHistory.can_request).toBe(false);expect(oldHistory.blocked_by).toContain('compensation_reports_exist');const previous=JSON.parse(await readFile('.local-runtime/freight-finding-corrections-20261208/journey-20261208.json','utf8'));await login(page,'s');const freight=await api(page,'marketplace-bookings/'+previous.booking.uuid+'/direct-payments');expect(freight.amounts.confirmed_received).toBe(7800);expect(freight.amounts.confirmed_unpaid).toBe(9200);j.checks.private_proof_exact_claim_request_bell_unrelated_denied_historical_records_unchanged=true;await save();
});
