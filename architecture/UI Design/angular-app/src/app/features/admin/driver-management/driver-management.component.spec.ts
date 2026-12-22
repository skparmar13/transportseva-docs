import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {ApiClientService} from '../../../core/api/api-client.service';
import {LanguageService} from '../../../core/i18n';
import {staffRouteAllowed} from '../../../core/models/staff-access.model';
import {DriverManagementComponent} from './driver-management.component';

describe('Admin drivers', () => {
  const get = jasmine.createSpy();
  beforeEach(() => {
    get.calls.reset();
    get.and.callFake((_:string, {source,page}:any) => of({success:true,data:{source,page,last_page:2,total:21,
      rows:[{uuid:'one',name:'QA',email:'qa@example.test',status:'available',owner:'QA Fleet',license_expiry:'2028-01-01'}]}}));
    TestBed.configureTestingModule({providers:[{provide:ApiClientService,useValue:{get}},
      {provide:LanguageService,useValue:{lang:()=>'en'}}]});
  });
  it('resets search and page when switching sources and hides account fields', () => {
    const f = TestBed.createComponent(DriverManagementComponent);
    const c = f.componentInstance;
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('qa@example.test');
    c.submit('  QA  ');
    c.load(2);
    expect(get.calls.mostRecent().args[1]).toEqual({source:'accounts',search:'QA',page:2});
    c.switchSource('fleet');
    f.detectChanges();
    expect(get.calls.mostRecent().args[1]).toEqual({source:'fleet',page:1});
    expect(f.nativeElement.textContent).not.toContain('qa@example.test');
    expect(f.nativeElement.textContent).toContain('01/01/2028');
    expect(c.draft).toBe('');
  });
  it('clears stale records on denial', () => {
    const c = TestBed.createComponent(DriverManagementComponent).componentInstance;
    get.and.returnValue(throwError(() => ({status:403})));
    c.submit('private');
    expect(c.error()).toBe('denied');
    expect(c.result()).toBeNull();
    expect(c.draft).toBe('');
  });
  it('requires an explicit driver grant even with enforcement disabled', () => {
    const access = {ready:true,enforced:false,role_code:'SUPER_ADMIN',role_name:null,blocked_reason:null,
      routes:['drivers'],permissions:['admin.drivers.view']};
    expect(staffRouteAllowed(access,'drivers')).toBeTrue();
    expect(staffRouteAllowed({...access,permissions:['admin.transporters.view']},'drivers')).toBeFalse();
    expect(staffRouteAllowed({...access,role_code:'SUPPORT_AGENT'},'drivers')).toBeFalse();
  });
});
