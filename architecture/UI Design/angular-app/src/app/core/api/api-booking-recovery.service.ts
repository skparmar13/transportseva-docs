import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
export interface RecoveryAssignment {vehicle_uuid:string;vehicle_assignment:{mode:string;vehicle_reg_number:string;vehicle_type?:string};driver_assignment:{driver_uuid:string;driver_name:string;driver_phone?:string}}
export interface AssignmentChange {uuid:string;kind:'vehicle_replacement'|'driver_change'|'transshipment';source_status:string;version:number;fingerprint:string;status:'pending'|'approved'|'rejected'|'withdrawn';reason:string;
 before:{vehicle_assignment:{vehicle_reg_number:string};driver_assignment:{driver_name:string};consignment:{uuid:string;version:number}|null};proposed:RecoveryAssignment;
 handover:{event_at?:string;location?:string;note?:string;package_count?:number;all_cargo_accounted?:boolean};decision_note:string|null;decided_at:string|null;submitted_at:string;evidence_available:boolean;
 resumed_at:string|null;resume:{consignment:{uuid:string;version:number};checked_at:string;route_check_note:string}|null;approval:{checked_at:string;load_weight_kg:number;permitted_payload_kg:number}|null}
export interface RecoveryLink {load_uuid:string|null;load_reference:string|null;source_booking_uuid:string|null;source_booking_reference:string|null;reason:string|null;created_at:string}
export interface RecoveryView {booking_uuid:string;side:'owner'|'provider'|'reviewer';eligible:boolean;fingerprint:string;hold_uuid:string|null;can_propose:boolean;can_reaward:boolean;in_transit:boolean;delivery_handover?:{quantity:number;basis:string;unit:string}|null;
 current:{vehicle_registration:string|null;driver_uuid:string|null;driver_name:string|null};changes:AssignmentChange[];page:number;last_page:number;reaward:RecoveryLink|null;predecessor:RecoveryLink|null;
 cancellation_requests:Record<string,{reason:string;requested_at:string}>;decisions:Record<string,{booking_decision:string;summary:string;recorded_at:string;owner_token_decision:string;provider_token_decision:string;commission_decision:string}>}
@Injectable({providedIn:'root'})
export class ApiBookingRecoveryService {
 private readonly api=inject(ApiClientService);
 get(id:string,page=1){return this.api.get<RecoveryView>('marketplace-bookings/'+id+'/recovery',{page}).pipe(timeout(30000),map(r=>r.data));}
 propose(id:string,body:FormData){return this.api.post<AssignmentChange>('marketplace-bookings/'+id+'/assignment-changes',body).pipe(timeout(60000),map(r=>r.data));}
 decide(id:string,c:AssignmentChange,decision:string,note:string){return this.api.post<RecoveryView>('marketplace-bookings/'+id+'/assignment-changes/'+c.uuid+'/decision',{version:c.version,fingerprint:c.fingerprint,decision,note}).pipe(timeout(30000),map(r=>r.data));}
 resume(id:string,c:AssignmentChange,note:string){return this.api.post<RecoveryView>('marketplace-bookings/'+id+'/assignment-changes/'+c.uuid+'/resume',{version:c.version,fingerprint:c.fingerprint,operator_attested:true,route_check_note:note}).pipe(timeout(30000),map(r=>r.data));}
 evidence(id:string,c:AssignmentChange){return this.api.getBlob('marketplace-bookings/'+id+'/assignment-changes/'+c.uuid+'/evidence').pipe(timeout(30000));}
 reaward(id:string,body:unknown){return this.api.post<RecoveryView>('marketplace-bookings/'+id+'/reaward',body).pipe(timeout(30000),map(r=>r.data));}
}
