import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '../../../core/api/api-client.service';
import { ApiMarketplaceService } from '../../../core/api/api-marketplace.service';
import { SessionService } from '../../../core/services/session.service';
import { LanguageService } from '../../../core/i18n';
import { AvailableVehiclesComponent } from './available-vehicles.component';

describe('Available vehicles marketplace', () => {
  const offer = { uuid: 'listing', pickup_city: 'Delhi', drop_city: 'Jaipur', vehicle_type: '32ft Trailer',
    capacity_tons: '18.50', available_on: '2026-12-30' };
  const load = { uuid: 'job', load_reference: 'LD-1', material: 'Steel', weight_tons: '12' };
  const response = (rows: unknown[]) => of({ success: true, data: { rows, page: 1, last_page: 1, total: rows.length } });
  let api: jasmine.SpyObj<ApiClientService>;
  function create(role: string) {
    api = jasmine.createSpyObj('api', ['get', 'post', 'delete']);
    api.get.and.returnValue(response([offer]));
    api.post.and.returnValue(of({ success: true, data: null }));
    api.delete.and.returnValue(of({ success: true, data: null }));
    TestBed.configureTestingModule({ imports: [AvailableVehiclesComponent], providers: [
      provideRouter([]), { provide: ApiClientService, useValue: api },
      { provide: ApiMarketplaceService, useValue: { listMarketplaceVehicles: () => of([
        { uuid: 'available', vehicle_type: '32ft Trailer', status: 'available', capacity_tons: '18.50' },
        { uuid: 'busy', vehicle_type: '32ft Trailer', status: 'available', capacity_tons: '18.50', is_busy: true },
      ]) } },
      { provide: LanguageService, useValue: { lang: () => 'en' } },
      { provide: SessionService, useValue: { role: () => role, portal: () => ({ basePath: '/' + role }) } },
    ] });
    const fixture = TestBed.createComponent(AvailableVehiclesComponent);
    fixture.detectChanges();
    return fixture;
  }
  it('shows approval only for an explicit server boolean on the correct side', () => {
    const f = create('transporter');
    const badge = () => f.nativeElement.querySelector('[data-business-kyc]');
    expect(badge()).toBeNull();
    for (const flag of [false, 'false', true]) {
      api.get.and.returnValue(response([{ ...offer, provider_kyc_approved: flag }]));
      f.componentInstance.refresh();
      f.detectChanges();
      expect(!!badge()).toBe(flag === true);
    }
    api.get.and.returnValue(response([{ ...offer, provider_kyc_approved: true, poster_kyc_approved: false, load_uuid: 'job' }]));
    f.componentInstance.refresh(1, 'invitations');
    f.detectChanges();
    expect(badge()).toBeNull();
  });

  it('filters the board and invites only a selected matching load', () => {
    const f = create('shipper');
    const c = f.componentInstance;
    expect(f.nativeElement.textContent).not.toContain('My listings');
    c.filters = { pickup_city: 'Delhi', min_tons: '12' };
    c.search();
    expect(api.get).toHaveBeenCalledWith('vehicle-listings', { view: 'board', page: 1, pickup_city: 'Delhi', min_tons: '12' });
    c.invite(offer, load);
    expect(api.post).not.toHaveBeenCalled();
    api.get.and.returnValue(response([load]));
    c.choose(offer);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('LD-1');
    c.invite(offer, load);
    expect(api.post).toHaveBeenCalledOnceWith('vehicle-listings/listing/invitations', { load_uuid: 'job' });
  });
  it('allows a provider to choose available fleet and requires withdrawal confirmation', () => {
    const f = create('truck-owner');
    const c = f.componentInstance;
    expect(c.view()).toBe('mine');
    expect(f.nativeElement.textContent).not.toContain('Find vehicles');
    c.startListing();
    expect(c.vehicles()?.map(v => v.uuid)).toEqual(['available']);
    c.withdraw(offer);
    expect(api.delete).not.toHaveBeenCalled();
    c.withdrawing.set(offer.uuid);
    c.withdraw(offer);
    expect(api.delete).toHaveBeenCalledOnceWith('vehicle-listings/listing');
  });
  it('links transporter invitations to load details and clears stale rows on failure', () => {
    const f = create('transporter');
    const c = f.componentInstance;
    api.get.and.returnValue(response([{ ...offer, invitation_uuid: 'invite', load_uuid: 'job', load_reference: 'LD-1' }]));
    c.refresh(1, 'invitations');
    f.detectChanges();
    expect(f.nativeElement.querySelector('article a').getAttribute('href')).toBe('/transporter/load-board/job');
    api.get.and.returnValue(throwError(() => new Error()));
    c.refresh();
    expect(c.page()).toBeNull();
    expect(c.error()).toBeTruthy();
  });
});
