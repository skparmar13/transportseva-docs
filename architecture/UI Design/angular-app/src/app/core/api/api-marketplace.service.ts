import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { ApiClientService } from './api-client.service';
import { BookingLifecycle } from '../models/booking-lifecycle.model';

/** Backend load contract used by the first marketplace integration slice. */
export interface ApiLoad {
  poster_kyc_approved?: boolean;
  fleet_match?: boolean;
  cancellation_reason?: string;
  cancelled_at?: string | null;
  pickup_address?: string | null;
  drop_address?: string | null;
  notes?: string | null;
  on_behalf_of_customer?: string | null;
  uuid: string;
  id?: number;
  load_id?: string;
  posted_by_name?: string;
  posted_by_role?: string;
  pickup_city: string;
  drop_city: string;
  material?: string;
  weight_tons?: number;
  vehicle_type?: string;
  pickup_date?: string;
  /** Laravel decimal casts may arrive as either a number or a numeric string. */
  budget?: number | string;
  status: string;
  applications_count?: number;
  /** Status of the current user's application, if they have applied to this load. */
  viewer_application_status?: string;
  /** Server-derived ownership of this load for the authenticated account. */
  viewer_is_owner?: boolean;
  created_at?: string;
}

export interface LoadSearchParams {
  fleet_match?: boolean;
  pickup_date?: string;
  max_weight_tons?: string;
  q?: string;
  pickup_city?: string;
  drop_city?: string;
  vehicle_type?: string;
  page?: number;
  per_page?: number;
  mine?: boolean;
}

export interface CreateApplicationPayload {
  applicant_role: 'transporter' | 'truck-owner';
  applicant_name: string;
  vehicle_reg_number: string;
  vehicle_type: string;
  availability: string;
  quoted_amount: number;
}

/** A provider-owned vehicle eligible to be selected in a marketplace application. */
export interface ApiMarketplaceVehicle {
  matching_capacity_tons?: number;
  uuid: string;
  registration_number: string;
  vehicle_type: string;
  make: string;
  model: string;
  year_of_make?: number | null;
  capacity_tons: number | string;
  status: 'available' | 'on_trip' | 'maintenance' | 'inactive';
  is_busy?: boolean;
  availability_status?: 'available' | 'reserved' | 'on_trip' | 'maintenance' | 'inactive';
  assigned_booking_uuid?: string | null;
  created_at?: string;
}

export interface CreateMarketplaceVehiclePayload {
  registration_number: string;
  vehicle_type: string;
  make: string;
  model: string;
  year_of_make?: number;
  capacity_tons: number;
}

export interface ApiMarketplaceDriver {
  uuid: string;
  name: string;
  phone: string;
  license_number: string;
  license_expiry?: string | null;
  experience_years: number;
  address?: string | null;
  status: 'available' | 'inactive';
  is_busy?: boolean;
  assigned_vehicle_reg_number?: string | null;
}

export interface CreateMarketplaceDriverPayload {
  name: string;
  phone: string;
  license_number: string;
  license_expiry?: string;
  experience_years?: number;
  address?: string;
}

export interface ApiApplication {
  applicant_kyc_approved?: boolean;
  uuid: string;
  application_id?: string;
  load_uuid: string;
  applicant_role: 'transporter' | 'truck-owner';
  applicant_name: string;
  vehicle_reg_number: string;
  vehicle_type: string;
  availability: string;
  quoted_amount: number;
  current_offer_amount?: number | string;
  accepted_amount?: number | string | null;
  message?: string;
  status: string;
  created_at?: string;
  load?: ApiLoad;
}

export interface ApiOffer {
  uuid: string;
  application_uuid: string;
  load_uuid: string;
  by_role: 'owner' | 'applicant';
  by_name: string;
  amount: number | string;
  message?: string;
  created_at?: string;
}

export interface ApiChatMessage {
  uuid: string;
  booking_uuid: string;
  load_uuid: string;
  application_uuid: string;
  sender_role: 'owner' | 'applicant';
  sender_role_label?: string;
  sender_name: string;
  message: string;
  created_at?: string;
}

