import { attestDispatch } from './helpers/dispatch-evidence';
import { test, expect, Page } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });
for (const scenario of ['cancellation','continue','freight']) {
const continuing = scenario === 'continue';
test(continuing ? 'isolated in-transit dispute and continue trip' : scenario === 'cancellation' ? 'isolated cancellation and admin resolution' :
  'isolated booking from posting through final freight reconciliation', async ({ browser, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:4311', 'Local production build only');
  test.setTimeout(900000);
  const fixture = resolve('e2e/support/isolated-booking.php');
  const password = randomBytes(18).toString('hex');
  const env = { ...process.env, APP_ENV: 'testing', DB_DATABASE: process.env.TS_BROWSER_QA === '1'
    ? 'ts_release_browser_20261227_test' : 'transportseva_employee_test',
    DB_HOST: '127.0.0.1', DB_URL: '',
    CORS_ALLOWED_ORIGINS: baseURL, MAIL_MAILER: 'array', QUEUE_CONNECTION: 'null',
    CACHE_STORE: 'array', SESSION_DRIVER: 'array', TS_PAYMENT_PROVIDER: 'mock',
    TS_DIRECT_FREIGHT_ALLOCATION: 'gross' };
  const {run, registration, driverId, booking: seeded} = JSON.parse(execFileSync('php', [fixture,scenario], {env, input: password, encoding:'utf8'}));
  const api = 'http://127.0.0.1:8097/api';
  const phpOptions = execFileSync('php',['-m'],{encoding:'utf8'}).includes('Zend OPcache')
    ? [] : ['-d','zend_extension=php_opcache.dll'];
  const server = spawn('php', [...phpOptions,'-d','opcache.enable_cli=1','-d','opcache.cache_id=booking-qa',
    '-S','127.0.0.1:8097',fixture], {env, windowsHide:true, stdio:'ignore'});
  try {
    await expect.poll(() => server.exitCode === null && server.pid !== undefined).toBe(true);
    async function login(role: string) {
      const page = await browser.newPage({baseURL});
      page.setDefaultTimeout(60000);
      await page.route('**/runtime-config.js', route => route.fulfill({contentType:'application/javascript',
        body: 'window.TRANSPORTSEVA_CONFIG=' + JSON.stringify({apiBaseUrl:api,useBackend:true,paymentProvider:'mock'})}));
      await page.route('**/api/**', route => server.exitCode === null && route.request().url().startsWith(api + '/')
        ? route.continue() : route.abort());
      const staff = role === 'admin';
      await page.goto(staff ? '/auth/staff/login' : '/auth/login');
      await page.locator(staff ? 'input[name=email]' : '[name=identifier]').fill(role+'-'+run+'@example.test');
      await page.locator('[name=password]').fill(password);
      await page.getByRole('button',{name:staff ? /sign in to staff console/i : /^log in$/i}).click();
      await expect(page).toHaveURL('/'+(role==='customer'?'shipper':role)+'/dashboard',{timeout:45000});
      return page;
    }
    function submission(page: Page, path: string, status: number) {
      return page.waitForResponse(r => r.url() === api + path && r.request().method() === 'POST',
        {timeout: 45000}).then(async response => {
          expect(response.status(), path).toBe(status);
          return (await response.json()).data;
        });
    }
    const owner = await login('customer');
    const carrier = await login('truck-owner');
    if (scenario !== 'freight') {
      const bookingPath = '/bookings?booking='+seeded.uuid;
      const base = '/marketplace-bookings/'+seeded.uuid;
      const reason = continuing ? 'QA road closure requires a revised route.' : 'QA delivery appointment moved to next month.';
      const openCard = async (page: Page, portal: string) => {
        const responses: number[] = [];
        const record = (response: import('@playwright/test').Response) => {
          if (response.url() === api + base) responses.push(response.status());
        };
        page.on('response', record);
        try {
          await page.goto('/'+portal+bookingPath);
          const card = page.locator('.card-body').filter({hasText:seeded.booking_reference}).first();
          await expect(card).toBeVisible({timeout:60000});
          return card;
        } catch (error) {
          console.error('Booking lookup', portal, responses);
          throw error;
        } finally {
          page.off('response', record);
        }
      };
      const original = await openCard(owner,'shipper');
      const cancellation = original.getByRole('button',{name:'Request cancellation',exact:true});
      if (continuing) {
        await expect(original.locator('[data-life-group=trip]')).toContainText('In transit');
        await expect(cancellation).toHaveCount(0);
      }
      const request = continuing ? original.getByRole('button',{name:'Raise a dispute'}) : cancellation;
      await request.click();
      const send = owner.getByRole('dialog').getByRole('button',{name:continuing ? 'Submit to support' : 'Send to TransportSeva'});
      const input = owner.locator(continuing ? '#dispute-reason' : '#cancellation-reason');
      await input.fill('Short');
      await expect(send).toBeDisabled();
      await owner.getByRole('dialog').getByRole('button',{name:continuing ? 'Cancel' : 'Keep booking',exact:true}).click();
      await request.click();
      await input.fill(reason);
      const path = base+'/disputes'+(continuing ? '' : '/cancellation-request');
      const [dispute] = await Promise.all([submission(owner,path,201),send.click()]);
      expect(dispute.status).toBe('open');
      const pending = await openCard(carrier,'truck-owner');
      await expect(pending).toContainText(reason,{timeout:60000});
      await expect(pending.getByRole('button',{name:'Request cancellation'})).toHaveCount(0);
      const admin = await login('admin');
      const review = await openCard(admin,'admin');
      await review.getByRole('button',{name:/record decision after call/i}).click();
      const dialog = admin.getByRole('dialog');
      await dialog.locator('#decision-booking').selectOption(continuing ? 'continue' : 'cancel');
      await dialog.locator('#decision-owner-token').selectOption(continuing ? 'no_action' : 'refund');
      await dialog.locator('#decision-provider-token').selectOption(continuing ? 'no_action' : 'retain');
      await dialog.locator('#decision-commission').selectOption(continuing ? 'no_action' : 'waive');
      await dialog.locator('#decision-summary').fill(continuing ? 'QA alternate route agreed. Continue the original trip.' : 'Synthetic QA review of the changed delivery appointment.');
      const [resolved] = await Promise.all([submission(admin,'/marketplace-disputes/'+dispute.uuid+'/resolve',200),
        dialog.getByRole('button',{name:/record decision after call/i}).click()]);
      expect(resolved.status).toBe('resolved');
      for (const [page,portal,decision] of [[owner,'shipper','Refund'],[carrier,'truck-owner','Retain']] as const) {
        const card = await openCard(page,portal);
        await expect(card.locator('[data-life-group=trip]')).toContainText(continuing ? 'In transit' : 'Cancelled',{timeout:60000});
        if (continuing) {
          await card.locator('[data-booking-trip-link]').click();
          await expect(page).toHaveURL('/'+portal+'/trips/'+seeded.uuid,{timeout:60000});
          await expect(page.locator('[data-trip-booking-link]')).toHaveAttribute('href','/'+portal+bookingPath,{timeout:60000});
        }
        await page.goto('/'+portal+'/payments/tokens');
        const token = page.locator('[data-token-order]').filter({hasText:seeded.booking_reference});
        await expect(token.locator('[data-token-decision]')).toContainText(continuing ? 'No action' : decision,{timeout:60000});
        await expect(token.locator('.status-pill')).toHaveText('Paid');
        await expect(token.locator('[data-refund]')).toHaveCount(0);
      }
      return;
    }
    await owner.goto('/shipper/post-load');
    const submit = owner.locator('form button[type=submit]');
    await owner.locator('input#pickup-city').fill('Noida');
    await owner.locator('input#drop-city').fill('Jaipur');
    await owner.locator('[name=material]').fill('Steel coils');
    await owner.locator('[name=weightTons]').fill('10');
    await owner.locator('select[name=vehicleType]').selectOption({label:'Open Body Truck'});
    const budget = owner.locator('[name=budget]');
    await budget.fill('0');
    await expect(submit).toBeDisabled();
    await budget.fill('20000');
    await expect(submit).toBeEnabled();
    const [load] = await Promise.all([submission(owner,'/loads',201), submit.click()]);
    const path = '/loads/'+load.uuid+'/applications';
    await carrier.goto('/truck-owner/load-board/'+load.uuid);
    await carrier.getByRole('button',{name:/apply for this load/i}).click();
    const vehicle = carrier.locator('select[name=vehicleRegNumber]');
    await vehicle.selectOption(registration);
    await expect(vehicle).toHaveValue(registration);
    await carrier.locator('[name=availability]').fill('Available tomorrow');
    await carrier.locator('[name=quotedAmount]').fill('19000');
    const [application] = await Promise.all([submission(carrier,path,201),
      carrier.getByRole('button',{name:/submit application/i}).click()]);
    const selected = path+'/'+application.uuid;
    await owner.goto('/shipper/load-board/'+load.uuid);
    const accept = owner.getByRole('button',{name:/accept.*19,000/i});
    await accept.click();
    const modal = owner.locator('app-modal').filter({hasText:'Agreed freight'});
    await expect(modal).toContainText('19,000');
    await modal.getByRole('button',{name:'Cancel',exact:true}).click();
    await expect(modal).toHaveCount(0);
    await accept.click();
    const [accepted,booking] = await Promise.all([
      submission(owner,selected+'/accept',200), submission(owner,selected+'/booking',201),
      modal.getByRole('button',{name:'Confirm',exact:true}).click()
    ]);
    expect(accepted.status).toBe('accepted');
    expect(booking.status).toBe('awaiting_tokens');
    expect(Number(booking.gross_freight)).toBe(19000);
    for (const [page,portal] of [[owner,'shipper'],[carrier,'truck-owner']] as const) {
      await page.goto('/'+portal+'/bookings?booking='+booking.uuid);
      const card = page.locator('.card-body').filter({hasText:booking.booking_reference}).first();
      await expect(card).toContainText(load.load_id,{timeout:60000});
      await expect(card).toContainText('Steel coils');
      const terms = card.locator('app-booking-commercial-terms');
      const approve = terms.getByRole('button',{name:'Accept this version'});
      await expect(approve).toBeDisabled({timeout:60000});
      await terms.getByRole('checkbox').check();
      const [agreement] = await Promise.all([
        submission(page,'/marketplace-bookings/'+booking.uuid+'/commercial-terms/accept',200),
        approve.click()
      ]);
      expect(agreement.status === 'agreed').toBe(page === carrier);
    }
    const orders = '/marketplace-bookings/'+booking.uuid+'/token-orders';
    for (const [page,portal,party] of [[owner,'shipper','owner'],[carrier,'truck-owner','provider']] as const) {
      await page.goto('/'+portal+'/load-board/'+load.uuid);
      const pay = page.getByRole('button',{name:/^Pay token$/i});
      await expect(pay).toBeVisible({timeout:60000});
      const [order, verified] = await Promise.all([
        submission(page,orders,201),
        page.waitForResponse(r => r.url().startsWith(api+orders+'/') && r.url().endsWith('/status')
          && r.request().method()==='GET',{timeout:90000}),
        pay.click()
      ]);
      expect(order.party_role).toBe(party);
      expect(verified.url()).toBe(api+orders+'/'+order.uuid+'/status');
      expect(verified.status()).toBe(200);
      expect((await verified.json()).data.order.status).toBe('paid');
      await expect(pay).toHaveCount(0,{timeout:60000});
      const current = await page.evaluate(async url => {
        const response = await fetch(url,{headers:{Accept:'application/json',
          Authorization:'Bearer '+localStorage.getItem('transportseva.access_token')}});
        return (await response.json()).data;
      },api+'/marketplace-bookings/'+booking.uuid);
      expect(current.owner_token_status).toBe('paid');
      expect(current.provider_token_status === 'paid').toBe(page === carrier);
      expect(current.status).toBe(page === owner ? 'awaiting_tokens' : 'confirmed');
    }
    const base = '/marketplace-bookings/'+booking.uuid;
    async function open(page: Page) {
      const portal = page === carrier ? 'truck-owner' : 'shipper';
      await page.goto('/'+portal+'/bookings?booking='+booking.uuid);
      const card = page.locator('.card-body').filter({hasText:booking.booking_reference}).first();
      await expect(card).toBeVisible({timeout:60000});
      return card;
    }
    async function act(page: Page, name: string) {
      const [updated] = await Promise.all([
        submission(page,base+'/workflow',200),
        page.getByRole('button',{name,exact:true}).click()
      ]);
      return updated;
    }
    let card = await open(carrier);
    await card.getByRole('button',{name:'Assign Vehicle',exact:true}).click();
    await carrier.locator('select[name=vehicleRegInput]').selectOption(registration);
    expect((await act(carrier,'Assign')).workflow.vehicle_assignment.vehicle_reg_number).toBe(registration);
    card = await open(carrier);
    await card.getByRole('button',{name:'Assign Driver',exact:true}).click();
    await carrier.locator('select[name=driverIdInput]').selectOption(driverId);
    expect((await act(carrier,'Assign')).workflow.driver_assignment.driver_uuid).toBe(driverId);
    await open(carrier);
    expect((await act(carrier,'Mark Loading Completed')).workflow.loading_completed_at).toBeTruthy();
    await open(owner);
    expect((await act(owner,'Confirm Loading')).workflow.loading_confirmed_at).toBeTruthy();
    const check = carrier.waitForResponse(r => r.url() === api+base+'/dispatch-checks' && r.request().method()==='GET',{timeout:60000});
    await open(carrier);
    const readiness = await (await check).json();
    expect(readiness.data.ready).toBe(false);
    expect(readiness.data.issues.join(' ')).toContain('Issue LR/GR');
    const lr = await carrier.evaluate(async ({url,number}) => {
      const response = await fetch(url,{method:'POST',headers:{
        Accept:'application/json','Content-Type':'application/json',
        Authorization:'Bearer '+localStorage.getItem('transportseva.access_token')
      },body:JSON.stringify({
        expected_version:0,request_uuid:crypto.randomUUID(),document_type:'LR',number,
        issue_date:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date()),
        issuer_name:'QA Carrier',issuer_address:'Synthetic QA carrier address',
        consignor_name:'QA Sender',consignor_address:'Synthetic Noida address',
        consignee_name:'QA Receiver',consignee_address:'Synthetic Jaipur address',
        package_count:10,package_unit:'coils',tax_liable_party:'not_recorded',attested:true
      })});
      const payload = await response.json();
      return {status:response.status,version:payload.data?.version,errors:payload.errors};
    },{url:api+base+'/consignment',number:'QA/LR/'+run});
    expect(lr.status,JSON.stringify(lr.errors)).toBe(201);
    expect(lr.version).toBe(1);
    execFileSync('php',[fixture,'review',booking.uuid],{env,input:password});
    const reviewed = carrier.waitForResponse(r => r.url() === api+base+'/dispatch-checks' && r.request().method()==='GET',{timeout:60000});
    card = await open(carrier);
    const dispatch = (await (await reviewed).json()).data;
    expect(dispatch.ready, JSON.stringify(dispatch.issues)).toBe(true);
    await expect(card.locator('[data-dispatch-ready]')).toBeVisible({timeout:60000});
    await attestDispatch(card);
    const started = await act(carrier,'Start Trip');
    expect(started.status).toBe('in_transit');
    expect(started.workflow.dispatch_check.operator_attested).toBe(true);
    expect(started.workflow.trip_started_at).toBeTruthy();
    const shipperCard = await open(owner);
    await expect(shipperCard.locator('[data-life-group=trip]')).toContainText(/in transit/i);
    const receiptPath = base+'/delivery/records';
    async function deliveryPanel(page: Page) {
      const bookingCard = await open(page);
      await bookingCard.getByRole('button',{name:/^Delivery and proof of delivery/i}).click();
      return bookingCard.locator('app-booking-delivery');
    }
    const delivery = await deliveryPanel(carrier);
    await delivery.getByRole('button',{name:'Record delivery receipt',exact:true}).click();
    const form = delivery.locator('[data-delivery-form]');
    const basis = form.locator('[name=delivery-basis]');
    if (await basis.isEnabled()) await basis.selectOption('packages');
    await expect(basis).toHaveValue('packages');
    await form.locator('[name=delivery-received]').fill('10');
    await form.locator('[name=delivery-final]').check();
    const time = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',
      month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date()).replace(' ','T');
    const reference = 'QA-POD-'+run.toUpperCase();
    for (const [field,value] of Object.entries({
      damaged:'0',short:'0',reference,receiver:'QA Receiver',time,
      location:'Synthetic Jaipur yard',note:'All ten steel coils received in good condition.'
    })) await form.locator('[name=delivery-'+field+']').fill(value);
    await form.locator('[name=delivery-file]').setInputFiles({
      name:'SYNTHETIC-QA-POD.png',mimeType:'image/png',
      buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
    });
    await form.locator('[name=delivery-attested]').check();
    const [receipt] = await Promise.all([submission(carrier,receiptPath,201),
      form.getByRole('button',{name:'Save delivery evidence'}).click()]);
    const reviewPanel = await deliveryPanel(owner);
    const row = reviewPanel.locator('[data-delivery-record="'+receipt.uuid+'"]');
    await expect(row).toContainText(reference,{timeout:60000});
    await row.locator('[data-delivery-note]').fill('QA shipper reviewed the receipt for ten coils.');
    const [review] = await Promise.all([submission(owner,receiptPath+'/'+receipt.uuid+'/review',200),
      row.getByRole('button',{name:'Accept clean final POD',exact:true}).click()]);
    expect(review.summary.status).toBe('delivered_clean');
    const payments = base+'/direct-payments';
    async function ledger(page: Page, received: number) {
      const panel = (await open(page)).locator('[data-direct-payments]');
      const money = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
      await expect(panel.locator('[data-confirmed-received]')).toHaveText(money.format(received),{timeout:60000});
      await expect(panel.locator('[data-confirmed-unpaid]')).toHaveText(money.format(19000-received));
      return panel;
    }
    const payer = await ledger(owner,0);
    await payer.locator('input[type=password]').fill(password);
    await Promise.all([submission(owner,base+'/bank-instructions',200),
      payer.getByRole('button',{name:'Acknowledge bank instructions'}).click()]);
    let received = 0;
    for (const amount of [7000,12000]) {
      const panel = await ledger(owner,received);
      const reference = ('QA'+run+amount).toUpperCase();
      await panel.locator('select[name=milestone]').selectOption('final');
      await panel.locator('#receipt-amount').fill(String(amount));
      await panel.locator('#receipt-reference').fill(reference);
      const [reported] = await Promise.all([submission(owner,payments,201),
        panel.getByRole('button',{name:'Report transfer',exact:true}).click()]);
      const receipt = reported.receipts.find((r: {status:string}) => r.status==='reported_by_payer');
      expect(receipt).toBeDefined();
      expect(reported.amounts).toMatchObject({confirmed_received:received,confirmed_unpaid:19000-received,
        awaiting_or_disputed:amount,available_to_report:19000-received-amount});
      const recipient = await ledger(carrier,received);
      const row = recipient.locator('[data-receipt="'+receipt.uuid+'"]');
      const [confirmed] = await Promise.all([submission(carrier,payments+'/'+receipt.uuid+'/decision',200),
        row.getByRole('button',{name:'Confirm money received'}).click()]);
      received += amount;
      expect(confirmed.receipts).toContainEqual(expect.objectContaining({uuid:receipt.uuid,status:'confirmed_received'}));
      expect(confirmed.amounts).toMatchObject({confirmed_received:received,confirmed_unpaid:19000-received,
        awaiting_or_disputed:0,available_to_report:19000-received});
    }
    for (const page of [owner,carrier]) {
      await ledger(page,19000);
      const finalCard = await open(page);
      await expect(finalCard.locator('[data-life-group=trip]')).toContainText('Delivered');
      const portal = page === owner ? 'shipper' : 'truck-owner';
      const side = page === owner ? 'owner' : 'provider';
      await page.goto('/'+portal+'/payments');
      const feeRow = page.locator('[data-fee-row="'+booking.uuid+'-'+side+'"]');
      await expect(feeRow).toContainText(booking.booking_reference,{timeout:60000});
      await expect(feeRow).toContainText('Statement not created');
      await expect(page.locator('[data-fee-row]').filter({hasText:booking.booking_reference})).toHaveCount(1);
      await page.locator('[data-token-history]').click();
      const token = page.locator('[data-token-order]').filter({hasText:booking.booking_reference});
      await expect(token).toHaveCount(1,{timeout:60000});
      await expect(token).toContainText(page === owner ? 'Load poster' : 'Carrier');
      await expect(token.locator('.status-pill')).toHaveText('Paid');
      await expect(token.locator('a')).toHaveAttribute('href','/'+portal+'/bookings?booking='+booking.uuid);
    }
  } finally {
    server.kill();
    if (scenario !== 'freight') execFileSync('php',[fixture,'release-reviewer',run],{env,input:password});
  }
});
}
