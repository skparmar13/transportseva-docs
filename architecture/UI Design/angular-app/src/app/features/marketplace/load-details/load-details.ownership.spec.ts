import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiMarketplaceService } from '../../../core/api/api-marketplace.service';
import { CashfreeCheckoutService } from '../../../core/api/cashfree-checkout.service';
import { MarketplaceMockService } from '../../../core/services/marketplace-mock.service';
import { FleetMockService } from '../../../core/services/fleet-mock.service';
import { SessionService } from '../../../core/services/session.service';
import { LoadDetailsComponent } from './load-details.component';

describe('Load details account ownership', () => {
  const config = API_CONFIG as unknown as { useBackend: boolean };
  const original = config.useBackend;
  let fixture: ComponentFixture<LoadDetailsComponent>;
  let api: jasmine.SpyObj<ApiMarketplaceService>;
  beforeEach(() => {
    config.useBackend = true;
    api = jasmine.createSpyObj('ApiMarketplaceService', ['getLoad', 'listApplications', 'listMarketplaceVehicles', 'listOffers', 'withdrawApplication',
      'listMarketplaceBookings', 'createMarketplaceBooking', 'listTokenOrders', 'acceptApplication']);
    api.listApplications.and.returnValue(of([])); api.listMarketplaceVehicles.and.returnValue(of([]));
    TestBed.configureTestingModule({ imports: [LoadDetailsComponent], providers: [provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'load-one' }), queryParamMap: convertToParamMap({}) }, queryParamMap: of(convertToParamMap({})) } },
      { provide: ApiMarketplaceService, useValue: api }, { provide: CashfreeCheckoutService, useValue: {} },
      { provide: MarketplaceMockService, useValue: {} }, { provide: FleetMockService, useValue: {} },
      { provide: SessionService, useValue: { role: () => 'transporter' } },
    ] });
  });
  afterEach(() => { fixture?.destroy(); config.useBackend = original; });
  for (const owner of [true, false]) {
    it('requires both tokens and server confirmation, owner=' + owner, () => {
      api.getLoad.and.returnValue(of({ uuid: 'load-one', pickup_city: 'Delhi', drop_city: 'Jaipur',
        status: 'booked', viewer_is_owner: owner }));
      fixture = TestBed.createComponent(LoadDetailsComponent);
      const details = fixture.componentInstance as any;
      const state = (mine: string | null, other: string | null, status = 'awaiting_tokens', amount = 1200) => {
        details.backendBookings.set([{ uuid: 'booking-one', application_uuid: 'app-one', status,
          owner_token_status: owner ? mine : other, provider_token_status: owner ? other : mine,
          owner_token_amount: amount, provider_token_amount: amount }]);
        return details.tokenPaymentState('app-one');
      };
      expect(state(null, null)).toBe('due');
      expect(state('awaiting_payment', 'paid')).toBe('due');
      expect(state('paid', null)).toBe('waiting');
      expect(state('paid', 'paid')).toBe('processing');
      expect(state('paid', 'paid', 'confirmed')).toBe('confirmed');
      expect(state(null, 'paid', 'confirmed')).toBe('unavailable');
      expect(state('paid', 'paid', 'disputed')).toBe('workflow');
      expect(state('refunded', 'paid', 'cancelled')).toBe('workflow');
      expect(state('refund_pending', 'paid')).toBe('unavailable');
      expect(state('unknown', 'paid')).toBe('unavailable');
      expect(state(null, null, 'awaiting_tokens', 0)).toBe('unavailable');
    });
  }
  for (const owner of [true, false]) {
    it('checks before recovery and reconciles a lost booking response, owner=' + owner, () => {
      api.getLoad.and.returnValue(of({ uuid: 'load-one', pickup_city: 'Delhi', drop_city: 'Jaipur',
        status: 'booked', viewer_is_owner: owner }));
      api.listApplications.and.returnValue(of([{ uuid: 'app-one', load_uuid: 'load-one', applicant_role: 'transporter',
        applicant_name: 'Carrier', vehicle_reg_number: 'QA123', vehicle_type: '32ft Trailer',
        availability: 'Today', quoted_amount: 15000, status: 'accepted' }]));
      api.listOffers.and.returnValue(of([]));
      api.listTokenOrders.and.returnValue(of([]));
      api.listMarketplaceBookings.and.returnValues(throwError(() => new Error('offline')), of([]),
        of([{ uuid: 'booking-one', load_uuid: 'load-one', application_uuid: 'app-one',
          booking_reference: 'TS-QA', gross_freight: 15000, status: 'awaiting_tokens' }]));
      const response = new Subject<unknown>();
      api.createMarketplaceBooking.and.returnValue(response);
      fixture = TestBed.createComponent(LoadDetailsComponent);
      const details = fixture.componentInstance as any;
      expect(api.listMarketplaceBookings).toHaveBeenCalledWith('load-one');
      expect(details.bookingCheck()).toBe('failed');
      details.recoverBooking('app-one');
      expect(api.createMarketplaceBooking).not.toHaveBeenCalled();
      details.retryLoadData();
      details.recoverBooking('app-one');
      details.recoverBooking('app-one');
      response.error(new Error('lost response'));
      expect(details.backendBookingForApplication('app-one').uuid).toBe('booking-one');
      expect(details.bookingError()).toBe('');
      details.recoverBooking('app-one');
      expect(api.createMarketplaceBooking).toHaveBeenCalledOnceWith('load-one', 'app-one');
      expect(api.acceptApplication).not.toHaveBeenCalled();
    });
  }
  for (const status of ['pending', 'negotiating']) {
    it('confirms withdrawal of a ' + status + ' application and closes its actions', () => {
      api.getLoad.and.returnValue(of({ uuid: 'load-one', pickup_city: 'Delhi', drop_city: 'Jaipur',
        status: 'applications_received', viewer_is_owner: false }));
      const app = { uuid: 'app-one', load_uuid: 'load-one', applicant_role: 'transporter' as const,
        applicant_name: 'Carrier', vehicle_reg_number: 'QA123', vehicle_type: '32ft Trailer',
        availability: 'Today', quoted_amount: 15000, status };
      api.listApplications.and.returnValues(of([app]), of([{ ...app, status: 'withdrawn' }]));
      api.listOffers.and.returnValue(of([]));
      api.withdrawApplication.and.returnValue(of({}));
      fixture = TestBed.createComponent(LoadDetailsComponent);
      const details = fixture.componentInstance as any;
      details.askWithdraw(details.myApplication());
      expect(details.confirmAction()?.type).toBe('withdraw');
      expect(api.withdrawApplication).not.toHaveBeenCalled();
      details.confirmActionRun();
      expect(api.withdrawApplication).toHaveBeenCalledOnceWith('load-one', 'app-one');
      expect(details.displayStatus(details.load())).toBe('Withdrawn');
      expect(details.canWithdraw(details.myApplication())).toBeFalse();
      expect(details.confirmAction()).toBeNull();
    });
  }
  it('shows expiry even for a provider with a previous application', () => {
    api.getLoad.and.returnValue(of({ uuid: 'load-one', posted_by_role: 'transporter', pickup_city: 'Delhi',
      drop_city: 'Jaipur', status: 'expired', viewer_application_status: 'pending', viewer_is_owner: false }));
    fixture = TestBed.createComponent(LoadDetailsComponent);
    const details = fixture.componentInstance as any;
    expect(details.displayStatus(details.load())).toBe('Expired');
    expect(details.canApplyToLoad(details.load())).toBeFalse();
  });
  for (const [flag, expected] of [[false, false], [true, true], [undefined, false]] as const) {
    it(`uses the server viewer flag ${flag}, even when poster and viewer share a role`, () => {
      api.getLoad.and.returnValue(of({ uuid: 'load-one', posted_by_role: 'transporter', pickup_city: 'Delhi',
        drop_city: 'Jaipur', status: 'open', ...(flag === undefined ? {} : { viewer_is_owner: flag }) }));
      fixture = TestBed.createComponent(LoadDetailsComponent);
      expect((fixture.componentInstance as any).isOwner()).toBe(expected);
      expect(api.listMarketplaceVehicles.calls.count()).toBe(flag === false ? 1 : 0);
      expect((fixture.componentInstance as any).canSubmitApplication()).toBe(flag === false);
      expect(api.listApplications.calls.count()).toBe(flag === undefined ? 0 : 1);
    });
  }
  it('only offers the matching registrations returned for the current load', () => {
    api.getLoad.and.returnValue(of({ uuid: 'load-one', pickup_city: 'Delhi', drop_city: 'Jaipur',
      status: 'open', viewer_is_owner: false, vehicle_type: '32ft Trailer', weight_tons: 10 }));
    api.listMarketplaceVehicles.and.returnValues(of([]), of([{
      uuid: 'vehicle-one', registration_number: 'QA123', vehicle_type: '32ft Trailer',
      make: 'QA', model: 'Test', capacity_tons: 15, matching_capacity_tons: 10, status: 'available',
    }]));
    fixture = TestBed.createComponent(LoadDetailsComponent);
    const details = fixture.componentInstance as any;
    expect(api.listMarketplaceVehicles).toHaveBeenCalledOnceWith('load-one');
    details.openApply();
    expect(details.showApplyModal()).toBeFalse();
    details.retryLoadData();
    details.openApply();
    expect(details.showApplyModal()).toBeTrue();
    expect(details.vehicleRegNumber()).toBe('QA123');
    expect(details.registeredVehicles()[0].capacity).toBe(10);
  });

  it('keeps another shipper’s open listing read-only', () => {
    TestBed.overrideProvider(SessionService, { useValue: { role: () => 'shipper' } });
    api.getLoad.and.returnValue(of({ uuid: 'load-one', pickup_city: 'Delhi', drop_city: 'Jaipur',
      status: 'open', viewer_is_owner: false }));
    fixture = TestBed.createComponent(LoadDetailsComponent);
    const details = fixture.componentInstance as any;
    details.openApply();
    expect(details.showApplyModal()).toBeFalse();
    expect(api.listMarketplaceVehicles).not.toHaveBeenCalled();
    expect(api.listApplications).not.toHaveBeenCalled();
  });
});
