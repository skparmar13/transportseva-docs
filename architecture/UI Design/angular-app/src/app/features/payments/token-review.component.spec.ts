import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { StaffAccess, staffRouteAllowed } from '../../core/models/staff-access.model';
import { TokenReviewComponent } from './token-review.component';

describe('Finance disputed token review', () => {
  const access: StaffAccess = { role_code: 'FINANCE_MANAGER', ready: true, enforced: false,
    role_name: 'Finance Manager', permissions: ['marketplace.finance.view'], routes: ['token-reviews'], blocked_reason: null };

  it('requires both the role and a current route and grant', () => {
    expect(staffRouteAllowed(access, 'token-reviews')).toBeTrue();
    for (const change of [{ ready:false }, { routes:[] }, { permissions:[] }, { role_code:'SUPPORT_AGENT' }, { role_code:'SUPER_ADMIN' }]) {
      expect(staffRouteAllowed({...access,...change}, 'token-reviews')).toBeFalse();
    }
    expect(staffRouteAllowed(null, 'token-reviews')).toBeFalse();
  });

  it('keeps decisions separate from payments and pages with the submitted filters', () => {
    const item = { booking_reference:'QA-123', dispute_uuid:'qa', party:'owner', decision:'refund',
      payment:'paid', amount:'750.00', currency:'INR', attempts:1, decided_at:null };
    const get = jasmine.createSpy('get').and.returnValue(of({data:{items:[item],total:21,page:1,last_page:2}}));
    TestBed.configureTestingModule({imports:[TokenReviewComponent], providers:[
      {provide:ApiClientService,useValue:{get}}, {provide:LanguageService,useValue:{lang:()=> 'en'}},
    ]});
    const fixture = TestBed.createComponent(TokenReviewComponent);
    fixture.detectChanges();
    expect(get).toHaveBeenCalledWith('admin/token-reviews',{decision:'follow_up',page:1});
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Refund approved');
    expect(root.textContent).toContain('Paid');
    expect(root.textContent).toContain('INR 750.00');
    const component = fixture.componentInstance;
    Object.assign(component,{q:' QA-123 ',party:'owner',decision:'refund',payment:'paid'});
    component.apply();
    fixture.detectChanges();
    component.q = 'unsent';
    get.and.returnValue(of({data:{items:[],total:0,page:2,last_page:1}}));
    root.querySelectorAll('footer button')[1].dispatchEvent(new Event('click'));
    fixture.detectChanges();
    expect(get).toHaveBeenCalledWith('admin/token-reviews',{q:'QA-123',party:'owner',decision:'refund',payment:'paid',page:2});
    expect(root.textContent).toContain('No matching decisions');
    get.and.returnValue(throwError(()=>new Error('private error')));
    component.apply();
    fixture.detectChanges();
    expect(root.querySelector('[role=alert]')).toBeTruthy();
    expect(root.textContent).not.toContain('private error');
    expect(root.querySelector('article')).toBeNull();
  });
});
