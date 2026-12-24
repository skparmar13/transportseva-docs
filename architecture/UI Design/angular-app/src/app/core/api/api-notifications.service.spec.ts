import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiNotificationsService } from './api-notifications.service';
import { API_CONFIG } from './api-config';

describe('ApiNotificationsService', () => {
  let service: ApiNotificationsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ApiNotificationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('preserves the global unread count when searching a category on the unread endpoint', () => {
    service.page(2,true,20,{category:'Document',search:'  QA_42  '}).subscribe(page => {
      expect(page.unreadTotal).toBe(50);
      expect(page.total).toBe(21);
    });
    const request = http.expectOne(r => r.url.endsWith('/notifications/unread'));
    expect(request.request.params.get('category')).toBe('Document');
    expect(request.request.params.get('search')).toBe('QA_42');
    expect(request.request.params.get('page')).toBe('2');
    request.flush({success:true,data:[],meta:{current_page:2,last_page:2,total:21,unread_total:50}});
  });

  it('unwraps notifications and preserves unread state', () => {
    let result: unknown;
    service.list().subscribe((notifications) => result = notifications);
    const request = http.expectOne(`${API_CONFIG.baseUrl}/notifications?per_page=50`);
    request.flush({ success: true, data: [{ id: 'n-1', title: 'New message', message: 'Hello', read_at: null }] });
    expect(result).toEqual([jasmine.objectContaining({ id: 'n-1', read_at: null })]);
  });

  it('marks a notification read through the protected endpoint', () => {
    service.markRead('n-1').subscribe();
    const request = http.expectOne(`${API_CONFIG.baseUrl}/notifications/n-1/read`);
    expect(request.request.method).toBe('PATCH');
    request.flush({ success: true, data: { id: 'n-1', read_at: '2026-11-03T10:00:00Z' } });
  });
});
