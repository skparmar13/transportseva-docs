import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const workspace = fileURLToPath(new URL('../', import.meta.url));
import { collectInventory } from './screen-source-audit.mjs';

test('every active backend route has a reviewed assessment and a current source anchor', () => {
  const audit = collectInventory();
  assert.ok(audit.screenRoutes > 100);
  assert.equal(audit.records.filter((row) => row.kind === 'screen').length, audit.screenRoutes);
  for (const row of audit.records.filter((item) => item.kind === 'screen')) {
    assert.ok(row.note && row.evidenceLine > 0 && row.status);
    assert.match(row.sourceSha256, /^[a-f0-9]{64}$/);
  }
});
test('backend-dependent users route selects real staff access, not prototype user administration', () => {
  const audit = collectInventory();
  const route = audit.records.find((row) => row.route === '/admin/users');
  assert.match(route.component, /staff-access/);
  assert.ok(audit.inactiveImplementations.some((item) => item.includes('user-management')));
});
test('all six portal route families, public pages and auth pages are included', () => {
  const audit = collectInventory();
  assert.deepEqual(Object.keys(audit.counts).sort(), ['admin', 'auth', 'company', 'driver', 'public', 'shipper', 'transporter', 'truck-owner'].sort());
  assert.equal(audit.records.filter((row) => row.kind === 'wildcard').length, 6);
});
test('sidebar links without a concrete route are explicitly marked planned', () => {
  const audit = collectInventory();
  assert.ok(audit.navigation.length > 50);
  for (const item of audit.navigation) assert.ok(item.hasConcreteRoute || item.planned, 'Unlabelled missing sidebar route: ' + item.route);
});
test('lazy private layouts do not double-count portal screens or hide guarded children', () => {
  const audit = collectInventory();
  assert.equal(audit.counts.shipper.total, 21);
  assert.ok(!audit.records.some((r) => r.kind === 'screen' && r.component.includes('admin-shell')));
  for (const role of ['admin','shipper','transporter','truck-owner','driver','company'])
    assert.ok(audit.records.some((r) => r.route === '/' + role + '/notifications'));
});

test('truck owner trip routes select real operational views rather than the shared prototype', () => {
  const audit = collectInventory();
  for (const route of ['/truck-owner/trips', '/truck-owner/trips/:id']) {
    const row = audit.records.find((item) => item.route === route);
    assert.ok(row);
    assert.equal(row.status, 'api_connected');
    assert.match(row.component, /shipper\/trips/);
  }
});

test('truck owner documents selects the private account hub rather than sample compliance files', () => {
  const row = collectInventory().records.find((item) => item.route === '/truck-owner/documents');
  assert.ok(row);
  assert.equal(row.status, 'api_connected');
  assert.match(row.component, /shipper\/documents/);
});

test('truck owner reports selects its provider-owned application and booking report', () => {
  const row = collectInventory().records.find((item) => item.route === '/truck-owner/reports');
  assert.ok(row);
  assert.equal(row.status, 'api_connected');
  assert.match(row.component, /truck-owner\/reports/);
});

test('registered driver profile is wired through the backend-only profile view', () => {
  const row = collectInventory().records.find((item) => item.route === '/truck-owner/drivers/:id');
  assert.ok(row);
  assert.equal(row.status, 'api_connected');
  assert.match(row.component, /drivers\/driver-details/);
});

test('transporter dashboard and sent applications use real reviewed screens', () => {
  const records=collectInventory().records;
  for(const route of ['/transporter/dashboard','/transporter/sent-applications']) {
    const row=records.find(item=>item.route===route);assert.ok(row);assert.equal(row.status,'api_connected');
  }
});

test('transporter trip routes use the real shared operational views', () => {
  const records=collectInventory().records;
  for(const route of ['/transporter/trips','/transporter/trips/:id']) {
    const row=records.find(item=>item.route===route);assert.ok(row);assert.equal(row.status,'api_connected');
    assert.match(row.component,/shipper\/trips/);
  }
});

test('transporter documents selects the private account hub', () => {
  const row=collectInventory().records.find(item=>item.route==='/transporter/documents');
  assert.ok(row);assert.equal(row.status,'api_connected');assert.match(row.component,/shipper\/documents/);
});

test('transporter reports selects its real posted-load, sent-application and booking report', () => {
  const row=collectInventory().records.find(item=>item.route==='/transporter/reports');
  assert.ok(row);assert.equal(row.status,'api_connected');assert.match(row.component,/transporter\/reports/);
});

test('signup OTP selects a context-validated backend verification screen', () => {
  const row=collectInventory().records.find(item=>item.route==='/auth/otp-verification');
  assert.ok(row);assert.equal(row.status,'api_connected');assert.match(row.component,/otp-verification/);
});

test('public newsletter confirmation and withdrawal select proof-based real screens', () => {
  const records=collectInventory().records;
  for(const route of ['/newsletter/confirm','/newsletter/unsubscribe']){
    const row=records.find(item=>item.route===route);assert.ok(row);assert.equal(row.status,'api_connected');assert.match(row.component,/newsletter-action/);
  }
});

test('admin newsletter selects the private consent queue rather than local subscribers', () => {
  const row = collectInventory().records.find(item => item.route === '/admin/newsletter');
  assert.ok(row); assert.equal(row.status, 'api_connected'); assert.match(row.component, /newsletter-management/);
});

test('backend admin dashboard selects the real permission-scoped operational overview', () => {
  const row = collectInventory().records.find(item => item.route === '/admin/dashboard');
  assert.ok(row); assert.equal(row.status, 'api_connected'); assert.match(row.component, /admin\/dashboard\/admin-dashboard/);
});

test('backend admin reports selects real aggregate reports while Company stays separate', () => {
  const records=collectInventory().records; const admin=records.find(item=>item.route==='/admin/reports');
  assert.ok(admin);assert.equal(admin.status,'api_connected');assert.match(admin.component,/admin\/reports\/admin-reports/);
  const company=records.find(item=>item.route==='/company/reports');assert.equal(company.status,'prototype');
});

test('admin trips select the real operational projection and scoped API',()=>{const routes=fs.readFileSync(path.join(workspace,'src/app/app.routes.ts'),'utf8');assert.match(routes,/tripPortal: 'admin'/);assert.match(routes,/useClass: ApiAdminTripService/);const source=fs.readFileSync(path.join(workspace,'src/app/core/api/api-admin-trip.service.ts'),'utf8');assert.match(source,/admin\/trips/);});

test('driver trip and carrier link routes select verified assignment APIs',()=>{const records=collectInventory().records;for(const route of ['/driver/trips','/driver/trips/:id','/driver/trip-history','/driver/pod','/driver/carrier-links']){const row=records.find(r=>r.route===route);assert.ok(row,route);assert.equal(row.status,'api_connected');}const routes=fs.readFileSync(path.join(workspace,'src/app/app.routes.ts'),'utf8');assert.match(routes,/useClass:ApiDriverTripService/);});

test('admin documents select the real scoped hub while legacy company/driver remain separate',()=>{const records=collectInventory().records;const admin=records.find(r=>r.route==='/admin/documents');assert.ok(admin);assert.equal(admin.status,'api_connected');assert.match(admin.component,/admin\/documents\/admin-documents/);assert.equal(records.find(r=>r.route==='/company/documents').status,'prototype');assert.equal(records.find(r=>r.route==='/driver/documents').status,'prototype');});
