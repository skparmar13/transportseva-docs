import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, timeout } from 'rxjs';
import { ApiClientService, ApiEnvelope } from '../../../core/api/api-client.service';
import { LanguageService, TranslatePipe } from '../../../core/i18n';
import { GeoLocation } from '../../../core/models/location.model';
import { LocationPickerComponent } from '../../../shared/components/location-picker/location-picker.component';

interface RoutePage { rows: ManagedRoute[]; all: number; active: number; total: number; page: number; last_page: number }
interface ManagedRoute { id: number; version: number; origin: string; destination: string; originLocation?: GeoLocation; destinationLocation?: GeoLocation; distance: number; transit: string; status: 'Active' | 'Archived'; }

@Component({ selector: 'app-route-management', standalone: true, imports: [FormsModule, ModalComponent, TranslatePipe, LocationPickerComponent], changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './route-management.component.html' })
export class RouteManagementComponent {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  readonly data = signal<RoutePage | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly denied = signal(false);
  query = '';
  status = '';
  private search = '';
  private page = 1;

  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  private run<T>(request: Observable<ApiEnvelope<T>>, done: (value:T) => void) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const fail = (code: number) => {
      this.busy.set(false);
      if (code === 403 || code === 401) {
        this.data.set(null);
        this.editing.set(null);
        this.denied.set(true);
        this.error.set(this.tr('Route management access denied.', 'मार्ग प्रबंधन की अनुमति नहीं है।'));
      } else if (code === 409) {
        this.error.set(this.tr('This route already exists or has changed. Refresh before editing again.',
          'यह मार्ग पहले से मौजूद है या बदल गया है। फिर से संपादित करने से पहले रीफ़्रेश करें।'));
      } else if (code === 422) {
        this.error.set(this.tr('Check the cities, distance and transit estimate.', 'शहर, दूरी और यात्रा समय जाँचें।'));
      } else this.error.set(this.tr('Request failed. Refresh to check saved routes.', 'अनुरोध विफल हुआ। सहेजे गए मार्ग देखने के लिए रीफ़्रेश करें।'));
    };
    request.pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
      next: result => {
        if (!result.success || !result.data) return fail(0);
        this.busy.set(false);
        done(result.data);
      },
      error: e => fail(e.status)
    });
  }
  apply() { this.search = this.query.trim(); this.load(1); }
  load(page = this.page) {
    if (this.busy()) return;
    this.page = page;
    this.data.set(null);
    this.run(this.api.get<RoutePage>('admin/routes', {page, ...(this.search ? {search:this.search} : {}),
      ...(this.status ? {status:this.status} : {})}), data => {
      if (data.last_page > 0 && data.last_page < page) this.load(data.last_page);
      else this.data.set(data);
    });
  }
  protected readonly editing = signal<ManagedRoute | null>(null);
  protected readonly form = signal({ origin: '', destination: '', distance: '0', transit: '' });
  protected readonly originLocation = signal<GeoLocation | null>(null);
  protected readonly destinationLocation = signal<GeoLocation | null>(null);
  protected update(field: 'origin' | 'destination' | 'distance' | 'transit', value: string): void { this.form.update((form) => ({ ...form, [field]: value })); }
  protected create(): void { this.form.set({ origin: '', destination: '', distance: '', transit: '' }); this.originLocation.set(null); this.destinationLocation.set(null); this.editing.set({ id: 0, version: 0, origin: '', destination: '', distance: 0, transit: '', status: 'Active' }); }
  protected edit(route: ManagedRoute): void { this.form.set({ origin: route.originLocation?.label ?? route.origin, destination: route.destinationLocation?.label ?? route.destination, distance: String(route.distance), transit: route.transit }); this.originLocation.set(route.originLocation ?? null); this.destinationLocation.set(route.destinationLocation ?? null); this.editing.set(route); }
  constructor() { this.load(1); }
  protected save() {
    const current = this.editing();
    if (!current || this.busy()) return;
    const form = this.form();
    const origin = (this.originLocation()?.city || form.origin).trim();
    const destination = (this.destinationLocation()?.city || form.destination).trim();
    const distance = Number(form.distance);
    const transit = form.transit.trim();
    if (!origin || !destination || origin.toLowerCase() === destination.toLowerCase() ||
        !Number.isInteger(distance) || distance < 1 || distance > 50000 || !transit) {
      this.error.set(this.tr('Enter different cities, a whole distance of 1–50,000 km and a transit estimate.',
        'अलग शहर, 1–50,000 किमी की पूर्णांक दूरी और अनुमानित समय दर्ज करें।'));
      return;
    }
    const body = {origin, destination, distance, transit};
    const request = current.id
      ? this.api.patch('admin/routes/' + current.id, {...body, version: current.version})
      : this.api.post('admin/routes', body);
    this.run(request, () => {
      this.editing.set(null);
      if (!current.id) { this.query = this.status = ''; this.apply(); }
      else this.load();
    });
  }
  protected toggle(route: ManagedRoute) {
    this.run(this.api.patch('admin/routes/' + route.id, {
      version: route.version, status: route.status === 'Active' ? 'Archived' : 'Active'
    }), () => this.load());
  }
}
