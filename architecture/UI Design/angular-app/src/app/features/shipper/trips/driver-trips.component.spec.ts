import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of,throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiShipperTripService } from '../../../core/api/api-shipper-trip.service';
import { LanguageService } from '../../../core/i18n';
import { ShipperTripListComponent } from './shipper-trip-list.component';
import { ShipperTripDetailsComponent } from './shipper-trip-details.component';
import { tripDetailFixture,tripListFixture } from './shipper-trip.fixtures';
describe('Driver operational trip views',()=>{
 let api:any,original:boolean;const config=API_CONFIG as {useBackend:boolean};let route:any;
 beforeEach(()=>{original=config.useBackend;config.useBackend=true;api=jasmine.createSpyObj('trips',['list','get','downloadPod']);api.list.and.returnValue(of({...tripListFixture,driver_access:{linked:false}}));api.get.and.returnValue(of({...tripDetailFixture,access:{pod_evidence:true}}));route={snapshot:{data:{tripPortal:'driver'}},paramMap:of(convertToParamMap({id:tripDetailFixture.trip.uuid}))};TestBed.configureTestingModule({providers:[provideRouter([]),{provide:ApiShipperTripService,useValue:api},{provide:ActivatedRoute,useValue:route}]});TestBed.inject(LanguageService).setLang('en');});
 afterEach(()=>{config.useBackend=original;});
 it('links to the real driver detail and explains missing consent',()=>{const f=TestBed.createComponent(ShipperTripListComponent);f.detectChanges();expect(f.nativeElement.querySelector('[data-trip-row] a').getAttribute('href')).toContain('/driver/trips/');expect(f.nativeElement.querySelector('[data-driver-unlinked]')).not.toBeNull();});
 it('opens history using the delivered filter and a distinct title',()=>{route.snapshot.data.driverTripView='history';route.snapshot.data.defaultStage='delivered';const f=TestBed.createComponent(ShipperTripListComponent);f.detectChanges();expect(api.list).toHaveBeenCalledWith(1,'delivered','');expect(f.nativeElement.querySelector('h1').textContent).toBe('Trip History');});
 it('hides commercial routes, money and private POD controls even for a malformed overbroad response',()=>{const f=TestBed.createComponent(ShipperTripDetailsComponent);f.detectChanges();expect(f.nativeElement.querySelector('[data-trip-booking-link]')).toBeNull();expect(f.nativeElement.querySelector('a[href*="load-board"]')).toBeNull();expect(f.nativeElement.textContent).not.toContain('Agreed freight');(f.componentInstance as any).tab.set('podLabel');f.detectChanges();expect(f.nativeElement.textContent).not.toContain(tripDetailFixture.pod.file_name);expect(f.nativeElement.textContent).not.toContain('Download original POD');(f.componentInstance as any).download();expect(api.downloadPod).not.toHaveBeenCalled();});
 it('clears an unavailable assignment rather than showing a sample',()=>{api.get.and.returnValue(throwError(()=>new HttpErrorResponse({status:404})));const f=TestBed.createComponent(ShipperTripDetailsComponent);f.detectChanges();expect(f.nativeElement.querySelector('[data-trip-reference]')).toBeNull();expect(f.nativeElement.querySelector('[role=alert]')).not.toBeNull();});
});
