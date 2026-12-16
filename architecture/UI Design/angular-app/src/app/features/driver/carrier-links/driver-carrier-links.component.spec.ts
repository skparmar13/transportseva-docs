import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject,of,Subject,throwError } from 'rxjs';
import { ApiDriverLinkService } from '../../../core/api/api-driver-link.service';
import { DriverCarrierLinksComponent } from './driver-carrier-links.component';
describe('Driver carrier consent',()=>{
 let api:any,params:BehaviorSubject<any>;const id='12345678-1234-1234-1234-123456789012',code='TS-DI-'+'a'.repeat(43);
 beforeEach(()=>{params=new BehaviorSubject(convertToParamMap({}));api=jasmine.createSpyObj('links',['list','invite','accept','revoke']);api.list.and.returnValue(of({rows:[],page:1,last_page:1}));api.accept.and.returnValue(of({uuid:id}));api.invite.and.returnValue(of({invitation_code:code}));TestBed.configureTestingModule({providers:[provideRouter([]),{provide:ActivatedRoute,useValue:{queryParamMap:params}},{provide:ApiDriverLinkService,useValue:api}]});});
 afterEach(()=>sessionStorage.removeItem('transportseva.driver_invitation_code'));
 function view(driver=''){const f=TestBed.createComponent(DriverCarrierLinksComponent);f.componentRef.setInput('driverUuid',driver);f.detectChanges();return f;}
 it('requires password and declaration before acceptance',()=>{const f=view(),c=f.componentInstance;c.begin('accept');c.invitationCode=code;c.submit();expect(api.accept).not.toHaveBeenCalled();c.password='private';c.attested=true;c.submit();expect(api.accept).toHaveBeenCalledWith({current_password:'private',attested:true,invitation_code:code});expect(c.password).toBe('');});
 it('prevents duplicate clicks and shows progress until the response',()=>{const pending=new Subject<any>();api.accept.and.returnValue(pending);const f=view(),c=f.componentInstance;c.begin('accept');c.password='private';c.attested=true;c.invitationCode=code;c.submit();c.submit();f.detectChanges();expect(api.accept).toHaveBeenCalledTimes(1);expect(f.nativeElement.querySelector('.doc-spinner')).not.toBeNull();pending.next({uuid:id});pending.complete();expect(c.busy()).toBeFalse();});
 it('keeps invitation retry identity and clears password on failure',()=>{api.invite.and.returnValue(throwError(()=>new Error('offline')));const f=view(id),c=f.componentInstance;c.begin('invite');const request=c.request;c.password='private';c.attested=true;c.submit();expect(c.request).toBe(request);expect(c.password).toBe('');expect(c.error()).toBeTruthy();});
 it('rejects malformed notification links without fetching other records',()=>{params.next(convertToParamMap({link:'invalid'}));view();expect(api.list).not.toHaveBeenCalled();});
 it('clears a completed signup invitation only after explicit acceptance',()=>{sessionStorage.setItem('transportseva.driver_invitation_code',code);const f=view(),c=f.componentInstance;expect(c.invitationCode).toBe(code);c.begin('accept');c.password='private';c.attested=true;c.submit();expect(sessionStorage.getItem('transportseva.driver_invitation_code')).toBeNull();});
});
