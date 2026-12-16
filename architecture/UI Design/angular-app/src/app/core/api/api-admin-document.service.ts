import {Injectable,inject} from '@angular/core';
import {map,timeout} from 'rxjs';
import {ApiClientService} from './api-client.service';
export type AdminDocumentKind='kyc'|'pod';
export const ADMIN_DOCUMENT_STATUSES={kyc:['pending','approved','rejected','other'],pod:['pending_approval','approved','approved_with_exceptions','under_exception_review','rejected','other']} as const;
export interface AdminDocument {uuid:string;kind:AdminDocumentKind;reference:string;subject:string;status:string;file_name:string|null;recorded_at:string|null;reviewed_at:string|null;review_note:string|null;download_available:boolean;}
export interface AdminDocumentView {kind:AdminDocumentKind;access:{kyc:boolean;pod:boolean;kyc_download:boolean};rows:AdminDocument[];totals:Record<string,number>;generated_at:string;page:number;lastPage:number;matching:number;}
@Injectable({providedIn:'root'})
export class ApiAdminDocumentService {
 private readonly api=inject(ApiClientService);
 list(page=1,kind?:AdminDocumentKind,status='all',q=''){
  return this.api.get<Omit<AdminDocumentView,'page'|'lastPage'|'matching'>>('admin/documents',{page,per_page:20,...(kind?{kind}:{}),status,...(q?{q}:{})}).pipe(timeout(30000),map(r=>{
   const d=r.data;if(!r.success||!d||!['kyc','pod'].includes(d.kind)||(kind&&d.kind!==kind)||!d.access||!['kyc','pod','kyc_download'].every(k=>typeof d.access[k as keyof typeof d.access]==='boolean')||!d.access[d.kind]||!Array.isArray(d.rows)||!d.rows.every(v=>v.kind===d.kind&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v.uuid)&&typeof v.reference==='string'&&typeof v.subject==='string'&&(ADMIN_DOCUMENT_STATUSES[d.kind] as readonly string[]).includes(v.status)&&typeof v.download_available==='boolean')||!['total',...ADMIN_DOCUMENT_STATUSES[d.kind]].every(k=>Number.isInteger(d.totals?.[k])&&d.totals[k]>=0)||typeof d.generated_at!=='string'||![r.meta?.current_page,r.meta?.last_page].every(v=>Number.isInteger(v)&&v!>=1)||!Number.isInteger(r.meta?.total)||r.meta!.total!<0)throw Error('Invalid Admin document response');
   return {...d,page:r.meta!.current_page!,lastPage:r.meta!.last_page!,matching:r.meta!.total!};
  }));
 }
 download(kind:AdminDocumentKind,uuid:string){return this.api.getBlob('admin/documents/'+kind+'/'+encodeURIComponent(uuid)+'/download').pipe(timeout(45000));}
}
