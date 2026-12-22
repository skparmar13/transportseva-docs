import {TestBed} from '@angular/core/testing';
import {of} from 'rxjs';
import {ApiClientService} from '../../../core/api/api-client.service';
import {LanguageService} from '../../../core/i18n';
import {staffRouteAllowed} from '../../../core/models/staff-access.model';
import {TransporterManagementComponent} from './transporter-management.component';

describe('Transporter management', () => {
  for (const trips of [undefined, 0, 3]) {
    it('renders only authorized totals for trips ' + trips, () => {
      const get = jasmine.createSpy().and.returnValue(of({success:true, data:{
        page:1, last_page:1, total:1, rows:[{uuid:'one',name:'QA Fleet',vehicles:12,in_transit:trips,status:'active'}]
      }}));
      TestBed.configureTestingModule({providers:[
        {provide:ApiClientService,useValue:{get}}, {provide:LanguageService,useValue:{lang:()=>'en'}}
      ]});
      const f = TestBed.createComponent(TransporterManagementComponent);
      f.detectChanges();
      expect(get).toHaveBeenCalledOnceWith('admin/transporters',{page:1});
      expect(f.nativeElement.querySelector('h1').textContent).toContain('Transporter management');
      expect(f.nativeElement.querySelector('[data-label="Vehicles"]').textContent).toBe('12');
      expect(f.nativeElement.querySelector('[data-label="In transit"]')?.textContent).toBe(trips?.toString());
      expect(f.nativeElement.textContent.includes('In transit')).toBe(trips !== undefined);
    });
  }
  it('isolates customer grants even with general enforcement off', () => {
    const access = {ready:true, enforced:false, role_code:'SUPER_ADMIN', role_name:null, blocked_reason:null,
      routes:['customers','transporters'], permissions:['admin.transporters.view']};
    expect(staffRouteAllowed(access,'transporters')).toBeTrue();
    expect(staffRouteAllowed(access,'customers')).toBeFalse();
    expect(staffRouteAllowed({...access,permissions:['admin.customers.view']},'transporters')).toBeFalse();
    expect(staffRouteAllowed({...access,role_code:'SUPPORT_AGENT'},'transporters')).toBeFalse();
  });
});
