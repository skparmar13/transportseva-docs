import { test, expect as baseExpect, Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { prepareReviewedDispatch, attestDispatch } from './helpers/dispatch-evidence';
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 60000, navigationTimeout: 60000 });
test.setTimeout(1200000);
test.describe.configure({ mode: 'serial' });
const expect = baseExpect.configure({ timeout: 60000 }), dir = '.local-runtime/cargo-replacements-20261214';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
let source: any, j: any, checkerCred: any;
const actor = (code: string) => source.actors.find((a: any) => a.code === code);
const save = () => writeFile(`${dir}/journey-20261214.json`, JSON.stringify(j, null, 2));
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

test.beforeAll(async()=>{source=JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json','utf8'));checkerCred=JSON.parse(await readFile('.local-runtime/extra-finding-corrections-20261206/second-reviewer.json','utf8'));try{j=JSON.parse(await readFile(dir+'/journey-20261214.json','utf8'));}catch{const old=JSON.parse(await readFile('.local-runtime/cargo-award-reversals-20261213/journey-20261213.json','utf8'));j={synthetic:true,database:'transportseva',offset:old.offset,separate:old.separate,checks:{}};}});
async function cargo(page:Page,who:string,s:any){const c=await card(page,who,s.booking),p=c.locator('app-booking-cargo-claims');await expect(p.getByRole('button',{name:'Refresh cargo claims',exact:true})).toBeEnabled();return p;}
async function carrier(page:Page,s:any,r:any,position='accepted'){await login(page,'oa');let v=await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims');if(v.rows.find((c:any)=>c.uuid===r.uuid)?.response)return v;const p=await cargo(page,'oa',s),row=p.locator('[data-cargo-claim="'+r.uuid+'"]');await row.getByRole('button',{name:'Record carrier position',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-position]').selectOption(position);if(position==='accepted'&&r.settlement_mode==='freight_offset')await f.locator('input[name=cargo-offset-consent]').check();await f.locator('textarea[name=cargo-response-note]').fill('SYNTHETIC QA carrier position on the exact requested amount and evidence.');return click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+r.uuid+'/response',()=>f.getByRole('button',{name:'Save carrier position',exact:true}).click());}
async function createReplacement(page:Page,s:any,amount:string,mode:string){await login(page,'s');if(s.replacement)return s.replacement;const p=await cargo(page,'s',s),row=p.locator('[data-cargo-claim="'+s.claim.uuid+'"]');await row.getByRole('button',{name:'Create linked replacement claim',exact:true}).click();const f=p.locator('[data-cargo-form]');await expect(f.locator('select[name=cargo-source]')).toBeDisabled();await f.locator('input[name=cargo-reference]').fill('QA-REPLACE-141226-'+mode);await f.locator('input[name=cargo-amount]').fill(amount);await f.locator('select[name=cargo-mode]').selectOption(mode);await f.locator('textarea[name=cargo-reason]').fill('SYNTHETIC QA revised loss estimate linked to retained original award and independently approved reversal. No real compensation transfer.');await f.locator('input[name=cargo-replacement-ack]').check();await f.locator('input[name=cargo-attested]').check();await f.locator('input[name=cargo-evidence]').setInputFiles({name:'SYNTHETIC-NEW-CARGO-ESTIMATE.png',mimeType:'image/png',buffer:png});s.replacement=await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims',()=>f.getByRole('button',{name:'Submit claim for review',exact:true}).click(),201);await save();expect(s.replacement.supersedes_uuid).toBe(s.claim.uuid);expect(s.replacement.status).toBe('submitted');expect(s.replacement.response).toBeNull();expect(s.replacement.decision).toBeNull();await expect(page).toHaveURL('/shipper/bookings?booking='+s.booking.uuid+'&cargo_claim='+s.replacement.uuid);return s.replacement;}
async function reviewReplacement(page:Page,s:any,amount:string){await staff(page);const values=await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims');if(values.rows.find((r:any)=>r.uuid===s.replacement.uuid)?.decision)return;const p=await cargo(page,'admin',s),row=p.locator('[data-cargo-claim="'+s.replacement.uuid+'"]');await row.getByRole('button',{name:'Record compensation decision',exact:true}).click();const f=p.locator('[data-cargo-form]');await f.locator('select[name=cargo-outcome]').selectOption('approved');const input=f.locator('input[name=cargo-award]');if(await input.isEditable())await input.fill(amount);else expect(Number(await input.inputValue())).toBe(Number(amount));await f.locator('input[name=cargo-replacement-review-ack]').check();await f.locator('input[name=cargo-review-reference]').fill('QA-SIMULATED-REPLACEMENT-141226');await f.locator('textarea[name=cargo-review-summary]').fill('SYNTHETIC QA fresh independent review of original award, approved two-admin reversal, new estimate and new carrier response. Original records remain unchanged.');await f.locator('input[name=cargo-review-attested]').check();await f.locator('input[name=cargo-original-ack]').check();await click(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+s.replacement.uuid+'/decision',()=>f.getByRole('button',{name:'Save compensation decision',exact:true}).click());await save();}
test('visible linked replacement offset uses a fresh carrier response and only the new1000 offset',async({page})=>{const s=j.offset;if(j.offsetPassed)return;const r=await createReplacement(page,s,'1000','freight_offset');await carrier(page,s,r,'accepted');await reviewReplacement(page,s,'1000');await login(page,'s');const b=await api(page,'marketplace-bookings/'+s.booking.uuid);expect(b.lifecycle.freight.unpaid).toBe(16000);expect(b.lifecycle.freight.confirmed).toBe(0);const claims=await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims');const old=claims.rows.find((c:any)=>c.uuid===s.claim.uuid),child=claims.rows.find((c:any)=>c.uuid===r.uuid);expect(old.awarded_amount).toBe('2000.00');expect(old.award_reversed).toBe(true);expect(old.effective_awarded_amount).toBe(0);expect(child.awarded_amount).toBe('1000.00');expect(claims.summary.approved_offset).toBe(1000);s.final=b;j.offsetPassed=true;j.checks.offset_new_consent_review_and_no_double_count=true;await save();});
test('visible linked replacement separate award retains reversed original and new750.25 unpaid obligation',async({page})=>{expect(j.offsetPassed).toBe(true);const s=j.separate;if(j.separatePassed)return;const r=await createReplacement(page,s,'750.25','separate_compensation');await carrier(page,s,r,'disputed');await reviewReplacement(page,s,'750.25');await login(page,'s');const b=await api(page,'marketplace-bookings/'+s.booking.uuid);expect(b.lifecycle.freight.unpaid).toBe(17000);const old=await api(page,'compensation-settlements/'+s.booking.uuid+'/'+s.claim.uuid),child=await api(page,'compensation-settlements/'+s.booking.uuid+'/'+r.uuid);expect(old.amounts.status).toBe('award_reversed');expect(old.amounts.awarded).toBe(0);expect(child.amounts.awarded).toBe(750.25);expect(child.amounts.outstanding).toBe(750.25);expect(child.amounts.confirmed).toBe(0);s.final=b;s.compensation=child;j.separatePassed=true;j.checks.separate_replacement_is_new_obligation_no_receipt=true;await save();});
test('visible exact child bell, retained parent reversal link and private evidence',async({page})=>{expect(j.separatePassed).toBe(true);const s=j.offset;await login(page,'oa');await page.goto('/truck-owner/notifications');const token=await page.evaluate(()=>localStorage.getItem('transportseva.access_token'));let id='',targetPage=1,last=1;for(let cursor=1;cursor<=last&&cursor<=200;cursor++){const response=await page.request.get('http://localhost:8080/api/notifications?per_page=20&page='+cursor,{headers:{Accept:'application/json',Authorization:'Bearer '+token}});expect(response.status()).toBe(200);const value=await response.json();last=value.meta.last_page;const n=value.data.find((r:any)=>r.data?.cargo_claim_uuid===s.replacement.uuid);if(n){id=n.id;targetPage=cursor;break;}}expect(id,'Exact child bell notification').toMatch(/^[0-9a-f-]{36}$/i);for(let cursor=1;cursor<targetPage;cursor++)await Promise.all([page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/notifications'&&new URL(r.url()).searchParams.get('page')===String(cursor+1)),page.getByRole('button',{name:'Next',exact:true}).click()]);const target=page.locator('[data-notification-id="'+id+'"]');await expect(target).toBeVisible();await target.getByRole('button',{name:'Open',exact:true}).click();await expect(page).toHaveURL('/truck-owner/bookings?booking='+s.booking.uuid+'&cargo_claim='+s.replacement.uuid);const row=page.locator('[data-cargo-claim="'+s.replacement.uuid+'"]');await expect(row.locator('[data-cargo-replacement-lineage]')).toBeVisible();const[download]=await Promise.all([page.waitForEvent('download'),row.getByRole('button',{name:'Download loss evidence',exact:true}).click()]);expect(download.suggestedFilename()).toContain('cargo-claim-evidence');await row.getByRole('link',{name:/View original award and reversal/}).click();await expect(page).toHaveURL('/truck-owner/bookings?booking='+s.booking.uuid+'&cargo_claim='+s.claim.uuid+'&cargo_reversal='+s.approved.uuid);await expect(page.locator('[data-selected-cargo-reversal=true]')).toHaveCount(1);await login(page,'ob');await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims?claim='+s.replacement.uuid,'GET',undefined,403);await api(page,'marketplace-bookings/'+s.booking.uuid+'/cargo-claims/'+s.replacement.uuid+'/evidence','GET',undefined,403);j.checks.exact_child_bell_parent_link_private_proof_unrelated_denied=true;await save();});
