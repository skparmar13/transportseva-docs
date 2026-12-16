import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiShipperTripService } from '../../../core/api/api-shipper-trip.service';
import { LanguageService } from '../../../core/i18n';
import { ShipperTripListComponent } from './shipper-trip-list.component';
import { ShipperTripDetailsComponent } from './shipper-trip-details.component';
import { tripDetailFixture, tripListFixture } from './shipper-trip.fixtures';

describe('Real Admin Trips',()=>{
 let api:any,original:boolean;const config=API_CONFIG as {useBackend:boolean};
 beforeEach(()=>{original=config.useBackend;config.useBackend=true;api=jasmine.createSpyObj('trips',['list','get','downloadPod']);api.list.and.returnValue(of(tripListFixture));api.get.and.returnValue(of({...tripDetailFixture,access:{pod_evidence:false},trip:{...tripDetailFixture.trip,shipper_name:'Real Owner'}}));TestBed.configureTestingModule({providers:[provideRouter([]),{provide:ApiShipperTripService,useValue:api},{provide:ActivatedRoute,useValue:{snapshot:{data:{tripPortal:'admin'}},paramMap:of(convertToParamMap({id:tripDetailFixture.trip.uuid}))}}]});TestBed.inject(LanguageService).setLang('en');});
 afterEach(()=>{config.useBackend=original;});
 function list(){const f=TestBed.createComponent(ShipperTripListComponent);f.detectChanges();return f;}
 function detail(){const f=TestBed.createComponent(ShipperTripDetailsComponent);f.detectChanges();return f;}
 it('uses real totals and admin detail links',()=>{const f=list();expect(f.nativeElement.textContent).toContain('Trip Management');const a=f.nativeElement.querySelector('[data-trip-row] a') as HTMLAnchorElement;expect(a.href).toContain('/admin/trips/');expect(f.nativeElement.textContent).not.toContain('Your booking-based');});
 it('shows both parties and only valid admin booking navigation',()=>{const f=detail();expect(f.nativeElement.querySelector('[data-trip-owner]').textContent).toContain('Real Owner');expect(f.nativeElement.querySelector('[data-trip-booking-link]').getAttribute('href')).toContain('/admin/bookings?booking=');expect(f.nativeElement.querySelector('a[href*="load-board"]')).toBeNull();});
 it('does not expose private POD controls when evidence access is denied',()=>{const f=detail();(f.componentInstance as any).tab.set('podLabel');f.detectChanges();expect(f.nativeElement.querySelector('[data-trip-pod-restricted]')).not.toBeNull();expect(f.nativeElement.textContent).not.toContain('Download original POD');expect(f.nativeElement.textContent).not.toContain(tripDetailFixture.pod.file_name);});
 it('shows authorised POD details and progress with a single download',()=>{api.get.and.returnValue(of({...tripDetailFixture,access:{pod_evidence:true}}));const pending=new Subject<Blob>();api.downloadPod.and.returnValue(pending);const f=detail(),c=f.componentInstance as any;c.tab.set('podLabel');f.detectChanges();expect(f.nativeElement.querySelector('[data-trip-pod-restricted]')).toBeNull();c.download();c.download();f.detectChanges();expect(api.downloadPod).toHaveBeenCalledTimes(1);expect(f.nativeElement.querySelector('.trip-spinner')).not.toBeNull();pending.error(new HttpErrorResponse({status:403}));f.detectChanges();expect(f.nativeElement.querySelector('.trip-error')).not.toBeNull();});
 it('never falls back to samples when backend mode is unavailable',()=>{config.useBackend=false;const f=list();expect(api.list).not.toHaveBeenCalled();expect(f.nativeElement.querySelector('[data-trip-row]')).toBeNull();});
 it('clears records on a denied detail read',()=>{api.get.and.returnValue(throwError(()=>new HttpErrorResponse({status:403})));const f=detail();expect(f.nativeElement.querySelector('[data-trip-reference]')).toBeNull();expect(f.nativeElement.textContent).toContain('current staff access');});
});
