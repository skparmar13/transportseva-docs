import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ApiReceiptAdjudicationService, ReceiptReviewQueue } from '../../core/api/api-receipt-adjudication.service';
import { LanguageService } from '../../core/i18n';
import { formatDate, formatDateTime } from '../../core/utils/date-format';
import { apiErrorMessage } from '../../core/api/api-error';
@Component({selector:'app-receipt-review-queue',standalone:true,imports:[FormsModule,RouterLink],templateUrl:'./receipt-review-queue.component.html',styleUrl:'./payment-panel.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class ReceiptReviewQueueComponent {
  private readonly api=inject(ApiReceiptAdjudicationService);private readonly destroy=inject(DestroyRef);private readonly language=inject(LanguageService);
  readonly data=signal<ReceiptReviewQueue|null>(null);readonly busy=signal(false);readonly error=signal('');status='unresolved';search='';readonly date=formatDate;readonly dateTime=formatDateTime;
  tr(en:string,hi:string){return this.language.lang()==='hi'?hi:en;}money(n:string){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(n));}
  constructor(){this.load();}
  load(page=1){if(this.busy())return;this.busy.set(true);this.data.set(null);this.error.set('');this.api.queue(this.status,page,this.search.trim()).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:v=>this.data.set(v),error:e=>this.error.set(apiErrorMessage(e,'Receipt reviews could not be loaded. Please retry.'))});}
}
