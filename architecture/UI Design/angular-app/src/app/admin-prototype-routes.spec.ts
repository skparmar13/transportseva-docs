import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from './app.routes';
import { ApiAuthService } from './core/api/api-auth.service';
import { API_CONFIG } from './core/api/api-config';
import { PORTAL_CONFIGS } from './core/data/nav-config';
import { staffRouteAllowed } from './core/models/staff-access.model';
import { ComingSoonComponent } from './shared/components/coming-soon/coming-soon.component';

describe('Admin prototype access', () => {
  const admin = routes.find(route => route.path === 'admin')!;
  const menu = PORTAL_CONFIGS.admin.nav.flatMap(section => section.items.map(item => item.path));
  const paths = ['companies', 'settings'];
  const access = {
    enforced: true, ready: true, role_code: 'SUPER_ADMIN', role_name: 'Super Admin',
    routes: paths, permissions: ['platform.settings.manage', 'platform.accounts.suspend'], blocked_reason: null,
  };

  it('rejects unsupported staff destinations even with stale grants', () => {
    for (const path of paths) {
      for (const grants of [undefined, access, { ...access, enforced: false }]) {
        expect(staffRouteAllowed(grants, path)).toBeFalse();
      }
    }
  });

  if (!API_CONFIG.useBackend) {
    it('keeps the company demo and planned settings in the demo portal', () => {
      for (const path of paths) expect(menu).toContain(path);
      expect(admin.children!.find(route => route.path === 'companies')?.loadComponent).toBeDefined();
      expect(admin.children!.find(route => route.path === 'settings')?.component).toBe(ComingSoonComponent);
    });
    return;
  }

  const key = 'transportseva.access_token';
  let previous: string | null;
  let me: jasmine.Spy;
  let harness: RouterTestingHarness;
  let router: Router;
  beforeEach(async () => {
    previous = localStorage.getItem(key);
    localStorage.setItem(key, 'qa-staff');
    me = jasmine.createSpy('me');
    // Keep both real portal guards and the redirects, without rendering staff data.
    TestBed.configureTestingModule({ providers: [
      { provide: ApiAuthService, useValue: { me } },
      provideRouter([
        { path: 'admin', canActivate: admin.canActivate, canActivateChild: admin.canActivateChild,
          children: [
            ...admin.children!.filter(route => paths.includes(route.path!)),
            { path: 'access', component: ComingSoonComponent },
          ] },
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
  for (const path of paths) {
    it('hides ' + path + ' and sends staff bookmarks to verified access', async () => {
      expect(menu).not.toContain(path);
      for (const staff_access of [undefined, access, { ...access, enforced: false, role_code: 'SUPPORT_AGENT' }]) {
        me.and.returnValue(of({ role: 'admin', staff_access }));
        await harness.navigateByUrl('/admin/' + path + '?role=admin');
        expect(router.url.split('?')[0]).toBe('/admin/access');
      }
    });
    it('keeps anonymous and customer visits to ' + path + ' outside admin', async () => {
      me.and.returnValue(of({ role: 'customer' }));
      await harness.navigateByUrl('/admin/' + path);
      expect(router.url).toBe('/shipper/dashboard');
      localStorage.removeItem(key);
      await harness.navigateByUrl('/admin/' + path);
      expect(router.url).toBe('/auth/login');
      expect(me).toHaveBeenCalledTimes(1);
    });
  }
});
