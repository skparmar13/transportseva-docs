import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { ApiReceiptAdjudicationService, ReceiptReviewQueue } from '../../core/api/api-receipt-adjudication.service';
import { LanguageService } from '../../core/i18n';
import { ReceiptReviewQueueComponent } from './receipt-review-queue.component';
describe('Receipt dispute queue',()=>{
 let api:any;const view:ReceiptReviewQueue={rows:[{uuid:'receipt',booking_uuid:'booking',booking_reference:'TS-QA',amount:'500',transfer_date:'2026-12-04',reference_mask:'••••1234',disputed_at:'2026-12-04T10:00:00Z'}],page:1,last_page:1,total:1};
 beforeEach(()=>{api=jasmine.createSpyObj('queue',['queue']);api.queue.and.returnValue(of(view));TestBed.configureTestingModule({imports:[ReceiptReviewQueueComponent],providers:[provideRouter([]),{provide:ApiReceiptAdjudicationService,useValue:api},{provide:LanguageService,useValue:{lang:()=> 'en'}}]});});
 const mount=()=>{const f=TestBed.createComponent(ReceiptReviewQueueComponent);f.detectChanges();return f;};
 it('links the exact booking and receipt without revealing a full reference',()=>{const f=mount();expect(f.nativeElement.querySelector('a').getAttribute('href')).toBe('/admin/bookings?booking=booking&receipt=receipt');expect(f.nativeElement.textContent).toContain('••••1234');});
 it('clears old private results on denial and supports retry',()=>{const f=mount();api.queue.and.returnValue(throwError(()=>new HttpErrorResponse({status:403,error:{message:'Not authorised'}})));f.componentInstance.load();f.detectChanges();expect(f.componentInstance.data()).toBeNull();expect(f.nativeElement.querySelector('[data-receipt-queue-row]')).toBeNull();api.queue.and.returnValue(of(view));f.componentInstance.load();expect(f.componentInstance.data()?.total).toBe(1);});
 it('passes real status/search/page filters and shows actual empty results',()=>{api.queue.and.returnValue(of({...view,rows:[],total:0}));const f=mount(),c=f.componentInstance;c.status='resolved';c.search=' TS-QA ';c.load(2);expect(api.queue).toHaveBeenCalledWith('resolved',2,'TS-QA');expect(f.nativeElement.textContent).toContain('No receipt disputes match');});
 it('shows loading and guards duplicate requests',()=>{const pending=new Subject<ReceiptReviewQueue>();api.queue.and.returnValue(pending);const f=mount();f.componentInstance.load();expect(api.queue).toHaveBeenCalledTimes(1);expect(f.nativeElement.querySelector('.spinner')).not.toBeNull();f.destroy();expect(pending.observed).toBeFalse();});
});
