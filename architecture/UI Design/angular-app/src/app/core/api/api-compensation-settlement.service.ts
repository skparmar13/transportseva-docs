import { Injectable, inject } from '@angular/core';import { map, timeout } from 'rxjs';import { ApiClientService } from './api-client.service';
export interface CompensationAmounts {awarded:number;recipient_confirmed:number;admin_verified:number;confirmed:number;awaiting_confirmation:number;disputed:number;reserved:number;outstanding:number;available:number;status:string}
export interface CompensationReport {uuid:string;amount:string;transfer_date:string;reference_mask:string;note:string;fingerprint:string;corrects_report_uuid:string|null;correction_available:number;evidence_available:boolean;response:{uuid:string;decision:'received'|'disputed';note:string;recorded_at:string}|null;review:{correction_version?:number;original_finding?:{outcome:string;confirmed_amount:string};uuid:string;outcome:string;confirmed_amount:string;note:string;method:string;review_reference:string;recorded_at:string}|null}
export interface CompensationView {booking_uuid:string;booking_reference:string;claim_uuid:string;claim_reference:string;award_uuid:string;award_fingerprint:string;award_date:string;side:'payer'|'recipient'|'reviewer';can_review:boolean;amounts:CompensationAmounts;reports:CompensationReport[];page:number;last_page:number}
export interface CompensationList {rows:{uuid:string;booking_uuid:string;reference:string;awarded_amount:string;booking_reference:string;correction_pending?:boolean}[];page:number;last_page:number;total:number;can_review:boolean}
@Injectable({providedIn:'root'})export class ApiCompensationSettlementService {
 private api=inject(ApiClientService);private root(b:string,c:string){return 'compensation-settlements/'+b+'/'+c;}
 list(page=1,q='',disputed=false,corrections=false){return this.api.get<CompensationList>('compensation-settlements',{page,q,disputed:disputed?1:0,corrections:corrections?1:0}).pipe(timeout(30000),map(r=>r.data));}
 get(b:string,c:string,page=1,report?:string){return this.api.get<CompensationView>(this.root(b,c),{page,...(report?{report}:{})}).pipe(timeout(30000),map(r=>r.data));}
 report(b:string,c:string,d:FormData){return this.api.post<CompensationView>(this.root(b,c)+'/reports',d).pipe(timeout(60000),map(r=>r.data));}
 respond(b:string,c:string,r:string,d:FormData){return this.api.post<CompensationView>(this.root(b,c)+'/reports/'+r+'/response',d).pipe(timeout(60000),map(r=>r.data));}
 review(b:string,c:string,r:string,d:FormData){return this.api.post<CompensationView>(this.root(b,c)+'/reports/'+r+'/review',d).pipe(timeout(60000),map(r=>r.data));}
 reveal(b:string,c:string,r:string,password:string,reason:string){return this.api.post<{reference:string}>(this.root(b,c)+'/reports/'+r+'/reveal-reference',{current_password:password,reason}).pipe(timeout(30000),map(r=>r.data));}
 file(b:string,c:string,kind:'report'|'response'|'review',record:string){return this.api.getBlob(this.root(b,c)+'/evidence/'+kind+'/'+record).pipe(timeout(30000));}
}
