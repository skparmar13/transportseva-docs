import {Injectable,inject} from '@angular/core';
import {map,timeout} from 'rxjs';
import {ApiClientService} from './api-client.service';
export interface FreightFindingProposal {uuid:string;source_version:number;before_confirmed:string;after_confirmed:string;reason:string;case_reference:string;recorded_at:string;evidence_available:boolean;is_maker:boolean;can_decide:boolean;approval_blocked:boolean;decision:{uuid:string;outcome:'approved'|'rejected'|'withdrawn';reason:string;case_reference:string;recorded_at:string;evidence_available:boolean}|null}
export interface FreightFindingCorrections {receipt_uuid:string;resolution_uuid:string;original_amount:string;fingerprint:string;version:number;original_confirmed:string;current_confirmed:number;current_released:number;can_request:boolean;blocked_by:string[];pending:boolean;page:number;last_page:number;total:number;rows:FreightFindingProposal[]}
@Injectable({providedIn:'root'})export class ApiFreightFindingCorrectionService {
 private api=inject(ApiClientService);private root(b:string,r:string){return 'freight-finding-corrections/'+b+'/'+r;}
 get(b:string,r:string,page=1){return this.api.get<FreightFindingCorrections>(this.root(b,r),{page}).pipe(timeout(30000),map(v=>v.data));}
 request(b:string,r:string,d:FormData){return this.api.post<FreightFindingCorrections>(this.root(b,r),d).pipe(timeout(60000),map(v=>v.data));}
 decide(b:string,r:string,p:string,d:FormData){return this.api.post<FreightFindingCorrections>(this.root(b,r)+'/'+p+'/decision',d).pipe(timeout(60000),map(v=>v.data));}
 file(b:string,r:string,kind:'request'|'decision',id:string){return this.api.getBlob(this.root(b,r)+'/evidence/'+kind+'/'+id).pipe(timeout(30000));}
}
