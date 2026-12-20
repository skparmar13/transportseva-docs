import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { SessionService } from '../../core/services/session.service';
import { formatDateTime } from '../../core/utils/date-format';

const states = {
  awaiting_payment: ['Awaiting payment', 'भुगतान लंबित'],
  paid: ['Paid', 'भुगतान हुआ'],
  refund_pending: ['Refund pending', 'रिफ़ंड लंबित'],
  refunded: ['Refunded', 'रिफ़ंड हुआ'],
  forfeiture_pending: ['Forfeiture pending', 'जब्ती लंबित'],
  forfeited: ['Forfeited', 'जब्त'],
} as const;
const decisions = {
  pending: ['Decision pending', 'निर्णय लंबित'],
  refund: ['Refund', 'रिफ़ंड'],
  retain: ['Retain', 'राशि रोकना'],
  no_action: ['No action', 'कोई कार्रवाई नहीं'],
} as const;
type Status = keyof typeof states;
interface TokenRow {
  uuid: string;
  booking_uuid: string;
  booking_reference: string;
  party_role: 'owner' | 'provider';
  amount: string;
  currency: string;
  status: Status;
  refund_status: 'completed' | 'pending' | 'not_completed' | null;
  refund_amount: string | null;
  admin_decision: keyof typeof decisions | null;
  decision_at: string | null;
  created_at: string;
  updated_at: string;
}
interface TokenPage { rows: TokenRow[]; page: number; last_page: number; total: number }

