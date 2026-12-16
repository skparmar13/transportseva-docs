import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {ApiMarketplaceService} from './api-marketplace.service';
import {API_CONFIG} from './api-config';
describe('KYC exact-profile query',()=>{
 it('sends the selected profile while preserving the original queue method',()=>{TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});const api=TestBed.inject(ApiMarketplaceService),http=TestBed.inject(HttpTestingController),id='12345678-1234-1234-1234-123456789012';api.listMarketplaceKyc(undefined,id).subscribe();const r=http.expectOne(v=>v.url===API_CONFIG.baseUrl+'/admin/marketplace-kyc'&&v.params.get('profile')===id&&!v.params.has('status'));expect(r.request.method).toBe('GET');r.flush({success:true,data:[]});http.verify();});
});
