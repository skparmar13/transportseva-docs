import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '../../../core/api/api-client.service';
import { LanguageService } from '../../../core/i18n';
import { SessionService } from '../../../core/services/session.service';
import { SafetyReportComponent } from './safety-report.component';
import { SafetyReportsComponent } from './safety-reports.component';

describe('Confidential marketplace reports', () => {
  const row = { uuid: 'case', target_type: 'booking', category: 'payment_scam', reference: 'BK-1',
    status: 'submitted', created_at: '2026-12-21T10:00:00Z', updated_at: '2026-12-21T10:00:00Z' } as const;
  const success = (data: unknown) => of({success: true, data});
  let api: {get: jasmine.Spy; post: jasmine.Spy; patch: jasmine.Spy};
  function setup(role: string) {
    api = jasmine.createSpyObj('api', ['get', 'post', 'patch']);
    api.get.and.returnValue(success({rows: [row], page: 1, last_page: 1, total: 1}));
    TestBed.configureTestingModule({imports: [SafetyReportComponent, SafetyReportsComponent],
      providers: [provideRouter([]), {provide: ApiClientService, useValue: api},
        {provide: LanguageService, useValue: {lang: () => 'en'}},
        {provide: SessionService, useValue: {role: () => role, portal: () => ({basePath: '/' + role})}}]});
  }
  for (const status of ['submitted', 'under_review', 'constructor']) {
    it('validates dashboard status ' + status + ' before requesting the first page', () => {
      setup('admin');
      TestBed.overrideProvider(ActivatedRoute, {useValue: {snapshot: {queryParamMap: convertToParamMap({status})}}});
      TestBed.createComponent(SafetyReportsComponent);
      expect(api.get).toHaveBeenCalledOnceWith('admin/safety-reports',
        status === 'constructor' ? {page: 1} : {page: 1, status});
    });
  }
  it('uses only the record and report fields and clears private text on success', () => {
    setup('shipper');
    api.post.and.returnValue(success({uuid:'case'}));
    const f = TestBed.createComponent(SafetyReportComponent);
    f.componentRef.setInput('target', 'booking');
    f.componentRef.setInput('id', 'b1');
    f.componentRef.setInput('reference', 'BK-1');
    const c = f.componentInstance;
    c.start();
    c.category = 'payment_scam';
    c.description = 'Private description';
    c.send();
    c.send();
    f.detectChanges();
    expect(api.post).toHaveBeenCalledOnceWith('account/safety-reports', {
      target_type:'booking', target_uuid:'b1', category:'payment_scam', description:'Private description',
    });
    expect(c.description).toBe('');
    expect(f.nativeElement.textContent).toContain('Report submitted');
  });
  it('does not request staff details from the personal report list', () => {
    setup('transporter');
    const f = TestBed.createComponent(SafetyReportsComponent);
    f.detectChanges();
    f.componentInstance.toggle(row);
    expect(api.get).toHaveBeenCalledOnceWith('account/safety-reports', {page:1});
    expect(f.nativeElement.textContent).not.toContain('Review report');
  });
  it('only opens details on request and clears sensitive content on access loss', () => {
    setup('admin');
    const f = TestBed.createComponent(SafetyReportsComponent);
    const c = f.componentInstance;
    expect(api.get).toHaveBeenCalledOnceWith('admin/safety-reports', {page:1});
    api.get.and.returnValue(success({...row, description:'Private description'}));
    c.toggle(row);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Private description');
    api.patch.and.returnValue(throwError(() => ({status:403})));
    c.review(c.selected()!, 'under_review');
    f.detectChanges();
    expect(api.patch).toHaveBeenCalledOnceWith('admin/safety-reports/case', {status:'under_review'});
    expect(f.nativeElement.textContent).not.toContain('Private description');
    expect(c.result()).toBeNull();
  });
});