@Component({
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-toolbar">
      <h1>{{ tr('Booking tokens','बुकिंग टोकन') }}</h1>
      <a class="btn btn-outline" routerLink="../">{{ tr('Platform fees','प्लेटफ़ॉर्म शुल्क') }}</a>
    </div>
    <p class="desc">{{ tr('Your token orders, most recently updated first. An admin decision alone does not complete a refund or forfeiture.',
      'आपके टोकन ऑर्डर, नवीनतम अपडेट पहले। केवल प्रशासनिक निर्णय से रिफ़ंड या जब्ती पूरी नहीं होती।') }}</p>
    <div class="controls">
      <label>{{ tr('Order status','ऑर्डर की स्थिति') }}
        <select #status [disabled]="loading()" (change)="load(1, status.value)">
          <option value="">{{ tr('All statuses','सभी स्थितियाँ') }}</option>
          @for (key of statuses; track key) { <option [value]="key">{{ statusLabel(key) }}</option> }
        </select>
      </label>
      <button type="button" class="btn btn-outline btn-sm" [disabled]="loading()" (click)="load(page)">{{ tr('Refresh','रीफ़्रेश') }}</button>
      @if (result(); as data) { <span role="status">{{ tr('Orders','ऑर्डर') }} · {{ data.total }}</span> }
    </div>
    @if (loading()) { <p role="status">{{ tr('Loading token orders…','टोकन ऑर्डर लोड हो रहे हैं…') }}</p> }
    @else if (result(); as data) {
      @for (row of data.rows; track row.uuid) {
        <article class="card card-body" data-token-order>
          <header>
            <a [routerLink]="bookingPath" [queryParams]="{ booking: row.booking_uuid }">{{ row.booking_reference }}</a>
            <span>{{ row.party_role === 'owner' ? tr('Load poster','लोड पोस्टकर्ता') : tr('Carrier','वाहक') }}</span>
            <strong>{{ money(row.amount, row.currency) }}</strong>
            <span class="status-pill" [class.status-delivered]="row.status === 'paid' || row.status === 'refunded'"
              [class.status-pending]="row.status.endsWith('_pending') || row.status === 'awaiting_payment'">{{ statusLabel(row.status) }}</span>
          </header>
          <div class="dates">
            <span>{{ tr('Order created','ऑर्डर बनाया गया') }} · {{ date(row.created_at) }}</span>
            <span>{{ tr('Last updated','अंतिम अपडेट') }} · {{ date(row.updated_at) }}</span>
          </div>
          @if (row.refund_status === 'not_completed') {
            <p data-refund>{{ tr('The last refund attempt did not complete.','पिछला रिफ़ंड प्रयास पूरा नहीं हुआ।') }}</p>
          } @else if (row.refund_status) {
            <p data-refund>{{ row.refund_status === 'completed' ? tr('Amount refunded','वापस की गई राशि') : tr('Refund requested','अनुरोधित रिफ़ंड') }}
              · {{ row.refund_amount === null ? tr('Amount unavailable','राशि उपलब्ध नहीं') : money(row.refund_amount, row.currency) }}</p>
          }
          @if (row.admin_decision; as decision) {
            <p data-token-decision>{{ tr('Admin decision','प्रशासनिक निर्णय') }} · {{ decisionLabel(decision) }}
              @if (row.decision_at) { · {{ date(row.decision_at) }} }
            </p>
          }
        </article>
      } @empty { <p>{{ tr('No matching token orders.','कोई मेल खाता टोकन ऑर्डर नहीं मिला।') }}</p> }
      @if (data.last_page > 1 || page > 1) {
        <div class="controls">
          <button class="btn btn-outline btn-sm" [disabled]="page <= 1" (click)="load(page-1)">{{ tr('Previous','पिछला') }}</button>
          {{ page }} / {{ data.last_page }}
          <button class="btn btn-outline btn-sm" [disabled]="page >= data.last_page" (click)="load(page+1)">{{ tr('Next','अगला') }}</button>
        </div>
      }
    } @else { <p role="alert">{{ tr('Could not load token orders. Please refresh.','टोकन ऑर्डर लोड नहीं हुए। कृपया रीफ़्रेश करें।') }}</p> }
  `,
  styles: [`
    header,.controls,.dates { display:flex; align-items:center; gap:12px; flex-wrap:wrap }
    .controls,article { margin:16px 0 }
    select { padding:8px; margin-inline-start:6px; border:1px solid var(--color-border); border-radius:8px }
    article { padding:18px; overflow-wrap:anywhere }
    article a { font-weight:600; text-decoration:underline }
    strong { margin-inline-start:auto; font-variant-numeric:tabular-nums }
    .dates { margin-top:10px; font-size:13px; color:var(--color-text-muted) }
    article p { margin:10px 0 0 }
  `],
})
export class TokenHistoryComponent {
  private readonly api = inject(ApiClientService);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  private readonly destroy = inject(DestroyRef);
  readonly bookingPath = [this.session.portal().basePath, this.session.role() === 'transporter' ? 'requests' : 'bookings'];
  readonly date = formatDateTime;
  readonly statuses = Object.keys(states) as Status[];
  readonly result = signal<TokenPage | null>(null);
  readonly loading = signal(false);
  page = 1;
  private filter = '';
  constructor() { this.load(1); }
  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  statusLabel(key: Status) { return states[key][this.language.lang() === 'hi' ? 1 : 0]; }
  decisionLabel(key: keyof typeof decisions) { return decisions[key][this.language.lang() === 'hi' ? 1 : 0]; }
  money(value: string, currency: string) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(value));
  }
  private valid(row: TokenRow) {
    const amount = (value: string) => typeof value === 'string' && /^\d+(\.\d{1,2})?$/.test(value);
    return row?.uuid && row.booking_uuid && row.booking_reference && ['owner','provider'].includes(row.party_role)
      && this.statuses.includes(row.status) && (!this.filter || row.status === this.filter)
      && /^[A-Z]{3}$/.test(row.currency) && amount(row.amount)
      && (row.admin_decision === null || Object.prototype.hasOwnProperty.call(decisions, row.admin_decision))
      && (row.refund_amount === null || amount(row.refund_amount))
      && (row.status === 'refunded' ? row.refund_status === 'completed' :
          row.status === 'refund_pending' ? row.refund_status === 'pending' :
          row.refund_status === null || (row.status === 'paid' && row.refund_status === 'not_completed'));
  }
  load(page: number, status = this.filter) {
    if (this.loading()) return;
    this.loading.set(true);
    this.result.set(null);
    this.page = page;
    this.filter = status;
    this.api.get<TokenPage>('account/booking-tokens', { page, ...(status ? { status } : {}) })
      .pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
        next: ({ success, data }) => {
          if (success && data?.page === page && Number.isInteger(data.last_page) && data.last_page >= 1 &&
              Number.isInteger(data.total) && data.total >= 0 && Array.isArray(data.rows) && data.rows.every(row => this.valid(row))) {
            this.result.set(data);
          }
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
