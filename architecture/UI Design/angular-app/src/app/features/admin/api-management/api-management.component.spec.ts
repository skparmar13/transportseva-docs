import {TestBed} from '@angular/core/testing';
import {of,throwError} from 'rxjs';
import {ApiClientService} from '../../../core/api/api-client.service';
import {staffRouteAllowed} from '../../../core/models/staff-access.model';
import {ApiManagementComponent} from './api-management.component';

describe('Admin integration credentials', () => {
  const key = {id:'one',name:'QA',environment:'Sandbox' as const,status:'Active' as const,
    version:1,prefix:'masked',created_at:'2026-12-22T00:00:00Z',last_used_at:null};
  let api:jasmine.SpyObj<ApiClientService>;
  beforeEach(() => {
    api = jasmine.createSpyObj('api',['get','post','patch']);
    api.get.and.returnValue(of({success:true,data:{rows:[key],active:1,total:1,page:1,last_page:1}}));
    TestBed.configureTestingModule({providers:[{provide:ApiClientService,useValue:api}]});
  });
  it('shows the issued value once and refreshes only metadata on dismissal', () => {
    const c = TestBed.createComponent(ApiManagementComponent).componentInstance;
    api.post.and.returnValue(of({success:true,data:{secret:'fixture-only'}}));
    c.openCreate(); c.name.set(' QA '); c.create();
    expect(api.post).toHaveBeenCalledWith('admin/api-credentials',{name:'QA',environment:'Sandbox'});
    expect(c.issuedSecret()).toBe('fixture-only');
    c.dismiss();
    expect(c.issuedSecret()).toBeNull();
    expect(c.data()?.rows[0].prefix).toBe('masked');
  });
  it('requires confirmation and drops metadata on revoked access', () => {
    const c = TestBed.createComponent(ApiManagementComponent).componentInstance;
    c.confirm();
    expect(api.patch).not.toHaveBeenCalled();
    c.pending.set({key,action:'revoke'});
    api.patch.and.returnValue(throwError(() => ({status:403})));
    c.confirm();
    expect(api.patch).toHaveBeenCalledWith('admin/api-credentials/one',{action:'revoke',version:1});
    expect(c.denied()).toBeTrue();
    expect(c.data()).toBeNull();
  });
  it('requires an explicit grant and role', () => {
    const a = {ready:true,enforced:false,role_code:'SUPER_ADMIN',role_name:null,blocked_reason:null,routes:['api'],permissions:['admin.api.manage']};
    expect(staffRouteAllowed(a,'api')).toBeTrue();
    expect(staffRouteAllowed({...a,permissions:[]},'api')).toBeFalse();
    expect(staffRouteAllowed({...a,role_code:'SUPPORT_AGENT'},'api')).toBeFalse();
  });
});
