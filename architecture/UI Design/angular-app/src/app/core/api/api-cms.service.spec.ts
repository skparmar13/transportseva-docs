import type {CmsContent} from '../services/cms-mock.service';
import {TestBed} from '@angular/core/testing';
import {of,throwError} from 'rxjs';
import {ApiClientService} from './api-client.service';
import {ApiCmsService} from './api-cms.service';
import {staffRouteAllowed} from '../models/staff-access.model';

describe('CMS publishing',()=>{
  const job = {id:'article',version:2,status:'Published'} as CmsContent;
  const page = (n:number,rows:CmsContent[])=>of({success:true,data:{rows,page:n,last_page:2}});
  let api:jasmine.SpyObj<ApiClientService>;
  let cms:ApiCmsService;
  beforeEach(()=>{
    api=jasmine.createSpyObj('client',['get','post','patch']);
    TestBed.configureTestingModule({providers:[ApiCmsService,{provide:ApiClientService,useValue:api}]});
    cms=TestBed.inject(ApiCmsService);
  });
  it('loads both public pages and rejects draft responses',()=>{
    api.get.and.returnValues(page(1,[job]),page(2,[{...job,id:'next'}]),page(1,[{...job,status:'Draft'}]));
    cms.load();
    expect(cms.content().length).toBe(2);
    expect(api.get).toHaveBeenCalledWith('public/cms',{page:2});
    cms.load();
    expect(cms.error()).toBeTruthy();
    expect(cms.content()).toEqual([]);
  });
  it('uses saved versions and clears data on revocation',()=>{
    cms.content.set([job]);
    api.patch.and.returnValue(throwError(()=>({status:403})));
    cms.save(job,'unpublish');
    expect(api.patch).toHaveBeenCalledWith('admin/cms/article',{action:'unpublish',version:2});
    expect(cms.content()).toEqual([]);
    expect(cms.denied()).toBeTrue();
  });
  it('protects admin publishing independently of general enforcement',()=>{
    const a={ready:true,enforced:false,role_code:'SUPER_ADMIN',role_name:null,blocked_reason:null,routes:['cms'],permissions:['admin.cms.manage']};
    expect(staffRouteAllowed(a,'cms')).toBeTrue();
    expect(staffRouteAllowed({...a,permissions:[]},'cms')).toBeFalse();
    expect(staffRouteAllowed({...a,role_code:'SUPPORT_AGENT'},'cms')).toBeFalse();
  });
});
