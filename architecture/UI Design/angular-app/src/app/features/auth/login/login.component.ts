import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthShellComponent } from '../../../shared/layouts/auth-shell/auth-shell.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { AuthMockService } from '../../../core/services/auth-mock.service';
import { SessionService } from '../../../core/services/session.service';
import { TranslatePipe } from '../../../core/i18n';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiAuthService } from '../../../core/api/api-auth.service';
import { apiErrorMessage, apiFieldErrors } from '../../../core/api/api-error';
import { bookingReturn } from '../../../core/guards/booking-return';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShellComponent, IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly auth = inject(AuthMockService);
  private readonly apiAuth = inject(ApiAuthService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly identifier = signal('');
  protected readonly password = signal('');
  protected readonly rememberMe = signal(true);
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly apiError = signal('');
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly sessionNotice = signal('');
  protected readonly canRetrySession = signal(false);

  constructor() {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'inactivity') this.sessionNotice.set('You were signed out after 15 minutes of inactivity. Please log in again.');
    if (reason === 'session-expired') this.sessionNotice.set('Your session expired. Please log in again.');
    if (reason === 'password-reset') this.sessionNotice.set('Your password was reset. Sign in with your new password.');
    if (reason === 'access-check-failed') {
      this.sessionNotice.set('We could not verify your session. Your credentials have not been cleared; please try again.');
      this.canRetrySession.set(true);
    }
  }

  protected retrySession(): void {
    const target = this.route.snapshot.queryParamMap.get('returnUrl') ?? '';
    if (/^\/(admin|shipper|transporter|truck-owner|driver)(\/|$)/.test(target)
      || /^\/auth\/(workspace-selection|business-registration|profile-setup)$/.test(target)) {
      this.router.navigateByUrl(target);
    }
  }

  protected togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  protected submit(): void {
    this.apiError.set('');
    this.fieldErrors.set({});
    if (!this.identifier().trim() || !this.password()) {
      this.fieldErrors.set({
        ...(this.identifier().trim() ? {} : { identifier: 'Email or mobile number is required.' }),
        ...(this.password() ? {} : { password: 'Password is required.' }),
      });
      return;
    }
    this.submitting.set(true);
    if (API_CONFIG.useBackend) {
      this.apiAuth.login(this.identifier(), this.password()).subscribe({
        next: ({ user }) => {
          this.submitting.set(false);
          const role = this.backendRole(user.role ?? user.roles?.[0] ?? '');
          this.session.setBackendUser(user);
          this.session.setRole(role);
          const target = bookingReturn(this.route.snapshot.queryParamMap.get('returnUrl') ?? '', role);
          if (target) this.router.navigateByUrl(target);
          else this.router.navigate([this.session.portal().basePath, this.session.homePath()]);
        },
        error: (error) => {
          this.submitting.set(false);
          const fields = apiFieldErrors(error);
          this.fieldErrors.set({
            identifier: fields['identifier'] ?? fields['email'] ?? fields['mobile'] ?? '',
            password: fields['password'] ?? '',
          });
          if (!Object.values(fields).length) this.apiError.set(apiErrorMessage(error));
        },
      });
      return;
    }
    this.auth.login(this.identifier(), this.password()).subscribe((workspaces) => {
      this.submitting.set(false);
      if (workspaces.length > 1) {
        this.router.navigate(['/auth/workspace-selection']);
      } else {
        this.session.setRole(workspaces[0].role);
        this.router.navigate([this.session.portal().basePath, 'dashboard']);
      }
    });
  }

  private backendRole(value: string): import('../../../core/models/nav.model').PortalRole {
    const role = value.toLowerCase().replace(/[_\s]/g, '-');
    if (role.includes('admin') || role.includes('manager') || role.includes('employee')) return 'admin';
    if (role.includes('transporter')) return 'transporter';
    if (role.includes('truck') || role.includes('fleet')) return 'truck-owner';
    if (role.includes('driver')) return 'driver';
    return 'shipper';
  }
}
