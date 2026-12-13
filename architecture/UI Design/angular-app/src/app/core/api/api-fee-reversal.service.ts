import {Injectable,inject} from '@angular/core';import {map,timeout} from 'rxjs';import {ApiClientService} from './api-client.service';import {FeeAmounts} from './api-platform-fee.service';
export interface FeeReversalSource {uuid:string;kind:'credit_reversal'|'collection_reversal';amount:number;label:string;recorded_at:string;fingerprint:string;blocked_by:string[]}
export interface FeeReversalRequest {uuid:string;source_uuid:string;kind:string;amount:string;note:string;review_reference:string;recorded_at:string;evidence_available:boolean;is_maker:boolean;can_decide:boolean;approval_blocked:boolean;blocked_by:string[];stale:boolean;decision:{uuid:string;outcome:'approved'|'rejected'|'withdrawn';note:string;review_reference:string;recorded_at:string;adjustment_uuid:string|null;evidence_available:boolean}|null}
export interface FeeReversalHistory {statement_uuid:string;statement_number:string;amounts:FeeAmounts;can_request:boolean;pending:boolean;page:number;last_page:number;total:number;target:string|null;sources:{rows:FeeReversalSource[];page:number;last_page:number;total:number};rows:FeeReversalRequest[]}
@Injectable({providedIn:'root'})export class ApiFeeReversalService {
 private api=inject(ApiClientService);private root(s:string){return 'platform-fees/statements/'+s+'/reversals';}
 get(s:string,page=1,sourcePage=1,target=''){return this.api.get<FeeReversalHistory>(this.root(s),{page,source_page:sourcePage,...(target?{target}:{})}).pipe(timeout(30000),map(v=>v.data));}
 request(s:string,d:FormData){return this.api.post<FeeReversalHistory>(this.root(s),d).pipe(timeout(60000),map(v=>v.data));}
 decide(s:string,p:string,d:FormData){return this.api.post<FeeReversalHistory>(this.root(s)+'/'+p+'/decision',d).pipe(timeout(60000),map(v=>v.data));}
 file(s:string,kind:'request'|'decision',id:string){return this.api.getBlob(this.root(s)+'/evidence/'+kind+'/'+id).pipe(timeout(30000));}
}
