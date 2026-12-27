import { TestBed } from '@angular/core/testing';
import { LanguageService } from './language.service';

describe('LanguageService status labels', () => {
  const statusKeys = [
    'status.pending', 'status.completed', 'status.paid', 'status.open', 'status.applications',
    'status.applicationsReceived', 'status.booked', 'status.inTransit', 'status.delivered', 'status.cancelled',
    'status.negotiating', 'status.accepted', 'status.rejected', 'status.withdrawn', 'status.awaitingDeposit',
    'status.awaitingDeposits', 'status.offerAccepted', 'status.confirmed', 'status.vehicleAssigned',
    'status.driverAssigned', 'status.loadingCompleted', 'status.tripStarted', 'status.settlementPending',
    'status.released', 'status.available', 'status.onTrip', 'status.offDuty', 'status.suspended',
    'status.idle', 'status.maintenance', 'status.offline', 'status.planned', 'status.assigned', 'status.inProgress',
  ];

  beforeEach(() => TestBed.configureTestingModule({}));
  afterEach(() => TestBed.inject(LanguageService).setLang('en'));

  it('resolves every normalized status key in English and Hindi', async () => {
    const language = TestBed.inject(LanguageService);
    for (const code of ['en', 'hi'] as const) {
      await language.setLang(code);
      for (const key of statusKeys) expect(language.translate(key)).not.toBe(key);
    }
  });

  it('restores saved Hindi before rendering and switches back to English', async () => {
    localStorage.setItem('ts_lang', 'hi');
    const language = TestBed.inject(LanguageService);
    const english = language.translate('status.pending');
    await language.initialize();
    expect(language.translate('status.pending')).not.toBe(english);
    expect(document.documentElement.lang).toBe('hi');
    expect(language.translate('missing.key')).toBe('missing.key');
    await language.toggle();
    expect(language.translate('status.pending')).toBe(english);
    expect(localStorage.getItem('ts_lang')).toBe('en');
  });

  it('honors a newer English selection while Hindi is loading', async () => {
    const language = TestBed.inject(LanguageService);
    const pending = language.setLang('hi');
    await language.setLang('en');
    await pending;
    expect(language.lang()).toBe('en');
    expect(language.loading()).toBeFalse();
  });
});
