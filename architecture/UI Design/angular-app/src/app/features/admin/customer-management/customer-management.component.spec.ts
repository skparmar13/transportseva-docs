import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '../../../core/api/api-client.service';
import { LanguageService } from '../../../core/i18n';
import { CustomerManagementComponent } from './customer-management.component';

describe('Admin shipper directory', () => {
  const row = {uuid:'abc', name:'QA Shipper', email:'shipper@example.test', phone:null, status:'active', joined_at:'2026-12-22T08:00:00Z'};
  const response = (page = 1, last_page = 2) => of({success:true, data:{page, last_page, rows:[row], total:21}});
  let get: jasmine.Spy;
  beforeEach(() => {
    get = jasmine.createSpy().and.returnValue(response());
    TestBed.configureTestingModule({providers:[
      {provide: ApiClientService, useValue:{get}}, {provide: LanguageService, useValue:{lang: () => 'en'}}
    ]});
  });
  it('keeps the submitted search across pages and resets on clear', () => {
    const f = TestBed.createComponent(CustomerManagementComponent);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('QA Shipper');
    expect(f.nativeElement.textContent).toContain('22/12/2026');
    const c = f.componentInstance;
    c.submit('  QA  ');
    expect(get).toHaveBeenCalledWith('admin/customers', {page:1, search:'QA'});
    c.draft = 'unsubmitted';
    get.and.returnValue(response(2));
    c.load(2);
    expect(get.calls.mostRecent().args[1]).toEqual({page:2, search:'QA'});
    get.and.returnValue(response());
    c.submit('');
    expect(get.calls.mostRecent().args[1]).toEqual({page:1});
  });
  it('removes prior records immediately when access is revoked', () => {
    const f = TestBed.createComponent(CustomerManagementComponent);
    f.detectChanges();
    get.and.returnValue(throwError(() => ({status:403})));
    f.componentInstance.load();
    f.detectChanges();
    expect(f.nativeElement.textContent).not.toContain(row.email);
    expect(f.nativeElement.querySelector('form')).toBeNull();
    expect(f.nativeElement.querySelector('[role=alert]')).toBeTruthy();
  });
  it('recovers a removed last page and supports retry after failure', () => {
    const c = TestBed.createComponent(CustomerManagementComponent).componentInstance;
    get.and.returnValues(response(2,1), throwError(() => ({status:500})), response(1,1));
    c.load(2);
    expect(c.error()).toBe('failed');
    c.load();
    expect(c.result()?.page).toBe(1);
  });
});
