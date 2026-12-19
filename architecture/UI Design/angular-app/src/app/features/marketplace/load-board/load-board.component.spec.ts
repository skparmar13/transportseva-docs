import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../../core/api/api-config';
import { MarketplaceMockService } from '../../../core/services/marketplace-mock.service';
import { SessionService } from '../../../core/services/session.service';
import { LoadBoardComponent } from './load-board.component';

describe('Load board discovery', () => {
  const config = API_CONFIG as unknown as { useBackend: boolean };
  const original = config.useBackend;
  let http: HttpTestingController;
  let board: any;
  const request = () => http.expectOne(r => r.url === API_CONFIG.baseUrl + '/loads');
  const result = (page: number) => ({ success: true, data: [{ uuid: 'load-' + page, pickup_city: 'Delhi',
    drop_city: 'Jaipur', material: 'Steel', status: 'open', budget: 9000, vehicle_type: '32ft Trailer' }],
    meta: { current_page: page, last_page: 2, total: 21 } });

  beforeEach(() => {
    config.useBackend = true;
    TestBed.configureTestingModule({ imports: [LoadBoardComponent], providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: MarketplaceMockService, useValue: {} }, { provide: SessionService, useValue: {} },
    ] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { config.useBackend = original; http.verify(); });

  it('cancels stale results and combines route, vehicle and literal search before paging', fakeAsync(() => {
    board = TestBed.createComponent(LoadBoardComponent).componentInstance;
    tick();
    const initial = request();
    board.search.set(' 50%_ ');
    board.fetchLoads(1, 300);
    expect(initial.cancelled).toBeTrue();
    board.pickup.set('Delhi');
    board.drop.set('Jaipur');
    board.vehicleFilter.set('32ft Trailer');
    board.pickupDate.set(board.today);
    board.maxWeight.set('10.25');
    board.fleetOnly.set(true);
    board.fetchLoads(1, 300);
    tick(299);
    http.expectNone(r => r.url.endsWith('/loads'));
    tick(1);
    const first = request();
    const params = first.request.params;
    expect(params.get('board')).toBe('true');
    expect(params.get('fleet_match')).toBe('true');
    expect(params.get('q')).toBe('50%_');
    expect(params.get('pickup_city')).toBe('Delhi');
    expect(params.get('drop_city')).toBe('Jaipur');
    expect(params.get('vehicle_type')).toBe('32ft Trailer');
    expect(params.get('pickup_date')).toBe(board.today);
    expect(params.get('max_weight_tons')).toBe('10.25');
    first.flush(result(1));
    expect(board.total()).toBe(21);
    board.fetchLoads(2);
    tick();
    const second = request();
    expect(second.request.params.get('page')).toBe('2');
    expect(second.request.params.get('fleet_match')).toBe('true');
    expect(second.request.params.get('q')).toBe('50%_');
    expect(second.request.params.get('pickup_date')).toBe(board.today);
    expect(second.request.params.get('max_weight_tons')).toBe('10.25');
    second.flush(result(2));
    expect(board.filteredLoads()[0].id).toBe('load-2');
    board.resetFilters();
    tick();
    const reset = request();
    expect(reset.request.params.keys().sort()).toEqual(['board', 'page', 'per_page']);
    expect(reset.request.params.get('page')).toBe('1');
    reset.flush(result(1));
  }));

  it('stops pending requests on invalid filters and resumes when corrected', fakeAsync(() => {
    board = TestBed.createComponent(LoadBoardComponent).componentInstance;
    tick();
    const initial = request();
    for (const value of ['0', '-1', '0.001', '1e2', '100000000', 'abc']) {
      board.maxWeight.set(value);
      board.fetchLoads();
      expect(board.invalidWeight()).toBeTrue();
    }
    expect(initial.cancelled).toBeTrue();
    board.maxWeight.set('0.01');
    board.pickupDate.set('2000-01-01');
    board.fetchLoads();
    tick();
    expect(board.invalidDate()).toBeTrue();
    http.expectNone(r => r.url.endsWith('/loads'));
    board.pickupDate.set(board.today);
    board.fetchLoads();
    tick();
    const corrected = request();
    expect(corrected.request.params.get('max_weight_tons')).toBe('0.01');
    corrected.flush(result(1));
    expect(board.loading()).toBeFalse();
  }));

  it('recovers from a failed lookup and a last page that disappeared', fakeAsync(() => {
    board = TestBed.createComponent(LoadBoardComponent).componentInstance;
    tick();
    request().flush({ success: true, data: [] });
    expect(board.loadError()).toBeTruthy();
    board.retry();
    tick();
    request().flush(result(1));
    expect(board.loadError()).toBe('');
    board.fetchLoads(2);
    tick();
    request().flush({ success: true, data: [], meta: { current_page: 2, last_page: 1, total: 0 } });
    tick();
    request().flush({ success: true, data: [], meta: { current_page: 1, last_page: 1, total: 0 } });
    expect(board.page()).toBe(1);
    expect(board.total()).toBe(0);
    expect(board.loading()).toBeFalse();
  }));
});
