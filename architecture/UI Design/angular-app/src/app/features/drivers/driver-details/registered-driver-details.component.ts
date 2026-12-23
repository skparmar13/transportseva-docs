import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap, timeout } from 'rxjs';
import { ApiMarketplaceDriver, ApiMarketplaceService } from '../../../core/api/api-marketplace.service';
import { SessionService } from '../../../core/services/session.service';
import { LanguageService } from '../../../core/i18n';
import { formatDate } from '../../../core/utils/date-format';
import {DriverCarrierLinksComponent} from '../../driver/carrier-links/driver-carrier-links.component';
import { AssetComplianceComponent } from '../../fleet/compliance/asset-compliance.component';

type State = { status: 'loading' | 'ready' | 'not-found' | 'forbidden' | 'error'; driver?: ApiMarketplaceDriver };

@Component({
  selector: 'app-registered-driver-details', standalone: true, imports: [RouterLink, AssetComplianceComponent,DriverCarrierLinksComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registered-driver-details.component.html',
})
export class RegisteredDriverDetailsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiMarketplaceService);
  protected readonly session = inject(SessionService);
  private readonly language = inject(LanguageService);
  private readonly refresh = new Subject<void>();
  private readonly destroy = inject(DestroyRef);
  private routeId = '';
  readonly confirming = signal(false);
  readonly saving = signal(false);
  readonly feedback = signal('');
  protected readonly listPath = computed(() => this.session.role() === 'truck-owner' ? 'drivers' : 'fleet/drivers');
  protected readonly state = toSignal(combineLatest([this.route.paramMap, this.refresh.pipe(startWith(undefined))]).pipe(
    switchMap(([params]) => {
      const uuid = params.get('id') ?? '';
      if (uuid !== this.routeId) this.feedback.set('');
      this.routeId = uuid;
      this.confirming.set(false);
      if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(uuid)) return of<State>({ status: 'not-found' });
      // The existing directory API enforces authenticated employer ownership.
      return this.api.listMarketplaceDrivers().pipe(
        map((drivers): State => {
          if (!Array.isArray(drivers)) throw new Error('Invalid driver directory');
          const driver = drivers.find((d) => d.uuid === uuid);
          return driver ? { status: 'ready', driver } : { status: 'not-found' };
        }),
        startWith<State>({ status: 'loading' }),
        catchError((error: HttpErrorResponse) => of<State>({ status: error.status === 403 ? 'forbidden' : 'error' })),
      );
    }),
  ), { initialValue: { status: 'loading' } as State });
  protected readonly date = formatDate;
  saveAvailability(): void {
    const driver = this.state().driver;
    if (!driver || driver.is_busy || !this.confirming() || this.saving()) return;
    const target = driver.status === 'available' ? 'inactive' : 'available';
    this.saving.set(true);
    const finish = (message: string) => {
      this.saving.set(false);
      if (this.routeId !== driver.uuid) return;
      this.feedback.set(message);
      this.reload();
    };
    this.api.setDriverAvailability(driver.uuid, driver.status, target)
      .pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
        next: () => finish(this.text('Driver availability updated.', 'ड्राइवर की उपलब्धता अपडेट हुई।')),
        error: (e: HttpErrorResponse) => finish(e.status === 409
          ? this.text('Availability or assignment changed. Check the current status.', 'उपलब्धता या आवंटन बदल गया है। वर्तमान स्थिति जाँचें।')
          : this.text('Could not confirm the change. Check the current status.', 'बदलाव की पुष्टि नहीं हुई। वर्तमान स्थिति जाँचें।'))
      });
  }
  protected text(en: string, hi: string): string { return this.language.lang() === 'hi' ? hi : en; }
  protected reload(): void { if (this.state().status !== 'loading') this.refresh.next(); }
}