export interface CreateOfferPayload {
  by_role: 'owner' | 'applicant';
  by_name: string;
  amount: number;
}

export interface ApiTokenOrder {
  uuid: string;
  booking_uuid: string;
  party_role: string;
  amount: number;
  currency: string;
  status: string;
  provider_order_id?: string;
}

export interface ApiMarketplaceBooking {
  uuid: string;
  lifecycle?: BookingLifecycle;
  commercial_agreement?: { required: boolean; status: 'legacy_not_recorded' | 'awaiting_acceptance' | 'agreed'; version: number | null; advance_amount: number | null };
  booking_reference: string;
  load_uuid: string;
  application_uuid: string;
  gross_freight: number | string;
  shipper_fee?: number | string;
  provider_fee?: number | string;
  shipper_payable?: number | string;
  provider_payout?: number | string;
  status: string;
  workflow?: {
    delivery_policy_version?: number;
    delivery?: import('./api-delivery.service').DeliverySummary;
    vehicle_assignment?: { mode: 'Own Fleet' | 'Subcontracted'; vehicle_reg_number: string; subcontracted_to?: string; assigned_at?: string };
    driver_assignment?: { driver_name: string; driver_phone?: string; assigned_at?: string };
    loading_completed_at?: string;
    loading_confirmed_at?: string;
    loading_confirmed_by_uuid?: string;
    released_milestones?: Record<string, string>;
    mid_trip_milestones?: Array<{ id: string; amount: number | string; trigger: string; created_at: string; released_at?: string }>;
    trip_started_at?: string;
    trip_completed_at?: string;
    pod?: {
      status: 'pending_approval' | 'approved' | 'approved_with_exceptions' | 'under_exception_review' | 'rejected';
      pod_number: string;
      received_by_name: string;
      remarks?: string | null;
      file_name?: string;
      uploaded_at?: string;
      review_note?: string | null;
      rejection_reason?: string | null;
      reviewed_at?: string | null;
    };
    dispute_decisions?: Record<string, Omit<DisputeDecision, 'resolution'> & { booking_decision: 'continue' | 'cancel'; recorded_at: string }>;
  };
  owner_token_status?: string | null;
  provider_token_status?: string | null;
  owner_token_amount?: number | string;
  provider_token_amount?: number | string;
  settlement?: ApiSettlement;
  dispute?: ApiDispute | null;
  viewer_side?: 'owner' | 'provider';
  shipment?: import('../models/marketplace.model').MarketplaceBooking['shipment'];
  created_at?: string;
}

export interface ApiSettlement {
  uuid: string;
  booking_uuid: string;
  gross_freight: number | string;
  shipper_fee: number | string;
  provider_fee: number | string;
  shipper_payable: number;
  provider_payout: number;
  status: string;
  settled_at?: string;
}

export interface ApiDispute {
  uuid: string;
  booking_uuid: string;
  raised_by_uuid: string;
  reason: string;
  status: 'open' | 'under_review' | 'resolved';
  resolution?: string;
  created_at?: string;
}

export interface DisputeDecision {
  resolution: 'continue' | 'cancel';
  owner_token_decision: 'pending' | 'refund' | 'retain' | 'no_action';
  provider_token_decision: 'pending' | 'refund' | 'retain' | 'no_action';
  commission_decision: 'pending' | 'waive' | 'charge' | 'no_action';
  summary: string;
}

export type MarketplaceKycStatus = 'pending' | 'approved' | 'rejected';

