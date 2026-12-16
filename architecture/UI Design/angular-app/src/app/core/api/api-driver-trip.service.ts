import {Injectable} from '@angular/core';
import {throwError} from 'rxjs';
import {ApiShipperTripService} from './api-shipper-trip.service';
@Injectable({providedIn:'root'})
export class ApiDriverTripService extends ApiShipperTripService {
 protected override readonly resourcePath='account/driver/trips';
 override downloadPod(uuid:string){return throwError(()=>new Error('Driver access includes POD status only.'));}
}
