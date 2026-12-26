import { PublicCmsService } from '../../../core/api/api-cms.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, startWith, switchMap, timeout } from 'rxjs';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { SeoService } from '../../../core/seo/seo.service';
import { MarketplaceMockService } from '../../../core/services/marketplace-mock.service';
import { Load } from '../../../core/models/marketplace.model';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiLoad, ApiMarketplaceService } from '../../../core/api/api-marketplace.service';
import { ApiMarketplaceReview, ApiReviewService } from '../../../core/api/api-review.service';
import { formatLoadReference } from '../../../core/utils/load-reference';
import { formatDate, formatDateTime } from '../../../core/utils/date-format';

type ReviewFeed = { status: 'loading' | 'ready' | 'error'; reviews: ApiMarketplaceReview[] };
type LoadFeed = { status: 'loading' | 'ready' | 'error'; loads: ApiLoad[] };

@Component({ providers: [PublicCmsService],
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit {
  private readonly seo = inject(SeoService);
  private readonly marketplace = inject(MarketplaceMockService);
  private readonly apiMarketplace = inject(ApiMarketplaceService);
  private readonly apiReviews = inject(ApiReviewService);
  private readonly loadRefresh = new Subject<void>();
  protected readonly loadFeed = toSignal(
    this.loadRefresh.pipe(startWith(undefined), switchMap(() => API_CONFIG.useBackend
      ? this.apiMarketplace.listRecentLoads(20).pipe(
        timeout({ first: 30_000 }),
        map((loads): LoadFeed => ({ status: 'ready', loads })),
        startWith<LoadFeed>({ status: 'loading', loads: [] }),
        catchError(() => of<LoadFeed>({ status: 'error', loads: [] })),
      )
      : of<LoadFeed>({ status: 'ready', loads: [] }))),
    { initialValue: { status: 'loading', loads: [] } as LoadFeed },
  );
  private readonly reviewRefresh = new Subject<void>();
  protected readonly reviewFeed = toSignal(
    this.reviewRefresh.pipe(startWith(undefined), switchMap(() => API_CONFIG.useBackend
      ? this.apiReviews.listPublic(6).pipe(
        map((reviews): ReviewFeed => ({ status: 'ready', reviews })),
        startWith<ReviewFeed>({ status: 'loading', reviews: [] }),
        catchError(() => of<ReviewFeed>({ status: 'error', reviews: [] })),
      )
      : of<ReviewFeed>({ status: 'ready', reviews: [] }))),
    { initialValue: { status: 'loading', reviews: [] } as ReviewFeed },
  );
  protected readonly sourceQuery = signal('');
  protected readonly destinationQuery = signal('');
  protected readonly vehicleTypeFilter = signal('All');
  protected readonly previewLimit = signal(10);
  protected readonly publicVehicleTypes = computed(() => [...new Set(this.publicLoads().map((load) => load.vehicleType))].sort());
  protected readonly publicLoads = computed(() => (API_CONFIG.useBackend ? this.loadFeed().loads.map((load) => this.mapBackendLoad(load)) : this.marketplace.loads())
    .filter((load) => load.status === 'Open' || load.status === 'Applications Received')
    .sort((a, b) => this.postedMinutesAgo(a.postedAgo) - this.postedMinutesAgo(b.postedAgo)));
  protected readonly visiblePublicLoads = computed(() => {
    const source = this.sourceQuery().trim().toLowerCase();
    const destination = this.destinationQuery().trim().toLowerCase();
    const vehicle = this.vehicleTypeFilter();
    return this.publicLoads().filter((load) => load.pickupCity.toLowerCase().includes(source)
      && load.dropCity.toLowerCase().includes(destination)
      && (vehicle === 'All' || load.vehicleType === vehicle)).slice(0, this.previewLimit());
  });

  ngOnInit(): void {
    this.seo.update({
      title: 'TransportSeva | Freight Marketplace',
      description: 'Post loads, compare offers, manage bookings and review proof of delivery.',
      url: '/',
    });
    this.seo.setJsonLd('org-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'TransportSeva',
      url: 'https://www.transportseva.com',
      logo: 'https://www.transportseva.com/images/logo.png',
    });
  }

  protected readonly services = [
    { icon: 'i-box', key: 'post' },
    { icon: 'i-truck', key: 'offer' },
    { icon: 'i-route', key: 'trip' },
    { icon: 'i-doc', key: 'proof' },
  ];
  // Public API is moderation-filtered. Never substitute local CMS/sample reviews,
  // including while loading, on failure, in prototype mode or during SSR.
  protected readonly cms = inject(PublicCmsService);
  protected readonly stories = computed(() => this.cms.publishedTestimonials().filter(item => item.language === this.cms.tr('English','Hindi')));
  protected readonly testimonials = computed(() => this.reviewFeed().reviews
    .filter((review) => (!review.status || review.status === 'approved')
      && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5)
    .map((review) => ({ ...review, stars: '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating),
      roleKey: review.reviewer_role === 'shipper' ? 'testi.shipper' : 'testi.truckOwner' })));

  protected retryReviews(): void {
    if (this.reviewFeed().status === 'error') this.reviewRefresh.next();
  }
  protected retryLoads(): void {
    if (this.loadFeed().status === 'error') this.loadRefresh.next();
  }
  protected clearLoadFilters(): void {
    this.sourceQuery.set('');
    this.destinationQuery.set('');
    this.vehicleTypeFilter.set('All');
  }

  protected setPreviewLimit(value: string): void { this.previewLimit.set(Number(value) === 20 ? 20 : 10); }
  protected loadBudget(load: Load): string { return load.budget; }

  private mapBackendLoad(load: ApiLoad): Load {
    const status = String(load.status).toLowerCase();
    return {
      id: load.uuid,
      loadId: formatLoadReference(load),
      postedBy: 'shipper',
      postedByName: 'TransportSeva customer',
      pickupCity: load.pickup_city,
      dropCity: load.drop_city,
      material: load.material ?? 'General Cargo',
      weightTons: load.weight_tons ?? 0,
      vehicleType: (load.vehicle_type ?? 'Open Body Truck') as Load['vehicleType'],
      pickupDate: formatDate(load.pickup_date),
      budget: typeof load.budget === 'number' ? `₹${load.budget.toLocaleString('en-IN')}` : '₹0',
      status: status.includes('application') ? 'Applications Received' : 'Open',
      applicationsCount: load.applications_count ?? 0,
      postedAgo: load.created_at ? formatDateTime(load.created_at) : 'Recently posted',
    };
  }

  private postedMinutesAgo(value: string): number {
    if (/just now/i.test(value)) return 0;
    const match = value.match(/(\d+)\s*(minute|hour|day)/i);
    if (!match) return Number.MAX_SAFE_INTEGER;
    const count = Number(match[1]);
    return match[2].toLowerCase().startsWith('minute') ? count : match[2].toLowerCase().startsWith('hour') ? count * 60 : count * 1440;
  }
}
