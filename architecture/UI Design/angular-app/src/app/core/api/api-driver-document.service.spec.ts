import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiDriverDocumentService } from './api-driver-document.service';

describe('Private driver document HTTP contract', () => {
  let api: ApiDriverDocumentService; let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }); api = TestBed.inject(ApiDriverDocumentService); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());
  it('reads only the private driver-record endpoint and validates a no-download response', () => {
    api.list().subscribe((v: { records: { license: { number: string } }[] }) => expect(v.records[0].license.number).toBe('••••1234'));
    const r = http.expectOne((v) => v.url.endsWith('/account/driver/documents')); expect(r.request.method).toBe('GET');
    r.flush({ success: true, data: { records: [{ driver_uuid: '9d05a1a2-1111-4111-8111-111111111111', name: 'QA Driver', license: { number: '••••1234', expiry_date: '2030-12-31', status: 'valid' }, downloads: [] }], generated_at: '2026-12-16T00:00:00Z' } });
  });
  it('rejects responses that claim a downloadable source file', () => {
    let failed = false; api.list().subscribe({ error: () => failed = true });
    http.expectOne((v) => v.url.endsWith('/account/driver/documents')).flush({ success: true, data: { records: [{ driver_uuid: 'x', name: 'QA', license: { number: 'x', expiry_date: null, status: 'valid' }, downloads: ['unsafe'] }], generated_at: 'now' } });
    expect(failed).toBeTrue();
  });
});
