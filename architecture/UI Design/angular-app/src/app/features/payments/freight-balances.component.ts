import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { SessionService } from '../../core/services/session.service';

type Side = 'payable' | 'receivable';
const amounts = ['basis', 'cargo_offset', 'adjusted_basis', 'confirmed', 'reported', 'disputed', 'unpaid', 'available'] as const;
interface Balance {
  booking_uuid: string;
  booking_reference: string;
  direction: Side;
  booking_disputed: boolean;
  allocation: 'gross' | 'net' | 'unconfigured';
  needs_review: boolean;
  paise: Record<typeof amounts[number], number> | null;
}
interface BalancePage { rows: Balance[]; page: number; last_page: number; total: number }

@Component({
  selector: 'app-freight-balances',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="desc">{{ tr('Pending and disputed reports remain unpaid. They reduce the amount available for a new report. Approved cargo offsets reduce freight due.',
      'लंबित और विवादित रिपोर्ट बकाया में शामिल हैं। ये नई रिपोर्ट की उपलब्ध राशि घटाती हैं। स्वीकृत माल समायोजन से देय भाड़ा घटता है।') }}</p>
    <div class="controls">
      @for (side of filters; track side) {
        <button type="button" class="btn btn-sm" [class.btn-primary]="filter === side" [class.btn-outline]="filter !== side"
          [attr.aria-pressed]="filter === side" [disabled]="loading()" (click)="load(1, side)">{{ label(side) }}</button>
      }
      <button class="btn btn-outline btn-sm" type="button" [disabled]="loading()" (click)="load(page)">{{ tr('Refresh','रीफ़्रेश') }}</button>
    </div>
    @if (loading()) { <p role="status">{{ tr('Loading balances…','शेष राशि लोड हो रही है…') }}</p> }
    @else if (result(); as data) {
      @for (row of data.rows; track row.booking_uuid) {
        <article class="card card-body" data-booking-balance>
          <header>
            <a [routerLink]="bookingPath" [queryParams]="{ booking: row.booking_uuid }">{{ row.booking_reference }}</a>
            <span>{{ label(row.direction) }}</span>
            @if (row.booking_disputed) { <span class="status-pill status-pending">{{ tr('Booking under dispute','बुकिंग विवादित है') }}</span> }
            @if (row.paise; as p) { <strong>{{ tr('Outstanding','बकाया') }} · {{ money(p.unpaid) }}</strong> }
          </header>
          @if (row.paise; as p) {
            <dl>
              <div><dt>{{ row.allocation === 'net' ? tr('Net freight','शुद्ध भाड़ा') : tr('Gross freight','कुल भाड़ा') }}</dt><dd>{{ money(p.basis) }}</dd></div>
              <div><dt>{{ tr('Cargo offset','माल समायोजन') }}</dt><dd>{{ money(p.cargo_offset) }}</dd></div>
              <div><dt>{{ tr('Adjusted freight','समायोजित भाड़ा') }}</dt><dd>{{ money(p.adjusted_basis) }}</dd></div>
              <div><dt>{{ tr('Confirmed payments','पुष्ट भुगतान') }}</dt><dd>{{ money(p.confirmed) }}</dd></div>
              <div><dt>{{ tr('Pending confirmation','पुष्टि लंबित') }}</dt><dd>{{ money(p.reported) }}</dd></div>
              <div><dt>{{ tr('Disputed receipts','विवादित रसीदें') }}</dt><dd>{{ money(p.disputed) }}</dd></div>
              <div><dt>{{ tr('Unreserved balance','अनारक्षित बकाया') }}</dt><dd>{{ money(p.available) }}</dd></div>
            </dl>
          } @else {
            <p>{{ row.needs_review ? tr('Amounts need reconciliation.','राशियों का मिलान आवश्यक है।') : tr('Freight allocation is not configured.','भाड़ा आवंटन निर्धारित नहीं है।') }}</p>
          }
        </article>
      } @empty { <p>{{ tr('No matching bookings.','कोई बुकिंग नहीं मिली।') }}</p> }
      @if (data.last_page > 1 || page > 1) {
        <div class="controls">
          <button class="btn btn-outline btn-sm" [disabled]="page <= 1" (click)="load(page-1)">{{ tr('Previous','पिछला') }}</button>
          {{ page }} / {{ data.last_page }}
          <button class="btn btn-outline btn-sm" [disabled]="page >= data.last_page" (click)="load(page+1)">{{ tr('Next','अगला') }}</button>
        </div>
      }
    } @else { <p role="alert">{{ tr('Unable to load balances. Please refresh.','शेष राशि लोड नहीं हुई। कृपया रीफ़्रेश करें।') }}</p> }
  `,
  styles: [`
    header,.controls { display:flex; gap:12px; flex-wrap:wrap; align-items:center }
    .controls,article { margin:16px 0 }
    article { padding:18px; overflow-wrap:anywhere }
    a { text-decoration:underline; font-weight:600 }
    strong { margin-inline-start:auto; font-size:18px }
    dl { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(165px,100%),1fr)); gap:16px; margin:18px 0 0 }
    dt { font-size:13px; color:var(--color-text-muted) }
    dd { margin:4px 0 0; font-weight:600; font-variant-numeric:tabular-nums }
  `],
})
export class FreightBalancesComponent {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  readonly bookingPath = [this.session.portal().basePath, this.session.role() === 'transporter' ? 'requests' : 'bookings'];
  readonly filters = ['', 'payable', 'receivable'] as const;
  readonly result = signal<BalancePage | null>(null);
  readonly loading = signal(false);
  page = 1;
  filter: Side | '' = '';

  constructor() { this.load(1); }
  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  label(side: Side | '') {
    return side === 'payable' ? this.tr('Payable','देय') : side === 'receivable' ? this.tr('Receivable','प्राप्य') : this.tr('All','सभी');
  }
  money(paise: number) {
    return '₹' + Math.floor(paise / 100).toLocaleString('en-IN') + '.' + String(paise % 100).padStart(2, '0');
  }
  load(page: number, side = this.filter) {
    if (this.loading()) return;
    this.page = page;
    this.filter = side;
    this.loading.set(true);
    this.result.set(null);
    this.api.get<BalancePage>('account/freight-balances', { page, ...(side ? { direction: side } : {}) })
      .pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
        next: ({ success, data }) => {
          if (success && data?.page === page && Number.isInteger(data.last_page) && data.last_page > 0 &&
              Array.isArray(data.rows) && data.rows.every(row => row?.booking_uuid && row.booking_reference &&
                ['payable', 'receivable'].includes(row.direction) && (!side || row.direction === side) &&
                (row.paise === null ? row.needs_review || row.allocation === 'unconfigured' :
                  !row.needs_review && ['gross', 'net'].includes(row.allocation) &&
                  amounts.every(key => Number.isSafeInteger(row.paise?.[key]) && row.paise![key] >= 0)))) {
            this.result.set(data);
          }
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
