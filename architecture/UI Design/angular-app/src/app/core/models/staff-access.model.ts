export interface StaffAccess {
  enforced: boolean;
  ready: boolean;
  role_code: string | null;
  role_name: string | null;
  permissions: string[];
  routes: string[];
  blocked_reason: string | null;
}

export interface StaffAccessReadiness {
  access: StaffAccess;
  approved_roles: { code: string; name: string }[];
  editing_enabled: boolean;
  activation_note: string;
}

// Display/navigation only: the API independently authorizes every request.
export function staffRouteAllowed(access: StaffAccess | null | undefined, path: string): boolean {
  if(path==='extra-receipt-reviews')return !!access?.ready&&access.role_code==='SUPER_ADMIN'&&access.routes.includes(path)&&['marketplace.extra_receipts.resolve','marketplace.disputes.resolve','marketplace.bookings.view'].every(p=>access.permissions.includes(p));
  if(path==='compensation')return !!access?.ready&&access.role_code==='SUPER_ADMIN'&&access.routes.includes(path)&&['marketplace.compensation.resolve','marketplace.cargo.resolve','marketplace.disputes.resolve','marketplace.bookings.view'].every(p=>access.permissions.includes(p));
  if(path==='fee-billing')return !!access?.ready&&access.role_code==='SUPER_ADMIN'&&access.routes.includes(path)&&access.permissions.includes('marketplace.fees.reconcile');
  if(path==='receipt-reviews')return !!access?.ready&&access.role_code==='SUPER_ADMIN'&&access.routes.includes(path)&&['marketplace.receipts.resolve','marketplace.disputes.resolve','marketplace.bookings.view'].every(p=>access.permissions.includes(p));
  if (path === 'bank-reviews') return !!access?.ready && access.role_code === 'SUPER_ADMIN'
    && access.routes.includes(path) && access.permissions.includes('recipient.bank.review');
  if (!access?.enforced) return true;
  if (path === 'access' || path === 'notifications') return true;
  if (!access.ready || !access.routes.includes(path)) return false;
  const capability: Record<string, string> = {
    'bank-reviews': 'recipient.bank.review',
    reviews: 'marketplace.reviews.view', kyc: 'marketplace.kyc.view', audit: 'admin.audit.view',
    roles: 'role.view', bookings: 'marketplace.bookings.view', 'contact-inquiries': 'contact.inquiries.view',
    support: 'support.tickets.view', newsletter: 'newsletter.subscribers.view', dashboard: 'admin.dashboard.view', reports: 'admin.reports.view',
  };
  return !!capability[path] && access.permissions.includes(capability[path])
    && (path !== 'reports' || access.permissions.includes('marketplace.bookings.view'));
}
