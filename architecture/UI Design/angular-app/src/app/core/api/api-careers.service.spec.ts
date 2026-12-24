import {TestBed} from '@angular/core/testing';
import {of,throwError} from 'rxjs';
import {ApiClientService} from './api-client.service';
import {ApiCareersService,CareerJob} from './api-careers.service';
import {staffRouteAllowed} from '../models/staff-access.model';

describe('Career publishing',()=>{
  const job = {id:'opening',version:2,status:'Published'} as CareerJob;
  const page = (n:number,rows:CareerJob[])=>of({success:true,data:{rows,page:n,last_page:2}});
  let api:jasmine.SpyObj<ApiClientService>;
  let careers:ApiCareersService;
  beforeEach(()=>{
    api=jasmine.createSpyObj('client',['get','post','patch']);
    TestBed.configureTestingModule({providers:[ApiCareersService,{provide:ApiClientService,useValue:api}]});
    careers=TestBed.inject(ApiCareersService);
  });
  it('loads both public pages and rejects draft responses',()=>{
    api.get.and.returnValues(page(1,[job]),page(2,[{...job,id:'next'}]),page(1,[{...job,status:'Draft'}]));
    careers.load();
    expect(careers.jobs().length).toBe(2);
    expect(api.get).toHaveBeenCalledWith('public/careers',{page:2});
    careers.load();
    expect(careers.error()).toBeTruthy();
    expect(careers.jobs()).toEqual([]);
  });
  it('uses saved versions and clears data on revocation',()=>{
    careers.jobs.set([job]);
    api.patch.and.returnValue(throwError(()=>({status:403})));
    careers.save(job,'unpublish');
    expect(api.patch).toHaveBeenCalledWith('admin/careers/opening',{action:'unpublish',version:2});
    expect(careers.jobs()).toEqual([]);
    expect(careers.denied()).toBeTrue();
  });
  it('protects admin publishing independently of general enforcement',()=>{
    const a={ready:true,enforced:false,role_code:'SUPER_ADMIN',role_name:null,blocked_reason:null,routes:['careers'],permissions:['admin.careers.manage']};
    expect(staffRouteAllowed(a,'careers')).toBeTrue();
    expect(staffRouteAllowed({...a,permissions:[]},'careers')).toBeFalse();
    expect(staffRouteAllowed({...a,role_code:'SUPPORT_AGENT'},'careers')).toBeFalse();
  });
});
