import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
export interface ReceiptResolutionView {
  correction_version?:number;original_finding?:{outcome:string;confirmed_amount:string;released_amount:string};
  uuid:string; outcome:'received'|'partially_received'|'not_received'; confirmed_amount:string; released_amount:string;
  method:string; review_reference:string; summary:string; recorded_at:string; evidence_available:boolean;
}
export interface ReceiptReviewRow {
  uuid:string; amount:string; milestone:string; milestone_uuid?:string|null; transfer_date:string; reference_mask:string; original_status:string; recipient_note:string|null; disputed_at:string|null; fingerprint:string;
  resolution:ReceiptResolutionView|null; correction_available:number;
  evidence:{uuid:string;side:string;note:string;file_name:string;available:boolean;submitted_at:string}[];
}
export interface ReceiptReviewView {booking_uuid:string;side:'payer'|'recipient'|'reviewer';can_review:boolean;rows:ReceiptReviewRow[];page:number;last_page:number}
export interface ReceiptCorrectionTarget {uuid:string;reference_mask:string;available:number;milestone:string;milestone_uuid?:string|null}
export interface ReceiptReviewQueue {rows:{uuid:string;booking_uuid:string;booking_reference:string;amount:string;transfer_date:string;reference_mask:string;disputed_at:string|null;correction_pending?:boolean}[];page:number;last_page:number;total:number}
@Injectable({providedIn:'root'})
export class ApiReceiptAdjudicationService {
  private readonly api=inject(ApiClientService);
  private root(id:string){return 'marketplace-bookings/'+id+'/receipt-adjudication';}
  get(id:string,page=1,receipt?:string){return this.api.get<ReceiptReviewView>(this.root(id),{page,...(receipt?{receipt}:{})}).pipe(timeout(30000),map(r=>r.data));}
  queue(status='unresolved',page=1,q=''){return this.api.get<ReceiptReviewQueue>('admin/receipt-reviews',{status,page,...(q?{q}:{})}).pipe(timeout(30000),map(r=>r.data));}
  evidence(id:string,receipt:string,data:FormData){return this.api.post<ReceiptReviewView>(this.root(id)+'/receipts/'+receipt+'/evidence',data).pipe(timeout(60000),map(r=>r.data));}
  resolve(id:string,receipt:string,data:FormData){return this.api.post<ReceiptReviewView>(this.root(id)+'/receipts/'+receipt+'/resolve',data).pipe(timeout(60000),map(r=>r.data));}
  reveal(id:string,receipt:string,current_password:string,reason:string){return this.api.post<{reference:string}>(this.root(id)+'/receipts/'+receipt+'/reveal-reference',{current_password,reason}).pipe(timeout(30000),map(r=>r.data));}
  file(id:string,receipt:string,kind:'party'|'resolution',uuid:string){return this.api.getBlob(this.root(id)+'/receipts/'+receipt+'/files/'+kind+'/'+uuid).pipe(timeout(30000));}
}
