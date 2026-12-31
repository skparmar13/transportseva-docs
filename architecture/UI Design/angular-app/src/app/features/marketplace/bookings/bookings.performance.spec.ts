import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { WritableSignal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, Event, NavigationCancel, NavigationStart, provideRouter, Router } from '@angular/router';
import { NEVER, Observable, of, Subject, throwError } from 'rxjs';
import { BookingsComponent } from './bookings.component';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiMarketplaceBooking, ApiMarketplaceService, ApiMarketplaceVehicle } from '../../../core/api/api-marketplace.service';
import { CashfreeCheckoutService } from '../../../core/api/cashfree-checkout.service';
import { MarketplaceMockService } from '../../../core/services/marketplace-mock.service';
import { PaymentMockService } from '../../../core/services/payment-mock.service';
import { FleetMockService } from '../../../core/services/fleet-mock.service';
import { DriverMockService } from '../../../core/services/driver-mock.service';
import { SessionService } from '../../../core/services/session.service';
import { MarketplaceBooking } from '../../../core/models/marketplace.model';
import { lifecycleFixture } from './booking-lifecycle.fixtures';

type Harness = {
  panelsReady: WritableSignal<boolean>;
  showPanels(): void;
  toggle(id: string): void;
  mySide(booking: MarketplaceBooking): string | null;
  backendBookings: WritableSignal<ApiMarketplaceBooking[]>;
  backendVehicles: WritableSignal<ApiMarketplaceVehicle[]>;
  loading: WritableSignal<boolean>;
  loadError: WritableSignal<string>;
  assigningVehicleFor: WritableSignal<string | null>;
  vehicleRegInput: WritableSignal<string>;
  startTrip(id: string): void;
  completeTrip(id: string): void;
  confirmAssignVehicle(): void;
  retryBookings(): void;
  workflowActionErrorFor(id: string, action: string): string;
  mapBackendBooking(booking: ApiMarketplaceBooking): MarketplaceBooking;
  updateLifecycle(id: string, lifecycle: import('../../../core/models/booking-lifecycle.model').BookingLifecycle): void;
  finalSettlementPayable(booking: MarketplaceBooking): string;
  freightNotRecordedReleased(booking: MarketplaceBooking): string;
  openOfflinePayment(booking: MarketplaceBooking): void;
  offlineAmount(): number | null;
};

