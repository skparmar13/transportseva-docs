import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { firstValueFrom, isObservable, of, throwError } from 'rxjs';
import { API_CONFIG } from '../api/api-config';
import { ApiAuthService, BackendLoginUser } from '../api/api-auth.service';
import { SessionService } from '../services/session.service';
import { setPortalRole } from './portal-role.guard';

describe('Server-verified portal access', () => {
  const config = API_CONFIG as unknown as { useBackend: boolean };
  const originalBackend = config.useBackend;
  const customer: BackendLoginUser = { uuid: 'customer', email: 'customer@example.test', full_name: 'Customer', role: 'customer' };
  let api: jasmine.SpyObj<ApiAuthService>;
  beforeEach(() => {
    config.useBackend = true;
    localStorage.setItem('transportseva.access_token', 'test-token');
    api = jasmine.createSpyObj<ApiAuthService>('ApiAuthService', ['me']);
    api.me.and.returnValue(of(customer));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiAuthService, useValue: api }] });
  });
  afterEach(() => { config.useBackend = originalBackend; localStorage.removeItem('transportseva.access_token'); localStorage.removeItem('transportseva.api_user'); });
  async function check(url = '/admin/audit') {
    const result = TestBed.runInInjectionContext(() => setPortalRole('admin')({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
    return isObservable(result) ? firstValueFrom(result) : await result;
  }
  it('redirects anonymous access before requesting admin data', async () => {
    localStorage.removeItem('transportseva.access_token');
    expect((await check() as UrlTree).toString()).toBe('/auth/login');
    expect(api.me).not.toHaveBeenCalled();
  });
  it('ignores a forged administrator in local storage', async () => {
    localStorage.setItem('transportseva.api_user', JSON.stringify({ role: 'admin' }));
    expect((await check() as UrlTree).toString()).toBe('/shipper/dashboard');
    expect(TestBed.inject(SessionService).role()).toBe('shipper');
  });
  it('does not treat a privileged role name on a customer as an administrator', async () => {
    api.me.and.returnValue(of({ ...customer, roles: ['Super Admin'] }));
    expect((await check() as UrlTree).toString()).toBe('/shipper/dashboard');
  });
  it('rejects a Company identity without a supported portal contract', async () => {
    api.me.and.returnValue(of({ ...customer, role: 'company' }));
    expect((await check() as UrlTree).toString()).toBe('/auth/login');
  });
  it('allows an administrator verified by the server', async () => {
    api.me.and.returnValue(of({ ...customer, role: 'admin' }));
    expect(await check()).toBeTrue();
  });
  it('routes an incomplete profile to profile setup', async () => {
    api.me.and.returnValue(of({ ...customer, profile_completion_required: true }));
    expect((await check() as UrlTree).toString()).toBe('/shipper/profile');
  });
  it('gates an email-unverified user even when identity is complete', async () => {
    api.me.and.returnValue(of({ ...customer, profile_completion_required: false, email_verification_required: true }));
    expect((await check() as UrlTree).toString()).toBe('/shipper/profile');
  });
  it('allows only the owning profile route while onboarding is required', async () => {
    api.me.and.returnValue(of({ ...customer, portal_access_ready: false }));
    const run = (url: string) => TestBed.runInInjectionContext(() => setPortalRole('shipper')({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
    expect(await firstValueFrom(run('/shipper/profile') as any)).toBeTrue();
    expect((await firstValueFrom(run('/shipper/profile/other') as any) as UrlTree).toString()).toBe('/shipper/profile');
  });
  it('keeps credentials and offers a check retry on a transient API failure', async () => {
    api.me.and.returnValue(throwError(() => new Error('Temporary connection failure')));
    const result = await check() as UrlTree;
    expect(result.queryParams['reason']).toBe('access-check-failed');
    expect(result.queryParams['returnUrl']).toBe('/admin/audit');
    expect(localStorage.getItem('transportseva.access_token')).toBe('test-token');
  });
  it('retains the explicitly disconnected prototype behavior', async () => {
    config.useBackend = false;
    expect(await check()).toBeTrue();
    expect(api.me).not.toHaveBeenCalled();
  });
  it('does not call a confirmed authentication failure a transient check failure', async () => {
    api.me.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    expect((await check() as UrlTree).queryParams['reason']).toBe('session-expired');
  });
  for (const role_code of ['FINANCE_MANAGER', 'SUPPORT_AGENT']) {
    it(role_code + ' uses the same release permissions for navigation and direct visits', async () => {
      const support = role_code === 'SUPPORT_AGENT';
      const routes = ['access', 'notifications', 'audit', ...(support ? ['support', 'contact-inquiries'] : [])];
      const permissions = ['admin.audit.view', ...(support ? ['support.tickets.view', 'support.tickets.reply',
        'support.tickets.manage', 'contact.inquiries.view', 'contact.inquiries.update'] : [])];
      const staff_access = { enforced: true, ready: true, role_code, role_name: role_code,
        routes, permissions, blocked_reason: null };
      api.me.and.returnValue(of({ ...customer, role: 'admin', staff_access }));
      const session = TestBed.inject(SessionService);
      for (const path of routes) expect(await check('/admin/' + path)).withContext(path).toBeTrue();
      const visible = () => session.portal().nav.flatMap(section => section.items.map(item => item.path)).sort();
      expect(visible()).toEqual([...routes].sort());
      expect(session.homePath()).toBe(support ? 'support' : 'audit');
      for (const path of ['dashboard', 'bookings', 'trips', 'roles', 'customers', 'documents', 'reports',
        'fee-billing', 'receipt-reviews', 'bank-reviews', 'safety-reports', 'compensation',
        ...(!support ? ['support', 'contact-inquiries'] : [])]) {
        expect((await check('/admin/' + path + '?role=SUPER_ADMIN') as UrlTree).toString())
          .withContext(path).toBe('/admin/access');
      }
      const oldHome = session.homePath();
      api.me.and.returnValue(of({ ...customer, role: 'admin', staff_access: { ...staff_access, permissions: [] } }));
      expect((await check('/admin/' + oldHome) as UrlTree).toString()).toBe('/admin/access');
      expect(visible()).toEqual(['access', 'notifications']);
      expect(session.homePath()).toBe('access');
    });
  }
  it('also checks restricted staff screens when general enforcement is off', async () => {
    api.me.and.returnValue(of({ ...customer, role: 'admin', staff_access: {
      enforced: false, ready: true, role_code: 'FINANCE_MANAGER', role_name: 'Finance Manager',
      permissions: ['admin.audit.view'], routes: ['access', 'notifications', 'audit'], blocked_reason: null,
    } }));
    for (const path of ['fee-billing', 'receipt-reviews', 'trips', 'documents']) {
      expect((await check('/admin/' + path) as UrlTree).toString()).toBe('/admin/access');
    }
  });
  it('allows a server-authorized KYC route but redirects role administration', async () => {
    api.me.and.returnValue(of({ ...customer, role: 'admin', staff_access: {
      enforced: true, ready: true, role_code: 'KYC_OFFICER', role_name: 'KYC Officer',
      permissions: ['marketplace.kyc.view'], routes: ['access', 'notifications', 'kyc'], blocked_reason: null,
    } }));
    expect(await check('/admin/kyc')).toBeTrue();
    expect((await check('/admin/roles') as UrlTree).toString()).toBe('/admin/access');
  });
  it('keeps an unmapped administrator on the honest access page', async () => {
    api.me.and.returnValue(of({ ...customer, role: 'admin', staff_access: {
      enforced: true, ready: false, role_code: null, role_name: null, permissions: [],
      routes: ['access', 'notifications'], blocked_reason: 'unmapped',
    } }));
    expect((await check('/admin/dashboard') as UrlTree).toString()).toBe('/admin/access');
    expect(await check('/admin/access')).toBeTrue();
  });
});
