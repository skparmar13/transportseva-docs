import { HttpErrorResponse } from '@angular/common/http';
import { ApiFleetComplianceService } from '../../../core/api/api-fleet-compliance.service';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { ApiMarketplaceService, ApiMarketplaceVehicle } from '../../../core/api/api-marketplace.service';
import { RegisteredVehicleDetailsComponent } from './registered-vehicle-details.component';
import { LanguageService } from '../../../core/i18n';

describe('RegisteredVehicleDetailsComponent', () => {
  const uuid = '12345678-1234-1234-1234-123456789012';
  const second = '22345678-1234-1234-1234-123456789012';
  const vehicle: ApiMarketplaceVehicle = { uuid, registration_number: 'QA14AA1234', vehicle_type: '32ft Trailer',
    make: 'Tata', model: 'Registered', year_of_make: 2023, capacity_tons: '18.50', status: 'available', availability_status: 'reserved' };
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let api: jasmine.SpyObj<ApiMarketplaceService>;

  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({ id: uuid }));
    api = jasmine.createSpyObj('ApiMarketplaceService', ['getMarketplaceVehicle','setVehicleAvailability']);
    api.getMarketplaceVehicle.and.returnValue(of(vehicle));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiFleetComplianceService, useValue: { get: () => of({ current: null, subject: {}, keys: ['rc','insurance','fitness','permit','puc'], history: [] }) } },
      { provide: ActivatedRoute, useValue: { paramMap: params } }, { provide: ApiMarketplaceService, useValue: api }] });
    TestBed.inject(LanguageService).setLang('en');
  });

  it('renders persisted values and allocation without prototype-only actions', () => {
    const fixture = TestBed.createComponent(RegisteredVehicleDetailsComponent); fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('QA14AA1234'); expect(text).toContain('Registered');
    expect(text).toContain('18.50'); expect(text).toContain('Reserved');
    expect(fixture.nativeElement.querySelector('input[type=file]')).toBeNull();
    expect(text).not.toContain('Assign Device'); expect(text).not.toContain('Log Maintenance');
  });

  it('requires confirmation, sends the expected status and refreshes the saved vehicle', () => {
    const free = {...vehicle, availability_status:'available' as const};
    const saved = {...vehicle, status:'maintenance' as const, availability_status:'maintenance' as const};
    api.getMarketplaceVehicle.and.returnValues(of(free), of(saved));
    api.setVehicleAvailability.and.returnValue(of(saved));
    const f = TestBed.createComponent(RegisteredVehicleDetailsComponent);
    f.detectChanges();
    const c = f.componentInstance;
    c.pending.set('maintenance');
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('withdraws current listings');
    expect(api.setVehicleAvailability).not.toHaveBeenCalled();
    c.save();
    f.detectChanges();
    expect(api.setVehicleAvailability).toHaveBeenCalledOnceWith(uuid,'available','maintenance');
    expect(c.pending()).toBeNull();
    expect(f.nativeElement.textContent).toContain('Availability updated');
  });

  it('prevents a reserved vehicle change even when a selection is supplied', () => {
    const c = TestBed.createComponent(RegisteredVehicleDetailsComponent).componentInstance;
    c.pending.set('inactive');
    c.save();
    expect(api.setVehicleAvailability).not.toHaveBeenCalled();
  });

  it('discards unconfirmed selections when navigating to another vehicle', () => {
    const c = TestBed.createComponent(RegisteredVehicleDetailsComponent).componentInstance;
    c.pending.set('maintenance');
    params.next(convertToParamMap({id:second}));
    expect(c.pending()).toBeNull();
  });

  it('shows loading, clears old data and cancels stale requests on route changes', () => {
    const firstRequest = new Subject<ApiMarketplaceVehicle>();
    const nextRequest = new Subject<ApiMarketplaceVehicle>();
    api.getMarketplaceVehicle.and.returnValues(firstRequest, nextRequest);
    const fixture = TestBed.createComponent(RegisteredVehicleDetailsComponent); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading registered vehicle');
    params.next(convertToParamMap({ id: second }));
    firstRequest.next(vehicle); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('QA14AA1234');
    nextRequest.next({ ...vehicle, uuid: second, registration_number: 'QA14BB5678' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('QA14BB5678');
    expect(fixture.nativeElement.textContent).not.toContain('QA14AA1234');
  });

  it('shows a retryable error, then recovers without reloading the browser', () => {
    api.getMarketplaceVehicle.and.returnValues(throwError(() => new HttpErrorResponse({ status: 503 })), of(vehicle));
    const fixture = TestBed.createComponent(RegisteredVehicleDetailsComponent); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Vehicle details could not be loaded');
    const button = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    button.find((item) => item.textContent?.includes('Try again'))!.click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('QA14AA1234');
  });

  it('distinguishes denied and missing vehicles without substituting sample data', () => {
    api.getMarketplaceVehicle.and.returnValues(throwError(() => new HttpErrorResponse({ status: 403 })),
      throwError(() => new HttpErrorResponse({ status: 404 })));
    const fixture = TestBed.createComponent(RegisteredVehicleDetailsComponent); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Vehicle access unavailable');
    params.next(convertToParamMap({ id: second })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Vehicle not found');
    expect(fixture.nativeElement.textContent).not.toContain('QA14AA1234');
  });

  it('rejects prototype IDs before calling the backend', () => {
    params.next(convertToParamMap({ id: 'v1' }));
    const fixture = TestBed.createComponent(RegisteredVehicleDetailsComponent); fixture.detectChanges();
    expect(api.getMarketplaceVehicle).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Vehicle not found');
  });
});
