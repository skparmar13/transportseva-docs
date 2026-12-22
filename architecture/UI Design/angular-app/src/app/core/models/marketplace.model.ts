import { PortalRole } from './nav.model';
import { GeoLocation } from './location.model';

/**
 * TransportSeva Marketplace — core domain model for the UX/UI
 * prototype. Mirrors the real business rules:
 *   - A Load has an OWNER (who benefits) and a CREATOR (who posted
 *     it) — these can differ when a Transporter posts a load on
 *     behalf of an offline/unregistered customer.
 *   - Transporters and Truck Owners APPLY to loads; the load owner
 *     ACCEPTS one application, which becomes a BOOKING.
 */
export type VehicleType = 'Open Body Truck' | '20ft Container' | '32ft Trailer' | 'Mini Truck' | 'Tanker' | 'Trailer (Flatbed)';

export type LoadStatus = 'Open' | 'Applications Received' | 'Booked' | 'In Transit' | 'Delivered' | 'Cancelled' | 'Expired';

export interface Load {
  posterKycApproved?: boolean;
  id: string;
  loadId: string;
  postedBy: PortalRole;
  postedByName: string;
  /** Set only when a Transporter posts on behalf of an offline/unregistered customer. */
  onBehalfOfCustomer?: string;
  pickupCity: string;
  dropCity: string;
  pickupLocation?: GeoLocation;
  dropLocation?: GeoLocation;
  material: string;
  weightTons: number;
  vehicleType: VehicleType;
  pickupDate: string;
  budget: string;
  notes?: string;
  status: LoadStatus;
  /** Applicant-side status for the current viewer; never represents another party's applications. */
  viewerApplicationStatus?: ApplicationStatus;
  fleetMatch?: boolean;
  applicationsCount: number;
  postedAgo: string;
}

/**
 * Application lifecycle now models a structured negotiation instead
 * of an instant accept:
 *   Pending → (either side counters) → Negotiating → Accepted / Rejected / Withdrawn
 * Freeform chat only unlocks once an application reaches "Accepted"
 * (i.e. a booking exists) — before that, only structured Offers are
 * exchanged so there is a clean, auditable negotiation trail.
 */
export type ApplicationStatus = 'Pending' | 'Negotiating' | 'Accepted' | 'Rejected' | 'Withdrawn' | 'Cancelled' | 'Expired';

export interface LoadApplication {
  applicantKycApproved?: boolean;
  id: string;
  loadId: string;
  applicantRole: PortalRole;
  applicantName: string;
  vehicleRegNumber: string;
  vehicleType: VehicleType;
  /** Vehicle availability the applicant committed to at the time of applying. */
  availability: string;
  quotedAmount: string;
  /** Immutable agreed freight once a marketplace booking is created. */
  acceptedAmount?: string;
  message?: string;
  status: ApplicationStatus;
  appliedAgo: string;
}

/** A single offer/counter-offer in the structured negotiation thread for an application. */
export interface NegotiationOffer {
  id: string;
  loadId: string;
  applicationId: string;
  by: 'owner' | 'applicant';
  byName: string;
  amount: string;
  message?: string;
  timestamp: string;
}

export interface NegotiationMessage {
  id: string;
  loadId: string;
  applicationId: string;
  sender: 'owner' | 'applicant';
  senderName: string;
  senderRoleLabel?: string;
  text: string;
  timestamp: string;
}

/**
 * Consolidated visual booking stages shown in timelines. The full
 * business state machine is more granular (Draft → Published →
 * Matched → Applied → Negotiating → Offer Accepted → Awaiting
 * Deposit → Confirmed → Vehicle Assigned → Driver Assigned → Loading
 * Completed → Trip Started → In Transit → Delivered → POD Uploaded →
 * Settlement Pending → Completed → Closed) but is grouped here into
 * stages so the prototype stays readable. Note that "Loading
 * Completed" sits before "Trip Started" — this is the real-world
 * gate for releasing the Loading Advance milestone (see
 * SettlementMilestone) before the driver departs.
 */
export type BookingStage =
  | 'Offer Accepted'
  | 'Awaiting Deposit'
  | 'Confirmed'
  | 'Vehicle Assigned'
  | 'Driver Assigned'
  | 'Loading Completed'
  | 'Trip Started'
  | 'Settlement Pending'
  | 'Completed'
  | 'Cancelled';

export interface BookingTimelineEvent {
  stage: BookingStage;
  completed: boolean;
  timestamp?: string;
}

export type DepositPartyStatus = 'Pending' | 'Paid' | 'Refund Pending' | 'Refunded' | 'Forfeiture Pending' | 'Forfeited' | 'Unknown';

/** One side's booking token; the regulated provider handles the funds, while this record tracks payment state. */
export interface BookingDeposit {
  role: PortalRole;
  partyName: string;
  amount: string;
  status: DepositPartyStatus;
  paidAt?: string;
}

export type EscrowStatus = 'Awaiting Deposits' | 'Locked' | 'Released';