export interface ApiMarketplaceKycProfile {
  uuid: string;
  user_uuid: string;
  user_name?: string | null;
  user_role?: string | null;
  business_name: string;
  business_type: 'individual' | 'proprietorship' | 'partnership' | 'company';
  pan_last_four?: string | null;
  gstin_last_four?: string | null;
  document_name: string;
  status: MarketplaceKycStatus;
  review_note?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ApiMarketplaceService {
  private readonly api = inject(ApiClientService);

  listRecentLoads(perPage = 10): Observable<ApiLoad[]> {
    return this.api.get<ApiLoad[]>('loads/recent', { per_page: Math.min(perPage, 20) }).pipe(map((response) => {
      if (!response.success || !Array.isArray(response.data)) throw new Error('Invalid recent loads response');
      return response.data.map((load) => this.normalizeLoad(load));
    }));
  }

  listLoads(params: LoadSearchParams = {}): Observable<ApiLoad[]> {
    return this.api.get<ApiLoad[]>('loads', { ...params }).pipe(map((response) => response.data.map((load) => this.normalizeLoad(load))));
  }

  listLoadsPage(page = 1) {
    return this.loadPage({ mine: true, page, per_page: 20 });
  }

  listBoardPage(filters: Pick<LoadSearchParams, 'q' | 'pickup_city' | 'drop_city' | 'vehicle_type' | 'pickup_date' | 'max_weight_tons' | 'fleet_match'>, page = 1) {
    return this.loadPage({ ...filters, board: true, page, per_page: 20 });
  }

  private loadPage(params: Record<string, string | number | boolean>) {
    return this.api.get<ApiLoad[]>('loads', params).pipe(map((r) => {
      if (!r.success || !Array.isArray(r.data) || !r.meta?.current_page || !r.meta.last_page
        || !Number.isInteger(r.meta.current_page) || r.meta.current_page < 1
        || !Number.isInteger(r.meta.last_page) || r.meta.last_page < 1
        || !Number.isInteger(r.meta.total) || r.meta.total! < 0) throw new Error('Invalid load page');
      return { rows: r.data.map((l) => this.normalizeLoad(l)), page: r.meta.current_page, lastPage: r.meta.last_page, total: r.meta.total! };
    }));
  }

  listReceivedApplicationsPage(page = 1) {
    return this.applicationPage('account/applications', page);
  }

  listTransporterReceivedApplicationsPage(page = 1) {
    return this.applicationPage('account/transporter/applications', page);
  }

  listMyApplicationsPage(page = 1) {
    return this.applicationPage('applications/mine', page);
  }

  private applicationPage(path: string, page: number) {
    return this.api.get<ApiApplication[]>(path, { page, per_page: 20 }).pipe(map((r) => {
      const meta = r.meta;
      if (!r.success || !Array.isArray(r.data) || !meta
        || !Number.isInteger(meta.current_page) || meta.current_page! < 1
        || !Number.isInteger(meta.last_page) || meta.last_page! < 1
        || !Number.isInteger(meta.total) || meta.total! < 0) throw new Error('Invalid applications page');
      return { rows: r.data, page: meta.current_page!, lastPage: meta.last_page!, total: meta.total! };
    }));
  }

  getLoad(uuid: string): Observable<ApiLoad> {
    return this.api.get<ApiLoad>(`loads/${encodeURIComponent(uuid)}`).pipe(map((response) => this.normalizeLoad(response.data)));
  }

  cancelLoad(uuid: string, reason: string): Observable<ApiLoad> {
    return this.api.post<ApiLoad>(`loads/${encodeURIComponent(uuid)}/cancel`, { reason }).pipe(map(r => {
      if (!r.success || r.data?.uuid !== uuid || r.data.status !== 'cancelled') throw new Error('Cancellation not confirmed');
      return this.normalizeLoad(r.data);
    }));
  }

  updateLoad(uuid: string, payload: Record<string, unknown>): Observable<ApiLoad> {
    return this.api.put<ApiLoad>(`loads/${encodeURIComponent(uuid)}`, payload).pipe(map(response => response.data));
  }

  createLoad(payload: Record<string, unknown>): Observable<ApiLoad> {
    return this.api.post<ApiLoad>('loads', payload).pipe(map((response) => response.data));
  }

  listMarketplaceVehicles(loadUuid?: string): Observable<ApiMarketplaceVehicle[]> {
    return this.api.get<ApiMarketplaceVehicle[]>('marketplace-vehicles', loadUuid ? { load_uuid: loadUuid } : {}).pipe(map((response) => response.data));
  }

  getMarketplaceVehicle(uuid: string): Observable<ApiMarketplaceVehicle> {
    return this.api.get<ApiMarketplaceVehicle>('marketplace-vehicles/' + encodeURIComponent(uuid))
      .pipe(map((response) => response.data));
  }

  setVehicleAvailability(uuid: string, expected: Exclude<ApiMarketplaceVehicle['status'], 'on_trip'>,
    status: Exclude<ApiMarketplaceVehicle['status'], 'on_trip'>): Observable<ApiMarketplaceVehicle> {
    return this.api.patch<ApiMarketplaceVehicle>('marketplace-vehicles/' + encodeURIComponent(uuid) + '/availability',
      { expected_status: expected, status }).pipe(map(response => response.data));
  }

  createMarketplaceVehicle(payload: CreateMarketplaceVehiclePayload): Observable<ApiMarketplaceVehicle> {
    return this.api.post<ApiMarketplaceVehicle>('marketplace-vehicles', payload).pipe(map((response) => response.data));
  }

  listMarketplaceDrivers(): Observable<ApiMarketplaceDriver[]> {
    return this.api.get<ApiMarketplaceDriver[]>('marketplace-drivers').pipe(map((response) => response.data));
  }

  setDriverAvailability(uuid: string, expected: ApiMarketplaceDriver['status'], status: ApiMarketplaceDriver['status']) {
    return this.api.patch<Pick<ApiMarketplaceDriver, 'uuid' | 'status'>>(
      'marketplace-drivers/' + encodeURIComponent(uuid) + '/availability', {expected_status: expected, status}
    ).pipe(map(response => response.data));
  }

  createMarketplaceDriver(payload: CreateMarketplaceDriverPayload): Observable<ApiMarketplaceDriver> {
    return this.api.post<ApiMarketplaceDriver>('marketplace-drivers', payload).pipe(map((response) => response.data));
  }

  createApplication(loadUuid: string, payload: CreateApplicationPayload): Observable<ApiApplication> {
    return this.api.post<ApiApplication>(`loads/${encodeURIComponent(loadUuid)}/applications`, payload).pipe(map((response) => response.data));
  }

  listApplications(loadUuid: string): Observable<ApiApplication[]> {
    return this.api.get<ApiApplication[]>(`loads/${encodeURIComponent(loadUuid)}/applications`, { per_page: 100 }).pipe(map((response) => response.data));
  }

  listMyApplications(): Observable<ApiApplication[]> {
    return this.api.get<ApiApplication[]>('applications/mine', { per_page: 100 }).pipe(map((response) => response.data));
  }

  createOffer(applicationUuid: string, payload: CreateOfferPayload): Observable<unknown> {
    return this.api.post<unknown>(`applications/${encodeURIComponent(applicationUuid)}/offers`, payload).pipe(map((response) => response.data));
  }

  listOffers(applicationUuid: string): Observable<ApiOffer[]> {
    return this.api.get<ApiOffer[]>(`applications/${encodeURIComponent(applicationUuid)}/offers`).pipe(map((response) => response.data));
  }

  listChatMessages(bookingUuid: string): Observable<ApiChatMessage[]> {
    return this.api.get<ApiChatMessage[]>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/messages`).pipe(map((response) => response.data));
  }

  sendChatMessage(bookingUuid: string, message: string): Observable<ApiChatMessage> {
    return this.api.post<ApiChatMessage>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/messages`, { message }).pipe(map((response) => response.data));
  }

