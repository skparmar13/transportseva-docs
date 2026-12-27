import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { routes } from './app.routes';
import { API_CONFIG } from './core/api/api-config';
import { ApiAuthService } from './core/api/api-auth.service';
import { PORTAL_CONFIGS } from './core/data/nav-config';
import { ComingSoonComponent } from './shared/components/coming-soon/coming-soon.component';

describe('Company workspace isolation', () => {
  const company = routes.find(route => route.path === 'company')!;
  const paths = ['dashboard', 'staff', 'bookings', 'fleet', 'fleet/drivers', 'fleet/drivers/:id',
    'fleet/:id', 'trips', 'trips/:id', 'reports', 'documents', 'notifications', 'support', 'profile',
    'financials', 'payments'];
  if (!API_CONFIG.useBackend) {
    it('retains the demo shell, navigation and all demo screens', () => {
      expect(company.loadComponent).toBeDefined();
      expect(PORTAL_CONFIGS.company.nav.length).toBeGreaterThan(0);
      for (const path of paths) expect(company.children!.find(r => r.path === path)?.loadComponent).toBeDefined();
    });
    return;
  }
  const token = 'transportseva.access_token';
  let previous: string | null;
  let harness: RouterTestingHarness;
  let router: Router;
  let me: jasmine.Spy;
  beforeEach(async () => {
    previous = localStorage.getItem(token);
    localStorage.setItem(token, 'isolated-qa');
    me = jasmine.createSpy('me');
    TestBed.configureTestingModule({ providers: [
      { provide: ApiAuthService, useValue: { me } },
      provideRouter([company, { path: '**', component: ComingSoonComponent }]),
    ] });
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    if (previous === null) localStorage.removeItem(token);
    else localStorage.setItem(token, previous);
  });
  it('registers no Company shell, menu or data screens and handles all bookmarks', async () => {
    expect(company.loadComponent).toBeUndefined();
    expect(PORTAL_CONFIGS.company.nav).toEqual([]);
    expect(company.children!.map(child => child.path)).toEqual(['**']);
    me.and.returnValue(of({ role: 'customer' }));
    for (const path of ['', ...paths, 'other/path']) {
      await harness.navigateByUrl('/company/' + path.replace(':id', 'qa') + '?role=company#staff');
      expect(router.url).withContext(path).toBe('/shipper/dashboard');
    }
  });
  it('uses the verified destination and rejects unsupported identities', async () => {
    for (const [role, target] of Object.entries({ admin: '/admin/dashboard', transporter: '/transporter/dashboard',
      'truck-owner': '/truck-owner/dashboard', driver: '/driver/dashboard', company: '/auth/login' })) {
      me.and.returnValue(of({ role }));
      await harness.navigateByUrl('/company/staff');
      expect(router.url).toBe(target);
    }
    me.and.returnValue(of({ role: 'driver', portal_access_ready: false }));
    await harness.navigateByUrl('/company');
    expect(router.url).toBe('/driver/profile');
  });
  it('retries through verified workspace selection and requires a token', async () => {
    me.and.returnValue(throwError(() => new Error('offline')));
    await harness.navigateByUrl('/company/fleet/private-id');
    expect(router.parseUrl(router.url).queryParams['returnUrl']).toBe('/auth/workspace-selection');
    localStorage.removeItem(token);
    await harness.navigateByUrl('/company/bookings');
    expect(router.url).toBe('/auth/login');
    expect(me).toHaveBeenCalledTimes(1);
  });
});
