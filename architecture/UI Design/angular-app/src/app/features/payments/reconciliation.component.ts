import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, timeout } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';

interface Freight {
  basis: number; confirmed: number; unpaid: number; available: number;
  reserved: number; disputed: number; admin_confirmed: number; cargo_offset: number; released: number;
}
interface Side {
  expected_fee: number | null; token_state: string; token_amount: number | null; decision: string | null;
  fee: null | {status: string; verified?: number; credit?: number; reversed?: number; pending?: number; unpaid?: number};
}
interface Booking {
  reference: string; status: string; allocation: string; gross: number; freight: Freight | null;
  sides: Record<'owner' | 'provider', Side>; issues: string[];
  extras: null | {approved:number; confirmed:number; unpaid:number; reserved:number};
  compensation: null | {awarded:number; confirmed:number; outstanding:number; reserved:number};
}
interface Report {items: Booking[]; page: number; last_page: number; total: number}

@Component({
  standalone: true, imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reconciliation.component.html', styleUrl: './reconciliation.component.scss',
})
export class ReconciliationComponent {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  private readonly currency = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'});
  readonly statuses = ['completed','in_transit','confirmed','awaiting_tokens','disputed','cancelled'];
  readonly reviews = ['no_receipt','unissued','open_dispute','party_mismatch','token_missing'];
  review = '';
  readonly parties = ['owner','provider'] as const;
  readonly data = signal<Report|null>(null);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly flagged = signal(false);
  readonly rows = computed(() => (this.data()?.items ?? []).filter(row => !this.flagged() || row.issues.length));
  readonly summary = computed(() => {
    const entries = this.rows();
    const balances = entries.map(r => r.freight).filter((f): f is Freight => f !== null);
    return {
      flags: entries.filter(r => r.issues.length).length,
      included: balances.length,
      confirmed: balances.reduce((s,f) => s + f.confirmed, 0),
      unpaid: balances.reduce((s,f) => s + f.unpaid, 0),
      reserved: balances.reduce((s,f) => s + f.reserved, 0),
    };
  });
  q = '';
  status = 'completed';
  private filters: Record<string,string> = {};
  constructor() { this.search(); }

  search() {
    if (this.busy()) return;
    this.filters = {};
    if (this.q.trim()) this.filters['q'] = this.q.trim();
    if (this.status) this.filters['status'] = this.status;
    if (this.review) this.filters['review'] = this.review;
    this.load(1);
  }
  load(page: number) {
    if (this.busy()) return;
    this.failed.set(false);
    this.data.set(null);
    this.busy.set(true);
    this.api.get<Report>('admin/reconciliation', {...this.filters, page}).pipe(
      timeout(30000), takeUntilDestroyed(this.destroy), finalize(() => this.busy.set(false)),
    ).subscribe({
      next: response => this.data.set(response.data),
      error: () => this.failed.set(true),
    });
  }
  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  money(paise: number | null | undefined) { return paise == null ? '—' : this.currency.format(paise / 100); }
  label(key: string): string {
    const pair = this.labels[key];
    if (pair) return this.tr(...pair);
    for (const party of this.parties) {
      if (key.startsWith(party+'_')) return this.label(party)+' · '+this.label(key.slice(party.length+1));
    }
    return key.replaceAll('_',' ');
  }
  private readonly labels: Record<string,[string,string]> = {
    no_receipt:['Completed without a freight receipt','पूर्ण बुकिंग पर भाड़ा रसीद नहीं'],
    missing_pod:['POD reference missing','पीओडी संदर्भ अनुपलब्ध'],
    fee_not_issued:['Completed with unissued fees','पूर्ण बुकिंग पर शुल्क विवरण जारी नहीं'],
    completed:['Completed','पूर्ण'], confirmed:['Confirmed','पुष्ट'], in_transit:['In transit','रास्ते में'],
    cancelled:['Cancelled','रद्द'], disputed:['Disputed','विवादित'], awaiting_tokens:['Awaiting tokens','टोकन लंबित'],
    owner:['Load poster','लोड पोस्टकर्ता'], provider:['Carrier','वाहक'], gross:['Gross','सकल'], net:['Net','शुद्ध'],
    paid:['Paid','भुगतान हुआ'], missing:['Missing','अनुपलब्ध'], mismatch:['Mismatch','बेमेल'],
    refund_pending:['Refund pending','रिफंड लंबित'], refunded:['Refunded','रिफंड हुआ'],
    awaiting_payment:['Awaiting payment','भुगतान लंबित'], forfeiture_pending:['Forfeiture pending','जब्ती लंबित'],
    forfeited:['Forfeited','जब्त'], pending:['Pending','लंबित'], refund:['Refund','रिफंड'], retain:['Retain','राशि रखें'],
    no_action:['No action','कोई कार्रवाई नहीं'], unissued:['Unissued','जारी नहीं हुआ'],
    awaiting_review:['Awaiting review','समीक्षा लंबित'], satisfied_with_adjustment:['Adjusted','समायोजित'],
    no_fee:['No fee','कोई शुल्क नहीं'], collected:['Collected','प्राप्त'], partially_collected:['Partly collected','आंशिक प्राप्ति'],
    collection_not_recorded:['Collection not recorded','प्राप्ति दर्ज नहीं'], open_dispute:['Open dispute','खुला विवाद'],
    delivery_hold:['Delivery hold','डिलीवरी पर रोक'], party_mismatch:['Party mismatch','पक्ष बेमेल'],
    missing_terms:['Agreement missing','सहमति अनुपलब्ध'], terms_mismatch:['Terms mismatch','शर्तें बेमेल'],
    unknown_basis:['Unknown freight basis','भाड़े का आधार अज्ञात'], freight_mismatch:['Freight mismatch','भाड़ा बेमेल'],
    freight_reserved:['Pending or disputed freight','लंबित या विवादित भाड़ा'], freight_outstanding:['Freight outstanding','भाड़ा बकाया'],
    token_mismatch:['Token mismatch','टोकन बेमेल'], token_missing:['Paid token missing','भुगतान वाला टोकन नहीं मिला'],
    token_review:['Review token','टोकन की समीक्षा करें'], fee_mismatch:['Fee mismatch','शुल्क बेमेल'],
    fee_unissued:['Statement unissued','विवरण जारी नहीं हुआ'], fee_pending:['Fee report pending','शुल्क रिपोर्ट लंबित'],
    fee_unpaid:['Fee outstanding','शुल्क बकाया'], extra_mismatch:['Extra charge mismatch','अतिरिक्त शुल्क बेमेल'],
    award_mismatch:['Compensation mismatch','मुआवज़ा बेमेल'], extra_outstanding:['Extra charge outstanding','अतिरिक्त शुल्क बकाया'],
    compensation_outstanding:['Compensation outstanding','मुआवज़ा बकाया'],
  };
}
