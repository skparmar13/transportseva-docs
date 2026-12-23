import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NotificationNavigationService } from './notification-navigation.service';
import { SessionService } from './session.service';

import { notificationText } from '../utils/notification-item';
describe('NotificationNavigationService', () => {
  it('localizes reminders and resolves the correct vehicle and driver routes without trusting action URLs', () => {
    const session = TestBed.inject(SessionService), router = TestBed.inject(Router), service = TestBed.inject(NotificationNavigationService);
    const id = '12345678-1234-4234-8234-123456789012';
    const notice = {id,category:'Document' as const,title:'Renewal',message:'Review',timestamp:'',read:false,
      actionUrl:'https://example.invalid',data:{event_type:'fleet_renewal',asset_uuid:id,fleet_compliance_uuid:id,
        asset_type:'vehicle',asset_label:'QA123',documents:['insurance'],valid_until:'2027-01-02',stage:'week'}};
    expect(notificationText(notice,'hi','message')).toContain('बीमा · 02/01/2027');
    expect(notificationText(notice,'en','message')).toBe('Review');
    for (const role of ['truck-owner','transporter'] as const) {
      session.setRole(role);
      expect(router.serializeUrl(service.destination(notice)!)).toBe('/'+role+(role==='transporter'?'/fleet/':'/vehicles/')+id);
      expect(router.serializeUrl(service.destination({...notice,data:{...notice.data,asset_type:'driver'}})!))
        .toBe('/'+role+(role==='transporter'?'/fleet/drivers/':'/drivers/')+id);
    }
    session.setRole('shipper');
    expect(service.destination(notice)).toBeNull();
  });
  it('opens only exact role-appropriate driver links and assignments',()=>{
    const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService),id='12345678-1234-1234-1234-123456789012';
    const notice={id:'driver',category:'Booking' as const,title:'Driver assigned',message:'',timestamp:'',read:false,data:{driver_trip_uuid:id}};
    session.setRole('driver');expect(router.serializeUrl(service.destination(notice)!)).toBe('/driver/trips/'+id);
    expect(router.serializeUrl(service.destination({...notice,data:{driver_link_uuid:id}})!)).toBe('/driver/carrier-links?link='+id);
    expect(service.destination({...notice,data:{driver_trip_uuid:'invalid'}})).toBeNull();
    session.setRole('shipper');expect(service.destination(notice)).toBeNull();
    session.setRole('truck-owner');expect(router.serializeUrl(service.destination({...notice,data:{driver_link_driver_uuid:id}})!)).toBe('/truck-owner/drivers/'+id);
  });
  it('opens the exact fee reversal request within the billed party or admin statement',()=>{
    const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService),statement='12345678-1234-1234-1234-123456789012',reversal='22345678-1234-1234-1234-123456789012';
    for(const role of ['shipper','truck-owner','transporter','admin']as const){session.setRole(role);expect(router.serializeUrl(service.destination({id:'fee-reversal',category:'Payment',title:'Fee reversal',message:'',timestamp:'',read:false,data:{fee_statement_uuid:statement,fee_reversal_uuid:reversal}})!)).toBe('/'+role+'/'+(role==='admin'?'fee-billing':'payments')+'?statement='+statement+'&reversal='+reversal);}
    expect(service.destination({id:'invalid',category:'Payment',title:'Fee reversal',message:'',timestamp:'',read:false,data:{fee_statement_uuid:statement,fee_reversal_uuid:'https://external.test'}})).toBeNull();
  });
  it('opens an extra-charge receipt bell at the exact private review for every marketplace portal',()=>{
    const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService),booking='12345678-1234-1234-1234-123456789012',receipt='22345678-1234-1234-1234-123456789012';
    for(const role of ['shipper','truck-owner','transporter','admin']as const){session.setRole(role);expect(router.serializeUrl(service.destination({id:'extra',category:'Payment',title:'Receipt review',message:'',timestamp:'',read:false,data:{booking_uuid:booking,extra_charge_receipt_uuid:receipt}})!)).toBe('/'+role+'/extra-receipt-reviews?booking='+booking+'&receipt='+receipt);}
    session.setRole('driver');expect(service.destination({id:'extra',category:'Payment',title:'Review',message:'',timestamp:'',read:false,data:{booking_uuid:booking,extra_charge_receipt_uuid:receipt}})).toBeNull();
  });
  it('opens compensation bells at the exact booking and approved claim for each supported portal',()=>{
    const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService),booking='12345678-1234-1234-1234-123456789012',claim='22345678-1234-1234-1234-123456789012';
    for(const role of ['shipper','truck-owner','transporter','admin']as const){session.setRole(role);expect(router.serializeUrl(service.destination({id:'comp',category:'Payment',title:'Compensation receipt',message:'',timestamp:'',read:false,data:{booking_uuid:booking,compensation_claim_uuid:claim}})!)).toBe('/'+role+'/compensation?booking='+booking+'&claim='+claim);}
  });
  it('opens a platform-fee notification at the exact statement for its current portal',()=>{
    const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService),uuid='12345678-1234-1234-1234-123456789012';
    for(const role of ['shipper','truck-owner','transporter','admin']as const){session.setRole(role);expect(router.serializeUrl(service.destination({id:'fee',category:'Payment',title:'Fee reviewed',message:'',timestamp:'',read:false,data:{fee_statement_uuid:uuid}})!)).toBe('/'+role+'/'+(role==='admin'?'fee-billing':'payments')+'?statement='+uuid);}
    session.setRole('driver');expect(service.destination({id:'fee',category:'Payment',title:'Fee',message:'',timestamp:'',read:false,data:{fee_statement_uuid:uuid}})).toBeNull();
  });
  it('opens the exact disputed receipt for each marketplace party and admin',()=>{
    const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService);
    const booking='12345678-1234-1234-1234-123456789012',receipt='22345678-1234-1234-1234-123456789012';
    for(const role of ['shipper','truck-owner','transporter','admin']as const){session.setRole(role);expect(router.serializeUrl(service.destination({id:'review',category:'Payment',title:'Receipt review',message:'',timestamp:'',read:false,data:{booking_uuid:booking,receipt_review_uuid:receipt}})!)).toBe('/'+role+'/'+(role==='transporter'?'requests':'bookings')+'?booking='+booking+'&receipt='+receipt);}
  });
  it('opens the exact support ticket in each supported account portal', () => {
    const uuid = '12345678-1234-1234-1234-123456789012'; const session = TestBed.inject(SessionService); const router = TestBed.inject(Router);
    for (const role of ['shipper', 'transporter', 'truck-owner', 'driver', 'admin'] as const) {
      session.setRole(role);
      expect(router.serializeUrl(TestBed.inject(NotificationNavigationService).destination({ id: 'ticket', category: 'System', title: 'Ticket updated', message: '', timestamp: '', read: false, data: { support_ticket_uuid: uuid }, actionUrl: 'https://untrusted.example' })!)).toBe('/' + role + '/support?ticket=' + uuid);
    }
  });
  it('opens the exact contact enquiry for authorized staff navigation', () => {
    const session = TestBed.inject(SessionService); session.setRole('admin'); const router = TestBed.inject(Router);
    const uuid = '12345678-1234-1234-1234-123456789012';
    expect(router.serializeUrl(TestBed.inject(NotificationNavigationService).destination({ id: 'contact', category: 'System', title: 'New contact enquiry', message: '', timestamp: '', read: false, data: { contact_inquiry_uuid: uuid } })!)).toBe('/admin/contact-inquiries?inquiry=' + uuid);
  });
  const kycUuid = '1b5ae2a3-67fa-4df0-b13c-7a20162ccf42';

  it('opens the exact private fleet evidence or registered asset for the current portal', () => {
    const session = TestBed.inject(SessionService), router = TestBed.inject(Router), service = TestBed.inject(NotificationNavigationService);
    const notice = { id: 'fleet', category: 'System' as const, title: 'Fleet documents updated', message: '', timestamp: '', read: false,
      data: { fleet_compliance_uuid: kycUuid, asset_uuid: kycUuid, asset_type: 'driver' } };
    session.setRole('admin'); expect(router.serializeUrl(service.destination(notice)!)).toBe('/admin/kyc?fleet=' + kycUuid);
    session.setRole('truck-owner'); expect(router.serializeUrl(service.destination(notice)!)).toBe('/truck-owner/drivers/' + kycUuid);
    session.setRole('transporter'); expect(router.serializeUrl(service.destination(notice)!)).toBe('/transporter/fleet/drivers/' + kycUuid);
    session.setRole('shipper'); expect(service.destination(notice)).toBeNull();
  });

  it('opens the current account business profile for a saved-profile notification', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const service = TestBed.inject(NotificationNavigationService);
    const session = TestBed.inject(SessionService); const router = TestBed.inject(Router);
    session.setRole('truck-owner');
    expect(router.serializeUrl(service.destination({ id: 'profile', category: 'System', title: 'Business profile updated', message: '', timestamp: '', read: false,
      data: { event_type: 'business_profile_updated', profile_version: 2 }, actionUrl: '/truck-owner/profile' })!)).toBe('/truck-owner/profile');
  });

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('opens the current user’s KYC screen for a KYC decision notification', () => {
    const service = TestBed.inject(NotificationNavigationService);
    const session = TestBed.inject(SessionService);
    const router = TestBed.inject(Router);
    session.setRole('shipper');
    expect(router.serializeUrl(service.destination({ id: 'n-1', category: 'System', title: 'KYC approved', message: '', timestamp: '', read: false, data: { kyc_profile_uuid: kycUuid } })!)).toBe('/shipper/kyc');
  });

  it('opens the admin KYC queue for a moderation notification', () => {
    const service = TestBed.inject(NotificationNavigationService);
    const session = TestBed.inject(SessionService);
    const router = TestBed.inject(Router);
    session.setRole('admin');
    expect(router.serializeUrl(service.destination({ id: 'n-2', category: 'System', title: 'KYC awaiting review', message: '', timestamp: '', read: false, data: { kyc_profile_uuid: kycUuid } })!)).toBe('/admin/kyc');
  });

  it('opens the disputed booking for an admin cancellation notification', () => {
    const service = TestBed.inject(NotificationNavigationService);
    const session = TestBed.inject(SessionService);
    const router = TestBed.inject(Router);
    session.setRole('admin');
    expect(router.serializeUrl(service.destination({ id: 'n-3', category: 'Booking', title: 'Cancellation decision required', message: '', timestamp: '', read: false, data: { booking_uuid: kycUuid } })!)).toBe('/admin/bookings?booking=' + kycUuid);
  });
  it('opens verified staff access for a staff role-change notification', () => {
    const service = TestBed.inject(NotificationNavigationService);
    const session = TestBed.inject(SessionService);
    const router = TestBed.inject(Router);
    session.setRole('admin');
    expect(router.serializeUrl(service.destination({ id: 'staff', category: 'System', title: 'Staff access updated', message: '', timestamp: '', read: false, data: { staff_access_changed: true } })!)).toBe('/admin/access');
  });

 it('opens correction notifications at the exact compensation report for all eligible roles',()=>{const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService),booking='12345678-1234-1234-1234-123456789012',claim='22345678-1234-1234-1234-123456789012',report='32345678-1234-1234-1234-123456789012';for(const role of ['shipper','truck-owner','transporter','admin']as const){session.setRole(role);const n={id:'correction',category:'Payment' as const,title:'Finding corrected',message:'',timestamp:'',read:false,data:{booking_uuid:booking,compensation_claim_uuid:claim,compensation_report_uuid:report}};expect(router.serializeUrl(service.destination(n)!)).toBe('/'+role+'/compensation?booking='+booking+'&claim='+claim+'&report='+report);expect(service.destination({...n,data:{...n.data,compensation_report_uuid:'https://external.test'}})).toBeNull();}});


 it('routes a cargo reversal bell to its exact private claim and request in each eligible portal',()=>{const session=TestBed.inject(SessionService),router=TestBed.inject(Router),service=TestBed.inject(NotificationNavigationService),booking='12345678-1234-1234-1234-123456789012',claim='22345678-1234-1234-1234-123456789012',proposal='32345678-1234-1234-1234-123456789012';for(const role of ['admin','shipper','truck-owner','transporter']as const){session.setRole(role);const n={id:'reverse',category:'Booking' as const,title:'Cargo award reversal',message:'',timestamp:'',read:false,data:{booking_uuid:booking,cargo_claim_uuid:claim,cargo_reversal_uuid:proposal}};expect(router.serializeUrl(service.destination(n)!)).toBe('/'+role+'/'+(role==='transporter'?'requests':'bookings')+'?booking='+booking+'&cargo_claim='+claim+'&cargo_reversal='+proposal);expect(service.destination({...n,data:{...n.data,cargo_reversal_uuid:'https://external.test'}})).toBeNull();}});

});
