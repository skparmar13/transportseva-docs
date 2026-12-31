import { attestDispatch, reviewDispatchDocuments } from './helpers/dispatch-evidence';
import { test, expect, Page } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });
for (const journey of ['cancellation','continue','freight','transporter-poster','transporter-carrier','transporter-pair','driver-access','transporter-dispatch','driver-edges']) {
const edges = journey === 'driver-edges';
const dispatchJourney = journey === 'transporter-dispatch';
const driverJourney = edges || journey === 'driver-access';
const transporter = journey.startsWith('transporter-');
const scenario = transporter || driverJourney ? 'freight' : journey;
const ownerPortal = journey === 'transporter-poster' || journey === 'transporter-pair' ? 'transporter' : 'shipper';
const carrierPortal = dispatchJourney || journey === 'transporter-carrier' || journey === 'transporter-pair' ? 'transporter' : 'truck-owner';
const continuing = scenario === 'continue';
test(dispatchJourney ? 'isolated transporter-dispatch LR and fleet review through trip start' :
  edges ? 'isolated driver-edges phone mismatch, expiry and active trip revocation' :
  driverJourney ? 'isolated driver consent, trip, POD status and revocation' :
  transporter ? 'isolated '+journey+' through freight reconciliation' :
  continuing ? 'isolated in-transit dispute and continue trip' : scenario === 'cancellation' ? 'isolated cancellation and admin resolution' :
  'isolated booking from posting through final freight reconciliation', async ({ browser, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:4311', 'Local production build only');
  test.skip((transporter || driverJourney) && process.env.TS_BROWSER_QA !== '1', 'Dedicated browser QA schema only');
  test.setTimeout(900000);
  const fixture = resolve('e2e/support/isolated-booking.php');
  const password = randomBytes(18).toString('hex');
  const env = { ...process.env, APP_ENV: 'testing', DB_DATABASE: process.env.TS_BROWSER_QA === '1'
    ? 'ts_release_browser_20261227_test' : 'transportseva_employee_test',
    DB_HOST: '127.0.0.1', DB_URL: '',
    CORS_ALLOWED_ORIGINS: baseURL, MAIL_MAILER: 'array', QUEUE_CONNECTION: 'null',
    CACHE_STORE: 'array', SESSION_DRIVER: 'array', TS_PAYMENT_PROVIDER: 'mock',
    TS_DIRECT_FREIGHT_ALLOCATION: 'gross' };
  const {run, registration, driverId, booking: seeded} = JSON.parse(execFileSync('php', [fixture,journey], {env, input: password, encoding:'utf8'}));
  const api = 'http://127.0.0.1:8097/api';
  const phpOptions = execFileSync('php',['-m'],{encoding:'utf8'}).includes('Zend OPcache')
    ? [] : ['-d','zend_extension=php_opcache.dll'];
  const server = spawn('php', [...phpOptions,'-d','opcache.enable_cli=1','-d','opcache.cache_id=booking-qa',
    '-S','127.0.0.1:8097',fixture], {env, windowsHide:true, stdio:'ignore'});
  try {
    await expect.poll(() => server.exitCode === null && server.pid !== undefined).toBe(true);
    async function login(role: string, account = role) {
      const page = await browser.newPage({baseURL});
      page.setDefaultTimeout(60000);
      await page.route('**/runtime-config.js', route => route.fulfill({contentType:'application/javascript',
        body: 'window.TRANSPORTSEVA_CONFIG=' + JSON.stringify({apiBaseUrl:api,useBackend:true,paymentProvider:'mock'})}));
      await page.route('**/api/**', route => server.exitCode === null && route.request().url().startsWith(api + '/')
        ? route.continue() : route.abort());
      const staff = role === 'admin';
      await page.goto(staff ? '/auth/staff/login' : '/auth/login');
      await page.locator(staff ? 'input[name=email]' : '[name=identifier]').fill(account+'-'+run+'@example.test');
      await page.locator('[name=password]').fill(password);
      await page.getByRole('button',{name:staff ? /sign in to staff console/i : /^log in$/i}).click();
      await expect(page).toHaveURL(role === 'driver' ? '/driver/trips' : '/'+(role==='customer'?'shipper':role)+'/dashboard',{timeout:45000});
      return page;
    }
    function submission(page: Page, path: string, status: number) {
      return page.waitForResponse(r => r.url() === api + path && r.request().method() === 'POST',
        {timeout: 45000}).then(async response => {
          expect(response.status(), path).toBe(status);
          return (await response.json()).data;
        });
    }
    const ownerRole = ownerPortal === 'shipper' ? 'customer' : ownerPortal;
    const owner = await login(ownerRole, journey === 'transporter-pair' ? 'transporter-poster' : ownerRole);
    const carrier = await login(carrierPortal);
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
    let booking = seeded;
    const bookingUrl = (portal: string) =>
      '/'+portal+'/'+(portal === 'transporter' ? 'requests' : 'bookings')+'?booking='+booking.uuid;
    if (!dispatchJourney && !edges) {
    await owner.goto('/'+ownerPortal+'/post-load');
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
    expect(load.posted_by_role).toBe(ownerPortal);
    const path = '/loads/'+load.uuid+'/applications';
    await carrier.goto('/'+carrierPortal+'/load-board/'+load.uuid);
    await carrier.getByRole('button',{name:/apply for this load/i}).click();
    const vehicle = carrier.locator('select[name=vehicleRegNumber]');
    await vehicle.selectOption(registration);
    await expect(vehicle).toHaveValue(registration);
    await carrier.locator('[name=availability]').fill('Available tomorrow');
    await carrier.locator('[name=quotedAmount]').fill('19000');
    const [application] = await Promise.all([submission(carrier,path,201),
      carrier.getByRole('button',{name:/submit application/i}).click()]);
    const selected = path+'/'+application.uuid;
    expect(application.applicant_role).toBe(carrierPortal);
    await owner.goto('/'+ownerPortal+'/load-board/'+load.uuid);
    const accept = owner.getByRole('button',{name:/accept.*19,000/i});
    await accept.click();
    const modal = owner.locator('app-modal').filter({hasText:'Agreed freight'});
    await expect(modal).toContainText('19,000');
    await modal.getByRole('button',{name:'Cancel',exact:true}).click();
    await expect(modal).toHaveCount(0);
    await accept.click();
    const [accepted,created] = await Promise.all([
      submission(owner,selected+'/accept',200), submission(owner,selected+'/booking',201),
      modal.getByRole('button',{name:'Confirm',exact:true}).click()
    ]);
    booking = created;
    expect(accepted.status).toBe('accepted');
    expect(booking.status).toBe('awaiting_tokens');
    expect(Number(booking.gross_freight)).toBe(19000);
    for (const [page,portal] of [[owner,ownerPortal],[carrier,carrierPortal]] as const) {
      await page.goto(bookingUrl(portal));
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
    for (const [page,portal,party] of [[owner,ownerPortal,'owner'],[carrier,carrierPortal,'provider']] as const) {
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
    }
    const base = '/marketplace-bookings/'+booking.uuid;
    async function open(page: Page) {
      const portal = page === carrier ? carrierPortal : ownerPortal;
      await page.goto(bookingUrl(portal));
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
    const driver = driverJourney ? await login('driver') : null;
    const driverRecord = '/truck-owner/drivers/'+driverId;
    const driverTrip = '/account/driver/trips/'+booking.uuid;
    const driverRow = '[data-trip-row="'+booking.uuid+'"]';
    let linkId: string;
    async function driverRequest(path: string, status = 200, upload = false, actor = driver) {
      if (!actor) throw new Error('Expected signed-in QA driver');
      const result = await actor.evaluate(async ({url, upload}) => {
        const body = new FormData();
        if (upload) {
          body.set('kind','receipt');
          body.set('files[0]',new Blob(['Synthetic QA driver evidence'],{type:'text/plain'}),'qa.txt');
        }
        const response = await fetch(url,{method: upload ? 'POST' : 'GET', body:upload ? body : undefined,
          headers:{Accept:'application/json',Authorization:'Bearer '+localStorage.getItem('transportseva.access_token')}});
        return {status:response.status,data:response.ok && response.headers.get('content-type')?.includes('json')
          ? (await response.json()).data : null};
      },{url:api+path,upload});
      expect(result.status,path).toBe(status);
      return result.data;
    }
    async function saveAccess(page: Page, path: string, status = 200) {
      const form = page.locator('[data-driver-link-form]');
      await form.locator('[name=linkPassword]').fill(password);
      await form.locator('[name=linkAttested]').check();
      const [result] = await Promise.all([submission(page,path,status),
        form.getByRole('button',{name:'Save driver access',exact:true}).click()]);
      return result;
    }
    if (driver) {
      await carrier.goto(driverRecord);
      await carrier.getByRole('button',{name:'Create driver invitation',exact:true}).click();
      let invitation = await saveAccess(carrier,'/account/drivers/'+driverId+'/account-links');
      if (edges) {
        const rejected = async (actor: Page) => {
          await actor.goto('/driver/carrier-links');
          await actor.getByRole('button',{name:'Accept carrier invitation',exact:true}).click();
          await actor.locator('[name=invitationCode]').fill(invitation.invitation_code);
          await saveAccess(actor,'/account/driver/carrier-links/accept',422);
          await expect(actor.getByRole('alert').first()).toBeVisible();
          await driverRequest(driverTrip,404,false,actor);
          expect((await driverRequest('/account/driver/trips',200,false,actor)).totals.total).toBe(0);
        };
        const other = await login('driver','other-driver');
        await rejected(other);
        execFileSync('php',[fixture,'expire-driver-invite',run,invitation.link.uuid],{env,input:password});
        await rejected(driver);
        const expiredId = invitation.link.uuid;
        await carrier.goto(driverRecord);
        await carrier.getByRole('button',{name:'Create driver invitation',exact:true}).click();
        invitation = await saveAccess(carrier,'/account/drivers/'+driverId+'/account-links');
        expect(invitation.link.uuid).not.toBe(expiredId);
      }
      linkId = invitation.link.uuid;
      await driverRequest(driverTrip,404);
      expect((await driverRequest('/account/driver/trips')).totals.total).toBe(0);
      await driver.goto('/driver/carrier-links');
      await driver.getByRole('button',{name:'Accept carrier invitation',exact:true}).click();
      await driver.locator('[name=invitationCode]').fill(invitation.invitation_code);
      const consent = await saveAccess(driver,'/account/driver/carrier-links/accept');
      expect(consent.effective_access).toBe(true);
      await expect(driver.locator('[data-driver-link]')).toContainText('Operational access active');
      await driver.goto('/driver/trips');
      await expect(driver.locator(driverRow)).toBeVisible({timeout:60000});
      await driver.locator(driverRow).locator('a').first().click();
      await expect(driver).toHaveURL('/driver/trips/'+booking.uuid);
      await expect(driver.locator('[data-trip-reference]')).toHaveText(booking.booking_reference,{timeout:60000});
      await expect(driver.locator('[data-trip-booking-link]')).toHaveCount(0);
    }
    await open(carrier);
    expect((await act(carrier,'Mark Loading Completed')).workflow.loading_completed_at).toBeTruthy();
    await open(owner);
    expect((await act(owner,'Confirm Loading')).workflow.loading_confirmed_at).toBeTruthy();
    const check = carrier.waitForResponse(r => r.url() === api+base+'/dispatch-checks' && r.request().method()==='GET',{timeout:60000});
    card = await open(carrier);
    const readiness = await (await check).json();
    expect(readiness.data.ready).toBe(false);
    expect(readiness.data.issues.join(' ')).toContain('Issue LR/GR');
    const dispatchPanel = card.locator('app-booking-dispatch');
    const start = dispatchPanel.getByRole('button',{name:'Start Trip',exact:true});
    await expect(start).toBeDisabled({timeout:60000});
    await expect(dispatchPanel.locator('[name=dispatch-operator-attested]')).toBeDisabled();
    const lrPanel = card.locator('app-booking-consignment');
    const number = 'QA/LR/'+run.toUpperCase();
    await lrPanel.getByRole('button',{name:'Issue LR/GR',exact:true}).click({timeout:60000});
    const issue = lrPanel.getByRole('button',{name:'Issue document version',exact:true});
    await expect(issue).toBeDisabled();
    await expect(lrPanel.locator('[name=document_type]')).toHaveValue('LR');
    await lrPanel.locator('[name=number]').fill(number);
    for (const [field,value] of Object.entries({
      issuer_name:'QA Carrier',issuer_address:'Synthetic QA carrier address',
      consignor_name:'QA Sender',consignor_address:'Synthetic Noida address',
      consignee_name:'QA Receiver',consignee_address:'Synthetic Jaipur address',
    })) await lrPanel.locator('[data-lr-field="'+field+'"]').fill(value);
    await lrPanel.locator('[name=package_count]').fill('10');
    await lrPanel.locator('[name=package_unit]').fill('coils');
    await expect(issue).toBeDisabled();
    await lrPanel.locator('[name=lr-attested]').check();
    const [lr] = await Promise.all([submission(carrier,base+'/consignment',201),issue.click()]);
    expect(lr.version).toBe(1);
    expect(lr.snapshot.number).toBe(number);
    await expect(lrPanel.locator('[data-consignment-current]')).toContainText(number,{timeout:60000});
    await expect(start).toBeDisabled();
    if (dispatchJourney) {
      const admin = await login('admin');
      await reviewDispatchDocuments(carrier,admin,dispatchPanel,submission);
    } else execFileSync('php',[fixture,'review',booking.uuid],{env,input:password});
    // Discard any in-flight checks from LR issuance before observing the reviewed booking.
    await carrier.goto('about:blank');
    const reviewed = carrier.waitForResponse(r => r.url() === api+base+'/dispatch-checks' && r.request().method()==='GET',{timeout:60000});
    card = await open(carrier);
    const dispatch = (await (await reviewed).json()).data;
    expect(dispatch.ready, JSON.stringify(dispatch.issues)).toBe(true);
    await expect(card.locator('[data-dispatch-ready]')).toBeVisible({timeout:60000});
    await expect(card.locator('[data-consignment-current]')).toContainText(number,{timeout:60000});
    await expect(start).toBeDisabled();
    await attestDispatch(card);
    await expect(start).toBeEnabled();
    const started = await act(carrier,'Start Trip');
    expect(started.status).toBe('in_transit');
    expect(started.workflow.dispatch_check.operator_attested).toBe(true);
    expect(started.workflow.trip_started_at).toBeTruthy();
    const shipperCard = await open(owner);
    await expect(shipperCard.locator('[data-life-group=trip]')).toContainText(/in transit/i);
    if (dispatchJourney) {
      expect(started.workflow.dispatch_check.vehicle_compliance_uuid).toBeTruthy();
      expect(started.workflow.dispatch_check.driver_compliance_uuid).toBeTruthy();
      await expect(shipperCard.locator('[data-consignment-current]')).toContainText(number,{timeout:60000});
      return;
    }
    const receiptPath = base+'/delivery/records';
    if (driver) {
      const detail = await driverRequest(driverTrip);
      expect(detail.trip.agreed_freight).toBeNull();
      expect(detail.trip.delivery).toBeNull();
      await driverRequest(receiptPath,403,true);
      if (edges) {
        await driver.reload();
        await expect(driver.locator('[data-trip-reference]')).toHaveText(booking.booking_reference,{timeout:60000});
        await carrier.goto(driverRecord);
        await carrier.getByRole('button',{name:'End this access link',exact:true}).click();
        await carrier.locator('[name=linkReason]').fill('Synthetic QA active trip access ended.');
        await saveAccess(carrier,'/driver-account-links/'+linkId!+'/revoke');
        await driverRequest(driverTrip,404);
        expect((await driverRequest('/account/driver/trips')).totals.total).toBe(0);
        await driver.reload();
        await expect(driver.locator('app-shipper-trip-details [role=alert]')).toBeVisible({timeout:60000});
        await expect(driver.locator('[data-trip-reference]')).toHaveCount(0);
        await expect((await open(carrier)).locator('[data-life-group=trip]')).toContainText(/in transit/i);
        return;
      }
    }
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
    if (driver) {
      const pending = await driverRequest(driverTrip);
      expect(pending.pod.status).toBe('pending_approval');
      expect(pending.pod.file_name).toBeNull();
      expect(pending.pod.download_available).toBe(false);
    }
    const reviewPanel = await deliveryPanel(owner);
    const row = reviewPanel.locator('[data-delivery-record="'+receipt.uuid+'"]');
    await expect(row).toContainText(reference,{timeout:60000});
    await row.locator('[data-delivery-note]').fill('QA shipper reviewed the receipt for ten coils.');
    const [review] = await Promise.all([submission(owner,receiptPath+'/'+receipt.uuid+'/review',200),
      row.getByRole('button',{name:'Accept clean final POD',exact:true}).click()]);
    expect(review.summary.status).toBe('delivered_clean');
    if (driver) {
      await driver.goto('/driver/pod');
      await expect(driver.getByRole('heading',{name:'POD Status',exact:true})).toBeVisible();
      await expect(driver.locator(driverRow)).toContainText(/approved/i,{timeout:60000});
      await driver.locator(driverRow).locator('a').first().click();
      await expect(driver.locator('[data-trip-reference]')).toHaveText(booking.booking_reference,{timeout:60000});
      await expect(driver.getByRole('button',{name:'Download original POD'})).toHaveCount(0);
      await driverRequest(base+'/pod/download',403);
      await carrier.goto(driverRecord);
      await carrier.getByRole('button',{name:'End this access link',exact:true}).click();
      await carrier.locator('[name=linkReason]').fill('Synthetic QA completed delivery access ended.');
      await saveAccess(carrier,'/driver-account-links/'+linkId!+'/revoke');
      await driverRequest(driverTrip,404);
      await driver.reload();
      await expect(driver.locator('app-shipper-trip-details [role=alert]')).toBeVisible({timeout:60000});
      await expect(driver.locator('[data-trip-reference]')).toHaveCount(0);
      expect((await driverRequest('/account/driver/trips')).totals.total).toBe(0);
      await driver.goto('/driver/pod');
      await expect(driver.getByRole('heading',{name:'POD Status',exact:true})).toBeVisible();
      await expect(driver.locator(driverRow)).toHaveCount(0);
      await open(carrier);
      return;
    }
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
      const portal = page === owner ? ownerPortal : carrierPortal;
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
      await expect(token.locator('a')).toHaveAttribute('href',bookingUrl(portal));
    }
  } finally {
    server.kill();
    if (scenario !== 'freight' || dispatchJourney) execFileSync('php',[fixture,'release-reviewer',run],{env,input:password});
  }
});
}
