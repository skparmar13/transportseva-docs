import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { ShellComponent } from './shell.component';
import { SessionService } from '../../../core/services/session.service';
import { API_CONFIG } from '../../../core/api/api-config';

describe('ShellComponent shared controls', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('updates staff home, visible links and search when Support access changes to Finance', () => {
    const session = TestBed.inject(SessionService);
    session.setRole('admin');
    const access = { enforced: true, ready: true, role_code: 'SUPPORT_AGENT', role_name: 'Support Agent',
      routes: ['access', 'notifications', 'audit', 'support', 'contact-inquiries'],
      permissions: ['admin.audit.view', 'support.tickets.view', 'contact.inquiries.view'], blocked_reason: null };
    session.setBackendUser({ role: 'admin', staff_access: access });
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const home = () => root.querySelector('.side-logo')?.getAttribute('href');
    const links = () => Array.from(root.querySelectorAll('.side-link'), link => link.getAttribute('href')).sort();
    expect(home()).toBe('/admin/support');
    expect(links()).toEqual(access.routes.map(path => '/admin/' + path).sort());
    const search = root.querySelector<HTMLInputElement>('.topbar-search input')!;
    search.value = 'support';
    search.dispatchEvent(new Event('input'));
    search.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(root.querySelector('.topbar-search-results button')).toBeTruthy();
    session.setBackendUser({ role: 'admin', staff_access: { ...access, role_code: 'FINANCE_MANAGER',
      role_name: 'Finance Manager', routes: ['access', 'notifications', 'audit'], permissions: ['admin.audit.view'] } });
    fixture.detectChanges();
    expect(home()).toBe('/admin/audit');
    expect(links()).toEqual(['/admin/access', '/admin/audit', '/admin/notifications']);
    expect(root.querySelector('.topbar-search-results button')).toBeNull();
    session.setBackendUser({ role: 'admin', staff_access: { ...access, role_code: 'FINANCE_MANAGER',
      role_name: 'Finance Manager', routes: ['access', 'notifications', 'audit', 'token-reviews', 'reconciliation'],
      permissions: ['admin.audit.view', 'marketplace.finance.view'] } });
    fixture.detectChanges();
    expect(links().includes('/admin/token-reviews')).toBe(API_CONFIG.useBackend);
    expect(links().includes('/admin/reconciliation')).toBe(API_CONFIG.useBackend);
  });

  it('finds current-portal navigation from global search and opens it', async () => {
    const fixture = TestBed.createComponent(ShellComponent);
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('.topbar-search input') as HTMLInputElement;
    input.value = 'bookings';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('focus'));
    fixture.detectChanges();

    const result = fixture.nativeElement.querySelector('.topbar-search-results button') as HTMLButtonElement;
    expect(result).toBeTruthy();
    result.click();
    expect(navigate).toHaveBeenCalledWith(['/admin', 'bookings']);
  });

  it('toggles the desktop sidebar between expanded and collapsed states', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.sidebar-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.sidebar').classList.contains('collapsed')).toBeTrue();
    expect((fixture.nativeElement.querySelector('.sidebar-toggle') as HTMLButtonElement).getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the mobile drawer and closes it when a navigation item is chosen', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.sidebar-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sidebar').classList.contains('open')).toBeTrue();

    (fixture.nativeElement.querySelector('.side-link') as HTMLAnchorElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sidebar').classList.contains('open')).toBeFalse();
  });

  it('logs out to the login route and resets the mock portal role', () => {
    const fixture = TestBed.createComponent(ShellComponent);
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    const session = TestBed.inject(SessionService);
    session.setRole('driver');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.logout-button') as HTMLButtonElement).click();

    expect(session.role()).toBe('admin');
    expect(navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});
