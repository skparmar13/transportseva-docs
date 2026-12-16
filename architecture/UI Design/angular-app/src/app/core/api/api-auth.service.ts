import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { ApiClientService } from './api-client.service';
import { StaffAccess } from '../models/staff-access.model';
import { rememberSignupOtpWait } from '../utils/signup-otp-session';

export interface BackendLoginUser {
  uuid: string;
  email: string;
  full_name: string;
  phone?: string;
  role?: string;
  roles?: string[];
  profile_completion_required?: boolean;
  email_verification_required?: boolean;
  portal_access_ready?: boolean;
  profile_url?: string;
  first_name?: string;
  last_name?: string;
  status?: string;
  email_verified_at?: string | null;
  staff_access?: StaffAccess | null;
}

export interface BackendLoginData {
  user: BackendLoginUser;
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface SignupOtpData { debug_otp?: string; }
export interface RecoveryChallenge { challenge_id: string; expires_in: number; resend_after: number; debug_otp?: string; }
export interface RecoveryProof { reset_token: string; expires_in: number; }

@Injectable({ providedIn: 'root' })
export class ApiAuthService {
  private readonly api = inject(ApiClientService);

  login(email: string, password: string): Observable<BackendLoginData> {
    return this.api.post<BackendLoginData>('auth/login', { email: email.trim(), password }).pipe(
      tap(({ data }) => {
        localStorage.setItem('transportseva.access_token', data.access_token);
        localStorage.setItem('transportseva.refresh_token', data.refresh_token);
        localStorage.setItem('transportseva.api_user', JSON.stringify(data.user));
      }),
      map((response) => response.data),
    );
  }

  me(): Observable<BackendLoginUser> {
    return this.api.get<BackendLoginUser>('auth/me').pipe(
      map((response) => response.data),
      tap((user) => localStorage.setItem('transportseva.api_user', JSON.stringify(user))),
    );
  }

  refresh(): Observable<BackendLoginData> {
    const refresh_token = localStorage.getItem('transportseva.refresh_token') ?? '';
    return this.api.post<Omit<BackendLoginData, 'user'>>('auth/refresh', { refresh_token }).pipe(
      map((response) => ({
        ...response.data,
        user: JSON.parse(localStorage.getItem('transportseva.api_user') ?? '{}') as BackendLoginUser,
      })),
      tap((data) => {
        localStorage.setItem('transportseva.access_token', data.access_token);
        localStorage.setItem('transportseva.refresh_token', data.refresh_token);
      }),
    );
  }

  logout(): Observable<unknown> {
    const refresh_token = localStorage.getItem('transportseva.refresh_token') ?? '';
    return this.api.post<unknown>('auth/logout', { refresh_token }).pipe(
      tap(() => this.clearTokens()),
    );
  }

  requestSignupOtp(phone: string, driverInvitationToken?:string): Observable<SignupOtpData | null> {
    return this.api.post<SignupOtpData | null>('auth/signup/request-otp', { phone,...(driverInvitationToken?{role:'driver',driver_invitation_token:driverInvitationToken}:{}) }).pipe(
      map((response) => {
        if (!response.success) throw new Error('OTP request was not accepted.');
        return response.data;
      }),
      tap((data) => {
        rememberSignupOtpWait(phone);
        sessionStorage.removeItem('transportseva.debug_otp');
        if (data?.debug_otp) sessionStorage.setItem('transportseva.debug_otp', data.debug_otp);
      }),
    );
  }

  verifySignupOtp(phone: string, otp: string, role?: string, driverInvitationToken?:string): Observable<BackendLoginData> {
    return this.api.post<BackendLoginData>('auth/signup/verify-otp', { phone, otp, role,...(role==='driver'?{driver_invitation_token:driverInvitationToken}:{}) }).pipe(
      map((response) => {
        const data = response.data;
        if (!response.success || !data?.user || typeof data.user.uuid !== 'string' || !data.user.uuid
          || typeof data.access_token !== 'string' || !data.access_token
          || typeof data.refresh_token !== 'string' || !data.refresh_token
          || !Number.isFinite(data.expires_in) || data.expires_in <= 0) throw new Error('Verification returned an incomplete session. Please try again.');
        return data;
      }),
      tap((data) => {
        localStorage.setItem('transportseva.access_token', data.access_token);
        localStorage.setItem('transportseva.refresh_token', data.refresh_token);
        localStorage.setItem('transportseva.api_user', JSON.stringify(data.user));
      }),
    );
  }

  completeProfile(payload: { first_name: string; last_name: string; email: string; password: string; password_confirmation: string }): Observable<unknown> {
    return this.api.put<BackendLoginUser>('auth/profile/complete', payload).pipe(
      map((response) => response.data),
      tap((user) => localStorage.setItem('transportseva.api_user', JSON.stringify(user))),
    );
  }

  requestPasswordRecovery(identifier: string): Observable<RecoveryChallenge> {
    return this.api.post<RecoveryChallenge>('auth/password/request-otp', { identifier: identifier.trim() }).pipe(map((response) => response.data));
  }

  verifyPasswordRecovery(challenge_id: string, otp: string): Observable<RecoveryProof> {
    return this.api.post<RecoveryProof>('auth/password/verify-otp', { challenge_id, otp }).pipe(map((response) => response.data));
  }

  resetPassword(challenge_id: string, reset_token: string, password: string, password_confirmation: string): Observable<unknown> {
    return this.api.post<unknown>('auth/password/reset', { challenge_id, reset_token, password, password_confirmation });
  }

  clearTokens(): void {
    sessionStorage.removeItem('transportseva.driver_invitation_code');
    localStorage.removeItem('transportseva.access_token');
    localStorage.removeItem('transportseva.refresh_token');
    localStorage.removeItem('transportseva.api_user');
  }
}
