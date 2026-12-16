import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {ApiAdminDocumentService} from './api-admin-document.service';
import {API_CONFIG} from './api-config';
describe('Private Admin document API',()=>{
 let api:ApiAdminDocumentService,http:HttpTestingController;const id='12345678-1234-1234-1234-123456789012';
 const view=()=>({kind:'kyc',access:{kyc:true,pod:false,kyc_download:true},rows:[{uuid:id,kind:'kyc',reference:'Real business',subject:'Business KYC',status:'approved',file_name:'original.pdf',recorded_at:null,reviewed_at:null,review_note:null,download_available:true}],totals:{total:1,pending:0,approved:1,rejected:0,other:0},generated_at:'2026-12-15T10:00:00Z'});
 beforeEach(()=>{TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});api=TestBed.inject(ApiAdminDocumentService);http=TestBed.inject(HttpTestingController);});afterEach(()=>http.verify());
 it('passes server paging/filter parameters and validates scoped rows',()=>{api.list(2,'kyc','approved','Real').subscribe(v=>{expect(v.page).toBe(2);expect(v.kind).toBe('kyc');});const r=http.expectOne(v=>v.url===API_CONFIG.baseUrl+'/admin/documents'&&v.params.get('page')==='2'&&v.params.get('kind')==='kyc'&&v.params.get('q')==='Real');r.flush({success:true,data:view(),meta:{current_page:2,last_page:2,total:21}});});
 it('rejects rows from a different document type',()=>{let failed=false;api.list().subscribe({error:()=>failed=true});http.expectOne(v=>v.url.endsWith('/admin/documents')).flush({success:true,data:{...view(),rows:[{...view().rows[0],kind:'pod'}]},meta:{current_page:1,last_page:1,total:1}});expect(failed).toBeTrue();});
 it('rejects totals without valid page or nonnegative counts',()=>{let failed=false;api.list().subscribe({error:()=>failed=true});http.expectOne(v=>v.url.endsWith('/admin/documents')).flush({success:true,data:{...view(),totals:{...view().totals,total:-1}},meta:{current_page:0,last_page:1,total:1}});expect(failed).toBeTrue();});
 it('rejects a document kind which the response does not authorise',()=>{let failed=false;api.list().subscribe({error:()=>failed=true});http.expectOne(v=>v.url.endsWith('/admin/documents')).flush({success:true,data:{...view(),access:{...view().access,kyc:false}},meta:{current_page:1,last_page:1,total:1}});expect(failed).toBeTrue();});
 it('downloads only through the authenticated kind-specific endpoint',()=>{api.download('kyc',id).subscribe();const r=http.expectOne(API_CONFIG.baseUrl+'/admin/documents/kyc/'+id+'/download');expect(r.request.method).toBe('GET');expect(r.request.responseType).toBe('blob');r.flush(new Blob(['original']));});
});
