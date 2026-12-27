import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { routes } from './app.routes';
import { API_CONFIG } from './core/api/api-config';
import { ApiAuthService } from './core/api/api-auth.service';
import { ComingSoonComponent } from './shared/components/coming-soon/coming-soon.component';

describe('Legacy onboarding entry points', () => {
  const paths = ['workspace-selection', 'business-registration', 'profile-setup'];
  const children = routes.find(route => route.path === 'auth')!.children!
    .filter(route => paths.includes(route.path!));
  if (!API_CONFIG.useBackend) {
    it('keeps all three demo flows', () => {
      expect(children.length).toBe(3);
      for (const child of children) expect(child.loadComponent).toBeDefined();
    });
    return;
  }
  const key = 'transportseva.access_token';
  let previous: string | null;
  let harness: RouterTestingHarness;
  let router: Router;
  let me: jasmine.Spy;
  beforeEach(async () => {
    previous = localStorage.getItem(key);
    localStorage.setItem(key, 'isolated-test');
    me = jasmine.createSpy('me');
    TestBed.configureTestingModule({ providers: [
      { provide: ApiAuthService, useValue: { me } },
      provideRouter([
        { path: 'auth', children },
        { path: '**', component: ComingSoonComponent },
      ]),
    ] });
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    if (previous === null) localStorage.removeItem(key);
    else localStorage.setItem(key, previous);
  });
  it('requires a session for every alias', async () => {
    localStorage.removeItem(key);
    for (const path of paths) {
      await harness.navigateByUrl('/auth/' + path);
      expect(router.url).toBe('/auth/login');
    }
    expect(me).not.toHaveBeenCalled();
  });
  it('uses verified roles and drops supplied destinations', async () => {
    for (const role of ['customer', 'transporter', 'truck-owner', 'driver', 'admin', 'unknown']) {
      me.and.returnValue(of({ role }));
      for (const path of paths) {
        await harness.navigateByUrl('/auth/' + path + '?role=admin&returnUrl=/admin/users');
        const portal = role === 'customer' ? 'shipper' : role;
        const expected = role === 'unknown' ? '/auth/login' : role === 'admin' ? '/admin/dashboard'
          : '/' + portal + (path === 'workspace-selection' ? '/dashboard' : '/profile');
        expect(router.url).withContext(role + ' ' + path).toBe(expected);
      }
    }
  });
  it('keeps incomplete workspaces on their own profile', async () => {
    for (const state of [{ portal_access_ready: false }, { profile_completion_required: true }, { email_verification_required: true }]) {
      me.and.returnValue(of({ role: 'customer', ...state }));
      await harness.navigateByUrl('/auth/workspace-selection');
      expect(router.url).toBe('/shipper/profile');
    }
  });
  it('distinguishes expired sessions from retryable failures', async () => {
    for (const status of [401, 500]) {
      me.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      await harness.navigateByUrl('/auth/profile-setup?returnUrl=/admin/users');
      const params = router.parseUrl(router.url).queryParams;
      expect(router.url.split('?')[0]).toBe('/auth/login');
      expect(params['reason']).toBe(status === 401 ? 'session-expired' : 'access-check-failed');
      expect(params['returnUrl']).toBe(status === 401 ? undefined : '/auth/profile-setup');
    }
  });
});