  acceptApplication(loadUuid: string, applicationUuid: string): Observable<unknown> {
    return this.api.post<unknown>(`loads/${encodeURIComponent(loadUuid)}/applications/${encodeURIComponent(applicationUuid)}/accept`, {}).pipe(map((response) => response.data));
  }

  withdrawApplication(loadUuid: string, applicationUuid: string): Observable<unknown> {
    return this.api.post<unknown>(`loads/${encodeURIComponent(loadUuid)}/applications/${encodeURIComponent(applicationUuid)}/withdraw`, {});
  }

  rejectApplication(loadUuid: string, applicationUuid: string): Observable<unknown> {
    return this.api.post<unknown>(`loads/${encodeURIComponent(loadUuid)}/applications/${encodeURIComponent(applicationUuid)}/reject`, {}).pipe(map((response) => response.data));
  }

  createMarketplaceBooking(loadUuid: string, applicationUuid: string): Observable<unknown> {
    return this.api.post<unknown>(`loads/${encodeURIComponent(loadUuid)}/applications/${encodeURIComponent(applicationUuid)}/booking`, {}).pipe(map((response) => response.data));
  }

  listTokenOrders(bookingUuid: string): Observable<ApiTokenOrder[]> {
    return this.api.get<ApiTokenOrder[]>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/token-orders`).pipe(map((response) => response.data));
  }

  createTokenOrder(bookingUuid: string): Observable<ApiTokenOrder> {
    return this.api.post<ApiTokenOrder>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/token-orders`, {}).pipe(map((response) => response.data));
  }

  createTokenCheckout(bookingUuid: string, orderUuid: string): Observable<{ payment_session_id: string | null; provider_order_id: string; order: ApiTokenOrder }> {
    return this.api.post<{ payment_session_id: string | null; provider_order_id: string; order: ApiTokenOrder }>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/token-orders/${encodeURIComponent(orderUuid)}/checkout`, {}).pipe(map((response) => response.data));
  }

  requestTokenRefund(bookingUuid: string, orderUuid: string): Observable<ApiTokenOrder> {
    return this.api.post<ApiTokenOrder>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/token-orders/${encodeURIComponent(orderUuid)}/refund`, {}).pipe(map((response) => response.data));
  }

  verifyTokenPayment(bookingUuid: string, orderUuid: string): Observable<{ order: ApiTokenOrder; payments: unknown[] }> {
    return this.api.get<{ order: ApiTokenOrder; payments: unknown[] }>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/token-orders/${encodeURIComponent(orderUuid)}/status`).pipe(map((response) => response.data));
  }

  bookingPage(page: number, search: string) {
    return this.api.get<ApiMarketplaceBooking[]>('marketplace-bookings', {
      page, per_page: 20, ...(search ? { search } : {}),
    }).pipe(map(({ success, data, meta }) => {
      if (!success || !Array.isArray(data) || meta?.current_page !== page ||
          !Number.isInteger(meta.last_page) || meta.last_page! < 1 ||
          !Number.isInteger(meta.total) || meta.total! < 0) throw new Error('Invalid booking page');
      return { rows: data, lastPage: meta.last_page!, total: meta.total! };
    }));
  }

  listMarketplaceBookings(loadUuid?: string): Observable<ApiMarketplaceBooking[]> {
    return this.api.get<ApiMarketplaceBooking[]>('marketplace-bookings', {
      per_page: 100, ...(loadUuid ? { load_uuid: loadUuid } : {}),
    }).pipe(map((response) => response.data));
  }

  getMarketplaceBooking(uuid: string): Observable<ApiMarketplaceBooking> {
    return this.api.get<ApiMarketplaceBooking>('marketplace-bookings/' + encodeURIComponent(uuid)).pipe(map((r) => {
      if (!r.success || r.data?.uuid !== uuid) throw new Error('Invalid booking details');
      return r.data;
    }));
  }

  createSettlement(bookingUuid: string): Observable<ApiSettlement> {
    return this.api.post<ApiSettlement>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/settle`, {}).pipe(map((response) => response.data));
  }

  uploadMarketplacePod(bookingUuid: string, payload: FormData): Observable<ApiMarketplaceBooking> {
    return this.api.post<ApiMarketplaceBooking>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/pod`, payload).pipe(map((response) => response.data));
  }

  downloadMarketplacePod(bookingUuid: string): Observable<Blob> {
    return this.api.getBlob(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/pod/download`);
  }

  reviewMarketplacePod(bookingUuid: string, decision: 'approved' | 'rejected', reviewNote = ''): Observable<ApiMarketplaceBooking> {
    return this.api.post<ApiMarketplaceBooking>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/pod/review`, {
      decision,
      ...(reviewNote.trim() ? { review_note: reviewNote.trim() } : {}),
    }).pipe(map((response) => response.data));
  }

  updateMarketplaceWorkflow(bookingUuid: string, action: string, payload: Record<string, unknown> = {}): Observable<ApiMarketplaceBooking> {
    return this.api.post<ApiMarketplaceBooking>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/workflow`, { action, ...payload }).pipe(map((response) => response.data));
  }

  raiseDispute(bookingUuid: string, reason: string): Observable<ApiDispute> {
    return this.api.post<ApiDispute>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/disputes`, { reason }).pipe(map((response) => response.data));
  }

  requestMarketplaceCancellation(bookingUuid: string, reason: string): Observable<ApiDispute> {
    return this.api.post<ApiDispute>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/disputes/cancellation-request`, { reason }).pipe(map((response) => response.data));
  }

  listDisputes(bookingUuid: string): Observable<ApiDispute[]> {
    return this.api.get<ApiDispute[]>(`marketplace-bookings/${encodeURIComponent(bookingUuid)}/disputes`).pipe(map((response) => response.data));
  }

  resolveDispute(disputeUuid: string, decision: DisputeDecision): Observable<ApiDispute> {
    return this.api.post<ApiDispute>(`marketplace-disputes/${encodeURIComponent(disputeUuid)}/resolve`, decision).pipe(map((response) => response.data));
  }

  resolveBookingDispute(bookingUuid: string, decision: DisputeDecision): Observable<ApiDispute> {
    return this.listDisputes(bookingUuid).pipe(
      map((disputes) => disputes.find((dispute) => dispute.status !== 'resolved')),
      switchMap((dispute) => this.resolveDispute(dispute?.uuid ?? '', decision)),
    );
  }

  getMarketplaceKyc(): Observable<ApiMarketplaceKycProfile | null> {
    return this.api.get<ApiMarketplaceKycProfile | null>('marketplace-kyc').pipe(map((r) => {
      if (!r.success || !(r.data === null || this.validKyc(r.data))) throw new Error('Invalid KYC response');
      return r.data;
    }));
  }

  submitMarketplaceKyc(payload: FormData): Observable<ApiMarketplaceKycProfile> {
    return this.api.post<ApiMarketplaceKycProfile>('marketplace-kyc', payload).pipe(map((r) => {
      if (!r.success || !this.validKyc(r.data)) throw new Error('KYC storage was not confirmed');
      return r.data;
    }));
  }
  private validKyc(r: ApiMarketplaceKycProfile): boolean { return !!r && typeof r.uuid === 'string' && ['pending','approved','rejected'].includes(r.status); }

  listMarketplaceKyc(status?: MarketplaceKycStatus, profile?:string): Observable<ApiMarketplaceKycProfile[]> {
    return this.api.get<ApiMarketplaceKycProfile[]>('admin/marketplace-kyc', profile?{profile,...(status?{status}:{})}:status?{status}:undefined).pipe(map((response) => response.data));
  }

  moderateMarketplaceKyc(profileUuid: string, status: 'approved' | 'rejected', reviewNote = ''): Observable<ApiMarketplaceKycProfile> {
    return this.api.patch<ApiMarketplaceKycProfile>(`admin/marketplace-kyc/${encodeURIComponent(profileUuid)}`, {
      status,
      ...(reviewNote.trim() ? { review_note: reviewNote.trim() } : {}),
    }).pipe(map((response) => response.data));
  }

  downloadMarketplaceKycDocument(profileUuid: string): Observable<Blob> {
    return this.api.getBlob(`marketplace-kyc/${encodeURIComponent(profileUuid)}/document`);
  }

  private normalizeLoad(load: ApiLoad): ApiLoad {
    return {
      ...load,
      budget: load.budget === null || load.budget === undefined || load.budget === ''
        ? load.budget
        : Number(load.budget),
    };
  }
}
