import { TestBed } from '@angular/core/testing';
import { SessionService } from '../services/session.service';
import { StaffAccess, staffRouteAllowed } from './staff-access.model';

describe('Staff capability navigation', () => {
  it('requires the customer route and explicit Super Admin grant even with enforcement off', () => {
    const allowed = {...access, enforced: false, role_code: 'SUPER_ADMIN', routes: ['customers'], permissions: ['admin.customers.view']};
    expect(staffRouteAllowed(allowed, 'customers')).toBeTrue();
    for (const change of [{ready: false}, {role_code: 'SUPPORT_AGENT'}, {permissions: []}, {routes: []}]) {
      expect(staffRouteAllowed({...allowed, ...change}, 'customers')).toBeFalse();
    }
    expect(staffRouteAllowed(undefined, 'customers')).toBeFalse();
  });
  it('requires both active grants for safety reports even when general enforcement is off', () => {
    const allowed = { ...access, enforced: false, role_code: 'SUPER_ADMIN', routes: ['safety-reports'],
      permissions: ['support.tickets.manage', 'marketplace.disputes.resolve'] };
    expect(staffRouteAllowed(allowed, 'safety-reports')).toBeTrue();
    expect(staffRouteAllowed({ ...allowed, permissions: ['support.tickets.manage'] }, 'safety-reports')).toBeFalse();
    expect(staffRouteAllowed({ ...allowed, role_code: 'OPERATIONS_MANAGER' }, 'safety-reports')).toBeFalse();
    expect(staffRouteAllowed(undefined, 'safety-reports')).toBeFalse();
  });
  const access: StaffAccess = { enforced: true, ready: true, role_code: 'OPERATIONS_MANAGER', role_name: 'Operations Manager',
    permissions: ['marketplace.reviews.view', 'admin.audit.view'], routes: ['access', 'notifications', 'reviews', 'audit'], blocked_reason: null };
  afterEach(() => localStorage.clear());
  it('permits real documents only for current KYC view or Super Admin POD scope',()=>{const a={...access,enforced:false,ready:true,role_code:'KYC_OFFICER',routes:['documents'],permissions:['marketplace.kyc.view']};expect(staffRouteAllowed(a,'documents')).toBeTrue();expect(staffRouteAllowed({...a,role_code:'SUPPORT_AGENT'},'documents')).toBeFalse();expect(staffRouteAllowed({...a,permissions:[]},'documents')).toBeFalse();expect(staffRouteAllowed({...a,role_code:'SUPER_ADMIN',permissions:['marketplace.bookings.view','marketplace.pod.evidence']},'documents')).toBeTrue();expect(staffRouteAllowed(undefined,'documents')).toBeFalse();});
  it('requires mapped Super Admin booking authority for real trips even when enforcement is off',()=>{const a={...access,enforced:false,ready:true,role_code:'SUPER_ADMIN',routes:['trips'],permissions:['marketplace.bookings.view']};expect(staffRouteAllowed(a,'trips')).toBeTrue();expect(staffRouteAllowed({...a,role_code:'OPERATIONS_MANAGER'},'trips')).toBeFalse();expect(staffRouteAllowed({...a,permissions:[]},'trips')).toBeFalse();expect(staffRouteAllowed(undefined,'trips')).toBeFalse();});
  it('requires the dedicated extra-charge review grant plus independent book/dispute authority',()=>{
    const review={...access,enforced:false,role_code:'SUPER_ADMIN',routes:['extra-receipt-reviews'],permissions:['marketplace.extra_receipts.resolve','marketplace.disputes.resolve','marketplace.bookings.view']};
    expect(staffRouteAllowed(review,'extra-receipt-reviews')).toBeTrue();expect(staffRouteAllowed({...review,permissions:['marketplace.extra_receipts.resolve']},'extra-receipt-reviews')).toBeFalse();expect(staffRouteAllowed({...review,role_code:'FINANCE_MANAGER'},'extra-receipt-reviews')).toBeFalse();expect(staffRouteAllowed(undefined,'extra-receipt-reviews')).toBeFalse();
  });
  it('requires all independent compensation-review capabilities on the mapped Super Admin',()=>{
    const review={...access,enforced:false,role_code:'SUPER_ADMIN',routes:['compensation'],permissions:['marketplace.compensation.resolve','marketplace.cargo.resolve','marketplace.disputes.resolve','marketplace.bookings.view']};
    expect(staffRouteAllowed(review,'compensation')).toBeTrue();expect(staffRouteAllowed({...review,permissions:['marketplace.compensation.resolve']},'compensation')).toBeFalse();expect(staffRouteAllowed({...review,role_code:'FINANCE_MANAGER'},'compensation')).toBeFalse();expect(staffRouteAllowed(undefined,'compensation')).toBeFalse();
  });
  it('requires a dedicated fee grant on the mapped Super Admin, even when general enforcement is off',()=>{
    const fee={...access,enforced:false,role_code:'SUPER_ADMIN',routes:['fee-billing'],permissions:['marketplace.fees.reconcile']};
    expect(staffRouteAllowed(fee,'fee-billing')).toBeTrue();expect(staffRouteAllowed({...fee,permissions:[]},'fee-billing')).toBeFalse();expect(staffRouteAllowed({...fee,role_code:'FINANCE_MANAGER'},'fee-billing')).toBeFalse();expect(staffRouteAllowed(undefined,'fee-billing')).toBeFalse();
  });
  it('requires independent receipt-review grants even with general enforcement disabled',()=>{
    const review={...access,enforced:false,role_code:'SUPER_ADMIN',routes:['receipt-reviews'],permissions:['marketplace.receipts.resolve','marketplace.disputes.resolve','marketplace.bookings.view']};
    expect(staffRouteAllowed(review,'receipt-reviews')).toBeTrue();
    expect(staffRouteAllowed({...review,permissions:['marketplace.receipts.resolve']},'receipt-reviews')).toBeFalse();
    expect(staffRouteAllowed({...review,role_code:'FINANCE_MANAGER'},'receipt-reviews')).toBeFalse();
    expect(staffRouteAllowed(undefined,'receipt-reviews')).toBeFalse();
  });
  it('requires explicit Super Admin bank-review access even when general enforcement is off', () => {
    const bank = { ...access, enforced: false, role_code: 'SUPER_ADMIN', routes: ['bank-reviews'], permissions: ['recipient.bank.review'] };
    expect(staffRouteAllowed(bank, 'bank-reviews')).toBeTrue();
    expect(staffRouteAllowed({ ...bank, permissions: [] }, 'bank-reviews')).toBeFalse();
    expect(staffRouteAllowed({ ...bank, role_code: 'KYC_OFFICER' }, 'bank-reviews')).toBeFalse();
    expect(staffRouteAllowed(undefined, 'bank-reviews')).toBeFalse();
  });
  it('requires both the enabled route and its capability', () => {
    const reports = { ...access, routes: ['reports'], permissions: ['admin.reports.view', 'marketplace.bookings.view'] };
    expect(staffRouteAllowed(reports, 'reports')).toBeTrue();
    expect(staffRouteAllowed({ ...reports, permissions: ['admin.reports.view'] }, 'reports')).toBeFalse();
    const dashboard = { ...access, routes: ['dashboard'], permissions: ['admin.dashboard.view'] };
    expect(staffRouteAllowed(dashboard, 'dashboard')).toBeTrue();
    expect(staffRouteAllowed({ ...dashboard, permissions: ['admin.audit.view'] }, 'dashboard')).toBeFalse();
    const newsletter = { ...access, routes: ['newsletter'], permissions: ['newsletter.subscribers.view'] };
    expect(staffRouteAllowed(newsletter, 'newsletter')).toBeTrue();
    expect(staffRouteAllowed({ ...newsletter, permissions: ['contact.inquiries.view'] }, 'newsletter')).toBeFalse();
    const contact = { ...access, routes: ['contact-inquiries'], permissions: ['contact.inquiries.view'] };
    expect(staffRouteAllowed(contact, 'contact-inquiries')).toBeTrue();
    expect(staffRouteAllowed({ ...contact, permissions: ['support.cases.view'] }, 'contact-inquiries')).toBeFalse();
    expect(staffRouteAllowed({ ...contact, routes: ['support'], permissions: ['support.tickets.view'] }, 'support')).toBeTrue();
    expect(staffRouteAllowed({ ...contact, routes: ['support'], permissions: ['support.cases.view'] }, 'support')).toBeFalse();
    expect(staffRouteAllowed(access, 'reviews')).toBeTrue();
    expect(staffRouteAllowed({ ...access, permissions: [] }, 'reviews')).toBeFalse();
    expect(staffRouteAllowed({ ...access, routes: ['access'] }, 'reviews')).toBeFalse();
  });
  it('does not enable an unknown/deferred route merely because the server listed it', () => {
    expect(staffRouteAllowed({ ...access, routes: ['payments', 'settings', 'users'] }, 'payments')).toBeFalse();
    expect(staffRouteAllowed(access, 'dashboard')).toBeFalse();
  });
  it('keeps self-access and notification inspection available without broader staff access', () => {
    expect(staffRouteAllowed({ ...access, ready: false }, 'access')).toBeTrue();
    expect(staffRouteAllowed({ ...access, ready: false }, 'notifications')).toBeTrue();
    expect(staffRouteAllowed({ ...access, ready: false }, 'audit')).toBeFalse();
  });
  it('filters sidebar/search navigation and never labels operations as Super Admin', () => {
    const session = TestBed.inject(SessionService);
    session.setBackendUser({ full_name: 'QA Operations', role: 'admin', staff_access: access }); session.setRole('admin');
    const paths = session.portal().nav.flatMap((section) => section.items.map((item) => item.path));
    expect(paths).toContain('reviews'); expect(paths).toContain('access');
    expect(paths).not.toContain('roles'); expect(paths).not.toContain('financials'); expect(paths).not.toContain('dashboard');
    expect(session.portal().nav.every((section) => section.items.length > 0)).toBeTrue();
    expect(session.user().roleTag).toBe('Operations Manager');
    expect(session.portal().roleTag).not.toContain('Super Admin');
  });

 it('requires an active independent Super Admin reversal grant even when broad enforcement is disabled',()=>{const v={...access,enforced:false,ready:true,role_code:'SUPER_ADMIN',routes:['cargo-award-reversals'],permissions:['marketplace.cargo.reverse','marketplace.cargo.resolve','marketplace.disputes.resolve','marketplace.bookings.view','marketplace.pod.evidence']};expect(staffRouteAllowed(v,'cargo-award-reversals')).toBeTrue();expect(staffRouteAllowed({...v,permissions:v.permissions.filter(p=>p!=='marketplace.cargo.reverse')},'cargo-award-reversals')).toBeFalse();expect(staffRouteAllowed({...v,role_code:'FINANCE_MANAGER'},'cargo-award-reversals')).toBeFalse();expect(staffRouteAllowed(undefined,'cargo-award-reversals')).toBeFalse();});

});
