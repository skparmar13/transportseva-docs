import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { ApiClientService } from '../../../core/api/api-client.service';
import { LanguageService } from '../../../core/i18n';
import { SessionService } from '../../../core/services/session.service';
import { ModalComponent } from '../../../shared/components/modal/modal.component';

export const reasons = {
  payment_scam: ['Payment scam', 'भुगतान धोखाधड़ी'],
  impersonation: ['Impersonation', 'फ़र्ज़ी पहचान'],
  false_information: ['False information', 'गलत जानकारी'],
  harassment: ['Harassment', 'उत्पीड़न'],
  unsafe_conduct: ['Unsafe conduct', 'असुरक्षित व्यवहार'],
  other: ['Other safety concern', 'अन्य सुरक्षा चिंता'],
} as const;
export type Target = 'load' | 'listing' | 'booking' | 'application';

@Component({
  selector: 'app-safety-report', standalone: true, imports: [FormsModule, RouterLink, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn btn-outline btn-sm" data-report-safety (click)="start()">{{ tr('Report concern','शिकायत करें') }}</button>
    @if (open()) {
      <app-modal [title]="tr('Confidential safety report','गोपनीय सुरक्षा शिकायत')" [showFooter]="false" (close)="close()">
        @if (submitted()) {
          <p role="status">{{ tr('Report submitted for review.','शिकायत समीक्षा के लिए भेज दी गई है।') }}</p>
          <a [routerLink]="[session.portal().basePath,'safety-reports']">{{ tr('View my reports','मेरी शिकायतें देखें') }}</a>
          <button class="btn btn-outline" type="button" (click)="close()">{{ tr('Close','बंद करें') }}</button>
        } @else {
          <p><b>{{ reference() }}</b></p>
          <p>{{ tr('Only authorized reviewers can read your report. It does not open a booking dispute or stop payments.',
            'केवल अधिकृत समीक्षक शिकायत पढ़ सकते हैं। इससे बुकिंग विवाद दर्ज नहीं होता और भुगतान नहीं रुकता।') }}</p>
          <label>{{ tr('Reason','कारण') }}
            <select [disabled]="busy()" [(ngModel)]="category" [ngModelOptions]="{standalone:true}">
              <option value="">{{ tr('Select a reason','कारण चुनें') }}</option>
              @for (key of keys; track key) { <option [value]="key">{{ reasons[key][lang.lang()==='hi'?1:0] }}</option> }
            </select>
          </label>
          <label>{{ tr('What happened?','क्या हुआ?') }}
            <textarea rows="5" maxlength="2000" [disabled]="busy()" [(ngModel)]="description" [ngModelOptions]="{standalone:true}"></textarea>
          </label>
          <p>{{ tr('Use 10–2,000 characters. Leave out OTPs, PINs, passwords and bank details.',
            '10–2,000 अक्षर लिखें। OTP, पिन, पासवर्ड या बैंक विवरण न लिखें।') }}</p>
          @if (error()) { <p role="alert">{{ error() }}</p> }
          <button class="btn btn-outline" type="button" [disabled]="busy()" (click)="close()">{{ tr('Cancel','रद्द करें') }}</button>
          <button class="btn btn-primary" data-submit-safety type="button" [disabled]="busy() || !category || description.trim().length < 10" (click)="send()">
            {{ tr('Submit report','शिकायत भेजें') }}
          </button>
        }
      </app-modal>
    }
  `,
  styles: [`
    label,textarea,select { display:block; width:100%; margin:10px 0 }
    select,textarea { border:1px solid var(--color-border); border-radius:8px; padding:10px; font:inherit }
    p { margin:12px 0; line-height:1.5 } button { margin:4px } [role=alert] { color:var(--color-danger) }
  `],
})
export class SafetyReportComponent {
  readonly target = input.required<Target>();
  readonly id = input.required<string>();
  readonly reference = input.required<string>();
  readonly session = inject(SessionService);
  readonly lang = inject(LanguageService);
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  readonly reasons = reasons;
  readonly keys = Object.keys(reasons) as (keyof typeof reasons)[];
  readonly busy = signal(false);
  readonly open = signal(false);
  readonly error = signal('');
  readonly submitted = signal(false);
  category = '';
  description = '';
  private original = '';
  tr(en: string, hi: string) { return this.lang.lang() === 'hi' ? hi : en; }
  start() { this.original = this.id(); this.open.set(true); }
  close() {
    if (this.busy()) return;
    this.description = this.category = '';
    this.submitted.set(false);
    this.error.set('');
    this.open.set(false);
  }
  send() {
    if (this.busy() || this.submitted() || !this.category || this.description.trim().length < 10) return;
    if (this.original !== this.id()) { this.close(); return; }
    this.busy.set(true);
    this.error.set('');
    const failed = this.tr('Could not submit. Check My reports before retrying.', 'भेजा नहीं गया। फिर प्रयास करने से पहले मेरी शिकायतें देखें।');
    this.api.post<{uuid:string}>('account/safety-reports', {
      target_type: this.target(), target_uuid: this.id(), category: this.category, description: this.description.trim(),
    }).pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
      next: res => {
        this.busy.set(false);
        if (!res.success || !res.data?.uuid) { this.error.set(failed); return; }
        this.description = '';
        this.submitted.set(true);
      },
      error: err => {
        this.busy.set(false);
        this.error.set(err.status === 409 ? this.tr('You already have an open report for this record.', 'इस रिकॉर्ड पर आपकी शिकायत पहले से खुली है।') : failed);
      },
    });
  }
}
