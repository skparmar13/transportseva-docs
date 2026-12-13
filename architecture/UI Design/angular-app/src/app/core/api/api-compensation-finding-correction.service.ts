import {Injectable,inject} from '@angular/core';
import {map,timeout} from 'rxjs';
import {ApiClientService} from './api-client.service';
export interface CompensationFindingProposal {uuid:string;source_version:number;before_confirmed:string;after_confirmed:string;reason:string;case_reference:string;recorded_at:string;evidence_available:boolean;is_maker:boolean;can_decide:boolean;approval_blocked:boolean;decision:{uuid:string;outcome:'approved'|'rejected'|'withdrawn';reason:string;case_reference:string;recorded_at:string;evidence_available:boolean}|null}
export interface CompensationFindingCorrections {report_uuid:string;review_uuid:string;original_amount:string;fingerprint:string;version:number;original_confirmed:string;current_confirmed:number;current_released:number;can_request:boolean;blocked_by:string[];pending:boolean;page:number;last_page:number;total:number;rows:CompensationFindingProposal[]}
@Injectable({providedIn:'root'})export class ApiCompensationFindingCorrectionService {
 private api=inject(ApiClientService);private root(b:string,c:string,r:string){return 'compensation-finding-corrections/'+b+'/'+c+'/'+r;}
 get(b:string,c:string,r:string,page=1){return this.api.get<CompensationFindingCorrections>(this.root(b,c,r),{page}).pipe(timeout(30000),map(v=>v.data));}
 request(b:string,c:string,r:string,d:FormData){return this.api.post<CompensationFindingCorrections>(this.root(b,c,r),d).pipe(timeout(60000),map(v=>v.data));}
 decide(b:string,c:string,r:string,p:string,d:FormData){return this.api.post<CompensationFindingCorrections>(this.root(b,c,r)+'/'+p+'/decision',d).pipe(timeout(60000),map(v=>v.data));}
 file(b:string,c:string,r:string,kind:'request'|'decision',id:string){return this.api.getBlob(this.root(b,c,r)+'/evidence/'+kind+'/'+id).pipe(timeout(30000));}
}
