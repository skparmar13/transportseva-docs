import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiAdminTripService } from './api-admin-trip.service';
import { API_CONFIG } from './api-config';
import { tripDetailFixture, tripListFixture } from '../../features/shipper/trips/shipper-trip.fixtures';

describe('Admin operational trip API',()=>{
  let api:ApiAdminTripService,http:HttpTestingController;
  beforeEach(()=>{TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});api=TestBed.inject(ApiAdminTripService);http=TestBed.inject(HttpTestingController);});
  afterEach(()=>http.verify());
  it('uses admin paging/search and validates real rows',()=>{api.list(2,'active','QA').subscribe(v=>expect(v.page).toBe(2));const r=http.expectOne(v=>v.url===API_CONFIG.baseUrl+'/admin/trips'&&v.params.get('page')==='2'&&v.params.get('q')==='QA'&&v.params.get('stage')==='active');r.flush({success:true,data:tripListFixture,meta:{current_page:2,last_page:2,total:21}});});
  it('requires the exact detail UUID on the admin endpoint',()=>{const id=tripDetailFixture.trip.uuid;let failed=false;api.get(id).subscribe({error:()=>failed=true});http.expectOne(API_CONFIG.baseUrl+'/admin/trips/'+id).flush({success:true,data:{...tripDetailFixture,trip:{...tripDetailFixture.trip,uuid:'00000000-0000-0000-0000-000000000000'}}});expect(failed).toBeTrue();});
  it('uses the private admin POD endpoint without falling back to party access',()=>{const id=tripDetailFixture.trip.uuid;api.downloadPod(id).subscribe();const r=http.expectOne(API_CONFIG.baseUrl+'/admin/trips/'+id+'/pod');expect(r.request.method).toBe('GET');expect(r.request.responseType).toBe('blob');r.flush(new Blob(['original']));});
});
