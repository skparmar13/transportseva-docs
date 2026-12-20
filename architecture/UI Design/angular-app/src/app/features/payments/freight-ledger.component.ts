import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { SessionService } from '../../core/services/session.service';
import { formatDate, formatDateTime } from '../../core/utils/date-format';
import { FreightBalancesComponent } from './freight-balances.component';

type Direction = 'sent' | 'received';
interface LedgerPage {
  totals: Record<Direction, string> & Record<'recipient' | 'reviewed' | 'released', Record<Direction, string>>;
  rows: {
    uuid: string; booking_uuid: string; booking_reference: string;
    direction: Direction; amount: string; transfer_date: string; confirmed_at: string;
    source: 'recipient' | 'reviewed'; original_finding: string | null; corrections: number; released: string;
  }[];
  page: number;
  last_page: number;
  total: number;
}

@Component({
  standalone: true,
  imports: [RouterLink, FreightBalancesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-toolbar">
      <div>
        <h1>{{ tr('Freight ledger','भाड़ा बही') }}</h1>
      </div>
      <a class="btn btn-outline" routerLink="../">{{ tr('Platform fees','प्लेटफ़ॉर्म शुल्क') }}</a>
    </div>
    <div class="controls">
      <button type="button" class="btn" [class.btn-primary]="!balances()" [attr.aria-pressed]="!balances()" (click)="balances.set(false)">{{ tr('Payment history','भुगतान इतिहास') }}</button>
      <button type="button" class="btn" [class.btn-primary]="balances()" [attr.aria-pressed]="balances()" (click)="balances.set(true)">{{ tr('Booking balances','बुकिंग शेष') }}</button>
    </div>
    @if (balances()) {
      <app-freight-balances />
    } @else {
    <p class="desc">{{ tr('Totals include recipient confirmations and current admin findings. Released amounts are excluded and do not indicate a refund.',
      'कुल में प्राप्तकर्ता की पुष्टि और प्रशासन के वर्तमान निर्णय शामिल हैं। मुक्त राशि कुल में शामिल नहीं है और इसका मतलब रिफ़ंड नहीं है।') }}</p>
    <div class="controls">
      @for (item of filters; track item) {
        <button type="button" class="btn btn-sm" [class.btn-primary]="direction() === item"
          [class.btn-outline]="direction() !== item" [attr.aria-pressed]="direction() === item"
          [disabled]="loading()" (click)="load(1,item)">{{ label(item) }}</button>
      }
      <button type="button" class="btn btn-outline btn-sm" [disabled]="loading()" (click)="load(page)">{{ tr('Refresh','रीफ़्रेश') }}</button>
    </div>
    @if (loading()) { <p role="status">{{ tr('Loading ledger…','बही लोड हो रही है…') }}</p> }
    @else if (ledger(); as data) {
      <div class="totals">
        @for (key of sides; track key) {
          <section class="card card-body">
            {{ label(key) }} · {{ tr('All bookings','सभी बुकिंग') }}
            <strong class="kpi-value">{{ money(data.totals[key]) }}</strong>
            <div>{{ tr('Confirmed by recipient','प्राप्तकर्ता द्वारा पुष्टि') }} · {{ money(data.totals.recipient[key]) }}</div>
            <div>{{ tr('Verified by admin','प्रशासन द्वारा सत्यापित') }} · {{ money(data.totals.reviewed[key]) }}</div>
            <div>{{ tr('Released from review','समीक्षा में मुक्त राशि') }} · {{ money(data.totals.released[key]) }}</div>
          </section>
        }
      </div>
      <div class="card card-body">
        @for (row of data.rows; track row.uuid) {
          <article>
            <div>
              <a [routerLink]="bookingPath" [queryParams]="{ booking: row.booking_uuid, receipt: row.source === 'reviewed' ? row.uuid : null }">{{ row.booking_reference }}</a>
              <div>{{ tr('Transfer','भुगतान') }} · {{ date(row.transfer_date) }}</div>
              @if (row.source === 'reviewed') {
                <div>{{ tr('Admin review','प्रशासनिक समीक्षा') }} · {{ dateTime(row.confirmed_at) }}</div>
                @if (row.corrections && row.original_finding !== null) {
                  <div>{{ tr('Original finding','मूल निर्णय') }} · {{ money(row.original_finding) }}
                    · {{ tr('Approved corrections','स्वीकृत सुधार') }} · {{ row.corrections }}</div>
                }
                <div>{{ tr('Released from review','समीक्षा में मुक्त राशि') }} · {{ money(row.released) }}</div>
              } @else {
                <div>{{ tr('Confirmed by recipient','प्राप्तकर्ता द्वारा पुष्टि') }} · {{ dateTime(row.confirmed_at) }}</div>
              }
            </div>
            <strong>{{ label(row.direction) }} · {{ money(row.amount) }}</strong>
          </article>
        } @empty { <p>{{ tr('No ledger entries for this filter.','इस फ़िल्टर में कोई प्रविष्टि नहीं है।') }}</p> }
        @if (data.last_page > 1 || data.page > 1) {
          <div class="controls">
            <button class="btn btn-outline btn-sm" [disabled]="page <= 1" (click)="load(page-1)">{{ tr('Previous','पिछला') }}</button>
            {{ page }} / {{ data.last_page }}
            <button class="btn btn-outline btn-sm" [disabled]="page >= data.last_page" (click)="load(page+1)">{{ tr('Next','अगला') }}</button>
          </div>
        }
      </div>
    } @else {
      <p role="alert">{{ tr('Could not load the ledger. Please refresh.','बही लोड नहीं हुई। कृपया रीफ़्रेश करें।') }}</p>
    }
    }
  `,
  styles: [`
    .controls,.totals,article { display:flex; align-items:center; flex-wrap:wrap; gap:12px; margin:16px 0 }
    .totals section { flex:1 1 220px; padding:18px }
    .kpi-value { display:block; margin-top:6px }
    article { justify-content:space-between; padding:12px 0; overflow-wrap:anywhere }
    article + article { border-top:1px solid var(--color-border) }
    article a { font-weight:600; text-decoration:underline }
    article div div { color:var(--color-text-muted); font-size:13px; margin-top:4px }
  `],
})
export class FreightLedgerComponent {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  readonly bookingPath = [this.session.portal().basePath, this.session.role() === 'transporter' ? 'requests' : 'bookings'];
  readonly ledger = signal<LedgerPage | null>(null);
  readonly balances = signal(false);
  readonly loading = signal(false);
  readonly direction = signal<Direction | ''>('');
  readonly sides = ['sent', 'received'] as const;
  readonly filters = ['', ...this.sides] as const;
  readonly date = formatDate;
  readonly dateTime = formatDateTime;
  page = 1;

  constructor() { this.load(1); }

  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  label(value: Direction | '') {
    return value === 'sent' ? this.tr('Sent','भेजा') : value === 'received' ? this.tr('Received','प्राप्त') : this.tr('All','सभी');
  }

  money(amount: string) {
    const [whole, fraction = '00'] = amount.split('.');
    return '₹' + BigInt(whole).toLocaleString('en-IN') + '.' + fraction.padEnd(2, '0');
  }

  load(page: number, direction = this.direction()) {
    if (this.loading()) return;
    this.page = page;
    this.direction.set(direction);
    this.loading.set(true);
    this.ledger.set(null);
    this.api.get<LedgerPage>('account/freight-ledger', { page, ...(direction ? { direction } : {}) })
      .pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
        next: ({ success, data }) => {
          const valid = (v: unknown) => typeof v === 'string' && /^\d+(\.\d{1,2})?$/.test(v);
          if (success && data?.page === page && Number.isInteger(data.last_page) && data.last_page >= 1 &&
              this.sides.every(side => valid(data.totals?.[side]) && valid(data.totals.recipient?.[side]) &&
                valid(data.totals.reviewed?.[side]) && valid(data.totals.released?.[side])) && Array.isArray(data.rows) &&
              data.rows.every(row => valid(row?.amount) && this.sides.includes(row.direction) && row.booking_uuid &&
                (row.source === 'recipient' || (row.source === 'reviewed' && row.uuid && valid(row.original_finding) &&
                  valid(row.released) && Number.isInteger(row.corrections) && row.corrections >= 0)))) {
            this.ledger.set(data);
          }
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
