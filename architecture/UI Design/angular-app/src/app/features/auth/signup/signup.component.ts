import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, timeout } from 'rxjs';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthShellComponent } from '../../../shared/layouts/auth-shell/auth-shell.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { AuthMockService } from '../../../core/services/auth-mock.service';
import { SignupRole } from '../../../core/models/auth.model';
import { PlanTier } from '../../../core/data/subscription-plans';
import { LanguageService, TranslatePipe } from '../../../core/i18n';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiAuthService } from '../../../core/api/api-auth.service';
import { apiErrorMessage } from '../../../core/api/api-error';

export interface SignupReadinessInput {
  formValid: boolean;
  fullName: string;
  mobile: string;
  password: string;
  confirmPassword: string;
  agreeTerms: boolean;
}

/** Single source of truth for the create-account button guard. */
export function isSignupReady(input: SignupReadinessInput): boolean {
  return input.formValid
    && input.fullName.trim().length > 0
    && /^[6-9]\d{9}$/.test(input.mobile)
    && input.password.length >= 8
    && /(?=.*[A-Za-z])(?=.*\d)/.test(input.password)
    && input.password === input.confirmPassword
    && input.agreeTerms;
}

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShellComponent, IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './signup.component.html',
  styleUrl: './signup.component.scss',
})
export class SignupComponent {
  private readonly auth = inject(AuthMockService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly language = inject(LanguageService);
  private readonly apiAuth = inject(ApiAuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roleOptions = this.auth.roleOptions.filter(r=>!API_CONFIG.useBackend||r.role!=='driver');
  protected readonly driverSignup=this.route.snapshot.data?.['driverSignup']===true;
  protected readonly invitationCode=signal('');
  protected readonly selectedRole = signal<SignupRole>('shipper');
  protected readonly fullName = signal('');
  protected readonly mobile = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly confirmPassword = signal('');
  protected readonly agreeTerms = signal(false);
  protected readonly submitting = signal(false);
  protected readonly validationError = signal('');
  protected readonly apiError = signal('');
  protected readonly duplicateMobile = computed(() => /mobile number already registered|phone.*already registered/i.test(this.apiError()));

  // Which plan this signup is for — driven by the CTA the user clicked (Pricing page
  // "Get Started Free" → starter, "Upgrade to Professional" → professional). Falls back
  // to Starter for the generic header/footer "Sign Up" link so nobody is billed by default.
  protected readonly planTier = signal<Exclude<PlanTier, 'enterprise'>>('starter');

  /** Translated label for the plan the user is signing up for, used inside the plan banner. */
  protected readonly planLabel = computed(() => {
    // Read `lang()` so this recomputes when the language toggles.
    this.language.lang();
    return this.language.translate(
      this.planTier() === 'professional' ? 'signup.plan.professional' : 'signup.plan.starter',
    );
  });

  constructor() {
    if(this.driverSignup)this.selectedRole.set('driver');
    const requestedPlan = this.route.snapshot.queryParamMap.get('plan');
    this.planTier.set(requestedPlan === 'professional' ? 'professional' : 'starter');
  }

  protected selectRole(role: SignupRole): void {
    if(!this.driverSignup)this.selectedRole.set(role);
  }

  /** Maps a SignupRole to its translation-key stem under `signup.role.*`. Kept in
   * sync with the keys added to `translations.en.ts`/`translations.hi.ts`. */
  protected roleKey(role: SignupRole): string {
    switch (role) {
      case 'truck-owner':
        return 'truckOwner';
      default:
        return role;
    }
  }

  protected isFormReady(form: NgForm): boolean {
    return !this.submitting() && isSignupReady({
      formValid: form.valid === true,
      fullName: this.fullName(),
      mobile: this.mobile(),
      password: this.password(),
      confirmPassword: this.confirmPassword(),
      agreeTerms: this.agreeTerms(),
    });
  }

  protected updateMobile(value: string): void {
    this.mobile.set(value.replace(/\D/g, '').slice(0, 10));
    this.apiError.set('');
  }

  protected goToLogin(): void {
    this.router.navigate(['/auth/login'], { queryParams: { identifier: `+91${this.mobile()}` } });
  }

  protected submit(form: NgForm): void {
    if (this.submitting()) return;
    this.validationError.set('');
    this.apiError.set('');
    if (form.invalid) {
      form.form.markAllAsTouched();
      return;
    }
    if (this.password().length < 8) {
      this.validationError.set('signup.validation.passwordLength');
      return;
    }
    if (!/(?=.*[A-Za-z])(?=.*\d)/.test(this.password())) {
      this.validationError.set('signup.validation.passwordStrength');
      return;
    }
    if (this.password() !== this.confirmPassword()) {
      this.validationError.set('signup.validation.passwordMismatch');
      return;
    }
    if (!this.agreeTerms()) {
      this.validationError.set('signup.validation.termsRequired');
      return;
    }
    this.submitting.set(true);
    if (API_CONFIG.useBackend) {
      sessionStorage.setItem('transportseva.pending_signup', JSON.stringify({
        fullName: this.fullName().trim(), mobile: this.mobile(), email: this.email().trim(),
        password: this.password(), role: this.selectedRole(),...(this.driverSignup?{driver_invitation_token:this.invitationCode().trim()}:{}),
      }));
      sessionStorage.setItem('transportseva.pending_signup_role', this.selectedRole());
      (this.driverSignup?this.apiAuth.requestSignupOtp('+91'+this.mobile(),this.invitationCode().trim()):this.apiAuth.requestSignupOtp('+91'+this.mobile()))
        .pipe(timeout(30_000), takeUntilDestroyed(this.destroyRef), finalize(() => this.submitting.set(false))).subscribe({
        next: (data) => {
          if (data?.debug_otp) sessionStorage.setItem('transportseva.debug_otp', data.debug_otp);
          this.submitting.set(false);
          this.router.navigate(['/auth/otp-verification'], { queryParams: { next: 'signup' } });
        },
        error: (error) => {
          this.submitting.set(false);
          this.apiError.set(apiErrorMessage(error));
        },
      });
      return;
    }
    const identifier = this.email() || `+91${this.mobile()}`;
    this.auth.signup({ identifier, fullName: this.fullName().trim(), mobile: this.mobile(), email: this.email().trim(), password: this.password(), role: this.selectedRole(), planTier: this.planTier() }).subscribe(() => {
      this.submitting.set(false);
      this.router.navigate(['/auth/otp-verification'], { queryParams: { next: 'signup' } });
    });
  }
}
