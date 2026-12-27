import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const workspace = fileURLToPath(new URL('../', import.meta.url));
import { collectInventory } from './screen-source-audit.mjs';

test('backend routes and navigation exclude financial prototypes while retaining participant histories', () => {
  const { records, navigation } = collectInventory();
  for (const role of ['admin', 'company', 'driver', 'shipper', 'transporter', 'truck-owner']) {
    const participant = ['shipper', 'transporter', 'truck-owner'].includes(role);
    for (const path of ['financials', 'invoices', 'payments', 'payments/freight', 'payments/tokens']) {
      const route = '/' + role + '/' + path;
      const enabled = participant && path.startsWith('payments');
      assert.equal(navigation.some(item => item.route === route), enabled, route);
      const screen = records.find(item => item.route === route);
      if (enabled) assert.equal(screen?.status, 'api_connected', route);
      else assert.equal(screen, undefined, route);
    }
  }
});
test('backend GPS navigation and routes only expose booking tracking', () => {
  const { records, navigation } = collectInventory();
  const prototypes = /\/(devices|geofences)(\/|$)/;
  for (const item of [...records, ...navigation]) assert.doesNotMatch(item.route, prototypes);
  for (const role of ['admin', 'shipper', 'transporter', 'truck-owner']) {
    const route = '/' + role + '/tracking';
    assert.match(records.find(item => item.route === route).component, /booking-tracking\.component/);
    assert.ok(navigation.some(item => item.route === route));
  }
});
test('backend onboarding aliases exclude the demo forms and retain real profile screens', () => {
  const { records, inactiveImplementations } = collectInventory();
  for (const path of ['workspace-selection', 'business-registration', 'profile-setup']) {
    assert.ok(!records.some(item => item.route === '/auth/' + path));
    assert.ok(inactiveImplementations.some(file => file.includes('/auth/' + path + '/')));
  }
  for (const role of ['shipper', 'transporter', 'truck-owner', 'driver']) {
    const profile = records.find(item => item.route === '/' + role + '/profile');
    assert.equal(profile?.status, 'api_connected', role);
  }
});
test('admin company and settings prototypes stay out of backend screens and navigation', () => {
  const { records, navigation, inactiveImplementations } = collectInventory();
  for (const route of ['/admin/companies', '/admin/settings']) {
    assert.ok(!records.some(item => item.route === route));
    assert.ok(!navigation.some(item => item.route === route));
  }
  assert.ok(inactiveImplementations.some(file => file.includes('/admin/company-management/')));
  assert.equal(records.find(item => item.route === '/admin/access')?.status, 'api_connected');
});
test('backend has no Company workspace navigation or registered screens', () => {
  const { records, navigation } = collectInventory();
  for (const item of [...records, ...navigation]) assert.doesNotMatch(item.route, /^\/company(?:\/|$)/);
  for (const portal of ['admin', 'shipper', 'truck-owner']) {
    assert.equal(records.find(item => item.route === '/' + portal + '/bookings')?.status, 'api_connected');
  }
});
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
test('all five backend portal route families, public pages and auth pages are included', () => {
  const audit = collectInventory();
  assert.deepEqual(Object.keys(audit.counts).sort(), ['admin', 'auth', 'driver', 'public', 'shipper', 'transporter', 'truck-owner'].sort());
  assert.equal(audit.records.filter((row) => row.kind === 'wildcard').length, 5);
});
test('sidebar links without a concrete route are explicitly marked planned', () => {
  const audit = collectInventory();
  assert.ok(audit.navigation.length > 50);
  for (const item of audit.navigation) assert.ok(item.hasConcreteRoute || item.planned, 'Unlabelled missing sidebar route: ' + item.route);
});
test('lazy private layouts do not double-count portal screens or hide guarded children', () => {
  const audit = collectInventory();
  assert.equal(audit.counts.shipper.total, 25);
  assert.equal(audit.records.filter(r => r.kind === 'wildcard').length, 5);
  for (const role of ['shipper', 'transporter', 'truck-owner']) {
    for (const child of ['payments/tokens', 'payments/freight', 'safety-reports']) {
      const route = '/' + role + '/' + child;
      assert.equal(audit.records.find(r => r.route === route)?.status, 'api_connected', route);
    }
  }
  assert.ok(!audit.records.some((r) => r.kind === 'screen' && r.component.includes('admin-shell')));
  for (const role of ['admin','shipper','transporter','truck-owner','driver'])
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
  assert.ok(!records.some(item => item.role === 'company'));
});

test('admin trips select the real operational projection and scoped API',()=>{const routes=fs.readFileSync(path.join(workspace,'src/app/app.routes.ts'),'utf8');assert.match(routes,/tripPortal: 'admin'/);assert.match(routes,/useClass: ApiAdminTripService/);const source=fs.readFileSync(path.join(workspace,'src/app/core/api/api-admin-trip.service.ts'),'utf8');assert.match(source,/admin\/trips/);});

test('driver trip and carrier link routes select verified assignment APIs',()=>{const records=collectInventory().records;for(const route of ['/driver/trips','/driver/trips/:id','/driver/trip-history','/driver/pod','/driver/carrier-links']){const row=records.find(r=>r.route===route);assert.ok(row,route);assert.equal(row.status,'api_connected');}const routes=fs.readFileSync(path.join(workspace,'src/app/app.routes.ts'),'utf8');assert.match(routes,/useClass:ApiDriverTripService/);});

test('admin and driver documents use API screens without exposing company documents', () => {
  const { records } = collectInventory();
  const documents = role => records.find(r => r.route === '/' + role + '/documents');
  assert.equal(documents('admin').status, 'api_connected');
  assert.match(documents('admin').component, /admin\/documents\/admin-documents/);
  assert.equal(documents('driver').status, 'api_connected');
  assert.equal(documents('company'), undefined);
});
