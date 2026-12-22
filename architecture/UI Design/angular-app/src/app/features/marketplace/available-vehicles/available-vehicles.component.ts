import { BusinessKycBadgeComponent } from '../business-kyc-badge.component';
import { SafetyReportComponent } from '../safety/safety-report.component';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, timeout } from 'rxjs';
import { ApiClientService, ApiEnvelope } from '../../../core/api/api-client.service';
import { ApiMarketplaceService, ApiMarketplaceVehicle } from '../../../core/api/api-marketplace.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { LanguageService } from '../../../core/i18n';
import { SessionService } from '../../../core/services/session.service';
import { formatDate } from '../../../core/utils/date-format';

type View = 'board' | 'mine' | 'invitations';
interface Offer {
  provider_kyc_approved?: boolean; poster_kyc_approved?: boolean;
  uuid: string; pickup_city: string; drop_city: string; available_on: string; vehicle_type: string;
  capacity_tons?: string; registration_number?: string; visible?: boolean;
  invitation_uuid?: string; load_uuid?: string; load_reference?: string; weight_tons?: string; material?: string;
}
interface Match { uuid: string; load_reference: string; material: string; weight_tons: string }
interface Page<T> { rows: T[]; page: number; last_page: number; total: number }

@Component({
  standalone: true, imports: [SafetyReportComponent, BusinessKycBadgeComponent, FormsModule, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './available-vehicles.component.html', styleUrl: './available-vehicles.component.scss',
})
export class AvailableVehiclesComponent {
  private readonly api = inject(ApiClientService);
  private readonly fleet = inject(ApiMarketplaceService);
  private readonly language = inject(LanguageService);
  private readonly destroy = inject(DestroyRef);
  readonly session = inject(SessionService);
  readonly provider = this.session.role() !== 'shipper';
  readonly poster = this.session.role() !== 'truck-owner';
  readonly base = this.session.portal().basePath;
  readonly date = formatDate;
  readonly today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
  readonly types = ['Open Body Truck', '20ft Container', '32ft Trailer', 'Mini Truck', 'Tanker', 'Trailer (Flatbed)'];
  readonly view = signal<View>(this.poster ? 'board' : 'mine');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly page = signal<Page<Offer> | null>(null);
  readonly vehicles = signal<ApiMarketplaceVehicle[] | null>(null);
  readonly selected = signal<Offer | null>(null);
  readonly matches = signal<Page<Match> | null>(null);
  readonly withdrawing = signal('');
  filters: Record<string, string> = {};
  private applied: Record<string, string> = {};
  draft = this.newDraft();

  constructor() { this.refresh(); }
  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  private newDraft() { return { vehicle_uuid: '', pickup_city: '', drop_city: '', available_on: this.today }; }
  private run<T>(request: Observable<T>, done: (value: T) => void) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    request.pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
      next: value => { this.busy.set(false); done(value); },
      error: err => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, this.tr('Request failed. Refresh and try again.', 'अनुरोध विफल। रीफ़्रेश करके पुनः प्रयास करें।')));
      },
    });
  }
  private read<T>(path: string, params: Record<string,string | number>, done: (page: Page<T>) => void) {
    this.run(this.api.get<Page<T>>(path, params), res => {
      if (!res.success || !Array.isArray(res.data?.rows) || res.data.page !== params['page'] || !Number.isInteger(res.data.last_page)) {
        this.error.set(this.tr('Invalid response. Please refresh.', 'कृपया रीफ़्रेश करें।'));
      } else done(res.data);
    });
  }
  refresh(page = 1, view = this.view()) {
    if (this.busy()) return;
    this.view.set(view);
    this.selected.set(null);
    this.matches.set(null);
    this.withdrawing.set('');
    this.vehicles.set(null);
    this.page.set(null);
    this.read<Offer>('vehicle-listings', { view, page, ...(view === 'board' ? this.applied : {}) }, data => {
      if (page > data.last_page && data.last_page > 0) this.refresh(data.last_page);
      else this.page.set(data);
    });
  }
  search(clear = false) {
    if (clear) this.filters = {};
    this.applied = Object.fromEntries(Object.entries(this.filters).filter(([,v]) => v != null && String(v).trim() !== ''));
    this.refresh();
  }
  startListing() {
    this.withdrawing.set('');
    this.draft = this.newDraft();
    this.run(this.fleet.listMarketplaceVehicles(), rows => this.vehicles.set(rows.filter(v =>
      v.status === 'available' && !v.is_busy && Number(v.capacity_tons) > 0 && this.types.includes(v.vehicle_type))));
  }
  private saved(res: ApiEnvelope<unknown>, message: string) {
    if (!res.success) { this.error.set(this.tr('Could not save. Please refresh.', 'सहेजा नहीं गया। रीफ़्रेश करें।')); return; }
    this.refresh(this.view() === 'mine' ? 1 : this.page()?.page);
    this.notice.set(message);
  }
  publish() {
    this.run(this.api.post('vehicle-listings', this.draft), res =>
      this.saved(res, this.tr('Vehicle listed.', 'वाहन सूचीबद्ध हुआ।')));
  }
  withdraw(row: Offer) {
    if (this.withdrawing() !== row.uuid) return;
    this.run(this.api.delete('vehicle-listings/' + row.uuid), res =>
      this.saved(res, this.tr('Listing withdrawn.', 'सूची से वाहन हटाया गया।')));
  }
  choose(row: Offer, page = 1) {
    this.selected.set(row);
    this.matches.set(null);
    this.read<Match>('vehicle-listings/' + row.uuid + '/loads', { page }, data => this.matches.set(data));
  }
  invite(row: Offer, load: Match) {
    if (this.selected()?.uuid !== row.uuid || !this.matches()?.rows.some(m => m.uuid === load.uuid)) return;
    this.run(this.api.post('vehicle-listings/' + row.uuid + '/invitations', { load_uuid: load.uuid }),
      res => this.saved(res, this.tr('Invitation sent. The provider can now apply.', 'निमंत्रण भेजा गया। अब प्रदाता आवेदन कर सकता है।')));
  }
}
