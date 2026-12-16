import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiDriverLinkService } from './api-driver-link.service';
import { ApiDriverTripService } from './api-driver-trip.service';
import { API_CONFIG } from './api-config';
import { tripDetailFixture, tripListFixture } from '../../features/shipper/trips/shipper-trip.fixtures';
describe('Driver account and operational trip API',()=>{
 let links:ApiDriverLinkService,trips:ApiDriverTripService,http:HttpTestingController;
 const base=API_CONFIG.baseUrl,id=tripDetailFixture.trip.uuid;
 beforeEach(()=>{TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});links=TestBed.inject(ApiDriverLinkService);trips=TestBed.inject(ApiDriverTripService);http=TestBed.inject(HttpTestingController);});
 afterEach(()=>http.verify());
 it('reads the current driver links with exact notification filter',()=>{links.list(undefined,2,id).subscribe();const r=http.expectOne(v=>v.url===base+'/account/driver/carrier-links'&&v.params.get('link')===id&&v.params.get('page')==='2');expect(r.request.method).toBe('GET');r.flush({success:true,data:{rows:[],page:2,last_page:2}});});
 it('keeps carrier invitations on their registered driver endpoint',()=>{links.invite(id,{request_uuid:id,current_password:'private',attested:true}).subscribe();const r=http.expectOne(base+'/account/drivers/'+id+'/account-links');expect(r.request.body.current_password).toBe('private');expect(r.request.urlWithParams).not.toContain('private');r.flush({success:true,data:{link:{uuid:id},invitation_code:'private'}});});
 it('sends acceptance and revocation credentials in POST bodies',()=>{links.accept({invitation_code:'private-code'}).subscribe();const r=http.expectOne(base+'/account/driver/carrier-links/accept');expect(r.request.method).toBe('POST');r.flush({success:true,data:{}});links.revoke(id,{reason:'Recorded reason'}).subscribe();const s=http.expectOne(base+'/driver-account-links/'+id+'/revoke');expect(s.request.method).toBe('POST');s.flush({success:true,data:{}});});
 it('uses driver-only paging and rejects a mismatched detail',()=>{trips.list(2,'active','QA').subscribe();http.expectOne(v=>v.url===base+'/account/driver/trips'&&v.params.get('page')==='2').flush({success:true,data:tripListFixture,meta:{current_page:2,last_page:2,total:1}});let failed=false;trips.get(id).subscribe({error:()=>failed=true});http.expectOne(base+'/account/driver/trips/'+id).flush({success:true,data:{...tripDetailFixture,trip:{...tripDetailFixture.trip,uuid:'wrong'}}});expect(failed).toBeTrue();});
 it('never requests original POD bytes for a driver',()=>{let failed=false;trips.downloadPod(id).subscribe({error:()=>failed=true});expect(failed).toBeTrue();http.expectNone(v=>v.url.includes('/pod'));});
});
