import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { API_CONFIG } from './core/api/api-config';
import { PORTAL_CONFIGS } from './core/data/nav-config';
import { BookingTrackingComponent } from './features/gps/live-tracking/booking-tracking.component';
import { LiveTrackingComponent } from './features/gps/live-tracking/live-tracking.component';
import { ComingSoonComponent } from './shared/components/coming-soon/coming-soon.component';

describe(API_CONFIG.useBackend ? 'Backend GPS routes' : 'Demo GPS routes', () => {
  for (const [role, portal] of Object.entries(PORTAL_CONFIGS)) {
    if (API_CONFIG.useBackend && role === 'company') continue; // Covered by company-routes.spec.ts
    const children = routes.find(route => route.path === role)!.children!;
    const menu = portal.nav.flatMap(section => section.items.map(item => item.path));
    const devices = ['admin', 'transporter', 'truck-owner'].includes(role);
    const tracking = devices || role === 'shipper';

    it(role + ' limits GPS tools to the intended mode and portal', async () => {
      expect(menu.includes('devices')).toBe(!API_CONFIG.useBackend && devices);
      expect(menu.includes('geofences')).toBe(!API_CONFIG.useBackend && tracking);
      expect(menu.includes('tracking')).toBe(tracking);
      const tracker = children.find(route => route.path === 'tracking');
      if (tracking) {
        const component = await tracker!.loadComponent!();
        expect(component === (API_CONFIG.useBackend ? BookingTrackingComponent : LiveTrackingComponent)).toBeTrue();
      } else {
        expect(tracker).toBeUndefined();
      }
      if (!API_CONFIG.useBackend) {
        for (const path of ['devices', 'devices/:id', 'geofences']) {
          expect(children.some(route => route.path === path)).toBe(path === 'geofences' ? tracking : devices);
        }
        return;
      }
      TestBed.configureTestingModule({ providers: [provideRouter([{ path: role, children }])] });
      const harness = await RouterTestingHarness.create();
      for (const path of ['devices', 'devices/qa-device', 'geofences']) {
        await harness.navigateByUrl(portal.basePath + '/' + path, ComingSoonComponent);
      }
    });
  }
});
