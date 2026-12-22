import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {ApiClientService} from '../../../core/api/api-client.service';
import {staffRouteAllowed} from '../../../core/models/staff-access.model';
import {RouteManagementComponent} from './route-management.component';

describe('Admin transport routes', () => {
  const row = {id:7,origin:'Mumbai',destination:'Pune',distance:150,transit:'4 hours',version:2,status:'Active'};
  let api: jasmine.SpyObj<ApiClientService>;
  beforeEach(() => {
    api = jasmine.createSpyObj('api',['get','patch','post']);
    api.get.and.returnValue(of({success:true,data:{rows:[row],page:1,last_page:1,all:1,total:1,active:1}}));
    api.patch.and.returnValue(of({success:true,data:{id:7}}));
    TestBed.configureTestingModule({providers:[{provide:ApiClientService,useValue:api}]});
  });
  it('filters on the server and sends the loaded version on archive', () => {
    const c = TestBed.createComponent(RouteManagementComponent).componentInstance as any;
    c.query = ' Pune '; c.status = 'Active'; c.apply();
    expect(api.get).toHaveBeenCalledWith('admin/routes',{page:1,search:'Pune',status:'Active'});
    c.toggle(row);
    expect(api.patch).toHaveBeenCalledWith('admin/routes/7',{version:2,status:'Archived'});
  });
  it('blocks identical endpoints and retains an edit on conflict', () => {
    const c = TestBed.createComponent(RouteManagementComponent).componentInstance as any;
    c.edit(row); c.update('origin','pune'); c.save();
    expect(api.patch).not.toHaveBeenCalled();
    api.patch.and.returnValue(throwError(() => ({status:409})));
    c.update('origin','Mumbai'); c.save();
    expect(c.editing()).toBeTruthy();
    expect(c.error()).toBeTruthy();
  });
  it('clears records on revocation and requires a route grant', () => {
    const c = TestBed.createComponent(RouteManagementComponent).componentInstance;
    api.get.and.returnValue(throwError(() => ({status:403})));
    c.load();
    expect(c.denied()).toBeTrue();
    expect(c.data()).toBeNull();
    const a = {ready:true,enforced:false,role_code:'SUPER_ADMIN',role_name:null,blocked_reason:null,routes:['routes'],permissions:['admin.routes.manage']};
    expect(staffRouteAllowed(a,'routes')).toBeTrue();
    expect(staffRouteAllowed({...a,permissions:[]},'routes')).toBeFalse();
    expect(staffRouteAllowed({...a,role_code:'SUPPORT_AGENT'},'routes')).toBeFalse();
  });
});
