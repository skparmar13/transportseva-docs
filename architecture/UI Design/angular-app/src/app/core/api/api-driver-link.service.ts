import {Injectable,inject} from '@angular/core';
import {map,timeout} from 'rxjs';
import {ApiClientService} from './api-client.service';
export interface DriverLink {uuid:string;status:'pending'|'accepted'|'revoked'|'declined'|'expired';carrier_name:string;driver_name:string;created_at:string;expires_at:string;accepted_at:string|null;effective_access:boolean;can_revoke:boolean;}
export interface DriverLinks {rows:DriverLink[];page:number;last_page:number;}
@Injectable({providedIn:'root'})
export class ApiDriverLinkService {
 private readonly api=inject(ApiClientService);
 list(driver?:string,page=1,link?:string){return this.api.get<DriverLinks>(driver?'account/drivers/'+encodeURIComponent(driver)+'/account-links':'account/driver/carrier-links',{page,...(!driver&&link?{link}:{})}).pipe(timeout(25000),map(r=>r.data));}
 invite(driver:string,data:unknown){return this.api.post<{link:DriverLink;invitation_code:string|null}>('account/drivers/'+encodeURIComponent(driver)+'/account-links',data).pipe(timeout(45000),map(r=>r.data));}
 accept(data:unknown){return this.api.post<DriverLink>('account/driver/carrier-links/accept',data).pipe(timeout(45000),map(r=>r.data));}
 revoke(link:string,data:unknown){return this.api.post<DriverLink>('driver-account-links/'+encodeURIComponent(link)+'/revoke',data).pipe(timeout(45000),map(r=>r.data));}
}