describe('Bookings request efficiency and recovery', () => {
  const config = API_CONFIG as unknown as { useBackend: boolean };
  const originalBackend = config.useBackend;
  const first: ApiMarketplaceBooking = {
    uuid: 'booking-first', booking_reference: 'TS-FIRST', load_uuid: 'load-first', application_uuid: 'app-first',
    gross_freight: 20000, status: 'confirmed', workflow: {},
  };
  const other: ApiMarketplaceBooking = { ...first, uuid: 'booking-other', booking_reference: 'TS-OTHER' };
  let fixture: ComponentFixture<BookingsComponent> | undefined;
  let api: jasmine.SpyObj<ApiMarketplaceService>;

  beforeEach(() => {
    config.useBackend = true;
    api = jasmine.createSpyObj<ApiMarketplaceService>('ApiMarketplaceService', ['bookingPage', 'getMarketplaceBooking', 'listMarketplaceVehicles', 'updateMarketplaceWorkflow']);
    api.bookingPage.and.returnValue(of({ rows: [first, other], lastPage: 1, total: 2 }));
    api.listMarketplaceVehicles.and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [BookingsComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: ApiMarketplaceService, useValue: api },
        { provide: CashfreeCheckoutService, useValue: {} },
        { provide: MarketplaceMockService, useValue: {} },
        { provide: PaymentMockService, useValue: {} },
        { provide: FleetMockService, useValue: {} },
        { provide: DriverMockService, useValue: {} },
        { provide: SessionService, useValue: { role: () => 'truck-owner', user: () => ({ name: 'Test provider' }) } },
      ],
    }).overrideComponent(BookingsComponent, { set: { template: '' } });
  });

  afterEach(() => {
    fixture?.destroy();
    fixture = undefined;
    config.useBackend = originalBackend;
  });

  function create(): Harness {
    fixture = TestBed.createComponent(BookingsComponent);
    return fixture.componentInstance as unknown as Harness;
  }

  const settlement = { uuid: 'settlement', booking_uuid: 'booking-first', gross_freight: '17000.00',
    shipper_fee: 1003, provider_fee: 1003, shipper_payable: 18003, provider_payout: 15997, status: 'pending' };
  it('uses the recorded participant side when both parties are transporters', () => {
    const c = create();
    const mapped = c.mapBackendBooking({ ...first, viewer_side: 'provider', shipment: {
      pickup_city: 'Delhi', drop_city: 'Jaipur', load_id: 'LD-21', material: 'Steel',
      vehicle_type: 'Trailer', weight_tons: '10.00', pickup_date: null, posted_by_role: 'transporter'
    } });
    expect(mapped.route).toBe('Delhi → Jaipur');
    expect(mapped.material).toBe('Steel');
    const sameRole = { ...mapped, ownerRole: 'transporter', counterpartyRole: 'transporter' } as MarketplaceBooking;
    expect(c.mySide(sameRole)).toBe('counterparty');
    expect(c.mySide({ ...sameRole, viewerSide: 'owner' })).toBe('owner');
    expect(c.mySide({ ...sameRole, viewerSide: undefined })).toBeNull();
    expect(c.mapBackendBooking({ ...first, shipment: null }).material).toBe('');
  });

  it('maps a delivered trip independently from pending or absent settlement records', () => {
    const c = create();
    for (const previous of [undefined, settlement, { ...settlement, status: 'settled' }]) {
      const b = c.mapBackendBooking({ ...first, status: 'completed', settlement: previous, workflow: { trip_completed_at: '2026-11-27T10:00:00Z' } });
      expect(b.status).toBe('Completed'); expect(b.timeline.some(t => t.stage === 'Settlement Pending')).toBeFalse();
      expect(b.timeline.find(t => t.stage === 'Completed')?.timestamp).toContain('27/11/2026');
    }
  });
  it('preserves cancellation even when historical workflow has a completion timestamp', () => {
    expect(create().mapBackendBooking({ ...first, status: 'cancelled', workflow: { trip_completed_at: '2026-11-27T10:00:00Z' } }).status).toBe('Cancelled');
  });
  it('updates only the matching financial summary without a list reload', () => {
    const c = create(); const v = lifecycleFixture(); c.updateLifecycle(first.uuid, v);
    expect(c.backendBookings().find(b => b.uuid === first.uuid)?.lifecycle).toEqual(v);
    expect(c.backendBookings().find(b => b.uuid === other.uuid)?.lifecycle).toBeUndefined();
    expect(api.bookingPage).toHaveBeenCalledTimes(1);
  });
  for (const [name, advance, midReleased, expected] of [
    ['neither planned payment released', false, false, 18003],
    ['advance released only', true, false, 11203],
    ['mid-trip released without advance', false, true, 16003],
    ['advance and mid-trip released', true, true, 9203],
  ] as const) it('calculates final payment from recorded releases: ' + name, () => {
    const state = create();
    const booking = state.mapBackendBooking({ ...first, gross_freight: '17000.00', settlement,
      workflow: { ...(advance ? { released_milestones: { 'Loading Advance': '2026-11-21T10:00:00Z' } } : {}),
        mid_trip_milestones: [{ id: 'mid', amount: '2000.00', trigger: 'Checkpoint', created_at: '2026-11-21T10:00:00Z',
          ...(midReleased ? { released_at: '2026-11-21T10:05:00Z' } : {}) }] } });
    expect(Number(state.finalSettlementPayable(booking).replace(/[^0-9.]/g, ''))).toBe(expected);
    state.openOfflinePayment(booking); expect(state.offlineAmount()).toBe(expected);
  });

  it('keeps pending allocations separate and handles currency cents in the actual final balance', () => {
    const state = create();
    const booking = state.mapBackendBooking({ ...first, gross_freight: '100.01',
      settlement: { ...settlement, shipper_fee: 3.14 }, workflow: {
        released_milestones: { 'Loading Advance': '2026-11-21T10:00:00Z' },
        mid_trip_milestones: [{ id: 'mid', amount: '0.01', trigger: 'Checkpoint', created_at: '', released_at: '2026-11-21T10:00:00Z' }],
      } });
    expect(Number(state.finalSettlementPayable(booking).replace(/[^0-9.]/g, ''))).toBe(63.14);
  });

  for (const [raw, expected] of [['paid', 'Paid'], ['refund_pending', 'Refund Pending'], ['refunded', 'Refunded'],
    ['forfeiture_pending', 'Forfeiture Pending'], ['forfeited', 'Forfeited'], ['unrecognized', 'Unknown']] as const)
    it('preserves recorded token state after settlement: ' + raw, () => {
      const state = create();
      const booking = state.mapBackendBooking({ ...first, status: 'completed', settlement: { ...settlement, status: 'settled' },
        owner_token_status: raw, provider_token_status: 'paid', owner_token_amount: '1500.50', provider_token_amount: '1200.00' });
      expect(booking.ownerDeposit.status).toBe(expected); expect(booking.counterpartyDeposit.status).toBe('Paid');
      expect(Number(booking.ownerDeposit.amount.replace(/[^0-9.]/g, ''))).toBe(1500.5);
      expect(booking.escrowStatus).not.toBe('Released'); expect(booking.settlement!.depositsReleased).toBeFalse();
    });

  it('marks both tokens returned only from both recorded refunded statuses, independently of trip stage', () => {
    const state = create();
    const booking = state.mapBackendBooking({ ...first, status: 'cancelled', settlement,
      owner_token_status: 'refunded', provider_token_status: 'refunded' });
    expect(booking.settlement!.depositsReleased).toBeTrue(); expect(booking.ownerDeposit.status).toBe('Refunded');
  });

  it('adds decimal fee strings numerically instead of concatenating them', () => {
    const state = create();
    const booking = state.mapBackendBooking({ ...first, settlement: { ...settlement, shipper_fee: '1003.00', provider_fee: '1003.00' } as any });
    expect(booking.settlement!.totalCommission).toBe('₹2,006');
  });

  function linked(extra: Record<string, string> = {}) {
    const uuid = '12345678-1234-1234-1234-123456789012';
    TestBed.overrideProvider(ActivatedRoute, { useValue: { queryParamMap: of(convertToParamMap({ booking: uuid, ...extra })) } });
    api.getMarketplaceBooking.and.returnValue(of({ ...first, uuid }));
    return create();
  }

  it('pauses pending panels throughout navigation and resumes after cancellation', fakeAsync(() => {
    const c = linked();
    const events = TestBed.inject(Router).events as Subject<Event>;
    tick(500);
    events.next(new NavigationStart(1, '/truck-owner/trips'));
    tick(5000);
    expect(c.panelsReady()).toBeFalse();
    events.next(new NavigationCancel(1, '/truck-owner/trips', 'cancelled'));
    tick(1200);
    expect(c.panelsReady()).toBeTrue();
    events.next(new NavigationStart(2, '/truck-owner/trips'));
    expect(c.panelsReady()).toBeTrue();
  }));

  it('allows immediate access and cancels outstanding work on collapse', fakeAsync(() => {
    const c = linked();
    c.showPanels();
    expect(c.panelsReady()).toBeTrue();
    c.toggle('12345678-1234-1234-1234-123456789012');
    tick(2000);
    expect(c.panelsReady()).toBeFalse();
    c.toggle(first.uuid);
    expect(c.panelsReady()).toBeTrue();
  }));

  it('opens targeted evidence without waiting', () => {
    expect(linked({ receipt: 'target' }).panelsReady()).toBeTrue();
  });

  it('recovers a timed out linked booking and reloads it after page recreation', fakeAsync(() => {
    const uuid = '12345678-1234-1234-1234-123456789012';
    TestBed.overrideProvider(ActivatedRoute, { useValue: { queryParamMap: of(convertToParamMap({ booking: uuid })) } });
    let attempts = 0;
    api.getMarketplaceBooking.and.callFake(() => new Observable(observer => {
      if (++attempts > 1) { observer.next({ ...first, uuid }); observer.complete(); }
    }));
    const c = create();
    tick(15501);
    expect(c.backendBookings()[0].uuid).toBe(uuid);
    fixture?.destroy();
    const refreshed = create();
    expect(refreshed.backendBookings()[0].uuid).toBe(uuid);
    expect(attempts).toBe(3);
    expect(api.bookingPage).not.toHaveBeenCalled();
    fixture?.destroy();
  }));

  it('loads an exact linked booking even when it is outside the first list page', () => {
    const uuid = '12345678-1234-1234-1234-123456789012';
    TestBed.overrideProvider(ActivatedRoute, { useValue: { queryParamMap: of(convertToParamMap({ booking: uuid })) } });
    api.getMarketplaceBooking.and.returnValue(of({ ...first, uuid }));
    const c = create(); expect(api.bookingPage).not.toHaveBeenCalled(); expect(api.getMarketplaceBooking).toHaveBeenCalledOnceWith(uuid); expect(c.backendBookings().some((r) => r.uuid === uuid)).toBeTrue(); expect(c.loadError()).toBe('');
  });
  it('requests only the selected page and search from the URL', () => {
    TestBed.overrideProvider(ActivatedRoute, { useValue: { queryParamMap: of(convertToParamMap({ page: '6', search: ' Jaipur ' })) } });
    create();
    expect(api.bookingPage).toHaveBeenCalledOnceWith(6, 'Jaipur');
  });
  it('reports denied/missing deep links instead of silently displaying unrelated bookings', () => {
    const uuid = '12345678-1234-1234-1234-123456789012'; TestBed.overrideProvider(ActivatedRoute, { useValue: { queryParamMap: of(convertToParamMap({ booking: uuid })) } });
    api.getMarketplaceBooking.and.returnValue(throwError(() => new HttpErrorResponse({ status: 403 }))); const c = create(); expect(c.loadError()).toContain('linked booking is unavailable'); expect(c.loading()).toBeFalse();
  });

  function selectVehicle(state: Harness): void {
    state.backendVehicles.set([{
      uuid: 'vehicle-first', registration_number: 'RJ14TEST1234', vehicle_type: '32ft Trailer',
      make: 'Tata', model: 'Test', capacity_tons: 20, status: 'available',
    }]);
    state.assigningVehicleFor.set(first.uuid);
    state.vehicleRegInput.set('RJ14TEST1234');
  }

  it('updates only the saved booking without a second list request or global spinner', () => {
    const pending = new Subject<ApiMarketplaceBooking>();
    api.updateMarketplaceWorkflow.and.returnValue(pending);
    const state = create();
    selectVehicle(state);
    state.confirmAssignVehicle();
    expect(state.loading()).toBeFalse();
    expect(state.assigningVehicleFor()).toBe(first.uuid);
    const saved: ApiMarketplaceBooking = { ...first, workflow: { vehicle_assignment: { mode: 'Own Fleet', vehicle_reg_number: 'RJ14TEST1234' } } };
    pending.next(saved);
    pending.complete();
    expect(state.backendBookings()).toEqual([saved, other]);
    expect(state.assigningVehicleFor()).toBeNull();
    expect(api.bookingPage).toHaveBeenCalledTimes(1);
    expect(api.listMarketplaceVehicles).not.toHaveBeenCalled();
  });

  it('keeps existing state and shows a conflict instead of optimistically assigning a vehicle', () => {
    api.updateMarketplaceWorkflow.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 422, error: { message: 'This vehicle is already assigned to an active booking.' },
    })));
    const state = create();
    selectVehicle(state);
    state.confirmAssignVehicle();
    expect(state.backendBookings()).toEqual([first, other]);
    expect(state.assigningVehicleFor()).toBe(first.uuid);
    expect(state.workflowActionErrorFor(first.uuid, 'assign-vehicle')).toContain('already assigned');
    expect(api.bookingPage).toHaveBeenCalledTimes(1);
  });

  it('renders trip transition responses without refetching every booking', () => {
    const state = create();
    const started: ApiMarketplaceBooking = { ...first, status: 'in_transit', workflow: { trip_started_at: '2026-10-27T10:00:00Z' } };
    api.updateMarketplaceWorkflow.and.returnValue(of(started));
    state.startTrip(first.uuid);
    expect(state.backendBookings()[0]).toEqual(started);
    const delivered: ApiMarketplaceBooking = { ...started, status: 'completed', workflow: { ...started.workflow, trip_completed_at: '2026-10-27T11:00:00Z' } };
    api.updateMarketplaceWorkflow.and.returnValue(of(delivered));
    state.completeTrip(first.uuid);
    expect(state.backendBookings()).toEqual([delivered, other]);
    expect(api.bookingPage).toHaveBeenCalledTimes(1);
    expect(state.loading()).toBeFalse();
  });

  it('ends a stalled request after 30 seconds and recovers on retry', fakeAsync(() => {
    api.bookingPage.and.returnValue(NEVER);
    const state = create();
    expect(state.loading()).toBeTrue();
    tick(30_001);
    expect(state.loading()).toBeFalse();
    expect(state.loadError()).toContain('took too long');
    api.bookingPage.and.returnValue(of({ rows: [first, other], lastPage: 1, total: 2 }));
    state.retryBookings();
    expect(state.loadError()).toBe('');
    expect(state.backendBookings()).toEqual([first, other]);
  }));

  it('cancels a pending list subscription when leaving the screen', () => {
    let cancelled = false;
    api.bookingPage.and.returnValue(new Observable(() => () => { cancelled = true; }));
    create();
    expect(cancelled).toBeFalse();
    fixture!.destroy();
    expect(cancelled).toBeTrue();
  });
});
