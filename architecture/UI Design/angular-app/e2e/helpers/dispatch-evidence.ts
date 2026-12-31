import { expect, Page, Locator } from '@playwright/test';

/** Explicit synthetic fixture preparation for existing LOCAL booking suites, never a production bypass. */
export async function prepareReviewedDispatch(page: Page, bookingUuid: string, restoreProvider: () => Promise<void>) {
  if (!/^http:\/\/localhost:4300\//.test(page.url())) throw new Error('Synthetic dispatch evidence is local-only.');
  async function request(path: string, method = 'GET', data?: any, multipart?: any) {
    const token = await page.evaluate(() => localStorage.getItem('transportseva.access_token'));
    const r = await page.request.fetch('http://localhost:8080/api/' + path, { method, headers: { Accept: 'application/json', Authorization: 'Bearer ' + token }, ...(multipart ? { multipart } : data ? { data } : {}) });
    const b = await r.json(); expect(r.ok(), `${path}: ${JSON.stringify(b)}`).toBeTruthy(); return b.data;
  }
  const checks = await request(`marketplace-bookings/${bookingUuid}/dispatch-checks`);
  if (checks.ready) return;
  const me = await request('auth/me');
  if (!String(me.email ?? me.user?.email).startsWith('qa-full-')) throw new Error('Only labelled full-booking QA accounts may submit synthetic evidence.');
  const until = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + 365 * 86400000));
  const pending: any[] = [];
  for (const asset of [checks.vehicle, checks.driver]) {
    if (!asset.asset_uuid) throw new Error('Registered assignments are required before dispatch fixture preparation.');
    if (asset.ready) continue;
    const view = await request(`fleet-compliance/${asset.asset_type}/${asset.asset_uuid}`);
    const identity = String(view.subject.registration_number ?? view.subject.name ?? '');
    if (!/^QA|^Matrix QA/i.test(identity)) throw new Error('Refusing synthetic evidence on an unlabelled asset.');
    if (asset.asset_type === 'vehicle' && Number(view.subject.declared_capacity_tons) < 22) throw new Error('QA capacity must support the explicit 22t reviewed fixture.');
    const declarations: any = {}, multipart: any = { expected_version: String(view.current?.version ?? 0) };
    for (const key of view.keys) {
      declarations[key] = { valid_until: until, exception_requested: false };
      multipart[`files[${key}]`] = { name: `SYNTHETIC-QA-${key}.png`, mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') };
    }
    multipart.declarations = JSON.stringify(declarations);
    pending.push(await request(`fleet-compliance/${asset.asset_type}/${asset.asset_uuid}`, 'POST', undefined, multipart));
  }
  await page.goto('/auth/staff/login'); await page.locator('input[name=email]').fill('admin@test.local'); await page.locator('input[name=password]').fill('password123');
  await page.getByRole('button', { name: 'Sign in to staff console', exact: true }).click(); await expect(page).toHaveURL(/\/admin\//);
  for (const v of pending) {
    const documents = Object.fromEntries(Object.keys(v.documents).map(key => [key, { valid_until: until, exempt: false }]));
    await request(`admin/marketplace-kyc/assets/${v.uuid}/review`, 'POST', { version: v.version, fingerprint: v.fingerprint, decision: 'approved', documents,
      note: 'Synthetic local full-booking regression evidence only. No genuine government verification.', evidence_reference: 'LOCAL-SYNTHETIC-BOOKING-REGRESSION', attested: true,
      verified_payload_tons: 22, gvw_kg: 35000, unladen_kg: 12000, vehicle_type: v.subject.vehicle_type ?? '32ft Trailer', vehicle_types: ['32ft Trailer'] });
  }
  await restoreProvider(); expect((await request(`marketplace-bookings/${bookingUuid}/dispatch-checks`)).ready).toBe(true);
}

export async function attestDispatch(card: Locator) {
  const p = card.locator('app-booking-dispatch'); await expect(p.locator('[data-dispatch-ready]')).toContainText('checks passed');
  await p.locator('input[name=dispatch-operator-attested]').check();
  await p.locator('textarea[name=dispatch-route-note]').fill('Synthetic local QA route, load, driver and vehicle check.');
}

/** Use the isolated carrier and reviewer sessions to submit and approve real form versions. */
export async function reviewDispatchDocuments(carrier: Page, admin: Page, panel: Locator,
  submission: (page: Page, path: string, status: number) => Promise<any>) {
  expect(process.env.TS_BROWSER_QA).toBe('1');
  const bookingUrl = carrier.url();
  expect(bookingUrl).toMatch(/^http:\/\/localhost:4311\/transporter\/requests\?booking=/);
  const until = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date(Date.now()+365*86400000));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  for (const kind of ['vehicle','driver']) {
    const link = panel.getByRole('link',{name:kind === 'vehicle' ? 'Vehicle documents' : 'Driver documents'});
    const href = await link.getAttribute('href');
    const prefix = kind === 'driver' ? '/transporter/fleet/drivers/' : '/transporter/fleet/';
    expect(href).toMatch(new RegExp('^'+prefix+'[a-f0-9-]{36}$'));
    const asset = href!.split('/').pop();
    await link.click();
    const form = carrier.locator('app-asset-compliance');
    await form.getByRole('button',{name:'Submit dispatch documents'}).click();
    const rows = form.locator('[data-document-kind]');
    await expect(rows.first()).toBeVisible();
    const keys: string[] = [];
    for (const row of await rows.all()) {
      const key = (await row.getAttribute('data-document-kind'))!;
      keys.push(key);
      await row.locator('input[type=file]').setInputFiles({name:'QA-'+key+'.png',mimeType:'image/png',buffer:png});
      await row.locator('input[type=date]').fill(until);
    }
    const [version] = await Promise.all([
      submission(carrier,'/fleet-compliance/'+kind+'/'+asset,201),
      form.getByRole('button',{name:'Submit evidence for review'}).click()
    ]);
    expect(version.status).toBe('pending');
    expect(Object.keys(version.documents).sort()).toEqual(keys.sort());
    await carrier.goto(bookingUrl);
    await expect(panel.getByRole('button',{name:'Start Trip',exact:true})).toBeDisabled({timeout:60000});

    await admin.goto('/admin/kyc?fleet='+version.uuid);
    const review = admin.locator('app-fleet-compliance-review');
    const approve = review.getByRole('button',{name:'Approve fleet evidence'});
    await expect(approve).toBeDisabled({timeout:60000});
    await expect(review.getByRole('button',{name:'Download evidence'})).toHaveCount(keys.length);
    if (kind === 'vehicle') {
      await review.locator('[name=review-gvw]').fill('35000');
      await review.locator('[name=review-unladen]').fill('12000');
      await review.locator('[name=review-payload]').fill('20');
    } else {
      await review.getByRole('checkbox',{name:'Open Body Truck',exact:true}).check();
    }
    await review.locator('[name=fleet-review-note]').fill('Synthetic QA evidence reviewed for isolated browser acceptance.');
    await review.locator('[name=fleet-evidence-reference]').fill('QA-'+version.uuid);
    await review.locator('[name=fleet-review-attested]').check();
    const [approved] = await Promise.all([
      submission(admin,'/admin/marketplace-kyc/assets/'+version.uuid+'/review',200),approve.click()
    ]);
    expect(approved.status).toBe('approved');
    expect(approved.uuid).toBe(version.uuid);
  }
}
