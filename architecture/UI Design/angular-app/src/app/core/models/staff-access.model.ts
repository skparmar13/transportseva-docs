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

export function staffHomePath(access: StaffAccess | null | undefined): string {
  if (staffRouteAllowed(access, 'dashboard')) return 'dashboard';
  if (access?.role_code === 'SUPPORT_AGENT' && staffRouteAllowed(access, 'support')) return 'support';
  if (access?.role_code === 'FINANCE_MANAGER' && staffRouteAllowed(access, 'audit')) return 'audit';
  return 'access';
}

// Display/navigation only: the API independently authorizes every request.
export function staffRouteAllowed(access: StaffAccess | null | undefined, path: string): boolean {
  if (path === 'token-reviews' || path === 'reconciliation') return !!access?.ready && access.role_code === 'FINANCE_MANAGER'
    && access.routes.includes(path) && access.permissions.includes('marketplace.finance.view');
  // These demo screens have no backend staff workflow, even for Super Admin.
  if (path === 'companies' || path === 'settings') return false;
  if (path === 'cms') return !!access?.ready && access.role_code === 'SUPER_ADMIN'
    && access.routes.includes(path) && access.permissions.includes('admin.cms.manage');
  if (path === 'careers') return !!access?.ready && access.role_code === 'SUPER_ADMIN'
    && access.routes.includes(path) && access.permissions.includes('admin.careers.manage');
  if (path === 'api') return !!access?.ready && access.role_code === 'SUPER_ADMIN'
    && access.routes.includes(path) && access.permissions.includes('admin.api.manage');
  if (path === 'routes') return !!access?.ready && access.role_code === 'SUPER_ADMIN'
    && access.routes.includes(path) && access.permissions.includes('admin.routes.manage');
  if (path === 'customers' || path === 'transporters' || path === 'drivers') return !!access?.ready && access.role_code === 'SUPER_ADMIN'
    && access.routes.includes(path) && access.permissions.includes(`admin.${path}.view`);
  if (path === 'safety-reports') return !!access?.ready && access.role_code === 'SUPER_ADMIN'
    && access.routes.includes(path) && ['support.tickets.manage', 'marketplace.disputes.resolve'].every(p => access.permissions.includes(p));
  if(path==='documents')return !!access?.ready&&access.routes.includes('documents')&&((['SUPER_ADMIN','KYC_OFFICER'].includes(access.role_code??'')&&access.permissions.includes('marketplace.kyc.view'))||(access.role_code==='SUPER_ADMIN'&&['marketplace.bookings.view','marketplace.pod.evidence'].every(p=>access.permissions.includes(p))));
  if(path==='trips')return !!access?.ready&&access.role_code==='SUPER_ADMIN'&&access.routes.includes('trips')&&access.permissions.includes('marketplace.bookings.view');
  if(path==='cargo-award-reversals')return !!access?.ready&&access.role_code==='SUPER_ADMIN'&&access.routes.includes(path)&&['marketplace.cargo.reverse','marketplace.cargo.resolve','marketplace.disputes.resolve','marketplace.bookings.view','marketplace.pod.evidence'].every(p=>access.permissions.includes(p));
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
