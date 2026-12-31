import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { StaffAccess, staffRouteAllowed } from '../../core/models/staff-access.model';
import { ReconciliationComponent } from './reconciliation.component';

describe('Finance reconciliation', () => {
  const access: StaffAccess = {role_code:'FINANCE_MANAGER', ready:true, enforced:false, blocked_reason:null,
    role_name:'Finance Manager', permissions:['marketplace.finance.view'], routes:['reconciliation']};
  it('requires the active Finance role, route and grant even with general enforcement off', () => {
    expect(staffRouteAllowed(access,'reconciliation')).toBeTrue();
    for (const change of [{ready:false},{role_code:'SUPPORT_AGENT'},{role_code:'SUPER_ADMIN'},{permissions:[]},{routes:[]}]) {
      expect(staffRouteAllowed({...access,...change},'reconciliation')).toBeFalse();
    }
    expect(staffRouteAllowed(null,'reconciliation')).toBeFalse();
  });

  const side = { token_state:'paid', token_amount:100000, decision:null, expected_fee:112100, fee:{status:'unissued'} };
  const row = { reference:'QA-42',status:'completed',gross:1900000,allocation:'gross',
    sides:{owner:side,provider:side}, issues:['owner_fee_unissued','freight_outstanding'],
    freight:{basis:1900000,confirmed:700000,unpaid:1200000,reserved:100000,available:1100000,cargo_offset:0},
    extras:{approved:22000,confirmed:12000,unpaid:10000,reserved:0},compensation:null };
  const get = jasmine.createSpy('get');
  beforeEach(() => {
    get.calls.reset();
    get.and.returnValue(of({data:{items:[row,{...row, reference:'QA-43',freight:null, issues:[]}],page:1,last_page:2,total:11}}));
    TestBed.configureTestingModule({imports:[ReconciliationComponent], providers:[
      {provide: ApiClientService,useValue:{get}}, {provide:LanguageService,useValue:{lang:()=> 'en'}},
    ]});
  });

  it('keeps a reversed owner collection separate from carrier collections and pending reports', () => {
    const owner = {...side,expected_fee:100300,fee:{status:'collection_not_recorded',
      credit:0,verified:0,reversed:50000,pending:0,unpaid:100300}};
    const provider = {...side,expected_fee:100300,fee:{status:'awaiting_review',
      credit:0,verified:30000,reversed:0,pending:12550,unpaid:70300}};
    const item = {...row,sides:{owner,provider},issues:['owner_fee_unpaid','provider_fee_unpaid','provider_fee_pending']};
    get.and.returnValue(of({data:{items:[item],page:1,last_page:1,total:1}}));
    const fixture = TestBed.createComponent(ReconciliationComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const values = (label: string) => Array.from(root.querySelectorAll('dt'))
      .filter(term => term.textContent?.trim() === label)
      .map(term => term.nextElementSibling?.textContent?.trim());
    expect(values('Net collections')).toEqual(['₹0.00','₹300.00']);
    expect(values('Collection reversals')).toEqual(['₹500.00','₹0.00']);
    expect(values('Pending review')).toEqual(['₹0.00','₹125.50']);
    expect(values('Unpaid fees')).toEqual(['₹1,003.00','₹703.00']);
  });

  it('separates reservations, fees and adjustments and excludes unavailable balances', () => {
    const fixture = TestBed.createComponent(ReconciliationComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(get).toHaveBeenCalledWith('admin/reconciliation',{status:'completed',page:1});
    expect(fixture.componentInstance.summary()).toEqual({included:1,confirmed:700000,unpaid:1200000,reserved:100000,flags:1});
    expect(root.textContent).toContain('Statement unissued');
    expect(root.textContent).toContain('₹12,000.00');
    expect(root.textContent).toContain('₹220.00');
    expect(root.querySelectorAll('details').length).toBe(2);
    root.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('details').length).toBe(1);
    expect(root.textContent).not.toContain('QA-43');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('uses the submitted query across pages and clears financial data on failure', () => {
    const fixture = TestBed.createComponent(ReconciliationComponent);
    const c = fixture.componentInstance;
    fixture.detectChanges();
    c.q=' QA '; c.status=''; c.review='no_receipt'; c.search(); c.q='new draft';
    fixture.detectChanges();
    get.and.returnValue(of({data:{items:[],page:2,last_page:2,total:10}}));
    const root: HTMLElement = fixture.nativeElement;
    root.querySelectorAll('footer button')[1].dispatchEvent(new Event('click'));
    fixture.detectChanges();
    expect(get).toHaveBeenCalledWith('admin/reconciliation',{q:'QA',review:'no_receipt',page:2});
    expect(root.textContent).toContain('No matching rows');
    get.and.returnValue(throwError(()=>new Error('sensitive')));
    c.search(); fixture.detectChanges();
    expect(root.querySelector('[role=alert]')).toBeTruthy();
    expect(root.textContent).not.toContain('sensitive');
    expect(root.querySelector('details')).toBeNull();
  });
});