export type VehicleAssignmentMode = 'Own Fleet' | 'Subcontracted';

export interface BookingVehicleAssignment {
  mode: VehicleAssignmentMode;
  vehicleRegNumber: string;
  subcontractedTo?: string;
  assignedAt: string;
}

export interface BookingDriverAssignment {
  driverName: string;
  driverPhone?: string;
  assignedAt: string;
}

export interface BookingSettlement {
  status?: string;
  freightAmount: string;
  grossFreightAmount?: string;
  /** Provider-side commission withheld from the provider payout. */
  commissionDeducted?: string;
  /** Shipper-side commission added to the shipper's freight payable. */
  shipperCommission?: string;
  /** Gross freight plus the shipper-side commission. */
  shipperPayable?: string;
  /** Both commission components including tax. */
  totalCommission?: string;
  payoutAmount: string;
  depositsReleased: boolean;
  settledAt?: string;
}

export interface BookingCommissionComponent {
  side: 'shipper' | 'provider';
  /** The role and account actually billed; Transporters can be billed for both sides. */
  billedToRole: PortalRole;
  billedToName: string;
  basisFreightPaise: number;
  rule: 'fixed' | 'percentage';
  rateBps: number;
  feePaise: number;
  taxRateBps: number;
  taxPaise: number;
  totalPaise: number;
}

export interface BookingCommissionSnapshot {
  thresholdPaise: number;
  fixedFeePaise: number;
  cancellationRateBps: number;
  cancellationRefundRateBps: number;
  components: BookingCommissionComponent[];
  policyVersion: number;
  status: 'Quoted' | 'Due' | 'Invoiced' | 'Waived';
}

export type SettlementMilestoneStatus = 'Pending' | 'Released';

/**
 * A single payment milestone in a booking's Settlement Plan.
 * TransportSeva does not model payments as one lump sum — real
 * transport deals commonly split freight into a Loading Advance
 * (diesel/toll/driver expenses, released once loading is confirmed),
 * an optional Mid-Trip Payment (e.g. on reaching a geofence
 * checkpoint), and a Final Settlement (released once POD is
 * approved). The Booking Security Deposit (see BookingDeposit) is
 * separate — it is a mutual commitment deposit, not part of the
 * freight itself.
 */
export interface SettlementMilestone {
  id: string;
  label: string;
  /** Human-readable description of what unlocks this milestone, e.g. "Released after loading is completed and confirmed". */
  trigger: string;
  amount: string;
  status: SettlementMilestoneStatus;
  releasedAt?: string;
}

export interface MarketplaceBooking {
  viewerSide?: 'owner' | 'provider';
  shipment?: {
    load_id: string;
    pickup_city: string;
    drop_city: string;
    material: string;
    vehicle_type: string;
    weight_tons: string | null;
    pickup_date: string | null;
    posted_by_role: 'shipper' | 'transporter';
  } | null;
  lifecycle?: import('./booking-lifecycle.model').BookingLifecycle;
  id: string;
  bookingId: string;
  loadId: string;
  applicationId: string;
  route: string;
  material: string;
  ownerRole: PortalRole;
  ownerName: string;
  counterpartyRole: PortalRole;
  counterpartyName: string;
  vehicleRegNumber: string;
  /** Final freight amount agreed through negotiation. */
  amount: string;
  /** Immutable, role-specific fee disclosure calculated from the negotiated freight. */
  commissionSnapshot?: BookingCommissionSnapshot;
  status: BookingStage;
  timeline: BookingTimelineEvent[];
  ownerDeposit: BookingDeposit;
  counterpartyDeposit: BookingDeposit;
  escrowStatus: EscrowStatus;
  vehicleAssignment?: BookingVehicleAssignment;
  driverAssignment?: BookingDriverAssignment;
  /** Set after the shipper has verified the provider's loading-complete update. */
  loadingConfirmedAt?: string;
  /** Signed Proof of Delivery, reviewed by the shipper before settlement. */
  structuredDelivery?: boolean;
  pod?: BookingPod;
  /** The freight Settlement Plan — Loading Advance, optional Mid-Trip Payment(s), Final Settlement. */
  settlementPlan: SettlementMilestone[];
  settlement?: BookingSettlement;
  dispute?: BookingDispute;
}

export interface BookingPod {
  status: 'Pending Approval' | 'Approved' | 'Approved with exceptions' | 'Under exception review' | 'Rejected';
  podNumber: string;
  receivedByName: string;
  remarks?: string;
  fileName?: string;
  uploadedAt?: string;
  reviewNote?: string;
  reviewedAt?: string;
}

export interface BookingDispute {
  reference: string;
  reason: string;
  raisedBy: string;
  status: 'Open' | 'Under Review' | 'Resolved';
  outcome?: 'Refunded' | 'Forfeited' | 'Commission Waived' | 'Commission Due' | 'Continue' | 'Cancel';
  decision?: { ownerToken: string; providerToken: string; commission: string; summary: string };
  raisedAt: string;
}
