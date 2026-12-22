import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, timeout } from 'rxjs';
import { ApiClientService, ApiEnvelope } from '../../../core/api/api-client.service';
import { LanguageService } from '../../../core/i18n';
import { SessionService } from '../../../core/services/session.service';
import { formatDateTime } from '../../../core/utils/date-format';
import { reasons, Target } from './safety-report.component';

const states = { submitted: ['Submitted','दर्ज'], under_review: ['Under review','समीक्षाधीन'], closed: ['Closed','बंद'] };
type Status = keyof typeof states;
interface Summary {
  uuid: string; target_type: Target; reference: string; category: keyof typeof reasons;
  status: Status; created_at: string; updated_at: string;
}
interface Detail { uuid: string; status: Status; target_uuid: string; subject_uuid: string; description: string; review_note: string | null }
interface Page { rows: Summary[]; page: number; last_page: number; total: number }

@Component({
  standalone: true, imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ admin ? tr('Safety review queue','सुरक्षा समीक्षा') : tr('My safety reports','मेरी सुरक्षा शिकायतें') }}</h1>
    @if (!admin) {
      <p>{{ tr('Use Report concern on a load, application, vehicle listing or booking. Reports are confidential and do not change payments or bookings.',
        'लोड, आवेदन, वाहन लिस्टिंग या बुकिंग पर शिकायत करें चुनें। शिकायतें गोपनीय हैं और भुगतान या बुकिंग नहीं बदलतीं।') }}</p>
    }
    <div class="controls">
      <label>{{ tr('Status','स्थिति') }}
        <select [ngModel]="filter" (ngModelChange)="changeStatus($event)" [disabled]="busy()">
          <option value="">{{ tr('All','सभी') }}</option>
          @for (key of keys; track key) { <option [value]="key">{{ states[key][index()] }}</option> }
        </select>
      </label>
      <button class="btn btn-outline btn-sm" [disabled]="busy()" (click)="load(page)">{{ tr('Refresh','रीफ़्रेश') }}</button>
    </div>
    @if (busy()) { <p role="status">{{ tr('Please wait…','कृपया प्रतीक्षा करें…') }}</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (result(); as data) {
      @for (row of data.rows; track row.uuid) {
        <article class="card card-body">
          <header>
            <b>{{ reasons[row.category][index()] }} · {{ row.reference }}</b>
            <span class="status-pill">{{ states[row.status][index()] }}</span>
            @if (admin) {
              <button class="btn btn-outline btn-sm" [disabled]="busy()" (click)="toggle(row)">
                {{ selected()?.uuid === row.uuid ? tr('Hide','छिपाएँ') : tr('Review report','शिकायत देखें') }}
              </button>
            }
          </header>
          <p>{{ tr('Case','शिकायत') }} #{{ row.uuid.slice(0,8) }} · {{ date(row.created_at) }}</p>
          @if (admin && selected(); as detail) {
            @if (detail.uuid === row.uuid) {
              <p>{{ row.target_type }} · {{ detail.target_uuid }}</p>
              <p>{{ tr('Reported account','रिपोर्ट किया गया खाता') }} · {{ detail.subject_uuid }}</p>
              <blockquote>{{ detail.description }}</blockquote>
              @if (detail.status === 'submitted') {
                <button class="btn btn-primary" [disabled]="busy()" (click)="review(detail,'under_review')">{{ tr('Start review','समीक्षा शुरू करें') }}</button>
              } @else if (detail.status === 'under_review') {
                <label>{{ tr('Private closure note (10–2,000 characters)','निजी समापन टिप्पणी (10–2,000 अक्षर)') }}
                  <textarea [(ngModel)]="note" [disabled]="busy()" rows="4" maxlength="2000"></textarea>
                </label>
                <button class="btn btn-primary" [disabled]="busy() || note.trim().length < 10" (click)="review(detail,'closed')">{{ tr('Close report','शिकायत बंद करें') }}</button>
              } @else {
                <p>{{ tr('Private closure note','निजी समापन टिप्पणी') }}</p>
                <blockquote>{{ detail.review_note }}</blockquote>
              }
            }
          }
        </article>
      } @empty { <p>{{ tr('No matching reports.','कोई शिकायत नहीं मिली।') }}</p> }
      @if (data.last_page > 1 || page > 1) {
        <div class="controls">
          <button class="btn btn-outline" [disabled]="busy() || page <= 1" (click)="load(page-1)">{{ tr('Previous','पिछला') }}</button>
          {{ page }} / {{ data.last_page }}
          <button class="btn btn-outline" [disabled]="busy() || page >= data.last_page" (click)="load(page+1)">{{ tr('Next','अगला') }}</button>
        </div>
      }
    }
  `,
  styles: [`
    .controls,header { display:flex; gap:12px; flex-wrap:wrap; align-items:center }
    article,.controls { margin:16px 0 } article { padding:18px; overflow-wrap:anywhere }
    header b { margin-inline-end:auto } p { margin:10px 0; color:var(--color-text-muted) }
    blockquote { white-space:pre-wrap; margin:16px 0; padding:12px; border-left:3px solid var(--color-border) }
    textarea,select { border-radius:8px; border:1px solid var(--color-border); padding:10px; font:inherit }
    textarea { display:block; width:100%; margin:8px 0 }
  `],
})
export class SafetyReportsComponent {
  readonly admin = inject(SessionService).role() === 'admin';
  private readonly path = (this.admin ? 'admin' : 'account') + '/safety-reports';
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly lang = inject(LanguageService);
  readonly reasons = reasons;
  readonly states = states;
  readonly keys = Object.keys(states) as Status[];
  readonly date = formatDateTime;
  readonly busy = signal(false);
  readonly result = signal<Page | null>(null);
  readonly selected = signal<Detail | null>(null);
  readonly error = signal('');
  page = 1;
  note = '';
  filter = '';
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  constructor() {
    const status = this.route.snapshot.queryParamMap.get('status');
    if (this.admin && status && Object.hasOwn(states, status)) this.filter = status;
    this.load(1);
  }
  changeStatus(status: string) {
    this.filter = status;
    if (this.admin) {
      void this.router.navigate([], {relativeTo: this.route, queryParams: {status: status || null}, replaceUrl: true});
    }
    this.load(1);
  }
  index() { return this.lang.lang() === 'hi' ? 1 : 0; }
  tr(en: string, hi: string) { return this.index() ? hi : en; }
  private run<T>(request: Observable<ApiEnvelope<T>>, done: (data:T) => void) {
    this.busy.set(true);
    this.error.set('');
    const fail = () => {
      this.busy.set(false);
      this.selected.set(null);
      this.result.set(null);
      this.note = '';
      this.error.set(this.tr('Unable to complete the request. Refresh to check current access and status.',
        'अनुरोध पूरा नहीं हुआ। अनुमति और स्थिति जाँचने के लिए रीफ़्रेश करें।'));
    };
    request.pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
      next: res => { this.busy.set(false); if (res.success && res.data) done(res.data); else fail(); },
      error: fail,
    });
  }
  load(page: number) {
    if (this.busy()) return;
    this.page = page;
    this.note = '';
    this.result.set(null);
    this.selected.set(null);
    this.run(this.api.get<Page>(this.path, {page, ...(this.filter ? {status:this.filter} : {})}), data => {
      if (data.page > data.last_page && data.last_page > 0) this.load(data.last_page);
      else this.result.set(data);
    });
  }
  toggle(row: Summary) {
    if (!this.admin || this.busy()) return;
    const hide = row.uuid === this.selected()?.uuid;
    this.selected.set(null);
    this.note = '';
    if (!hide) this.run(this.api.get<Detail>(this.path + '/' + row.uuid), data => {
      if (data.uuid === row.uuid && data.status === row.status) this.selected.set(data);
      else this.load(this.page);
    });
  }
  review(detail: Detail, status: 'under_review' | 'closed') {
    if (!this.admin || this.busy() || detail !== this.selected() || (status === 'closed' && this.note.trim().length < 10)) return;
    this.run(this.api.patch(this.path + '/' + detail.uuid, {
      status, ...(status === 'closed' ? {review_note:this.note.trim()} : {}),
    }), () => this.load(this.page));
  }
}
