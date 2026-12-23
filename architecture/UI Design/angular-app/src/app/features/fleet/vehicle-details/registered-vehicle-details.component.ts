import { ChangeDetectionStrategy, Component, computed, inject, signal, DestroyRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap, timeout } from 'rxjs';
import { ApiMarketplaceService, ApiMarketplaceVehicle } from '../../../core/api/api-marketplace.service';
import { SessionService } from '../../../core/services/session.service';
import { LanguageService, TranslatePipe } from '../../../core/i18n';
import { formatDateTime } from '../../../core/utils/date-format';
import { AssetComplianceComponent } from '../compliance/asset-compliance.component';

type ManualStatus = Exclude<ApiMarketplaceVehicle['status'], 'on_trip'>;
type VehicleState = {
  status: 'loading' | 'ready' | 'not-found' | 'forbidden' | 'error';
  vehicle?: ApiMarketplaceVehicle;
};

/** Backend-only view: no prototype records or browser-only mutation actions. */
@Component({
  selector: 'app-registered-vehicle-details',
  standalone: true,
  imports: [RouterLink, TranslatePipe, AssetComplianceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registered-vehicle-details.component.html',
})
export class RegisteredVehicleDetailsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiMarketplaceService);
  protected readonly session = inject(SessionService);
  private readonly refresh = new Subject<void>();
  private readonly destroy = inject(DestroyRef);
  private readonly lang = inject(LanguageService);
  readonly saving = signal(false);
  readonly pending = signal<ManualStatus | null>(null);
  readonly feedback = signal('');
  readonly choices: ManualStatus[] = ['available', 'maintenance', 'inactive'];
  tr(en: string, hi: string) { return this.lang.lang() === 'hi' ? hi : en; }
  label(status: ManualStatus) {
    return {available: this.tr('Available','उपलब्ध'), maintenance: this.tr('Maintenance','रखरखाव'),
      inactive: this.tr('Offline','ऑफ़लाइन')}[status];
  }
  editable(v: ApiMarketplaceVehicle) {
    return !v.is_busy && !v.assigned_booking_uuid && v.status !== 'on_trip'
      && v.availability_status !== 'reserved' && v.availability_status !== 'on_trip';
  }
  save() {
    const vehicle = this.vehicle();
    const target = this.pending();
    if (!vehicle || !target || vehicle.status === 'on_trip' || !this.editable(vehicle)
      || target === vehicle.status || this.saving()) return;
    this.saving.set(true);
    this.feedback.set('');
    const finish = (message: string) => {
      this.saving.set(false);
      if (this.routeId !== vehicle.uuid) return;
      this.feedback.set(message);
      this.reload();
    };
    this.api.setVehicleAvailability(vehicle.uuid, vehicle.status, target)
      .pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
        next: () => finish(this.tr('Availability updated.', 'उपलब्धता अपडेट हो गई।')),
        error: (e: HttpErrorResponse) => finish(e.error?.errors?.applications
          ? this.tr('Withdraw open applications for this vehicle first.', 'पहले इस वाहन के खुले आवेदन वापस लें।')
          : this.tr('Could not confirm the change. Check the current status.', 'बदलाव की पुष्टि नहीं हुई। वर्तमान स्थिति जाँचें।'))
      });
  }
  private routeId = '';
  protected readonly listPath = computed(() => this.session.role() === 'truck-owner' ? 'vehicles' : 'fleet');
  protected readonly state = toSignal(combineLatest([
    this.route.paramMap, this.refresh.pipe(startWith(undefined)),
  ]).pipe(switchMap(([params]) => {
    const uuid = params.get('id') ?? '';
    if (uuid !== this.routeId) this.feedback.set('');
    this.routeId = uuid;
    this.pending.set(null);
    // Reject prototype IDs/malformed links instead of looking them up in sample data.
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(uuid)) {
      return of<VehicleState>({ status: 'not-found' });
    }
    return this.api.getMarketplaceVehicle(uuid).pipe(
      map((vehicle): VehicleState => ({ status: 'ready', vehicle })),
      startWith<VehicleState>({ status: 'loading' }),
      catchError((error: HttpErrorResponse) => of<VehicleState>({
        status: error.status === 404 ? 'not-found' : error.status === 403 ? 'forbidden' : 'error',
      })),
    );
  })), { initialValue: { status: 'loading' } as VehicleState });

  protected readonly vehicle = computed(() => this.state().vehicle);
  protected readonly availabilityKey = computed(() => {
    const v = this.vehicle();
    const status = v?.availability_status ?? v?.status;
    return ({ available: 'status.vehicleLive.idle', reserved: 'status.vehicleLive.reserved',
      on_trip: 'status.vehicleLive.onTrip', maintenance: 'status.vehicleLive.maintenance',
      inactive: 'status.vehicleLive.offline' } as Record<string, string>)[status ?? ''] ?? 'common.dash';
  });
  protected readonly dateTime = formatDateTime;

  protected reload(): void {
    if (this.state().status !== 'loading') this.refresh.next();
  }
}
