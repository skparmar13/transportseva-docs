import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
export interface FeeAmounts {original:number;credit:number;verified:number;reversed:number;pending:number;unpaid:number;available:number;status:string}
export interface FeeDecision {uuid:string;confirmed_amount:string;outcome:string;note:string;method:string;review_reference:string;recorded_at:string;reversed:boolean}
export interface FeeReport {uuid:string;amount:string;transfer_date:string;reference_mask:string;note:string;fingerprint:string;corrects_report_uuid:string|null;correction_available?:number;evidence_available:boolean;decision:FeeDecision|null}
export interface FeeAdjustment {uuid:string;number:string;kind:string;amount:string;reverses_uuid:string|null;note:string;review_reference:string;recorded_at:string;reversed:boolean}
export interface FeeStatement {uuid:string;number:string;booking_uuid:string;booking_reference:string;booking_status:string;side:string;party_uuid:string;party_name:string;issued_at:string;can_review:boolean;can_report:boolean;tax_invoice_enabled:false;balance_fingerprint:string;amounts:FeeAmounts;reports:FeeReport[];adjustments:FeeAdjustment[];page:number;last_page:number}
export interface FeeListRow {reversal_pending?:boolean;booking_uuid:string;booking_reference:string;booking_status:string;party_uuid:string;original_amount:string|null;side:string;statement_uuid:string|null;number:string|null;amounts:FeeAmounts|null}
export interface FeeList {rows:FeeListRow[];page:number;last_page:number;total:number;can_review:boolean;tax_invoice_enabled:false}
@Injectable({providedIn:'root'})
export class ApiPlatformFeeService {
  private readonly api=inject(ApiClientService);private root='platform-fees/statements';
  list(page=1,q='',pending=false){return this.api.get<FeeList>(this.root,{page,q,pending:pending?1:0}).pipe(timeout(30000),map(r=>r.data));}
  issue(row:FeeListRow){return this.api.post<FeeStatement>(this.root,{booking_uuid:row.booking_uuid,side:row.side,expected_amount:row.original_amount}).pipe(timeout(30000),map(r=>r.data));}
  get(id:string,page=1){return this.api.get<FeeStatement>(this.root+'/'+id,{page}).pipe(timeout(30000),map(r=>r.data));}
  report(id:string,data:FormData){return this.api.post<FeeStatement>(this.root+'/'+id+'/reports',data).pipe(timeout(60000),map(r=>r.data));}
  reconcile(id:string,report:string,data:FormData){return this.api.post<FeeStatement>(this.root+'/'+id+'/reports/'+report+'/reconcile',data).pipe(timeout(60000),map(r=>r.data));}
  adjust(id:string,data:FormData){return this.api.post<FeeStatement>(this.root+'/'+id+'/adjustments',data).pipe(timeout(60000),map(r=>r.data));}
  reveal(id:string,report:string,password:string,reason:string){return this.api.post<{reference:string}>(this.root+'/'+id+'/reports/'+report+'/reveal-reference',{current_password:password,reason}).pipe(timeout(30000),map(r=>r.data));}
  document(id:string,adjustment?:string){return this.api.getBlob(this.root+'/'+id+(adjustment?'/adjustments/'+adjustment:'')+'/document').pipe(timeout(30000));}
  evidence(id:string,kind:'report'|'decision'|'adjustment',record:string){return this.api.getBlob(this.root+'/'+id+'/evidence/'+kind+'/'+record).pipe(timeout(30000));}
}
