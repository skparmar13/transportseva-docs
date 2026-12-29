import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, timeout } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { formatDateTime } from '../../core/utils/date-format';

interface TokenReview {
  booking_reference: string;
  dispute_uuid: string;
  decided_at: string | null;
  party: string;
  decision: string;
  payment: string;
  amount: string | null;
  currency: string | null;
  attempts: number;
}
interface TokenPage { items: TokenReview[]; total: number; page: number; last_page: number }

@Component({
  standalone: true,
  imports: [FormsModule],
  templateUrl: './token-review.component.html',
  styleUrl: './token-review.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenReviewComponent {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  readonly data = signal<TokenPage | null>(null);
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly date = formatDateTime;
  readonly decisions = ['follow_up', 'all', 'pending', 'refund', 'retain', 'no_action'];
  readonly payments = ['awaiting_payment', 'paid', 'refund_pending', 'refund_failed', 'refunded',
    'forfeiture_pending', 'forfeited', 'missing', 'ambiguous'];
  readonly labels: Record<string, [string, string]> = {
    owner: ['Load poster', 'लोड पोस्टकर्ता'], provider: ['Carrier', 'वाहक'],
    follow_up: ['Needs follow-up', 'समीक्षा आवश्यक'], all: ['All decisions', 'सभी निर्णय'],
    pending: ['Decision pending', 'निर्णय लंबित'], refund: ['Refund approved', 'रिफंड स्वीकृत'],
    retain: ['Retention approved', 'राशि रखना स्वीकृत'], no_action: ['No action', 'कोई कार्रवाई नहीं'],
    awaiting_payment: ['Awaiting payment', 'भुगतान लंबित'], paid: ['Paid', 'भुगतान हुआ'],
    refund_pending: ['Refund processing', 'रिफंड प्रक्रिया में'], refund_failed: ['Refund incomplete', 'रिफंड अधूरा'],
    refunded: ['Refunded', 'रिफंड हुआ'], forfeiture_pending: ['Forfeiture pending', 'जब्ती लंबित'],
    forfeited: ['Forfeited', 'जब्त'], missing: ['No order', 'ऑर्डर नहीं मिला'],
    ambiguous: ['Check order match', 'ऑर्डर मिलान जाँचें'],
  };
  q = '';
  party = '';
  decision = 'follow_up';
  payment = '';
  private applied: Record<string, string> = {};

  constructor() { this.apply(); }

  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  label(key: string) { return this.labels[key] ? this.tr(...this.labels[key]) : key; }

  apply() {
    this.applied = { decision: this.decision };
    if (this.q.trim()) this.applied['q'] = this.q.trim();
    if (this.party) this.applied['party'] = this.party;
    if (this.payment) this.applied['payment'] = this.payment;
    this.load(1);
  }

  load(page: number) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(false);
    this.data.set(null);
    this.api.get<TokenPage>('admin/token-reviews', { ...this.applied, page }).pipe(
      timeout(30000), takeUntilDestroyed(this.destroy), finalize(() => this.busy.set(false)),
    ).subscribe({
      next: result => this.data.set(result.data),
      error: () => this.error.set(true),
    });
  }
}
