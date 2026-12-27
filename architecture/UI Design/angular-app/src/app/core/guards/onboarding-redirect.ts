import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { RedirectFunction, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { PortalSessionCheckService } from './portal-session-check.service';
import { staffHomePath } from '../models/staff-access.model';

// Legacy bookmarks have no trusted role context. Destination portals retain
// their own guards and share this verification within the same navigation.
export const redirectOnboarding: RedirectFunction = ({ routeConfig }) => verifiedDestination(routeConfig!.path!);
export const redirectWorkspace: RedirectFunction = () => verifiedDestination('workspace-selection');

function verifiedDestination(path: string) {
  const router = inject(Router);
  const login = '/auth/login';
  if (typeof localStorage === 'undefined' || !localStorage.getItem('transportseva.access_token')) {
    return login;
  }
  return inject(PortalSessionCheckService).verify().pipe(
    map(user => {
      if (user.role === 'admin') return '/admin/' + staffHomePath(user.staff_access);
      const role = user.role === 'customer' ? 'shipper' : user.role;
      if (!role || !['shipper', 'transporter', 'truck-owner', 'driver'].includes(role)) return login;
      const needsProfile = user.profile_completion_required || user.email_verification_required
        || user.portal_access_ready === false;
      const destination = path === 'workspace-selection' && !needsProfile ? 'dashboard' : 'profile';
      return `/${role}/${destination}`;
    }),
    catchError(error => of(router.createUrlTree([login], {
      queryParams: error instanceof HttpErrorResponse && error.status === 401
        ? { reason: 'session-expired' }
        : { reason: 'access-check-failed', returnUrl: '/auth/' + path },
    }))),
  );
}
