import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { provideRouter } from '@angular/router';
import { DriverDocumentsComponent } from './driver-documents.component';
import { ApiDriverDocumentService } from '../../../core/api/api-driver-document.service';

describe('DriverDocumentsComponent', () => {
  const response = { records: [{ driver_uuid: 'd1', name: 'QA Driver', license: { number: '••••1234', expiry_date: '2030-12-31', status: 'valid' as const }, downloads: [] as never[] }], generated_at: '2026-12-16T00:00:00Z' };
  let api: jasmine.SpyObj<ApiDriverDocumentService>;
  beforeEach(() => { api = jasmine.createSpyObj('driverDocuments', ['list']); TestBed.configureTestingModule({ imports: [DriverDocumentsComponent], providers: [provideRouter([]), { provide: ApiDriverDocumentService, useValue: api }] }); });
  it('renders consented metadata and never offers source-file downloads', () => { api.list.and.returnValue(of(response)); const f = TestBed.createComponent(DriverDocumentsComponent); f.detectChanges(); expect(f.nativeElement.querySelector('[data-driver-document-record]').textContent).toContain('••••1234'); expect(f.nativeElement.textContent).toContain('Original files are not available'); expect(f.nativeElement.querySelector('a[download]')).toBeNull(); });
  it('renders loading then an empty state', () => { const pending = new Subject<typeof response>(); api.list.and.returnValue(pending); const f = TestBed.createComponent(DriverDocumentsComponent); f.detectChanges(); expect(f.nativeElement.querySelector('[data-driver-documents-loading]')).not.toBeNull(); pending.next({ ...response, records: [] }); pending.complete(); f.detectChanges(); expect(f.nativeElement.querySelector('[data-driver-documents-empty]')).not.toBeNull(); });
  it('shows a retryable error', () => { api.list.and.returnValues(throwError(() => new Error('offline')), of(response)); const f = TestBed.createComponent(DriverDocumentsComponent); f.detectChanges(); expect(f.nativeElement.querySelector('[data-driver-documents-error]')).not.toBeNull(); (f.nativeElement.querySelector('[data-driver-documents-error] button') as HTMLButtonElement).click(); f.detectChanges(); expect(api.list).toHaveBeenCalledTimes(2); });
});
