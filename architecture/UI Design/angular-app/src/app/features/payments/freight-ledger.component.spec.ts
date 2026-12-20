import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '../../core/api/api-client.service';
import { LanguageService } from '../../core/i18n';
import { SessionService } from '../../core/services/session.service';
import { FreightLedgerComponent } from './freight-ledger.component';

describe('Freight ledger', () => {
  const zero = { sent: '0', received: '0' };
  const recipient = { sent: '1234567890123456.01', received: '0' };
  const data = { totals: { ...recipient, recipient, reviewed: zero, released: zero }, page: 1, last_page: 2, rows: [] };
  let get: jasmine.Spy;
  beforeEach(() => {
    get = jasmine.createSpy().and.returnValue(of({ success: true, data }));
    TestBed.configureTestingModule({ imports: [FreightLedgerComponent], providers: [
      provideRouter([]), { provide: ApiClientService, useValue: { get } },
      { provide: LanguageService, useValue: { lang: () => 'en' } },
      { provide: SessionService, useValue: { role: () => 'transporter', portal: () => ({ basePath: '/transporter' }) } },
    ] });
  });

  it('preserves paise and sends the current direction on subsequent pages', () => {
    const fixture = TestBed.createComponent(FreightLedgerComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('₹1,23,45,67,89,01,23,456.01');
    expect(fixture.nativeElement.textContent).toContain('No ledger entries');
    const c = fixture.componentInstance;
    c.load(1, 'received');
    c.load(2);
    expect(get).toHaveBeenCalledWith('account/freight-ledger', { page: 2, direction: 'received' });
    expect(c.ledger()).toBeNull();
  });

  it('shows current, original and released amounts and links to the reviewed receipt', () => {
    const reviewed = { sent: '4000.00', received: '0.00' };
    get.and.returnValue(of({ success: true, data: { ...data,
      totals: { ...reviewed, recipient: zero, reviewed, released: { ...zero, sent: '2800.00' } },
      rows: [{ uuid: 'receipt1', booking_uuid: 'book1', booking_reference: 'B-1', direction: 'sent',
        source: 'reviewed', amount: '4000.00', original_finding: '6800.00', corrections: 1, released: '2800.00',
        transfer_date: '2026-12-01', confirmed_at: '2026-12-02T08:00:00Z' }],
    }}));
    const fixture = TestBed.createComponent(FreightLedgerComponent);
    fixture.detectChanges();
    const row = fixture.nativeElement.querySelector('article');
    expect(row.textContent).toContain('Original finding · ₹6,800.00');
    expect(row.textContent).toContain('Released from review · ₹2,800.00');
    expect(row.querySelector('strong').textContent).toContain('Sent · ₹4,000.00');
    expect(row.querySelector('a').getAttribute('href')).toBe('/transporter/requests?booking=book1&receipt=receipt1');
  });

  it('loads balances on demand and distinguishes outstanding from reserved amounts', () => {
    const fixture = TestBed.createComponent(FreightLedgerComponent);
    fixture.detectChanges();
    expect(get).toHaveBeenCalledTimes(1);
    const row = { booking_uuid: 'b1', booking_reference: 'TS-001', direction: 'payable', booking_disputed: true,
      allocation: 'gross', needs_review: false, paise: { basis: 1700000, cargo_offset: 200000, adjusted_basis: 1500000,
        confirmed: 400000, reported: 100000, disputed: 200001, unpaid: 1100000, available: 799999 } };
    get.and.returnValue(of({ success: true, data: { page: 1, last_page: 1, rows: [row] } }));
    fixture.componentInstance.balances.set(true);
    fixture.detectChanges();
    expect(get).toHaveBeenCalledWith('account/freight-balances', { page: 1 });
    const card = fixture.nativeElement.querySelector('[data-booking-balance]');
    expect(card.textContent).toContain('Outstanding · ₹11,000.00');
    expect(card.textContent).toContain('₹7,999.99');
    expect(card.textContent).toContain('Booking under dispute');
    expect(card.querySelector('a').getAttribute('href')).toBe('/transporter/requests?booking=b1');
  });

  it('clears stale data on failure and rejects malformed amounts', () => {
    const c = TestBed.createComponent(FreightLedgerComponent).componentInstance;
    get.and.returnValue(throwError(() => new Error()));
    c.load(1);
    expect(c.ledger()).toBeNull();
    expect(c.loading()).toBeFalse();
    get.and.returnValue(of({ success: true, data: { ...data, totals: { sent: 'invalid', received: '0' } } }));
    c.load(1);
    expect(c.ledger()).toBeNull();
  });
});
