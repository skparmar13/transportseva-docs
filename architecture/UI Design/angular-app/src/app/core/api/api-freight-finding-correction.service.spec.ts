import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {ApiFreightFindingCorrectionService} from './api-freight-finding-correction.service';

describe('Private freight finding proof HTTP contract',()=>{
 it('downloads request and decision proofs through the exact authorised evidence route',()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const api=TestBed.inject(ApiFreightFindingCorrectionService),http=TestBed.inject(HttpTestingController);
  for(const kind of ['request','decision'] as const){
   const proof=new Blob(['private '+kind]);
   api.file('booking','receipt',kind,'record').subscribe(v=>expect(v).toEqual(proof));
   const r=http.expectOne(v=>v.url.endsWith('/freight-finding-corrections/booking/receipt/evidence/'+kind+'/record'));
   expect(r.request.method).toBe('GET');expect(r.request.responseType).toBe('blob');r.flush(proof);
  }
  http.verify();
 });
});
