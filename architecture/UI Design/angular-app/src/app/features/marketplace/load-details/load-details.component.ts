import { BusinessKycBadgeComponent } from '../business-kyc-badge.component';
import { SafetyReportComponent } from '../safety/safety-report.component';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval, switchMap, timeout, TimeoutError } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { MarketplaceMockService } from '../../../core/services/marketplace-mock.service';
import { SessionService } from '../../../core/services/session.service';
import { Load, LoadApplication, NegotiationMessage, NegotiationOffer, VehicleType } from '../../../core/models/marketplace.model';
import { TranslatePipe } from '../../../core/i18n';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiApplication, ApiChatMessage, ApiLoad, ApiMarketplaceBooking, ApiMarketplaceService, ApiMarketplaceVehicle, ApiOffer } from '../../../core/api/api-marketplace.service';
import { CashfreeCheckoutService } from '../../../core/api/cashfree-checkout.service';
import { FleetMockService } from '../../../core/services/fleet-mock.service';
import { formatLoadReference } from '../../../core/utils/load-reference';
import { apiErrorMessage } from '../../../core/api/api-error';
import { formatDate, formatDateTime } from '../../../core/utils/date-format';
import { formatCurrencyAmount } from '../../../core/utils/currency-format';

interface ApplicationVehicle {
  capacity?: number;
  id: string;
  regNumber: string;
  vehicleType: VehicleType;
  status: string;
}

/**
 * Load Details — role-aware single screen:
 *   - Load owner (Shipper / Transporter who posted it): sees the
 *     applications list with a structured negotiation thread
 *     (Accept / Counter-Offer / Reject), and the booking timeline
 *     once one application is accepted.
 *   - Applicant role (Transporter / Truck Owner not the owner): sees
 *     an "Apply for Load" form if not yet applied, or their own
 *     application + negotiation thread if already applied.
 * Freeform chat only unlocks once the application is Accepted (a
 * booking exists) — before that, only structured offers are
 * exchanged so there is a clean negotiation trail, per the revised
 * TransportSeva booking flow (Apply → Offer → Counter-Offer →
 * Accept → Booking → Chat Opens).
 */
