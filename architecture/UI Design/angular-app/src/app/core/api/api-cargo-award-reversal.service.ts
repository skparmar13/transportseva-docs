import {Injectable,inject} from '@angular/core';import {map,timeout} from 'rxjs';import {ApiClientService} from './api-client.service';
export interface CargoAwardReversalRequest {uuid:string;original_amount:string;reason:string;case_reference:string;recorded_at:string;evidence_available:boolean;is_maker:boolean;can_decide:boolean;approval_blocked:boolean;decision:{uuid:string;outcome:'approved'|'rejected'|'withdrawn';reason:string;case_reference:string;recorded_at:string;evidence_available:boolean}|null}
export interface CargoAwardReversals {booking_uuid:string;claim_uuid:string;award_uuid:string;settlement_mode:'freight_offset'|'separate_compensation';original_awarded_amount:string;effective_awarded_amount:number;reversed:boolean;fingerprint:string;can_request:boolean;blocked_by:string[];pending:boolean;page:number;last_page:number;total:number;rows:CargoAwardReversalRequest[]}
export interface CargoAwardReversalQueue {rows:{uuid:string;booking_uuid:string;claim_uuid:string;booking_reference:string;original_amount:string;settlement_mode:string;created_at:string;outcome:string|null}[];page:number;last_page:number;total:number}
@Injectable({providedIn:'root'})export class ApiCargoAwardReversalService {
 private api=inject(ApiClientService);private root(b:string,c:string){return 'cargo-award-reversals/'+b+'/'+c;}
 get(b:string,c:string,page=1,proposal?:string){return this.api.get<CargoAwardReversals>(this.root(b,c),{page,...(proposal?{proposal}:{})}).pipe(timeout(30000),map(r=>r.data));}
 request(b:string,c:string,d:FormData){return this.api.post<CargoAwardReversals>(this.root(b,c),d).pipe(timeout(60000),map(r=>r.data));}
 decide(b:string,c:string,p:string,d:FormData){return this.api.post<CargoAwardReversals>(this.root(b,c)+'/'+p+'/decision',d).pipe(timeout(60000),map(r=>r.data));}
 file(b:string,c:string,kind:'request'|'decision',id:string){return this.api.getBlob(this.root(b,c)+'/evidence/'+kind+'/'+id).pipe(timeout(30000));}
 queue(status='pending',page=1,q=''){return this.api.get<CargoAwardReversalQueue>('admin/cargo-award-reversals',{status,page,q}).pipe(timeout(30000),map(r=>r.data));}
}
