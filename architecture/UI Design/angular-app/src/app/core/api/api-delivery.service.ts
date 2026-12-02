import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
export interface DeliverySummary {case_uuid:string;version:number;quantity_basis:'packages'|'kg';unit:string;expected:number;received:number;good:number;damaged:number;short:number;remaining:number;cancelled:number;pending:number;has_exception:boolean;status:string;operational_hold:boolean;financial_hold:boolean;post_delivery_exception:boolean;closed_at:string|null}
export interface DeliveryRecord {uuid:string;sequence:number;kind:'receipt'|'challenge';version:number;fingerprint:string;supersedes_uuid:string|null;status:string;is_final:boolean;received:number|string;damaged:number|string;short:number|string;outstanding_before:number|string;receipt_number:string;receiver_name:string;event_at:string;location:string;note:string;decision_note:string|null;decided_at:string|null;submitted_at:string;references:{consignment:{number:string;version:number}};files:{index:number;name:string;available:boolean}[]}
export interface DeliveryView {booking_uuid:string;required:boolean;side:'owner'|'provider'|'reviewer';summary:DeliverySummary|null;case_version:number|null;baseline:unknown;context:{package_count:number;package_unit:string;weight_kg:number;consignment:{number:string;version:number}}|null;can_submit:boolean;can_challenge:boolean;can_review:boolean;can_admin:boolean;correction_target_uuid:string|null;records:DeliveryRecord[];page:number;last_page:number;decisions:{uuid:string;action:string;summary:string;financial_release:boolean;created_at:string}[]}
@Injectable({providedIn:'root'})
export class ApiDeliveryService {
 private readonly api=inject(ApiClientService);
 get(id:string,page=1){return this.api.get<DeliveryView>('marketplace-bookings/'+id+'/delivery',{page}).pipe(timeout(30000),map(r=>r.data));}
 submit(id:string,body:FormData){return this.api.post<DeliveryRecord>('marketplace-bookings/'+id+'/delivery/records',body).pipe(timeout(60000),map(r=>r.data));}
 review(id:string,r:DeliveryRecord,decision:string,note:string,ack:boolean){return this.api.post<DeliveryView>('marketplace-bookings/'+id+'/delivery/records/'+r.uuid+'/review',{decision,note,version:r.version,fingerprint:r.fingerprint,...(ack?{acknowledge_exceptions:true}:{})}).pipe(timeout(30000),map(r=>r.data));}
 admin(id:string,body:unknown){return this.api.post<DeliveryView>('marketplace-bookings/'+id+'/delivery/admin-decision',body).pipe(timeout(30000),map(r=>r.data));}
 file(id:string,r:DeliveryRecord,index:number){return this.api.getBlob('marketplace-bookings/'+id+'/delivery/records/'+r.uuid+'/files/'+index).pipe(timeout(30000));}
}
