import { test, expect as baseExpect, Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { prepareReviewedDispatch, attestDispatch } from './helpers/dispatch-evidence';
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 60000, navigationTimeout: 60000 });
test.setTimeout(1200000);
test.describe.configure({ mode: 'serial' });
const expect = baseExpect.configure({ timeout: 60000 }), dir = '.local-runtime/delivery-exceptions-20261130';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
let source: any, j: any;
const actor = (code: string) => source.actors.find((a: any) => a.code === code);
const save = () => writeFile(`${dir}/journey-20261202.json`, JSON.stringify(j, null, 2));
async function api(page: Page, path: string, method = 'GET', data?: any, status = 200) { const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token')); const r = await page.request.fetch('http://localhost:8080/api/' + path, { method, headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, ...(data ? { data } : {}) }); const b = await r.json(); expect(r.status(), `${path}: ${JSON.stringify(b)}`).toBe(status); return status >= 400 ? b : b.data; }
async function click(page: Page, path: string, action: () => Promise<any>, status = 200) { const [r] = await Promise.all([page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/' + path), action()]); const b = await r.json(); expect(r.status(), JSON.stringify(b)).toBe(status); return b.data; }
async function login(page: Page, code: string) { await page.goto('/auth/login'); await page.locator('input[name=identifier]').fill(actor(code).email); await page.locator('input[name=password]').fill(source.password); await click(page, 'auth/login', () => page.getByRole('button', { name: /^log in$/i }).click()); await expect(page).toHaveURL(`/${actor(code).role}/dashboard`); }
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const ist = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T');
async function staff(page: Page) { await page.goto('/auth/staff/login'); await page.locator('input[name=email]').fill('admin@test.local'); await page.locator('input[name=password]').fill('password123'); await click(page, 'auth/login', () => page.getByRole('button', { name: 'Sign in to staff console', exact: true }).click()); await expect(page).toHaveURL(/\/admin\//); }
async function card(page: Page, code: string, b: any) { const role = code === 'admin' ? 'admin' : actor(code).role; await page.goto('/' + role + '/' + (role === 'transporter' ? 'requests' : 'bookings') + '?booking=' + b.uuid); const c = page.locator('.card').filter({ hasText: b.booking_reference });
  await expect(c).toBeVisible();
  await expect(c.getByRole('button', { name: 'Receipt review ›', exact: true })).toBeVisible();
  for (const label of ["Recovery","Delivery and proof of delivery"]) {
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
test.beforeAll(async () => { source = JSON.parse(await readFile('.local-runtime/booking-full-20261122/20261122-01.json', 'utf8')); try {
    j = JSON.parse(await readFile(dir + '/journey-20261202.json', 'utf8'));
}
catch {
    j = { date: '2026-12-02', database: 'transportseva', synthetic: true, users: { shipper: actor('s').email, carrier: actor('oa').email }, clean: {}, exception: {}, weight: {}, cancel: {}, checks: {} };
} });
async function assets(page: Page) { await login(page, 'oa'); for (const [key, number] of [['original', 1], ['target', 2]] as const) {
    if (!j[key + 'Vehicle']) {
        j[key + 'Vehicle'] = await api(page, 'marketplace-vehicles', 'POST', { registration_number: 'QADEL021226OA' + number, vehicle_type: '32ft Trailer', make: 'Tata', model: 'QA Delivery ' + key, year_of_make: 2024, capacity_tons: 24 }, 201);
        await save();
    }
    if (!j[key + 'Driver']) {
        j[key + 'Driver'] = await api(page, 'marketplace-drivers', 'POST', { name: 'QA Delivery ' + key + ' Driver', phone: '791202054' + number, license_number: 'QADEL-DL-021226-' + number }, 201);
        await save();
    }
} }
async function started(page: Page, slot: any, label: string) { await freshBooking(page, slot, label); await login(page, 'oa'); let b = await api(page, 'marketplace-bookings/' + slot.booking.uuid); if (!slot.lr) {
    slot.lr = await api(page, 'marketplace-bookings/' + b.uuid + '/consignment', 'POST', { expected_version: 0, request_uuid: crypto.randomUUID(), document_type: 'LR', number: 'QA/DEL/021226/' + slot.load.load_id, issue_date: today(), issuer_name: 'QA Delivery Carrier', issuer_address: 'Synthetic QA carrier address', consignor_name: 'QA Sender', consignor_address: 'Synthetic Delhi address', consignee_name: 'QA Receiver', consignee_address: 'Synthetic Jaipur address', package_count: 100, package_unit: 'cartons', tax_liable_party: 'not_recorded', attested: true }, 201);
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
test('visible clean partial and final receipts, then append-only post-delivery challenge', async ({ page }) => { const s = j.clean; if (j.cleanPassed) {
    await login(page, 's');
    await card(page, 's', s.booking);
    return;
} await assets(page); await started(page, s, 'QA delivery clean partial and post delivery challenge'); let r = await receipt(page, s, 'partial', 40); let v = await acknowledge(page, s, r); expect(v.summary.received).toBe(40); expect(v.summary.remaining).toBe(60); r = await receipt(page, s, 'final', 60, 0, 0, true); v = await acknowledge(page, s, r, true); expect(s.booking.status).toBe('completed'); expect(s.booking.workflow.pod.status).toBe('approved'); const original = v.records.find((x: any) => x.uuid === r.uuid); s.originalFinal = original; await save(); await receipt(page, s, 'challenge', 0, 2, 0, false, 'packages', true); await expect((await card(page, 's', s.booking)).locator('[data-delivery-payment-hold]')).toBeVisible(); v = await decision(page, s, 'resolve_challenge', false, true); expect(v.summary.post_delivery_exception).toBe(true); expect(v.summary.received).toBe(100); expect(v.summary.damaged).toBe(0); expect(v.records.find((x: any) => x.uuid === r.uuid)).toEqual(original); expect(s.booking.workflow.pod.status).toBe('approved_with_exceptions'); expect(v.summary.financial_hold).toBe(true); v = await decision(page, s, 'release_final_reporting', true); expect(v.summary.financial_hold).toBe(false); expect(Number(s.booking.gross_freight)).toBe(17000); j.checks.post_delivery_claim_append_only_and_explicit_release = true; j.cleanPassed = true; await save(); });
test('visible damaged partial, remaining-cargo transshipment, final shortage and admin closure', async ({ page }) => { const s = j.exception; expect(j.cleanPassed).toBe(true); if (j.exceptionPassed) {
    await login(page, 's');
    await card(page, 's', s.booking);
    return;
} await started(page, s, 'QA delivery damage remaining cargo transshipment shortage'); let r = await receipt(page, s, 'partial', 40, 3); let v = await acknowledge(page, s, r, false, true); if(v.summary.operational_hold) await decision(page, s, 'continue_remaining'); else expect(v.decisions.some((d:any)=>d.action==='continue_remaining')).toBe(true); await prepareTargets(page, j.targetVehicle, j.targetDriver); await login(page, 'oa'); let b = await api(page, 'marketplace-bookings/' + s.booking.uuid); if (!s.proposal) {
    const c = await card(page, 'oa', b), p = c.locator('app-booking-recovery');
    await p.getByRole('button', { name: 'Propose vehicle / driver change', exact: true }).click();
    const f = p.locator('[data-recovery-form]');
    await f.getByRole('combobox', { name: 'Registered vehicle', exact: true }).selectOption(j.targetVehicle.uuid);
    await f.getByRole('combobox', { name: 'Registered driver', exact: true }).selectOption(j.targetDriver.uuid);
    await f.getByLabel('Reason for the change', { exact: true }).fill('SYNTHETIC QA damaged partial receipt and remaining cargo vehicle change.');
    await f.getByLabel('Handover time (IST)', { exact: true }).fill(ist());
    await f.getByLabel('Handover location', { exact: true }).fill('Synthetic QA transfer yard');
    await f.locator('input[name=recovery-cargo-quantity]').fill('60');
    await f.getByLabel('Cargo condition, seals and handover note', { exact: true }).fill('Only 60 remaining synthetic cartons transferred; prior 40 remain in receipt history.');
    await f.getByRole('checkbox').first().check();
    await f.locator('input[type=file]').setInputFiles({ name: 'SYNTHETIC-QA-REMAINING-CARGO.png', mimeType: 'image/png', buffer: png });
    await f.getByRole('checkbox').last().check();
    s.proposal = await click(page, 'marketplace-bookings/' + b.uuid + '/assignment-changes', () => f.getByRole('button', { name: 'Submit replacement proposal', exact: true }).click(), 201);
    await save();
} b = await api(page, 'marketplace-bookings/' + s.booking.uuid); if (b.workflow.assignment_change_uuid !== s.proposal.uuid)
    await approve(page, b, s.proposal); await login(page, 'oa'); b = await api(page, 'marketplace-bookings/' + b.uuid); if (b.workflow.assignment_hold) {
    if (s.lr.version === 1) {
        s.lr = await amend(page, b);
        await save();
    }
    expect(Number(s.lr.snapshot.package_count)).toBe(100);
    const c = await card(page, 'oa', b), row = c.locator('[data-assignment-change="' + s.proposal.uuid + '"]');
    await row.locator('[data-resume-note]').fill('SYNTHETIC QA original baseline, remaining cargo and amended LR checked.');
    await row.getByRole('checkbox').check();
    await click(page, 'marketplace-bookings/' + b.uuid + '/assignment-changes/' + s.proposal.uuid + '/resume', () => row.getByRole('button', { name: 'Record journey resumption', exact: true }).click());
} r = await receipt(page, s, 'final', 58, 0, 2, true); v = await acknowledge(page, s, r, true, true); expect(v.summary.received).toBe(98); expect(v.summary.damaged).toBe(3); expect(v.summary.short).toBe(2); expect(v.summary.remaining).toBe(0); expect(s.booking.status).toBe('in_transit'); v = await decision(page, s, 'close_exception'); expect(s.booking.status).toBe('completed'); expect(s.booking.workflow.pod.status).toBe('approved_with_exceptions'); expect(v.summary.financial_hold).toBe(true); v = await decision(page, s, 'release_final_reporting', true); expect(v.summary.financial_hold).toBe(false); expect(s.booking.workflow.dispatch_check).toEqual(s.originalDeparture); expect(s.booking.workflow.pod.consignment.version).toBe(2); expect(s.booking.workflow.pod.assignment_history).toHaveLength(1); expect(Number(s.booking.gross_freight)).toBe(17000); j.checks.remaining_60_transshipment_preserves_100_lr_baseline = true; j.checks.damaged_3_short_2_requires_admin_and_separate_reporting_release = true; j.exceptionPassed = true; await save(); });
test('visible kilogram receipts retain three-decimal precision through clean closure', async ({ page }) => { const s = j.weight; expect(j.exceptionPassed).toBe(true); if (j.weightPassed) {
    await login(page, 's');
    await card(page, 's', s.booking);
    return;
} await started(page, s, 'QA delivery kilogram precision goods'); let r = await receipt(page, s, 'partial', 5000.125, 0, 0, false, 'kg'); let v = await acknowledge(page, s, r); expect(v.summary.remaining).toBe(10999.875); r = await receipt(page, s, 'final', 10999.875, 0, 0, true, 'kg'); v = await acknowledge(page, s, r, true); expect(v.summary.received).toBe(16000); expect(v.summary.remaining).toBe(0); expect(s.booking.workflow.pod.status).toBe('approved'); j.checks.kilograms_three_decimal_precision = true; j.weightPassed = true; await save(); });
test('visible remaining-cargo cancellation and private evidence / notification routes', async ({ page }) => { const s = j.cancel; expect(j.weightPassed).toBe(true); if (!j.cancelPassed) {
    await started(page, s, 'QA delivery cancelled remaining cargo');
    const r = await receipt(page, s, 'partial', 40, 1);
    let v = await acknowledge(page, s, r, false, true);
    v = await decision(page, s, 'cancel_remaining');
    expect(s.booking.status).toBe('cancelled');
    expect(v.summary.cancelled).toBe(60);
    expect(v.summary.received).toBe(40);
    expect(v.summary.remaining).toBe(0);
    expect(s.booking.workflow.pod).toBeUndefined();
    const recovery = await api(page, 'marketplace-bookings/' + s.booking.uuid + '/recovery');
    expect(recovery.can_reaward).toBe(false);
    j.cancelPassed = true;
    await save();
} await login(page, 'ob'); await api(page, 'marketplace-bookings/' + s.booking.uuid + '/delivery', 'GET', undefined, 403); await login(page, 's'); let c = await card(page, 's', j.exception.booking), row = c.locator('[data-delivery-record="' + j.exception.final.uuid + '"]'); const [download] = await Promise.all([page.waitForEvent('download'), row.getByRole('button', { name: 'Download receipt / claim file', exact: true }).click()]); expect(download.suggestedFilename()).toContain('delivery-evidence-'); await page.goto('/shipper/trips/' + j.exception.booking.uuid); await expect(page.locator('[data-trip-delivery-condition]')).toBeVisible(); await page.goto('/shipper/documents'); await page.locator('#document-search').fill(j.exception.booking.booking_reference); await page.locator('#document-status').selectOption('approved_with_exceptions'); await page.getByRole('button', { name: 'Apply filters', exact: true }).click(); row = page.locator('[data-document-row]').filter({ hasText: j.exception.booking.booking_reference }); await expect(row.locator('[data-document-status]')).toContainText('exceptions'); await expect(row.locator('[data-document-delivery-condition]')).toBeVisible(); await page.getByRole('button', { name: 'Notifications', exact: true }).click(); await page.getByRole('button', { name: 'View All Notifications', exact: true }).click(); row = page.locator('[data-notification-id]').filter({ hasText: 'Delivery review decision recorded' }).first(); await row.getByRole('button', { name: 'Open', exact: true }).click(); await expect(page).toHaveURL('/shipper/bookings?booking=' + s.booking.uuid); j.checks.evidence_private_trip_document_projection_and_bell_routes = true; await save(); });
