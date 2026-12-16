import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {Subscription} from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ApiMarketplaceKycProfile, ApiMarketplaceService, MarketplaceKycStatus } from '../../../core/api/api-marketplace.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { formatDateTime } from '../../../core/utils/date-format';
import { SessionService } from '../../../core/services/session.service';
import { FleetComplianceReviewComponent } from '../../fleet/compliance/fleet-compliance-review.component';

type KycFilter = MarketplaceKycStatus | 'all';

@Component({
  selector: 'app-kyc-management',
  standalone: true,
  imports: [FormsModule,RouterLink, FleetComplianceReviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './kyc-management.component.html',
  styleUrl: './kyc-management.component.scss',
})
export class KycManagementComponent implements OnInit {
  private readonly destroy=inject(DestroyRef);private readonly route=inject(ActivatedRoute);private request?:Subscription;
  protected readonly focusedProfile=signal('');
  private readonly api = inject(ApiMarketplaceService);
  protected readonly session = inject(SessionService);
  protected readonly filter = signal<KycFilter>('pending');
  protected readonly profiles = signal<ApiMarketplaceKycProfile[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly actionUuid = signal<string | null>(null);
  protected readonly rejecting = signal<ApiMarketplaceKycProfile | null>(null);
  protected readonly rejectionNote = signal('');
  protected readonly downloading = signal<string | null>(null);

  ngOnInit(): void { this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params=>{this.request?.unsubscribe();this.profiles.set([]);this.rejecting.set(null);const id=params.get('profile')??'';this.focusedProfile.set(id);if(id&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)){this.loading.set(false);this.error.set('The selected KYC record is unavailable.');return;}this.load();}); }
  protected setFilter(filter: KycFilter): void { this.filter.set(filter); this.rejecting.set(null); this.load(); }
  protected displayDate(value?: string | null): string { return value ? formatDateTime(value) : '—'; }
  protected roleLabel(value?: string | null): string { return value === 'customer' || value === 'shipper' ? 'Shipper' : 'Fleet owner'; }
  protected openReject(profile: ApiMarketplaceKycProfile): void { this.rejectionNote.set(''); this.rejecting.set(profile); }
  protected cancelReject(): void { this.rejecting.set(null); this.rejectionNote.set(''); }
  protected approve(profile: ApiMarketplaceKycProfile): void { this.moderate(profile, 'approved'); }
  protected reject(): void {
    const profile = this.rejecting();
    if (!profile) return;
    if (this.rejectionNote().trim().length < 3) { this.error.set('Give the business a short reason for requesting changes.'); return; }
    this.moderate(profile, 'rejected', this.rejectionNote().trim());
  }
  protected download(profile: ApiMarketplaceKycProfile): void {
    if (this.downloading() || !this.session.canStaffAction('marketplace.kyc.document')) return;
    this.downloading.set(profile.uuid);
    this.error.set('');
    this.api.downloadMarketplaceKycDocument(profile.uuid).subscribe({
      next: (file) => { this.downloading.set(null); const url = URL.createObjectURL(file); const link = document.createElement('a'); link.href = url; link.download = profile.document_name; link.click(); URL.revokeObjectURL(url); },
      error: (error) => { this.downloading.set(null); this.error.set(apiErrorMessage(error, 'The KYC document could not be downloaded.')); },
    });
  }

  private load(): void {
    this.loading.set(true); this.error.set('');
    const filter = this.filter();
    this.request?.unsubscribe();const selected=this.focusedProfile();
    this.request=this.api.listMarketplaceKyc(selected||filter==='all'?undefined:filter,selected||undefined).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (profiles) => { this.profiles.set(profiles); this.loading.set(false); },
      error: (error) => { this.profiles.set([]);this.loading.set(false); this.error.set(apiErrorMessage(error, 'KYC submissions could not be loaded. Please retry.')); },
    });
  }

  private moderate(profile: ApiMarketplaceKycProfile, status: 'approved' | 'rejected', note = ''): void {
    if (this.actionUuid() || !this.session.canStaffAction('marketplace.kyc.moderate')) return;
    this.actionUuid.set(profile.uuid); this.error.set('');
    this.api.moderateMarketplaceKyc(profile.uuid, status, note).subscribe({
      next: () => { this.actionUuid.set(null); this.cancelReject(); this.load(); },
      error: (error) => { this.actionUuid.set(null); this.error.set(apiErrorMessage(error, 'The KYC decision could not be saved. Please retry.')); },
    });
  }
}
