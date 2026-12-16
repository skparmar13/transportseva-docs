import { Injectable } from '@angular/core';
import { ApiShipperTripService } from './api-shipper-trip.service';

@Injectable({ providedIn: 'root' })
export class ApiAdminTripService extends ApiShipperTripService {
  protected override readonly resourcePath = 'admin/trips';
  override downloadPod(uuid: string) { return this.client.getBlob(this.resourcePath + '/' + encodeURIComponent(uuid) + '/pod'); }
}
