import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
export type ExtraChargeKind='toll'|'loading'|'unloading'|'detention_pickup'|'detention_delivery'|'other';
export interface ChargeBasis {agreement_version:number;agreement_fingerprint:string;calculation:string;period_start?:string;period_end?:string;elapsed_minutes?:number;free_minutes?:number;billable_minutes?:number;rate_amount?:number;rate_unit?:string}
export interface ChargePayment {recipient_confirmed?:number;admin_verified?:number;released_by_review?:number;approved:number;confirmed:number;awaiting_confirmation:number;disputed:number;unpaid:number;available_to_report:number}
export interface ExtraCharge {uuid:string;kind:ExtraChargeKind;version:number;fingerprint:string;reference:string;charge_date:string;amount:string;reason:string;basis:ChargeBasis;
 status:'pending'|'approved'|'rejected'|'withdrawn';evidence_name:string;evidence_available:boolean;supersedes_uuid:string|null;correction_uuid:string|null;decision_note:string|null;decided_at:string|null;submitted_at:string;payment?:ChargePayment}
export interface ExtraChargeReceipt {adjudication?:import('./api-extra-receipt-review.service').ExtraReceiptFinding|null;corrects_receipt_uuid?:string|null;correction_available?:number;uuid:string;charge_uuid:string;kind?:ExtraChargeKind;charge_reference?:string;amount:string;reference:string;transfer_date:string;status:'reported_by_payer'|'confirmed_received'|'disputed';decision_note:string|null;decided_at:string|null;account_mask:string|null}
export interface ExtraChargeView {booking_uuid:string;side:'owner'|'provider'|'reviewer';eligible:boolean;can_submit:boolean;kinds:ExtraChargeKind[];
 agreement:{version:number;terms:{pickup_free_hours:number;delivery_free_hours:number;detention_rate_amount:number;detention_rate_unit:string;tolls:string;loading:string;unloading:string}}|null;
 claims:ExtraCharge[];page:number;last_page:number;totals:{pending:number;approved:number;confirmed?:number;awaiting_confirmation?:number;disputed?:number;unpaid?:number;recipient_confirmed?:number;admin_verified?:number;released_by_review?:number};
 instruction:{version:number;current:boolean}|null;receipt_actions:boolean;receipts:ExtraChargeReceipt[];receipt_page:{page:number;last_page:number}|null}
export interface ChargeQuote {amount:number;basis:ChargeBasis}
export function extraChargeLabel(kind:string,lang='en'){const labels:Record<string,[string,string]>={toll:['Toll','टोल'],loading:['Loading charge','लोडिंग शुल्क'],unloading:['Unloading charge','अनलोडिंग शुल्क'],detention_pickup:['Pickup detention','पिकअप प्रतीक्षा शुल्क'],detention_delivery:['Delivery detention','डिलीवरी प्रतीक्षा शुल्क'],other:['Other documented charge','अन्य दस्तावेज़ित शुल्क']};return labels[kind]?.[lang==='hi'?1:0]??kind;}
@Injectable({providedIn:'root'})
export class ApiExtraChargeService {
 private readonly api=inject(ApiClientService);
 get(id:string,page=1,receiptPage=1){return this.api.get<ExtraChargeView>(`marketplace-bookings/${id}/extra-charges`,{page,receipt_page:receiptPage}).pipe(timeout(30000),map(r=>r.data));}
 quote(id:string,body:unknown){return this.api.post<ChargeQuote>(`marketplace-bookings/${id}/extra-charges/quote`,body).pipe(timeout(30000),map(r=>r.data));}
 submit(id:string,body:FormData){return this.api.post<ExtraCharge>(`marketplace-bookings/${id}/extra-charges`,body).pipe(timeout(60000),map(r=>r.data));}
 decide(id:string,c:ExtraCharge,decision:string,note:string){return this.api.post<ExtraCharge>(`marketplace-bookings/${id}/extra-charges/${c.uuid}/decision`,{version:c.version,fingerprint:c.fingerprint,decision,note}).pipe(timeout(30000),map(r=>r.data));}
 evidence(id:string,c:string){return this.api.getBlob(`marketplace-bookings/${id}/extra-charges/${c}/evidence`).pipe(timeout(30000));}
 report(id:string,c:string,body:unknown){return this.api.post<ExtraChargeView>(`marketplace-bookings/${id}/extra-charges/${c}/receipts`,body).pipe(timeout(30000),map(r=>r.data));}
 receiptDecision(id:string,r:string,decision:string,note:string){return this.api.post<ExtraChargeView>(`marketplace-bookings/${id}/extra-charge-receipts/${r}/decision`,{decision,...(note?{note}:{})}).pipe(timeout(30000),map(r=>r.data));}
}
