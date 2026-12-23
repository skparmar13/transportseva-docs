import { Injectable, inject } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { AppNotification } from '../models/communication.model';
import { SessionService } from './session.service';

/** Resolve only internal, role-appropriate destinations; notification data is untrusted. */
@Injectable({ providedIn: 'root' })
export class NotificationNavigationService {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);

  destination(notification: AppNotification): UrlTree | null {
    const role = this.session.role();
    const base = this.session.portal().basePath;
    const data = notification.data ?? {};
    if (role === 'admin' && data['staff_access_changed'] === true) return this.router.createUrlTree([base, 'access']);
    const uuid = (value: unknown): string | null =>
      typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : null;
    const feeStatement=uuid(data['fee_statement_uuid']);
    if(feeStatement&&['admin','shipper','transporter','truck-owner'].includes(role)){const reversal=uuid(data['fee_reversal_uuid']);if(data['fee_reversal_uuid']&&!reversal)return null;return this.router.createUrlTree([base,role==='admin'?'fee-billing':'payments'],{queryParams:{statement:feeStatement,...(reversal?{reversal}:{})}});}
    const extraReceipt=uuid(data['extra_charge_receipt_uuid']);
    if(extraReceipt&&uuid(data['booking_uuid'])&&['admin','shipper','transporter','truck-owner'].includes(role))return this.router.createUrlTree([base,'extra-receipt-reviews'],{queryParams:{booking:uuid(data['booking_uuid']),receipt:extraReceipt}});
    const driverTrip=uuid(data['driver_trip_uuid']);if(driverTrip&&role==='driver')return this.router.createUrlTree([base,'trips',driverTrip]);
    const driverLink=uuid(data['driver_link_uuid']);if(driverLink&&role==='driver')return this.router.createUrlTree([base,'carrier-links'],{queryParams:{link:driverLink}});
    const linkedDriver=uuid(data['driver_link_driver_uuid']);if(linkedDriver&&['truck-owner','transporter'].includes(role))return this.router.createUrlTree(role==='transporter'?[base,'fleet','drivers',linkedDriver]:[base,'drivers',linkedDriver]);
    const cargoClaim=uuid(data['cargo_claim_uuid']);
    if(cargoClaim&&uuid(data['booking_uuid'])&&['admin','shipper','transporter','truck-owner'].includes(role)){const reversal=uuid(data['cargo_reversal_uuid']);if(data['cargo_reversal_uuid']&&!reversal)return null;return this.router.createUrlTree([base,role==='transporter'?'requests':'bookings'],{queryParams:{booking:uuid(data['booking_uuid']),cargo_claim:cargoClaim,...(reversal?{cargo_reversal:reversal}:{})}});}
    const compensation=uuid(data['compensation_claim_uuid']);
    if(compensation&&uuid(data['booking_uuid'])&&['admin','shipper','transporter','truck-owner'].includes(role)){const report=uuid(data['compensation_report_uuid']);if(data['compensation_report_uuid']&&!report)return null;return this.router.createUrlTree([base,'compensation'],{queryParams:{booking:uuid(data['booking_uuid']),claim:compensation,...(report?{report}:{})}});}
    const load = uuid(data['load_uuid']);
    const booking = uuid(data['booking_uuid']);
    const application = uuid(data['application_uuid']);
    const message = uuid(data['message_uuid']);
    const offer = uuid(data['offer_uuid']);
    const review = uuid(data['review_uuid']);
    const kyc = uuid(data['kyc_profile_uuid']);
    const fleetEvidence = uuid(data['fleet_compliance_uuid']);
    const asset = uuid(data['asset_uuid']);
    const inquiry = uuid(data['contact_inquiry_uuid']);
    const ticket = uuid(data['support_ticket_uuid']);
    if (ticket && role !== 'company') return this.router.createUrlTree([base, 'support'], { queryParams: { ticket } });
    if (inquiry && role === 'admin') return this.router.createUrlTree([base, 'contact-inquiries'], { queryParams: { inquiry } });
    const marketplaceRole = role === 'shipper' || role === 'transporter' || role === 'truck-owner';
    if (fleetEvidence && role === 'admin') return this.router.createUrlTree([base, 'kyc'], { queryParams: { fleet: fleetEvidence } });
    if (fleetEvidence && asset && (role === 'truck-owner' || role === 'transporter') && (data['asset_type'] === 'vehicle' || data['asset_type'] === 'driver')) {
      const driver = data['asset_type'] === 'driver';
      const segments = role === 'transporter' ? (driver ? ['fleet', 'drivers'] : ['fleet']) : [driver ? 'drivers' : 'vehicles'];
      return this.router.createUrlTree([base, ...segments, asset]);
    }
    if (load && marketplaceRole) return this.router.createUrlTree([base, 'load-board', load], {
      queryParams: message && application ? { chat: application } : offer && application ? { offers: application } : {},
    });
    if (booking && (marketplaceRole || role === 'admin')) {
      return this.router.createUrlTree([base, role === 'transporter' ? 'requests' : 'bookings'], { queryParams: { booking,...(uuid(data['receipt_review_uuid'])?{receipt:uuid(data['receipt_review_uuid'])}:{}) } });
    }
    if (review && (role === 'shipper' || role === 'truck-owner' || role === 'admin')) return this.router.createUrlTree([base, 'reviews']);
    if (kyc && (marketplaceRole || role === 'admin')) return this.router.createUrlTree([base, 'kyc']);
    // Action links are accepted only within the current portal, never as external redirects.
    const action = notification.actionUrl;
    if (action && action.startsWith(base + '/') && !action.includes('\\') && !action.startsWith('//')) {
      try { return this.router.parseUrl(action); } catch { return null; }
    }
    return null;
  }
}
