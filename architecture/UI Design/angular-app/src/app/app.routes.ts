import { Routes } from '@angular/router';
import { PublicShellComponent } from './shared/layouts/public-shell/public-shell.component';
import { ComingSoonComponent } from './shared/components/coming-soon/coming-soon.component';
import { setPortalRole } from './core/guards/portal-role.guard';
import { redirectOnboarding, redirectWorkspace } from './core/guards/onboarding-redirect';
import { API_CONFIG } from './core/api/api-config';
import {ApiDriverTripService} from './core/api/api-driver-trip.service';
import { ApiAdminTripService } from './core/api/api-admin-trip.service';
import { ApiShipperTripService } from './core/api/api-shipper-trip.service';
import { ApiTruckOwnerTripService } from './core/api/api-truck-owner-trip.service';
import { ApiTransporterTripService } from './core/api/api-transporter-trip.service';
import { ApiShipperDocumentService } from './core/api/api-shipper-document.service';
import { ApiTruckOwnerDocumentService } from './core/api/api-truck-owner-document.service';
import { ApiTransporterDocumentService } from './core/api/api-transporter-document.service';

/**
 * Public marketing pages now own the root route, while the existing
 * authentication and admin dashboard modules remain intact.
 */
const safetyRoutes = (): Routes => API_CONFIG.useBackend ? [
  { path: 'safety-reports', title: 'Safety reports | TransportSeva', loadComponent: () => import('./features/marketplace/safety/safety-reports.component').then(m => m.SafetyReportsComponent) },
] : [];

const participantPaymentRoutes = (): Routes => API_CONFIG.useBackend ? [
  ...safetyRoutes(),
  { path: 'payments/freight', title: 'Freight ledger | TransportSeva', loadComponent: () => import('./features/payments/freight-ledger.component').then(m => m.FreightLedgerComponent) },
  { path: 'payments/tokens', title: 'Booking tokens | TransportSeva', loadComponent: () => import('./features/payments/token-history.component').then(m => m.TokenHistoryComponent) },
] : [];

