import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { API_CONFIG } from './core/api/api-config';
import { PORTAL_CONFIGS } from './core/data/nav-config';
import { ComingSoonComponent } from './shared/components/coming-soon/coming-soon.component';
import { RouterTestingHarness } from '@angular/router/testing';
import { PlatformFeesComponent } from './features/platform-fees/platform-fees.component';
import { FreightLedgerComponent } from './features/payments/freight-ledger.component';
import { TokenHistoryComponent } from './features/payments/token-history.component';

// Include --configuration=backend to exercise the deployed route selection.
describe(API_CONFIG.useBackend ? 'Backend financial routes' : 'Demo financial routes', () => {
  for (const [role, portal] of Object.entries(PORTAL_CONFIGS)) {
    if (API_CONFIG.useBackend && role === 'company') continue; // Covered by company-routes.spec.ts
    const children = routes.find(route => route.path === role)!.children!;
    const menu = portal.nav.flatMap(section => section.items.map(item => item.path));
    if (!API_CONFIG.useBackend) {
      it(role + ' retains the demo ledger', () => {
        expect(menu).toContain('financials');
        expect(children.some(route => route.path === 'financials')).toBeTrue();
        expect(menu).not.toContain('payments/freight');
        expect(menu).not.toContain('payments/tokens');
      });
      continue;
    }
    it(role + ' keeps sample financial screens out of navigation and direct URLs', async () => {
      // Exercise child matching independently of the authenticated shell.
      TestBed.configureTestingModule({ providers: [provideRouter([{ path: role, children }])] });
      const harness = await RouterTestingHarness.create();
      const blocked = ['financials', 'invoices'];
      if (!['shipper', 'transporter', 'truck-owner'].includes(role)) blocked.push('payments');
      for (const path of blocked) {
        expect(menu).not.toContain(path);
        await harness.navigateByUrl('/' + role + '/' + path, ComingSoonComponent);
      }
    });
    if (['shipper', 'transporter', 'truck-owner'].includes(role)) {
      it(role + ' retains fees, freight and tokens', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const router = TestBed.inject(Router);
        for (const [path, component] of Object.entries({
          payments: PlatformFeesComponent,
          'payments/freight': FreightLedgerComponent,
          'payments/tokens': TokenHistoryComponent,
        })) {
          expect(menu).toContain(path);
          const url = portal.basePath + '/' + path;
          expect(router.serializeUrl(router.createUrlTree([url]))).toBe(url);
          const loader = children.find(route => route.path === path)!.loadComponent!;
          const screen = await loader();
          expect(screen === component).withContext(url).toBeTrue();
        }
      });
    }
  }
});
