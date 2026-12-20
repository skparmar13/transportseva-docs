import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { SessionService } from '../../core/services/session.service';
import { TokenHistoryComponent } from './token-history.component';

describe('Booking token history', () => {
  let get: jasmine.Spy;
  const row = {
    uuid: 'order', booking_uuid: 'booking', booking_reference: 'TS-001', status: 'paid',
    party_role: 'provider', currency: 'INR', amount: '1500.50', admin_decision: 'refund',
    refund_status: null, refund_amount: null, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-02T10:00:00Z',
  };
  const response = (changes = {}, page = 1) => of({
    success: true, data: { page, last_page: 2, total: 21, rows: [{ ...row, ...changes }] },
  });
  beforeEach(() => {
    get = jasmine.createSpy().and.returnValue(response());
    TestBed.configureTestingModule({ imports: [TokenHistoryComponent], providers: [
      provideRouter([]), { provide: ApiClientService, useValue: { get } },
      { provide: LanguageService, useValue: { lang: () => 'en' } },
      { provide: SessionService, useValue: { role: () => 'transporter', portal: () => ({ basePath: '/transporter' }) } },
    ] });
  });

  it('does not turn an admin refund decision into a completed payment outcome', () => {
    const fixture = TestBed.createComponent(TokenHistoryComponent);
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('article');
    expect(card.querySelector('.status-pill').textContent).toBe('Paid');
    expect(card.querySelector('[data-token-decision]').textContent).toContain('Admin decision · Refund');
    expect(card.querySelector('[data-refund]')).toBeNull();
    expect(card.querySelector('a').getAttribute('href')).toBe('/transporter/requests?booking=booking');
  });

  for (const [status, refund_status, text] of [
    ['refund_pending', 'pending', 'Refund requested · ₹750.25'],
    ['refunded', 'completed', 'Amount refunded · ₹750.25'],
    ['paid', 'not_completed', 'The last refund attempt did not complete.'],
  ]) {
    it('shows the recorded refund state ' + refund_status, () => {
      get.and.returnValue(response({ status, refund_status, refund_amount: status === 'paid' ? null : '750.25' }));
      const fixture = TestBed.createComponent(TokenHistoryComponent);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-refund]').textContent.trim()).toBe(text);
    });
  }

  it('preserves the selected status across pages and clears stale or inconsistent amounts', () => {
    const c = TestBed.createComponent(TokenHistoryComponent).componentInstance;
    c.load(1, 'paid');
    get.and.returnValue(response({}, 2));
    c.load(2);
    expect(get).toHaveBeenCalledWith('account/booking-tokens', { page: 2, status: 'paid' });
    expect(c.result()?.page).toBe(2);
    get.and.returnValue(response({ refund_status: 'completed' }));
    c.load(1);
    expect(c.result()).toBeNull();
    get.and.returnValue(throwError(() => new Error()));
    c.load(1);
    expect(c.loading()).toBeFalse();
    expect(c.result()).toBeNull();
  });
});