@Component({
  selector: 'app-load-details',
  standalone: true,
  imports: [SafetyReportComponent, BusinessKycBadgeComponent, IconComponent, ModalComponent, FormsModule, RouterLink, TranslatePipe, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './load-details.component.html',
})
export class LoadDetailsComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly marketplace = inject(MarketplaceMockService);
  protected readonly session = inject(SessionService);
  private readonly fleet = inject(FleetMockService);
  private readonly router = inject(Router);
  private readonly apiMarketplace = inject(ApiMarketplaceService);
  private readonly cashfreeCheckout = inject(CashfreeCheckoutService);
  private readonly destroyRef = inject(DestroyRef);
  private chatPollInFlight = false;

  private readonly loadId = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly backendLoad = signal<ApiLoad | undefined>(undefined);
  protected readonly cancelling = signal(false);
  protected readonly cancelBusy = signal(false);
  protected readonly cancelFailed = signal(false);
  protected cancelReason = '';

  protected cancelLoad(): void {
    const load = this.backendLoad();
    const reason = this.cancelReason.trim();
    if (!this.cancelling() || this.cancelBusy() || !reason || reason.length > 500 ||
        !load?.viewer_is_owner || !['open', 'applications_received'].includes(load.status)) return;
    this.cancelBusy.set(true);
    this.cancelFailed.set(false);
    this.apiMarketplace.cancelLoad(load.uuid, reason).pipe(timeout(30000), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.cancelBusy.set(false);
        this.cancelling.set(false);
        this.cancelReason = '';
        this.backendLoad.set(result);
        this.backendApplications.set([]);
        this.applicationsLoading.set(true);
        this.loadBackendApplications();
      },
      error: error => {
        this.cancelBusy.set(false);
        this.cancelFailed.set(true);
        if ([403, 404, 409].includes(error.status)) {
          this.cancelling.set(false);
          this.reloadBackendData();
        }
      },
    });
  }
  private readonly backendApplications = signal<ApiApplication[]>([]);
  private readonly backendOffers = signal<Record<string, ApiOffer[]>>({});
  private readonly backendOfferErrors = signal<Record<string, string>>({});
  private readonly backendBookings = signal<ApiMarketplaceBooking[]>([]);
  protected readonly bookingCheck = signal<'checking' | 'failed' | 'ready' | 'saving'>('checking');
  protected readonly bookingError = signal('');
  private readonly backendChatMessages = signal<Record<string, ApiChatMessage[]>>({});
  private readonly backendRegisteredVehicles = signal<ApiMarketplaceVehicle[]>([]);
  protected readonly loading = signal(API_CONFIG.useBackend);
  protected readonly backendEnabled = API_CONFIG.useBackend;
  protected readonly applicationsLoading = signal(API_CONFIG.useBackend);
  protected readonly loadError = signal('');
  protected readonly applicationsError = signal('');
  protected readonly registeredVehiclesError = signal('');
  protected readonly vehiclesLoading = signal(false);
  protected readonly applicationsOutOfSync = computed(() =>
    API_CONFIG.useBackend
      && this.isOwner()
      && !this.applicationsLoading()
      && !this.applicationsError()
      && this.applications().length === 0
      && Number(this.backendLoad()?.applications_count ?? 0) > 0,
  );
  protected readonly chatError = signal('');
  protected readonly chatLoading = signal(false);
  protected readonly chatSending = signal(false);
  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.openRequestedChat();
      this.openRequestedOffers();
    });
    this.reloadBackendData();
    if (API_CONFIG.useBackend) {
      interval(4000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refreshActiveChat());
    }
  }

  private reloadBackendData(): void {
    if (!API_CONFIG.useBackend) return;
    this.loading.set(true);
    this.applicationsLoading.set(true);
    this.apiMarketplace.getLoad(this.loadId).pipe(timeout(30_000)).subscribe({
      next: (load) => {
        this.backendLoad.set(load);
        this.loading.set(false);
        this.loadError.set('');
        // Only an applicant needs a selectable vehicle list. Avoid placing
        // needless provider-only work in front of a shipper's applications.
        if (!this.isOwner() && !this.isProviderViewer()) {
          this.backendApplications.set([]);
          this.backendBookings.set([]);
          this.applicationsLoading.set(false);
          return;
        }
        if (this.isProviderViewer() && load.status && ['open', 'applications_received'].includes(load.status)) this.loadRegisteredVehicles();
        this.loadBackendApplications();
      },
      error: (error) => {
        this.backendLoad.set(undefined);
        this.loading.set(false);
        this.applicationsLoading.set(false);
        this.loadError.set(error instanceof TimeoutError
          ? 'Loading this shipment took too long. Please try again.'
          : apiErrorMessage(error, 'We could not load this shipment.'));
      },
    });
  }

  /**
   * Request dependent data after the load is available instead of firing four
   * requests at once. This keeps the page responsive with the single-process
   * local PHP server and makes the actual failure state visible to the user.
   */
  private loadBackendApplications(): void {
    this.apiMarketplace.listApplications(this.loadId).pipe(timeout(30_000)).subscribe({
      next: (applications) => {
        this.applicationsLoading.set(false);
        this.applicationsError.set('');
        this.backendApplications.set(applications);
        const action = this.confirmAction();
        if (action && applications.some(app => app.uuid === action.applicationId && app.status === 'accepted')) {
          this.confirmAction.set(null);
        }
        this.openRequestedOffers();
        this.actionInFlightApplicationId.set(null);
        for (const application of applications) {
          this.apiMarketplace.listOffers(application.uuid).subscribe({
            next: (offers) => {
              this.backendOfferErrors.update((current) => {
                const next = { ...current };
                delete next[application.uuid];
                return next;
              });
              this.backendOffers.update((current) => ({ ...current, [application.uuid]: offers }));
            },
            error: (error) => this.backendOfferErrors.update((current) => ({
              ...current,
              [application.uuid]: apiErrorMessage(error, 'Offers could not be loaded. Please retry.'),
            })),
          });
        }
        this.loadBookingsForAcceptedApplications(applications);
      },
      error: (error) => {
        this.applicationsLoading.set(false);
        // Never convert an API failure into a misleading "No applications"
        // state. Preserve any previously loaded applications and show the
        // actual error in the section so offers/chats cannot silently vanish.
        this.applicationsError.set(error instanceof TimeoutError
          ? 'Loading applications took too long. Please retry.'
          : apiErrorMessage(error, 'Applications could not be loaded. Please retry.'));
        this.actionInFlightApplicationId.set(null);
      },
    });
  }

  private openRequestedChat(): void {
    const requested = this.route.snapshot.queryParamMap.get('chat');
    if (!requested || this.activeChatApplicationId() === requested || !this.backendBookingForApplication(requested)) return;
    if (this.backendApplications().some((application) => application.uuid === requested && application.status === 'accepted')) {
      this.openChat(requested);
    }
  }

  private openRequestedOffers(): void {
    const requested = this.route.snapshot.queryParamMap.get('offers');
    if (!requested || this.negotiatingApplicationId() === requested) return;
    if (this.applications().some((application) => application.id === requested && this.canNegotiate(application))) {
      this.openNegotiation(requested);
    }
  }

  private loadBookingsForAcceptedApplications(applications: ApiApplication[]): void {
    if (!applications.some((application) => application.status === 'accepted')) {
      this.backendBookings.set([]);
      return;
    }
    this.bookingCheck.set('checking');
    this.apiMarketplace.listMarketplaceBookings(this.loadId).pipe(timeout(30000)).subscribe({
      next: (bookings) => {
        const loadBookings = bookings.filter((booking) => booking.load_uuid === this.loadId);
        this.backendBookings.set(loadBookings);
        this.openRequestedChat();
        this.bookingCheck.set('ready');
        if (loadBookings.length) this.bookingError.set('');
      },
      error: () => this.bookingCheck.set('failed'),
    });
  }

  protected recoverBooking(applicationId: string): void {
    if (!API_CONFIG.useBackend || this.bookingCheck() !== 'ready' || this.backendBookings().length
      || this.backendLoad()?.status !== 'booked'
      || !this.backendApplications().some(app => app.uuid === applicationId && app.status === 'accepted')) return;
    this.finishBooking(applicationId);
  }

  private finishBooking(applicationId: string): void {
    this.bookingCheck.set('saving');
    this.bookingError.set('');
    const refresh = () => {
      this.confirmSubmitting.set(false);
      this.confirmAction.set(null);
      this.reloadBackendData();
    };
    this.apiMarketplace.createMarketplaceBooking(this.loadId, applicationId).pipe(timeout(30000)).subscribe({
      next: refresh,
      error: error => {
        // The server may have committed even if the response never arrived.
        this.bookingError.set(apiErrorMessage(error, 'Booking could not be confirmed. Please try again.'));
        refresh();
      },
    });
  }

  private loadRegisteredVehicles(): void {
    if (!API_CONFIG.useBackend) return;
    this.vehiclesLoading.set(true);
    this.backendRegisteredVehicles.set([]);
    this.registeredVehiclesError.set('');
    this.apiMarketplace.listMarketplaceVehicles(this.loadId).pipe(timeout(30000), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (vehicles) => {
        this.backendRegisteredVehicles.set(vehicles);
        this.vehiclesLoading.set(false);
      },
      error: (error) => {
        this.vehiclesLoading.set(false);
        this.registeredVehiclesError.set(apiErrorMessage(error, 'Your registered vehicles could not be loaded.'));
      },
    });
  }
  protected retryLoadData(): void {
    if (!API_CONFIG.useBackend) return;
    this.applicationsLoading.set(true);
    this.applicationsError.set('');
    this.reloadBackendData();
  }

  protected readonly load = computed<Load | undefined>(() => API_CONFIG.useBackend ? this.mapLoad(this.backendLoad()) : this.formatLoad(this.marketplace.getLoadById(this.loadId)()));
  protected readonly applications = computed<LoadApplication[]>(() => API_CONFIG.useBackend ? this.backendApplications().map((app) => this.mapApplication(app)) : this.marketplace.getApplicationsForLoad(this.loadId)().map((app) => this.formatApplication(app)));
  /** A load application must be tied to a vehicle registered by this signed-in provider. */
  protected readonly registeredVehicles = computed<ApplicationVehicle[]>(() => {
    if (API_CONFIG.useBackend) {
      return this.backendRegisteredVehicles()
        .map((vehicle) => ({
          id: vehicle.uuid,
          capacity: vehicle.matching_capacity_tons,
          regNumber: vehicle.registration_number,
          vehicleType: vehicle.vehicle_type as VehicleType,
          status: (vehicle.availability_status ?? vehicle.status).replace(/_/g, ' '),
        }))
        .sort((left, right) => left.regNumber.localeCompare(right.regNumber));
    }
    return this.fleet.getVehiclesByOwner(this.session.role())()
      .map((vehicle) => ({ id: vehicle.id, regNumber: vehicle.regNumber, vehicleType: vehicle.vehicleType, status: vehicle.status }))
      .sort((left, right) => left.regNumber.localeCompare(right.regNumber));
  });

  protected statusKey(s: string): string {
    return 'status.' + s.charAt(0).toLowerCase() + s.slice(1).replace(/\s+/g, '');
  }

  protected dateTime(value: string | undefined): string {
    return formatDateTime(value);
  }

  protected displayStatus(load: Load): Load['status'] | 'Applied' | 'Withdrawn' | 'Accepted' {
    if (this.backendEnabled && load.status === 'Booked') {
      const accepted = this.applications().find(app => app.status === 'Accepted');
      if (accepted) return this.backendBookingForApplication(accepted.id) ? 'Booked' : 'Accepted';
    }
    if (this.isOwner() || load.status === 'Expired' || load.status === 'Cancelled') return load.status;
    if (this.myApplication()?.status === 'Withdrawn') return 'Withdrawn';
    if (this.myApplication()) return 'Applied';
    return load.status === 'Applications Received' ? 'Open' : load.status;
  }

  protected readonly isOwner = computed(() => API_CONFIG.useBackend
    ? this.backendLoad()?.viewer_is_owner === true
    : this.load()?.postedBy === this.session.role());
  protected readonly isProviderViewer = computed(() =>
    ['transporter', 'truck-owner'].includes(this.session.role()) &&
    (API_CONFIG.useBackend ? this.backendLoad()?.viewer_is_owner === false : !this.isOwner()));

  protected readonly myApplication = computed(() =>
    this.applications().find((app) => app.applicantRole === this.session.role()),
  );
  protected readonly booking = computed(() =>
    API_CONFIG.useBackend ? undefined : this.marketplace.bookings().find((b) => b.loadId === this.loadId),
  );

  /** Backend booking created when an offer is accepted, matched to its application. */
  protected backendBookingForApplication(applicationId: string): ApiMarketplaceBooking | undefined {
    return this.backendBookings().find((booking) => booking.application_uuid === applicationId);
  }

  protected tokenLabel(status: string | null | undefined): string {
    const keys: Record<string, string> = {
      awaiting_payment: 'pending', paid: 'paid', refund_pending: 'refundPending', refunded: 'refunded',
      forfeiture_pending: 'forfeiturePending', forfeited: 'forfeited',
    };
    return 'bookings.tokenStatus.' + (status === null ? 'pending' : keys[status ?? ''] ?? 'unknown');
  }

  protected tokenPaymentState(applicationId: string) {
    const booking = this.backendBookingForApplication(applicationId);
    if (!booking) return 'unavailable';
    const mine = this.isOwner() ? booking.owner_token_status : booking.provider_token_status;
    const other = this.isOwner() ? booking.provider_token_status : booking.owner_token_status;
    if (['cancelled', 'disputed', 'completed', 'in_transit'].includes(booking.status)) return 'workflow';
    if (booking.status === 'confirmed' && mine === 'paid' && other === 'paid') return 'confirmed';
    if (booking.status !== 'awaiting_tokens') return 'unavailable';
    if (booking.commercial_agreement?.required && booking.commercial_agreement.status !== 'agreed') return 'agreement';
    if (mine === 'paid' && other === 'paid') return 'processing';
    const payable = (status: string | null | undefined) => status === null || status === 'awaiting_payment';
    if (mine === 'paid' && payable(other)) return 'waiting';
    const amount = Number(this.isOwner() ? booking.owner_token_amount : booking.provider_token_amount);
    if (payable(mine) && (payable(other) || other === 'paid') && Number.isFinite(amount) && amount > 0) return 'due';
    return 'unavailable';
  }

  protected tokenAmountForApplication(applicationId: string): string {
    const booking = this.backendBookingForApplication(applicationId);
    return formatCurrencyAmount(this.isOwner() ? booking?.owner_token_amount : booking?.provider_token_amount);
  }

  protected readonly tokenSubmittingApplicationId = signal<string | null>(null);
  protected readonly tokenErrors = signal<Record<string, string>>({});
  protected readonly tokenNotices = signal<Record<string, string>>({});

  protected tokenErrorFor(applicationId: string): string {
    return this.tokenErrors()[applicationId] ?? '';
  }

  protected tokenNoticeFor(applicationId: string): string {
    return this.tokenNotices()[applicationId] ?? '';
  }

  /** Route the accepted party to the booking workflow for its portal. */
  protected bookingWorkflowPath(): string[] {
    const basePath = this.session.portal().basePath;
    return [basePath, this.session.role() === 'transporter' ? 'requests' : 'bookings'];
  }

  protected payBookingToken(applicationId: string): void {
    const booking = this.backendBookingForApplication(applicationId);
    if (!booking || this.tokenSubmittingApplicationId() === applicationId) return;
    if (this.tokenPaymentState(applicationId) !== 'due') return;

    this.tokenErrors.update((current) => ({ ...current, [applicationId]: '' }));
    this.tokenNotices.update((current) => ({ ...current, [applicationId]: '' }));
    this.tokenSubmittingApplicationId.set(applicationId);
    // The server returns the existing order for this party on retry.
    this.apiMarketplace.createTokenOrder(booking.uuid).pipe(
      switchMap((order) => {
        if (order.status !== 'awaiting_payment' || order.booking_uuid !== booking.uuid
          || order.party_role !== (this.isOwner() ? 'owner' : 'provider')) {
          this.reloadBackendData();
          throw new Error('Token status changed. Check the latest booking status.');
        }
        return this.apiMarketplace.createTokenCheckout(booking.uuid, order.uuid);
      }),
      switchMap((checkout) => API_CONFIG.paymentProvider === 'mock'
        ? this.apiMarketplace.verifyTokenPayment(booking.uuid, checkout.order.uuid)
        : this.cashfreeCheckout.open(checkout.payment_session_id).pipe(
          switchMap(() => this.apiMarketplace.verifyTokenPayment(booking.uuid, checkout.order.uuid)),
        )),
    ).subscribe({
      next: (result) => {
        this.tokenSubmittingApplicationId.set(null);
        if (result.order.status === 'paid') {
          this.tokenNotices.update((current) => ({ ...current, [applicationId]: `Booking token paid successfully (${formatCurrencyAmount(result.order.amount)}).` }));
          this.reloadBackendData();
        } else {
          this.tokenErrors.update((current) => ({ ...current, [applicationId]: 'Payment is not confirmed. Check the status before trying again.' }));
        }
      },
      error: (error) => {
        this.tokenSubmittingApplicationId.set(null);
        this.tokenErrors.update((current) => ({ ...current, [applicationId]: apiErrorMessage(error, 'Payment status is uncertain. Check the status before trying again.') }));
      },
    });
  }

  // Apply form state
  protected readonly showApplyModal = signal(false);
  protected readonly applicationSubmissionError = signal('');
  protected readonly vehicleRegNumber = signal('');
  protected readonly vehicleType = signal<VehicleType>('Open Body Truck');
  protected readonly availability = signal('');
  protected readonly quotedAmount = signal<number | null>(null);
  protected readonly applying = signal(false);

  // Negotiation (offer/counter-offer) state — keyed by applicationId being negotiated
  protected readonly negotiatingApplicationId = signal<string | null>(null);
  protected readonly counterAmount = signal<number | null>(null);
  protected readonly counterSubmitting = signal(false);
  protected readonly counterError = signal('');
  protected readonly counterNotice = signal('');

  // Chat state (unlocked only after the application is Accepted)
  protected readonly chatText = signal('');
  protected readonly activeChatApplicationId = signal<string | null>(null);
  protected readonly activeChatMessages = computed(() => {
    const id = this.activeChatApplicationId();
    if (!id) return [];
    if (API_CONFIG.useBackend) {
      return (this.backendChatMessages()[id] ?? []).map((message) => this.mapChatMessage(message));
    }
    return this.marketplace.getMessagesForApplication(id)().map((message) => ({ ...message, timestamp: formatDateTime(message.timestamp) }));
  });

  // Accept/reject confirm dialog
  protected readonly confirmAction = signal<{ type: 'accept' | 'acceptOffer' | 'reject' | 'withdraw'; applicationId: string; applicantName: string; amount?: string } | null>(null);
  protected readonly confirmSubmitting = signal(false);
  /** Prevents a second offer while an accept/reject request is completing. */
  protected readonly actionInFlightApplicationId = signal<string | null>(null);
  protected readonly actionError = signal('');

  protected canSubmitApplication(): boolean {
    const load = this.load();
    return !!load && this.isProviderViewer() && this.canApplyToLoad(load) && !this.myApplication()
      && !this.applicationsLoading() && !this.applicationsError() && !this.applying();
  }

  protected openApply(): void {
    if (!this.canSubmitApplication() || !this.registeredVehicles().length) return;
    this.applicationSubmissionError.set('');
    const selected = this.registeredVehicles().find((vehicle) => vehicle.regNumber === this.vehicleRegNumber())
      ?? this.registeredVehicles()[0];
    this.vehicleRegNumber.set(selected?.regNumber ?? '');
    if (selected) this.vehicleType.set(selected.vehicleType);
    this.showApplyModal.set(true);
  }

  /** Keeps registration and type inseparable: the registered vehicle is the source of truth. */
  protected selectApplicationVehicle(registrationNumber: string): void {
    const vehicle = this.registeredVehicles().find((item) => item.regNumber === registrationNumber);
    this.vehicleRegNumber.set(vehicle?.regNumber ?? '');
    if (vehicle) this.vehicleType.set(vehicle.vehicleType);
  }

  protected submitApplication(): void {
    if (!this.canSubmitApplication()) return;
    const load = this.load();
    const amount = this.quotedAmount();
    const selectedVehicle = this.registeredVehicles().find((vehicle) => vehicle.regNumber === this.vehicleRegNumber());
    if (!load || !selectedVehicle || !this.availability().trim() || amount === null || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount * 100)) return;
    const selectedVehicleType = selectedVehicle.vehicleType as VehicleType;
    this.applicationSubmissionError.set('');
    this.applying.set(true);
    if (API_CONFIG.useBackend) {
      this.apiMarketplace.createApplication(this.loadId, {
        applicant_role: this.session.role() === 'transporter' ? 'transporter' : 'truck-owner',
        applicant_name: this.session.user().company ?? this.session.user().name,
        vehicle_reg_number: selectedVehicle.regNumber,
        vehicle_type: selectedVehicleType,
        availability: this.availability().trim(),
        quoted_amount: amount,
      }).subscribe({
        next: (application) => {
          // Keep the applicant view responsive even when the local PHP server
          // is processing other requests. The API has already confirmed the
          // application (201), so there is no need to leave the user behind a
          // second, queued reload just to show their own submission.
          this.backendApplications.update((applications) => [...applications, application]);
          this.backendLoad.update((current) => current
            ? { ...current, applications_count: Number(current.applications_count ?? 0) + 1, viewer_application_status: application.status }
            : current);
          this.applicationsLoading.set(false);
          this.applicationsError.set('');
          this.applying.set(false);
          this.showApplyModal.set(false);
        },
        error: (error) => {
          this.applying.set(false);
          this.applicationSubmissionError.set(apiErrorMessage(error, 'We could not submit your application. Please try again.'));
          if (error.status === 422 && error.error?.errors?.vehicle_reg_number) {
            this.vehicleRegNumber.set('');
            this.loadRegisteredVehicles();
          }
        },
      });
      return;
    }
    setTimeout(() => {
      this.marketplace.applyForLoad({
        loadId: this.loadId,
        applicantRole: this.session.role(),
        applicantName: this.session.user().company ?? this.session.user().name,
        vehicleRegNumber: selectedVehicle.regNumber,
        vehicleType: selectedVehicleType,
        availability: this.availability(),
        quotedAmount: String(amount),
      });
      this.applying.set(false);
      this.showApplyModal.set(false);
    }, 500);
  }

  protected openNegotiation(applicationId: string): void {
    const application = this.applications().find((item) => item.id === applicationId);
    if (!application || !this.canNegotiate(application)) return;
    const current = this.negotiatingApplicationId();
    this.negotiatingApplicationId.set(current === applicationId ? null : applicationId);
    const offers = this.offersFor(applicationId);
    const latest = offers[offers.length - 1];
    this.counterAmount.set(latest?.amount ? Number(latest.amount.replace(/[^0-9.]/g, '')) : null);
    this.counterError.set('');
    this.counterNotice.set('');
  }

  protected sendCounterOffer(applicationId: string): void {
    const application = this.applications().find((item) => item.id === applicationId);
    if (!application || !this.canNegotiate(application)) return;
    const amount = this.counterAmount();
    this.counterError.set('');
    this.counterNotice.set('');
    if (amount === null || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount * 100)) {
      this.counterError.set('Enter a valid positive amount with up to two decimal places.');
      return;
    }
    if (this.counterSubmitting()) return;
    this.counterSubmitting.set(true);
    if (API_CONFIG.useBackend) {
      this.apiMarketplace.createOffer(applicationId, {
        by_role: this.isOwner() ? 'owner' : 'applicant',
        by_name: this.session.user().company ?? this.session.user().name,
        amount,
      }).subscribe({
        next: () => {
          this.counterSubmitting.set(false);
          this.counterNotice.set('Counter-offer sent successfully.');
          this.reloadBackendData();
        },
        error: (error) => {
          this.counterSubmitting.set(false);
          this.counterError.set(apiErrorMessage(error, 'We could not send the counter-offer. Please try again.'));
        },
      });
      return;
    }
    this.marketplace.sendCounterOffer({
      applicationId,
      loadId: this.loadId,
      by: this.isOwner() ? 'owner' : 'applicant',
      byName: this.session.user().company ?? this.session.user().name,
      amount: String(amount),
    });
    // Keep the pending state visible long enough for the user to understand that
    // the offer was submitted, even when using the in-memory demo service.
    setTimeout(() => {
      this.counterSubmitting.set(false);
      this.counterNotice.set('Counter-offer sent successfully.');
    }, 350);
  }

  protected openChat(applicationId: string): void {
    const closing = this.activeChatApplicationId() === applicationId;
    this.activeChatApplicationId.set(closing ? null : applicationId);
    this.chatError.set('');
    if (closing || !API_CONFIG.useBackend) return;
    this.loadChatMessages(applicationId);
  }

  protected sendChat(applicationId: string): void {
    const text = this.chatText().trim();
    if (!text) return;
    if (API_CONFIG.useBackend) {
      const booking = this.backendBookings().find((item) => item.application_uuid === applicationId);
      if (!booking) {
        this.chatError.set('Chat is unavailable until the accepted booking is ready. Please retry shortly.');
        return;
      }
      if (this.chatSending()) return;
      this.chatSending.set(true);
      this.chatError.set('');
      this.apiMarketplace.sendChatMessage(booking.uuid, text).subscribe({
        next: (message) => {
          this.backendChatMessages.update((current) => ({
            ...current,
            [applicationId]: [...(current[applicationId] ?? []), message],
          }));
          this.chatSending.set(false);
          this.chatText.set('');
        },
        error: (error) => {
          this.chatSending.set(false);
          this.chatError.set(apiErrorMessage(error, 'We could not send your message. Please retry.'));
        },
      });
      return;
    }
    this.marketplace.sendMessage({
      loadId: this.loadId,
      applicationId,
      sender: this.isOwner() ? 'owner' : 'applicant',
      senderName: this.session.user().company ?? this.session.user().name,
      text,
    });
    this.chatText.set('');
  }

  protected retryChat(applicationId: string): void {
    // Keep typed text intact while reloading a conversation after an error.
    if (API_CONFIG.useBackend && !this.chatLoading()) this.loadChatMessages(applicationId);
  }

  protected askAccept(applicationId: string, applicantName: string): void {
    this.actionError.set('');
    const application = this.applications().find((item) => item.id === applicationId);
    if (!application || !this.canAcceptLatestOffer(application)) return;
    this.confirmAction.set({ type: 'accept', applicationId, applicantName, amount: this.latestOfferAmount(application) });
  }

  /** Applicant-side acceptance of the owner's latest counter-offer. */
  protected askAcceptOffer(applicationId: string): void {
    const application = this.applications().find((item) => item.id === applicationId);
    const latest = this.latestOfferFor(applicationId);
    if (!application || !this.canAcceptLatestOffer(application) || !latest || latest.by !== 'owner') return;
    this.actionError.set('');
    this.confirmAction.set({ type: 'acceptOffer', applicationId, applicantName: latest.byName, amount: latest.amount });
  }

  protected askReject(applicationId: string, applicantName: string): void {
    const application = this.applications().find((item) => item.id === applicationId);
    if (!application || !this.canNegotiate(application)) return;
    this.actionError.set('');
    this.confirmAction.set({ type: 'reject', applicationId, applicantName });
  }

  protected canWithdraw(app: LoadApplication): boolean {
    const load = this.load();
    return API_CONFIG.useBackend && this.backendLoad()?.viewer_is_owner === false
      && !!load && this.canApplyToLoad(load) && this.myApplication()?.id === app.id && this.canNegotiate(app);
  }

  protected askWithdraw(app: LoadApplication): void {
    if (!this.canWithdraw(app)) return;
    this.actionError.set('');
    this.confirmAction.set({ type: 'withdraw', applicationId: app.id, applicantName: app.applicantName });
  }

  protected confirmActionRun(): void {
    const action = this.confirmAction();
    if (!action || this.confirmSubmitting()) return;
    const application = this.applications().find((item) => item.id === action.applicationId);
    const accepting = action.type === 'accept' || action.type === 'acceptOffer';
    if (!application || (accepting && !this.canAcceptLatestOffer(application))
      || (action.type === 'reject' && !this.canNegotiate(application))
      || (action.type === 'withdraw' && !this.canWithdraw(application))) {
      this.actionError.set('This offer is no longer available. Refresh the page to see the latest negotiation status.');
      return;
    }
    this.actionError.set('');
    this.confirmSubmitting.set(true);
    this.actionInFlightApplicationId.set(action.applicationId);
    if (API_CONFIG.useBackend) {
      const request = accepting
        ? this.apiMarketplace.acceptApplication(this.loadId, action.applicationId).pipe(timeout(30000))
        : action.type === 'withdraw'
        ? this.apiMarketplace.withdrawApplication(this.loadId, action.applicationId).pipe(timeout(30000))
        : this.apiMarketplace.rejectApplication(this.loadId, action.applicationId);
      request.subscribe({
        next: () => {
          if (accepting) {
            this.finishBooking(action.applicationId);
          } else {
            this.confirmSubmitting.set(false);
            this.confirmAction.set(null);
            this.reloadBackendData();
          }
        },
        error: (error) => {
          this.confirmSubmitting.set(false);
          this.actionInFlightApplicationId.set(null);
          this.actionError.set(apiErrorMessage(error, 'Please refresh the application and try again.'));
          if (accepting) this.reloadBackendData();
          if (action.type === 'withdraw' && [404, 409].includes(error.status)) this.reloadBackendData();
        },
      });
      return;
    }
    setTimeout(() => {
      if (accepting) {
        this.marketplace.acceptApplication(action.applicationId, this.isOwner() ? 'owner' : 'applicant');
      } else {
        this.marketplace.rejectApplication(action.applicationId);
      }
      this.confirmSubmitting.set(false);
      this.actionInFlightApplicationId.set(null);
      this.confirmAction.set(null);
    }, 350);
  }

  protected viewBooking(): void {
    this.router.navigate([this.session.portal().basePath, 'bookings']);
  }

  private mapLoad(load: ApiLoad | undefined): Load | undefined {
    if (!load) return undefined;
    const rawStatus = String(load.status).toLowerCase();
    const status: Load['status'] = rawStatus === 'booked' ? 'Booked'
      : rawStatus === 'in_transit' ? 'In Transit'
      : rawStatus === 'delivered' || rawStatus === 'completed' ? 'Delivered'
      : rawStatus === 'expired' ? 'Expired'
      : rawStatus === 'cancelled' ? 'Cancelled'
      : rawStatus === 'applications_received' ? 'Applications Received' : 'Open';
    return {
      id: load.uuid, loadId: formatLoadReference(load),
      posterKycApproved: load.poster_kyc_approved === true,
      postedBy: this.toPortalRole(load.posted_by_role), postedByName: load.posted_by_name ?? 'Shipper', pickupCity: load.pickup_city, dropCity: load.drop_city,
      material: load.material ?? 'General Cargo', weightTons: load.weight_tons ?? 0,
      vehicleType: (load.vehicle_type ?? 'Open Body Truck') as VehicleType, pickupDate: formatDate(load.pickup_date),
      budget: formatCurrencyAmount(load.budget),
      status,
      applicationsCount: load.applications_count ?? 0, postedAgo: load.created_at ? formatDateTime(load.created_at) : 'Recently posted',
    };
  }

  protected canApplyToLoad(load: Load): boolean {
    if (API_CONFIG.useBackend) return ['open', 'applications_received'].includes(String(this.backendLoad()?.status).toLowerCase());
    return load.status === 'Open' || load.status === 'Applications Received';
  }

  private toPortalRole(role: string | undefined): Load['postedBy'] {
    const normalized = String(role ?? 'shipper').toLowerCase().replace(/[_\s]/g, '-');
    if (normalized.includes('transporter')) return 'transporter';
    if (normalized.includes('truck') || normalized.includes('fleet')) return 'truck-owner';
    if (normalized.includes('company')) return 'company';
    return 'shipper';
  }

  private mapApplication(app: ApiApplication): LoadApplication {
    return {
      applicantKycApproved: app.applicant_kyc_approved === true,
      id: app.uuid, loadId: app.load_uuid, applicantRole: app.applicant_role, applicantName: app.applicant_name,
      vehicleRegNumber: app.vehicle_reg_number, vehicleType: (app.vehicle_type || 'Open Body Truck') as VehicleType,
      availability: app.availability, quotedAmount: `₹${Number(app.quoted_amount).toLocaleString('en-IN')}`,
      acceptedAmount: app.accepted_amount === null || app.accepted_amount === undefined
        ? undefined
        : formatCurrencyAmount(app.accepted_amount),
      status: (app.status.charAt(0).toUpperCase() + app.status.slice(1)) as LoadApplication['status'],
      appliedAgo: app.created_at ? formatDateTime(app.created_at) : 'Recently',
    };
  }

  private formatApplication(app: LoadApplication): LoadApplication {
    return { ...app, appliedAgo: formatDateTime(app.appliedAgo) };
  }

  private formatLoad(load: Load | undefined): Load | undefined {
    return load ? { ...load, pickupDate: formatDate(load.pickupDate), postedAgo: formatDateTime(load.postedAgo) } : undefined;
  }

  protected offersFor(applicationId: string): NegotiationOffer[] {
    if (!API_CONFIG.useBackend) return this.marketplace.getOffersForApplication(applicationId)().map((offer) => ({ ...offer, timestamp: formatDateTime(offer.timestamp) }));
    return (this.backendOffers()[applicationId] ?? []).map((offer) => ({
      id: offer.uuid,
      loadId: offer.load_uuid,
      applicationId: offer.application_uuid,
      by: offer.by_role,
      byName: offer.by_name,
      amount: formatCurrencyAmount(offer.amount),
      timestamp: offer.created_at ? formatDateTime(offer.created_at) : 'Just now',
    }));
  }

  protected offerErrorFor(applicationId: string): string {
    return this.backendOfferErrors()[applicationId] ?? '';
  }

  private loadChatMessages(applicationId: string): void {
    const existingBooking = this.backendBookings().find((item) => item.application_uuid === applicationId);
    if (existingBooking) {
      this.fetchChatMessages(applicationId, existingBooking.uuid);
      return;
    }
    this.chatLoading.set(true);
    this.apiMarketplace.listMarketplaceBookings(this.loadId).subscribe({
      next: (bookings) => {
        const matching = bookings.find((item) => item.application_uuid === applicationId);
        this.backendBookings.set(bookings.filter((booking) => booking.load_uuid === this.loadId));
        if (matching) this.fetchChatMessages(applicationId, matching.uuid);
        else {
          this.chatLoading.set(false);
          this.chatError.set('Chat is unavailable until the accepted booking is ready. Please retry shortly.');
        }
      },
      error: (error) => {
        this.chatLoading.set(false);
        this.chatError.set(apiErrorMessage(error, 'We could not load the conversation. Please retry.'));
      },
    });
  }

  private fetchChatMessages(applicationId: string, bookingUuid: string): void {
    this.chatLoading.set(true);
    this.apiMarketplace.listChatMessages(bookingUuid).subscribe({
      next: (messages) => {
        this.backendChatMessages.update((current) => ({ ...current, [applicationId]: messages }));
        this.chatError.set('');
        this.chatLoading.set(false);
      },
      error: (error) => {
        this.chatLoading.set(false);
        this.chatError.set(apiErrorMessage(error, 'We could not load the conversation. Please retry.'));
      },
    });
  }

  /** Poll only the open conversation so a second participant sees new messages without a reload. */
  private refreshActiveChat(): void {
    const applicationId = this.activeChatApplicationId();
    if (!applicationId || this.chatPollInFlight) return;
    const booking = this.backendBookings().find((item) => item.application_uuid === applicationId);
    if (!booking) return;
    this.chatPollInFlight = true;
    this.apiMarketplace.listChatMessages(booking.uuid).subscribe({
      next: (messages) => {
        this.backendChatMessages.update((current) => ({ ...current, [applicationId]: messages }));
        this.chatPollInFlight = false;
      },
      error: () => { this.chatPollInFlight = false; },
    });
  }

  private mapChatMessage(message: ApiChatMessage): NegotiationMessage {
    const storedName = message.sender_name?.trim();
    const senderName = storedName && !/^transportseva user$/i.test(storedName)
      ? storedName
      : (message.sender_role === 'owner' ? 'Load owner' : 'Provider');
    return {
      id: message.uuid,
      loadId: message.load_uuid,
      applicationId: message.application_uuid,
      sender: message.sender_role,
      senderName,
      senderRoleLabel: message.sender_role_label || (message.sender_role === 'owner' ? 'Load Owner' : 'Provider'),
      text: message.message,
      timestamp: message.created_at ? formatDateTime(message.created_at) : 'Just now',
    };
  }

  protected chatParticipantRole(sender: NegotiationMessage['sender']): string {
    return sender === 'owner' ? 'Load owner' : 'Provider';
  }

  protected latestOfferFor(applicationId: string): NegotiationOffer | undefined {
    const offers = this.offersFor(applicationId);
    return offers.length ? offers[offers.length - 1] : undefined;
  }

  protected latestOfferAmount(application: LoadApplication): string {
    if (application.acceptedAmount) return application.acceptedAmount;
    return this.latestOfferFor(application.id)?.amount ?? application.quotedAmount;
  }

  protected canAcceptLatestOffer(application: LoadApplication): boolean {
    if (!this.canNegotiate(application)) return false;
    const latest = this.latestOfferFor(application.id);
    return !!latest && latest.by === (this.isOwner() ? 'applicant' : 'owner');
  }

  /** Structured negotiation is closed as soon as either party accepts or rejects. */
  protected canNegotiate(application: LoadApplication): boolean {
    return (application.status === 'Pending' || application.status === 'Negotiating') && this.actionInFlightApplicationId() !== application.id;
  }
}