export const routes: Routes = [
  {
    path: '',
    component: PublicShellComponent,
    children: [
      { path: '', loadComponent: () => import('./features/public/home/home.component').then((m) => m.HomeComponent) },
      { path: 'about', loadComponent: () => import('./features/public/about/about.component').then((m) => m.AboutComponent) },
      { path: 'pricing', loadComponent: () => import('./features/public/pricing/pricing.component').then((m) => m.PricingComponent) },
      { path: 'contact', loadComponent: () => import('./features/public/contact/contact.component').then((m) => m.ContactComponent) },
      { path: 'blog', loadComponent: () => import('./features/public/blog/blog.component').then((m) => m.BlogComponent) },
      { path: 'blog-post', loadComponent: () => import('./features/public/blog-post/blog-post.component').then((m) => m.BlogPostComponent) },
      { path: 'careers', loadComponent: () => import('./features/public/careers/careers.component').then((m) => m.CareersComponent) },
      { path: 'help-center', loadComponent: () => import('./features/public/help-center/help-center.component').then((m) => m.HelpCenterComponent) },
      { path: 'privacy-policy', loadComponent: () => import('./features/public/privacy-policy/privacy-policy.component').then((m) => m.PrivacyPolicyComponent) },
      { path: 'terms-conditions', loadComponent: () => import('./features/public/terms-conditions/terms-conditions.component').then((m) => m.TermsConditionsComponent) },
      { path: 'refund-policy', loadComponent: () => import('./features/public/refund-policy/refund-policy.component').then((m) => m.RefundPolicyComponent) },
      { path: 'newsletter/confirm', title: 'Confirm Newsletter | TransportSeva', data: {newsletterAction:'confirm'}, loadComponent: () => import('./features/public/newsletter/newsletter-action.component').then(m=>m.NewsletterActionComponent) },
      { path: 'newsletter/unsubscribe', title: 'Unsubscribe | TransportSeva', data: {newsletterAction:'unsubscribe'}, loadComponent: () => import('./features/public/newsletter/newsletter-action.component').then(m=>m.NewsletterActionComponent) },
    ],
  },
  {
    path: 'auth',
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      { path: 'login', title: 'Log In | TransportSeva', loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent) },
      { path: 'staff/login', title: 'Staff Login | TransportSeva', loadComponent: () => import('./features/auth/staff-login/staff-login.component').then((m) => m.StaffLoginComponent) },
      { path: 'driver-signup', title: 'Invited Driver Signup | TransportSeva', data:{driverSignup:true}, loadComponent:()=>import('./features/auth/signup/signup.component').then(m=>m.SignupComponent) },
      { path: 'signup', title: 'Sign Up | TransportSeva', loadComponent: () => import('./features/auth/signup/signup.component').then((m) => m.SignupComponent) },
      { path: 'otp-verification', title: 'OTP Verification | TransportSeva', loadComponent: () => import('./features/auth/otp-verification/otp-verification.component').then((m) => m.OtpVerificationComponent) },
      { path: 'forgot-password', title: 'Forgot Password | TransportSeva', loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then((m) => m.ForgotPasswordComponent) },
      ...(API_CONFIG.useBackend ? [
        { path: 'business-registration', pathMatch: 'full' as const, redirectTo: redirectOnboarding },
        { path: 'workspace-selection', pathMatch: 'full' as const, redirectTo: redirectOnboarding },
        { path: 'profile-setup', pathMatch: 'full' as const, redirectTo: redirectOnboarding },
      ] : [
        { path: 'business-registration', title: 'Business Registration | TransportSeva', loadComponent: () => import('./features/auth/business-registration/business-registration.component').then((m) => m.BusinessRegistrationComponent) },
        { path: 'workspace-selection', title: 'Workspace Selection | TransportSeva', loadComponent: () => import('./features/auth/workspace-selection/workspace-selection.component').then((m) => m.WorkspaceSelectionComponent) },
        { path: 'profile-setup', title: 'Profile Setup | TransportSeva', loadComponent: () => import('./features/auth/profile-setup/profile-setup.component').then((m) => m.ProfileSetupComponent) },
      ]),
    ],
  },
  {
    path: 'admin',
    loadComponent: () => import('./shared/layouts/admin-shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [setPortalRole('admin')],
    canActivateChild: [setPortalRole('admin')],
    children: [
      { path: 'access', title: 'Staff Access | TransportSeva', loadComponent: () => import('./features/admin/staff-access/staff-access.component').then((m) => m.StaffAccessComponent) },
      ...safetyRoutes(),
      { path: 'contact-inquiries', title: 'Contact Enquiries | TransportSeva', loadComponent: () => import('./features/admin/contact-inquiries/contact-inquiries.component').then((m) => m.ContactInquiriesComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', title: 'TransportSeva | Admin Console', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent)
        : import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      {path:'cargo-award-reversals',title:'Cargo Award Reversals | TransportSeva',loadComponent:()=>import('./features/cargo-claims/cargo-award-reversal-queue.component').then(m=>m.CargoAwardReversalQueueComponent)},
      { path: 'extra-receipt-reviews', title: 'Extra-charge Receipt Reviews | TransportSeva', loadComponent: () => import('./features/extra-charges/extra-receipt-review.component').then(m => m.ExtraReceiptReviewComponent) },
      { path: 'compensation', title: 'Compensation Settlements | TransportSeva', loadComponent: () => import('./features/compensation/compensation.component').then(m => m.CompensationComponent) },
      { path: 'fee-billing', title: 'Platform Fee Reconciliation | TransportSeva', loadComponent: () => import('./features/platform-fees/platform-fees.component').then(m => m.PlatformFeesComponent) },
      { path: 'receipt-reviews', title: 'Disputed Receipt Reviews | TransportSeva', loadComponent: () => import('./features/recipient-payments/receipt-review-queue.component').then(m => m.ReceiptReviewQueueComponent) },
      { path: 'bank-reviews', title: 'Recipient Bank Reviews | TransportSeva', loadComponent: () => import('./features/recipient-payments/recipient-bank-review.component').then(m => m.RecipientBankReviewComponent) },
      ...(API_CONFIG.useBackend ? [
        { path: 'reconciliation', title: 'Finance Reconciliation | TransportSeva', loadComponent: () => import('./features/payments/reconciliation.component').then(m => m.ReconciliationComponent) },
        { path: 'token-reviews', title: 'Disputed Booking Tokens | TransportSeva', loadComponent: () => import('./features/payments/token-review.component').then(m => m.TokenReviewComponent) },
        { path: 'companies', pathMatch: 'full' as const, redirectTo: 'access' },
        { path: 'settings', pathMatch: 'full' as const, redirectTo: 'access' },
      ] : [
        { path: 'companies', title: 'Company Management | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/company-management/company-management.component').then((m) => m.CompanyManagementComponent) },
        { path: 'settings', title: 'System Settings | Admin Console | TransportSeva', component: ComingSoonComponent },
      ]),
      { path: 'users', title: 'Staff Management | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/staff-access/staff-access.component').then((m) => m.StaffAccessComponent)
        : import('./features/admin/user-management/user-management.component').then((m) => m.UserManagementComponent) },
      { path: 'roles', title: 'Roles & Permissions | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/roles-permissions/roles-permissions.component').then((m) => m.RolesPermissionsComponent) },
      { path: 'customers', title: 'Customer Management | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/customer-management/customer-management.component').then(m => m.CustomerManagementComponent)
        : Promise.resolve(ComingSoonComponent) },
      { path: 'transporters', title: 'Transporter Management | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/transporter-management/transporter-management.component').then(m => m.TransporterManagementComponent)
        : Promise.resolve(ComingSoonComponent) },
      { path: 'drivers', title: 'Driver Management | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/driver-management/driver-management.component').then(m => m.DriverManagementComponent)
        : Promise.resolve(ComingSoonComponent) },
      { path: 'vehicles', title: 'Vehicle & Fleet Management | Admin Console | TransportSeva', loadComponent: () => import('./features/fleet/vehicle-list/vehicle-list.component').then((m) => m.VehicleListComponent) },
      { path: 'bookings', title: 'Load & Booking Management | Admin Console | TransportSeva', loadComponent: () => import('./features/marketplace/bookings/bookings.component').then((m) => m.BookingsComponent) },
      { path: 'reviews', title: 'Customer Reviews | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/review-management/review-management.component').then((m) => m.ReviewManagementComponent) },
      { path: 'kyc', title: 'Business KYC Verification | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/kyc-management/kyc-management.component').then((m) => m.KycManagementComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'devices', title: 'Device Inventory | Admin Console | TransportSeva', loadComponent: () => import('./features/gps/device-inventory/device-inventory.component').then((m) => m.DeviceInventoryComponent) },
        { path: 'devices/:id', title: 'Device Details | Admin Console | TransportSeva', loadComponent: () => import('./features/gps/device-details/device-details.component').then((m) => m.DeviceDetailsComponent) },
      ]),
      { path: 'tracking', title: 'Live Tracking | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/gps/live-tracking/booking-tracking.component').then(m => m.BookingTrackingComponent)
        : import('./features/gps/live-tracking/live-tracking.component').then((m) => m.LiveTrackingComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'geofences', title: 'Geofence Management | Admin Console | TransportSeva', loadComponent: () => import('./features/gps/geofence-management/geofence-management.component').then((m) => m.GeofenceManagementComponent) },
      ]),
      { path: 'trips', title: 'Trips | Admin Console | TransportSeva', data: { tripPortal: 'admin' }, providers: [{ provide: ApiShipperTripService, useClass: ApiAdminTripService }], loadComponent: () => import('./features/shipper/trips/shipper-trip-list.component').then((m) => m.ShipperTripListComponent) },
      { path: 'routes', title: 'Route Management | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/route-management/route-management.component').then(m => m.RouteManagementComponent)
        : Promise.resolve(ComingSoonComponent) },
      { path: 'trips/:id', title: 'Trip Details | Admin Console | TransportSeva', data: { tripPortal: 'admin' }, providers: [{ provide: ApiShipperTripService, useClass: ApiAdminTripService }], loadComponent: () => import('./features/shipper/trips/shipper-trip-details.component').then((m) => m.ShipperTripDetailsComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'financials', title: 'Payment Ledger | Admin Console | TransportSeva', loadComponent: () => import('./features/wallet/wallet.component').then((m) => m.WalletComponent) },
        { path: 'payments', title: 'Payments | Admin Console | TransportSeva', loadComponent: () => import('./features/payments/payments.component').then((m) => m.PaymentsComponent) },
        { path: 'invoices', title: 'Invoice & Tax | Admin Console | TransportSeva', loadComponent: () => import('./features/payments/payments.component').then((m) => m.PaymentsComponent) },
      ]),
      { path: 'reports', title: 'Reports & Analytics | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/reports/admin-reports.component').then(m => m.AdminReportsComponent)
        : import('./features/reports/reports.component').then(m => m.ReportsComponent) },
      { path: 'audit', title: 'Audit Logs | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/audit-logs/audit-logs.component').then((m) => m.AuditLogsComponent) },
      { path: 'cms', title: 'CMS Management | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/cms-management/cms-management.component').then((m) => m.CmsManagementComponent) },
      { path: 'careers', title: 'Careers Management | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/careers-management/careers-management.component').then((m) => m.CareersManagementComponent) },
      { path: 'newsletter', title: 'Newsletter Subscribers | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/newsletter-management/newsletter-management.component').then((m) => m.NewsletterManagementComponent) },
      { path: 'api', title: 'API Management | Admin Console | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/admin/api-management/api-management.component').then(m => m.ApiManagementComponent)
        : Promise.resolve(ComingSoonComponent) },
      { path: 'documents', title: 'Document Review | Admin Console | TransportSeva', loadComponent: () => import('./features/admin/documents/admin-documents.component').then((m) => m.AdminDocumentsComponent) },
      { path: 'notifications', title: 'Notifications | Admin Console | TransportSeva', loadComponent: () => import('./features/notifications/notifications.component').then((m) => m.NotificationsComponent) },
      { path: 'support', title: 'Support | Admin Console | TransportSeva', loadComponent: () => import('./features/support/support.component').then((m) => m.SupportComponent) },
      { path: '**', title: 'TransportSeva | Admin Console', component: ComingSoonComponent },
    ],
  },
  {
    path: 'shipper',
    loadComponent: () => import('./shared/layouts/admin-shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [setPortalRole('shipper')],
    canActivateChild: [setPortalRole('shipper')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', title: 'Dashboard | Shipper Portal | TransportSeva', loadComponent: () => import('./features/shipper/dashboard/shipper-dashboard.component').then((m) => m.ShipperDashboardComponent) },
      { path: 'post-load', title: 'Post a Load | Shipper Portal | TransportSeva', loadComponent: () => import('./features/marketplace/post-load/post-load.component').then((m) => m.PostLoadComponent) },
      { path: 'my-loads/:id/edit', title: 'Edit Load | Shipper Portal | TransportSeva', loadComponent: () => import('./features/marketplace/post-load/post-load.component').then(m => m.PostLoadComponent) },
      { path: 'my-loads/:copyId/copy', title: 'Copy Load | Shipper Portal | TransportSeva', loadComponent: () => import('./features/marketplace/post-load/post-load.component').then(m => m.PostLoadComponent) },
      { path: 'my-loads', title: 'My Loads | Shipper Portal | TransportSeva', loadComponent: () => import('./features/marketplace/my-loads/my-loads.component').then((m) => m.MyLoadsComponent) },
      ...(API_CONFIG.useBackend ? [{ path: 'available-vehicles', title: 'Available vehicles | TransportSeva', loadComponent: () => import('./features/marketplace/available-vehicles/available-vehicles.component').then(m => m.AvailableVehiclesComponent) }] : []),
      { path: 'load-board/:id', title: 'Load Details | Shipper Portal | TransportSeva', loadComponent: () => import('./features/marketplace/load-details/load-details.component').then((m) => m.LoadDetailsComponent) },
      { path: 'applications', title: 'Applications Received | Shipper Portal | TransportSeva', loadComponent: () => import('./features/marketplace/applications/applications.component').then((m) => m.ApplicationsComponent) },
      { path: 'bookings', title: 'Bookings | Shipper Portal | TransportSeva', loadComponent: () => import('./features/marketplace/bookings/bookings.component').then((m) => m.BookingsComponent) },
      { path: 'reviews', title: 'Review TransportSeva | Shipper Portal', loadComponent: () => import('./features/reviews/my-review/my-review.component').then((m) => m.MyReviewComponent) },
      { path: 'kyc', title: 'Business KYC Verification | Shipper Portal | TransportSeva', loadComponent: () => import('./features/kyc/my-kyc/my-kyc.component').then((m) => m.MyKycComponent) },
      { path: 'tracking', title: 'Live Tracking | Shipper Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/gps/live-tracking/booking-tracking.component').then(m => m.BookingTrackingComponent)
        : import('./features/gps/live-tracking/live-tracking.component').then((m) => m.LiveTrackingComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'geofences', title: 'Geofence Management | Shipper Portal | TransportSeva', loadComponent: () => import('./features/gps/geofence-management/geofence-management.component').then((m) => m.GeofenceManagementComponent) },
      ]),
      { path: 'trips', title: 'Trip History | Shipper Portal | TransportSeva', loadComponent: () => import('./features/shipper/trips/shipper-trip-list.component').then((m) => m.ShipperTripListComponent) },
      { path: 'trips/:id', title: 'Trip Details | Shipper Portal | TransportSeva', loadComponent: () => import('./features/shipper/trips/shipper-trip-details.component').then((m) => m.ShipperTripDetailsComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'financials', title: 'Payment Ledger | Shipper Portal | TransportSeva', loadComponent: () => import('./features/wallet/wallet.component').then((m) => m.WalletComponent) },
      ]),
      { path: 'extra-receipt-reviews', title: 'Extra-charge Receipt Reviews | TransportSeva', loadComponent: () => import('./features/extra-charges/extra-receipt-review.component').then(m => m.ExtraReceiptReviewComponent) },
      { path: 'compensation', title: 'Compensation Settlements | TransportSeva', loadComponent: () => import('./features/compensation/compensation.component').then(m => m.CompensationComponent) },
      ...participantPaymentRoutes(),
      { path: 'payments', title: 'Payments | Shipper Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend ? import('./features/platform-fees/platform-fees.component').then(m => m.PlatformFeesComponent) : import('./features/payments/payments.component').then(m => m.PaymentsComponent) },
      { path: 'reports', title: 'Reports & Analytics | Shipper Portal | TransportSeva', loadComponent: () => import('./features/shipper/reports/shipper-reports.component').then((m) => m.ShipperReportsComponent) },
      { path: 'documents', title: 'Documents | Shipper Portal | TransportSeva', loadComponent: () => import('./features/shipper/documents/shipper-documents.component').then((m) => m.ShipperDocumentsComponent) },
      { path: 'notifications', title: 'Notifications | Shipper Portal | TransportSeva', loadComponent: () => import('./features/notifications/notifications.component').then((m) => m.NotificationsComponent) },
      { path: 'support', title: 'Support | Shipper Portal | TransportSeva', loadComponent: () => import('./features/support/support.component').then((m) => m.SupportComponent) },
      { path: 'profile', title: 'My Profile | Shipper Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend ? import('./features/business-settings/personal-profile/account-profile-page.component').then((m) => m.AccountProfilePageComponent) : import('./features/business-settings/business-settings.component').then((m) => m.BusinessSettingsComponent) },
      { path: '**', title: 'Shipper Portal | TransportSeva', component: ComingSoonComponent },
    ],
  },
  {
    path: 'transporter',
    loadComponent: () => import('./shared/layouts/admin-shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [setPortalRole('transporter')],
    canActivateChild: [setPortalRole('transporter')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', title: 'Dashboard | Transporter Portal | TransportSeva', loadComponent: () => import('./features/transporter/dashboard/transporter-dashboard.component').then((m) => m.TransporterDashboardComponent) },
      { path: 'load-board', title: 'Load Board | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/load-board/load-board.component').then((m) => m.LoadBoardComponent) },
      ...(API_CONFIG.useBackend ? [{ path: 'available-vehicles', title: 'Available vehicles | TransportSeva', loadComponent: () => import('./features/marketplace/available-vehicles/available-vehicles.component').then(m => m.AvailableVehiclesComponent) }] : []),
      { path: 'load-board/:id', title: 'Load Details | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/load-details/load-details.component').then((m) => m.LoadDetailsComponent) },
      { path: 'post-load', title: 'Post Load | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/post-load/post-load.component').then((m) => m.PostLoadComponent) },
      { path: 'my-loads/:id/edit', title: 'Edit Load | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/post-load/post-load.component').then(m => m.PostLoadComponent) },
      { path: 'my-loads/:copyId/copy', title: 'Copy Load | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/post-load/post-load.component').then(m => m.PostLoadComponent) },
      { path: 'my-loads', title: 'My Loads | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/my-loads/my-loads.component').then((m) => m.MyLoadsComponent) },
      { path: 'applications', title: 'Applications Received | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/applications/applications.component').then((m) => m.ApplicationsComponent) },
      { path: 'sent-applications', title: 'My Applications | Transporter Portal | TransportSeva', data: { applicationView: 'sent' }, loadComponent: () => import('./features/marketplace/applications/applications.component').then((m) => m.ApplicationsComponent) },
      { path: 'requests', title: 'Booking Requests | Transporter Portal | TransportSeva', loadComponent: () => import('./features/marketplace/bookings/bookings.component').then((m) => m.BookingsComponent) },
      ...(API_CONFIG.useBackend ? [{ path: 'fleet-readiness', title: 'Fleet Readiness | TransportSeva', loadComponent: () => import('./features/fleet/readiness/fleet-readiness.component').then(m => m.FleetReadinessComponent) }] : []),
      { path: 'fleet', title: 'Fleet & Drivers | Transporter Portal | TransportSeva', loadComponent: () => import('./features/fleet/vehicle-list/vehicle-list.component').then((m) => m.VehicleListComponent) },
      { path: 'fleet/drivers', title: 'Fleet & Drivers | Transporter Portal | TransportSeva', loadComponent: () => import('./features/drivers/driver-list/driver-list.component').then((m) => m.DriverListComponent) },
      { path: 'fleet/drivers/:id', title: 'Driver Profile | Transporter Portal | TransportSeva', loadComponent: () => import('./features/drivers/driver-details/driver-details.component').then((m) => m.DriverDetailsComponent) },
      { path: 'fleet/:id', title: 'Vehicle Details | Transporter Portal | TransportSeva', loadComponent: () => import('./features/fleet/vehicle-details/vehicle-details.component').then((m) => m.VehicleDetailsComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'devices', title: 'Device Inventory | Transporter Portal | TransportSeva', loadComponent: () => import('./features/gps/device-inventory/device-inventory.component').then((m) => m.DeviceInventoryComponent) },
        { path: 'devices/:id', title: 'Device Details | Transporter Portal | TransportSeva', loadComponent: () => import('./features/gps/device-details/device-details.component').then((m) => m.DeviceDetailsComponent) },
      ]),
      { path: 'tracking', title: 'Live Tracking | Transporter Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/gps/live-tracking/booking-tracking.component').then(m => m.BookingTrackingComponent)
        : import('./features/gps/live-tracking/live-tracking.component').then((m) => m.LiveTrackingComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'geofences', title: 'Geofence Management | Transporter Portal | TransportSeva', loadComponent: () => import('./features/gps/geofence-management/geofence-management.component').then((m) => m.GeofenceManagementComponent) },
      ]),
      { path: 'trips', title: 'Trips | Transporter Portal | TransportSeva', data: { tripPortal: 'transporter' }, providers: [{ provide: ApiShipperTripService, useClass: ApiTransporterTripService }], loadComponent: () => import('./features/shipper/trips/shipper-trip-list.component').then((m) => m.ShipperTripListComponent) },
      { path: 'trips/:id', title: 'Trip Details | Transporter Portal | TransportSeva', data: { tripPortal: 'transporter' }, providers: [{ provide: ApiShipperTripService, useClass: ApiTransporterTripService }], loadComponent: () => import('./features/shipper/trips/shipper-trip-details.component').then((m) => m.ShipperTripDetailsComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'financials', title: 'Payment Ledger | Transporter Portal | TransportSeva', loadComponent: () => import('./features/wallet/wallet.component').then((m) => m.WalletComponent) },
      ]),
      { path: 'extra-receipt-reviews', title: 'Extra-charge Receipt Reviews | TransportSeva', loadComponent: () => import('./features/extra-charges/extra-receipt-review.component').then(m => m.ExtraReceiptReviewComponent) },
      { path: 'compensation', title: 'Compensation Settlements | TransportSeva', loadComponent: () => import('./features/compensation/compensation.component').then(m => m.CompensationComponent) },
      ...participantPaymentRoutes(),
      { path: 'payments', title: 'Payments | Transporter Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend ? import('./features/platform-fees/platform-fees.component').then(m => m.PlatformFeesComponent) : import('./features/payments/payments.component').then(m => m.PaymentsComponent) },
      { path: 'reports', title: 'Reports & Analytics | Transporter Portal | TransportSeva', loadComponent: () => import('./features/transporter/reports/transporter-reports.component').then((m) => m.TransporterReportsComponent) },
      { path: 'documents', title: 'Documents | Transporter Portal | TransportSeva', data: { documentPortal: 'transporter' }, providers: [{ provide: ApiShipperDocumentService, useClass: ApiTransporterDocumentService }], loadComponent: () => import('./features/shipper/documents/shipper-documents.component').then((m) => m.ShipperDocumentsComponent) },
      { path: 'kyc', title: 'Business KYC Verification | Transporter Portal | TransportSeva', loadComponent: () => import('./features/kyc/my-kyc/my-kyc.component').then((m) => m.MyKycComponent) },
      { path: 'notifications', title: 'Notifications | Transporter Portal | TransportSeva', loadComponent: () => import('./features/notifications/notifications.component').then((m) => m.NotificationsComponent) },
      { path: 'support', title: 'Support | Transporter Portal | TransportSeva', loadComponent: () => import('./features/support/support.component').then((m) => m.SupportComponent) },
      { path: 'profile', title: 'My Profile | Transporter Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend ? import('./features/business-settings/personal-profile/account-profile-page.component').then((m) => m.AccountProfilePageComponent) : import('./features/business-settings/business-settings.component').then((m) => m.BusinessSettingsComponent) },
      { path: '**', title: 'Transporter Portal | TransportSeva', component: ComingSoonComponent },
    ],
  },
  {
    path: 'truck-owner',
    loadComponent: () => import('./shared/layouts/admin-shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [setPortalRole('truck-owner')],
    canActivateChild: [setPortalRole('truck-owner')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', title: 'Dashboard | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/truck-owner/dashboard/truck-owner-dashboard.component').then((m) => m.TruckOwnerDashboardComponent) },
      { path: 'load-board', title: 'Load Board | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/marketplace/load-board/load-board.component').then((m) => m.LoadBoardComponent) },
      ...(API_CONFIG.useBackend ? [{ path: 'available-vehicles', title: 'Available vehicles | TransportSeva', loadComponent: () => import('./features/marketplace/available-vehicles/available-vehicles.component').then(m => m.AvailableVehiclesComponent) }] : []),
      { path: 'load-board/:id', title: 'Load Details | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/marketplace/load-details/load-details.component').then((m) => m.LoadDetailsComponent) },
      { path: 'applications', title: 'My Applications | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/marketplace/applications/applications.component').then((m) => m.ApplicationsComponent) },
      { path: 'bookings', title: 'Bookings | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/marketplace/bookings/bookings.component').then((m) => m.BookingsComponent) },
      { path: 'reviews', title: 'Review TransportSeva | Truck Owner Portal', loadComponent: () => import('./features/reviews/my-review/my-review.component').then((m) => m.MyReviewComponent) },
      { path: 'kyc', title: 'Business KYC Verification | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/kyc/my-kyc/my-kyc.component').then((m) => m.MyKycComponent) },
      ...(API_CONFIG.useBackend ? [{ path: 'fleet-readiness', title: 'Fleet Readiness | TransportSeva', loadComponent: () => import('./features/fleet/readiness/fleet-readiness.component').then(m => m.FleetReadinessComponent) }] : []),
      { path: 'vehicles', title: 'My Vehicles | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/fleet/vehicle-list/vehicle-list.component').then((m) => m.VehicleListComponent) },
      { path: 'vehicles/:id', title: 'Vehicle Details | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/fleet/vehicle-details/vehicle-details.component').then((m) => m.VehicleDetailsComponent) },
      { path: 'drivers', title: 'My Drivers | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/drivers/driver-list/driver-list.component').then((m) => m.DriverListComponent) },
      { path: 'drivers/:id', title: 'Driver Profile | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/drivers/driver-details/driver-details.component').then((m) => m.DriverDetailsComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'devices', title: 'Device Inventory | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/gps/device-inventory/device-inventory.component').then((m) => m.DeviceInventoryComponent) },
        { path: 'devices/:id', title: 'Device Details | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/gps/device-details/device-details.component').then((m) => m.DeviceDetailsComponent) },
      ]),
      { path: 'tracking', title: 'Live Tracking | Truck Owner Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend
        ? import('./features/gps/live-tracking/booking-tracking.component').then(m => m.BookingTrackingComponent)
        : import('./features/gps/live-tracking/live-tracking.component').then((m) => m.LiveTrackingComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'geofences', title: 'Geofence Management | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/gps/geofence-management/geofence-management.component').then((m) => m.GeofenceManagementComponent) },
      ]),
      { path: 'trips', title: 'Trips | Truck Owner Portal | TransportSeva', data: { tripPortal: 'truck-owner' }, providers: [{ provide: ApiShipperTripService, useClass: ApiTruckOwnerTripService }], loadComponent: () => import('./features/shipper/trips/shipper-trip-list.component').then((m) => m.ShipperTripListComponent) },
      { path: 'trips/:id', title: 'Trip Details | Truck Owner Portal | TransportSeva', data: { tripPortal: 'truck-owner' }, providers: [{ provide: ApiShipperTripService, useClass: ApiTruckOwnerTripService }], loadComponent: () => import('./features/shipper/trips/shipper-trip-details.component').then((m) => m.ShipperTripDetailsComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'financials', title: 'Payment Ledger | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/wallet/wallet.component').then((m) => m.WalletComponent) },
      ]),
      { path: 'extra-receipt-reviews', title: 'Extra-charge Receipt Reviews | TransportSeva', loadComponent: () => import('./features/extra-charges/extra-receipt-review.component').then(m => m.ExtraReceiptReviewComponent) },
      { path: 'compensation', title: 'Compensation Settlements | TransportSeva', loadComponent: () => import('./features/compensation/compensation.component').then(m => m.CompensationComponent) },
      ...participantPaymentRoutes(),
      { path: 'payments', title: 'Payments | Truck Owner Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend ? import('./features/platform-fees/platform-fees.component').then(m => m.PlatformFeesComponent) : import('./features/payments/payments.component').then(m => m.PaymentsComponent) },
      { path: 'reports', title: 'Reports & Analytics | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/truck-owner/reports/truck-owner-reports.component').then((m) => m.TruckOwnerReportsComponent) },
      { path: 'documents', title: 'Documents | Truck Owner Portal | TransportSeva', data: { documentPortal: 'truck-owner' }, providers: [{ provide: ApiShipperDocumentService, useClass: ApiTruckOwnerDocumentService }], loadComponent: () => import('./features/shipper/documents/shipper-documents.component').then((m) => m.ShipperDocumentsComponent) },
      { path: 'notifications', title: 'Notifications | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/notifications/notifications.component').then((m) => m.NotificationsComponent) },
      { path: 'support', title: 'Support | Truck Owner Portal | TransportSeva', loadComponent: () => import('./features/support/support.component').then((m) => m.SupportComponent) },
      { path: 'profile', title: 'My Profile | Truck Owner Portal | TransportSeva', loadComponent: () => API_CONFIG.useBackend ? import('./features/business-settings/personal-profile/account-profile-page.component').then((m) => m.AccountProfilePageComponent) : import('./features/business-settings/business-settings.component').then((m) => m.BusinessSettingsComponent) },
      { path: '**', title: 'Truck Owner Portal | TransportSeva', component: ComingSoonComponent },
    ],
  },
  {
    path: 'driver',
    loadComponent: () => import('./shared/layouts/admin-shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [setPortalRole('driver')],
    canActivateChild: [setPortalRole('driver')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', redirectTo: 'trips', pathMatch: 'full' },
      { path: 'profile', title: 'Profile | Driver Portal | TransportSeva', loadComponent: () => import('./features/business-settings/personal-profile/account-profile-page.component').then((m) => m.AccountProfilePageComponent) },
      { path: 'trips', title: 'Assigned Trips | Driver Portal | TransportSeva', data:{tripPortal:'driver',driverTripView:'assigned'}, providers:[{provide:ApiShipperTripService,useClass:ApiDriverTripService}], loadComponent:()=>import('./features/shipper/trips/shipper-trip-list.component').then(m=>m.ShipperTripListComponent) },
      {path:'carrier-links',title:'Carrier Links | Driver Portal | TransportSeva',loadComponent:()=>import('./features/driver/carrier-links/driver-carrier-links.component').then(m=>m.DriverCarrierLinksComponent)},
      { path: 'trip-history', title: 'Trip History | Driver Portal | TransportSeva', data:{tripPortal:'driver',driverTripView:'history',defaultStage:'delivered'}, providers:[{provide:ApiShipperTripService,useClass:ApiDriverTripService}], loadComponent:()=>import('./features/shipper/trips/shipper-trip-list.component').then(m=>m.ShipperTripListComponent) },
      { path: 'trips/:id', title: 'Trip Details | Driver Portal | TransportSeva', data:{tripPortal:'driver',driverTripView:'assigned'}, providers:[{provide:ApiShipperTripService,useClass:ApiDriverTripService}], loadComponent:()=>import('./features/shipper/trips/shipper-trip-details.component').then(m=>m.ShipperTripDetailsComponent) },
      { path: 'pod', title: 'Digital POD | Driver Portal | TransportSeva', data:{tripPortal:'driver',driverTripView:'pod',defaultStage:'delivered'}, providers:[{provide:ApiShipperTripService,useClass:ApiDriverTripService}], loadComponent:()=>import('./features/shipper/trips/shipper-trip-list.component').then(m=>m.ShipperTripListComponent) },
      ...(API_CONFIG.useBackend ? [] : [
        { path: 'financials', title: 'Payment Ledger | Driver Portal | TransportSeva', loadComponent: () => import('./features/wallet/wallet.component').then((m) => m.WalletComponent) },
      ]),
      { path: 'documents', title: 'My Records | Driver Portal | TransportSeva', loadComponent: () => import('./features/driver/documents/driver-documents.component').then((m) => m.DriverDocumentsComponent) },
      { path: 'notifications', title: 'Notifications | Driver Portal | TransportSeva', loadComponent: () => import('./features/notifications/notifications.component').then((m) => m.NotificationsComponent) },
      { path: 'support', title: 'Support | Driver Portal | TransportSeva', loadComponent: () => import('./features/support/support.component').then((m) => m.SupportComponent) },
      { path: '**', title: 'Driver Portal | TransportSeva', component: ComingSoonComponent },
    ],
  },
  ...(API_CONFIG.useBackend ? [
    { path: 'company', children: [{ path: '**', redirectTo: redirectWorkspace }] },
  ] : [
    {
      path: 'company',
      loadComponent: () => import('./shared/layouts/admin-shell/shell.component').then((m) => m.ShellComponent),
      canActivate: [setPortalRole('company')],
      canActivateChild: [setPortalRole('company')],
      children: [
        { path: '', redirectTo: 'dashboard', pathMatch: 'full' as const },
        { path: 'dashboard', title: 'Dashboard | Company Portal | TransportSeva', loadComponent: () => import('./features/company/dashboard/company-dashboard.component').then((m) => m.CompanyDashboardComponent) },
        { path: 'staff', title: 'Staff Management | Company Portal | TransportSeva', data: { defaultTab: 'users' }, loadComponent: () => import('./features/business-settings/business-settings.component').then((m) => m.BusinessSettingsComponent) },
        { path: 'bookings', title: 'Bookings | Company Portal | TransportSeva', loadComponent: () => import('./features/marketplace/bookings/bookings.component').then((m) => m.BookingsComponent) },
        { path: 'fleet', title: 'Fleet & Drivers | Company Portal | TransportSeva', loadComponent: () => import('./features/fleet/vehicle-list/vehicle-list.component').then((m) => m.VehicleListComponent) },
        { path: 'fleet/drivers', title: 'Fleet & Drivers | Company Portal | TransportSeva', loadComponent: () => import('./features/drivers/driver-list/driver-list.component').then((m) => m.DriverListComponent) },
        { path: 'fleet/drivers/:id', title: 'Driver Profile | Company Portal | TransportSeva', loadComponent: () => import('./features/drivers/driver-details/driver-details.component').then((m) => m.DriverDetailsComponent) },
        { path: 'fleet/:id', title: 'Vehicle Details | Company Portal | TransportSeva', loadComponent: () => import('./features/fleet/vehicle-details/vehicle-details.component').then((m) => m.VehicleDetailsComponent) },
        { path: 'trips', title: 'Trips | Company Portal | TransportSeva', loadComponent: () => import('./features/trips/trip-list/trip-list.component').then((m) => m.TripListComponent) },
        { path: 'trips/:id', title: 'Trip Details | Company Portal | TransportSeva', loadComponent: () => import('./features/trips/trip-details/trip-details.component').then((m) => m.TripDetailsComponent) },
        { path: 'financials', title: 'Payment Ledger | Company Portal | TransportSeva', loadComponent: () => import('./features/wallet/wallet.component').then((m) => m.WalletComponent) },
        { path: 'payments', title: 'Payments | Company Portal | TransportSeva', loadComponent: () => import('./features/payments/payments.component').then((m) => m.PaymentsComponent) },
        { path: 'reports', title: 'Reports & Analytics | Company Portal | TransportSeva', loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
        { path: 'documents', title: 'Documents | Company Portal | TransportSeva', loadComponent: () => import('./features/documents/documents.component').then((m) => m.DocumentsComponent) },
        { path: 'notifications', title: 'Notifications | Company Portal | TransportSeva', loadComponent: () => import('./features/notifications/notifications.component').then((m) => m.NotificationsComponent) },
        { path: 'support', title: 'Support | Company Portal | TransportSeva', loadComponent: () => import('./features/support/support.component').then((m) => m.SupportComponent) },
        { path: 'profile', title: 'Business Settings | Company Portal | TransportSeva', loadComponent: () => import('./features/business-settings/business-settings.component').then((m) => m.BusinessSettingsComponent) },
        { path: '**', title: 'Company Portal | TransportSeva', component: ComingSoonComponent },
      ],
    },
  ]),
];
