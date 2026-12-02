import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { API_CONFIG } from '../../../core/api/api-config';
import { ApiShipperDocumentService, PodDocumentStatus } from '../../../core/api/api-shipper-document.service';
import { LanguageService } from '../../../core/i18n';
import { formatDateTime } from '../../../core/utils/date-format';
import { documentCopy } from './document-portal';
import { ConsignmentListComponent } from '../../consignments/consignment-list.component';
import { TransportDocumentListComponent } from '../../consignments/transport-document-list.component';
import { transportDocumentLabel } from '../../../core/api/api-transport-document.service';

@Component({
  selector: 'app-shipper-documents', standalone: true, imports: [FormsModule, RouterLink, ConsignmentListComponent, TransportDocumentListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './shipper-documents.component.html',
  styleUrl: './shipper-documents.scss',
})
export class ShipperDocumentsComponent {
  private readonly api = inject(ApiShipperDocumentService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly language = inject(LanguageService);
  protected documentLabel(kind:string){return transportDocumentLabel(kind,this.language.lang());}
  private readonly route = inject(ActivatedRoute);
  protected readonly truckOwner = this.route.snapshot.data?.['documentPortal'] === 'truck-owner';
  protected readonly transporter = this.route.snapshot.data?.['documentPortal'] === 'transporter';
  protected readonly basePath = this.transporter ? '/transporter' : this.truckOwner ? '/truck-owner' : '/shipper';
  protected readonly bookingPath = this.transporter ? 'requests' : 'bookings';
  protected readonly copy = computed(() => documentCopy(this.language.lang(), this.truckOwner, this.transporter));
  protected readonly dateTime = formatDateTime;
  protected readonly data = signal<AwaitedDocumentPage | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly downloading = signal('');
  protected readonly downloadError = signal('');
  protected readonly tab = signal<'pods' | 'kyc' | 'consignments' | 'trip-files'>(this.route.snapshot.queryParamMap.get('tab') === 'trip-files' ? 'trip-files' : this.route.snapshot.queryParamMap.get('tab') === 'consignments' ? 'consignments' : this.route.snapshot.queryParamMap.get('tab') === 'kyc' ? 'kyc' : 'pods');
  protected readonly tripFileLabel=computed(()=>this.language.lang()==='hi'?'यात्रा की सहायक फ़ाइलें':'Supporting trip files');
  protected readonly consignmentLabel=computed(()=>this.language.lang()==='hi'?'LR / GR दस्तावेज़':'LR / GR documents');
  protected readonly status = signal<PodDocumentStatus | 'all'>('all');
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly statuses = ['all', 'pending_approval', 'approved', 'approved_with_exceptions', 'under_exception_review', 'rejected', 'other'] as const;
  constructor() { this.load(); }

  protected load(page = 1): void {
    if (this.loading() || this.downloading()) return;
    this.page.set(page); this.loading.set(true); this.error.set(''); this.data.set(null); this.downloadError.set('');
    if (!API_CONFIG.useBackend) { this.loading.set(false); this.error.set(this.copy().offline); return; }
    this.api.list(page, this.status(), this.search().trim()).pipe(timeout(25_000), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => { this.data.set(data); this.loading.set(false); },
      error: () => { this.loading.set(false); this.error.set(this.copy().failed); },
    });
  }

  protected download(kind: 'pod' | 'kyc', uuid: string, name: string | null, available: boolean): void {
    if (!available || this.downloading() || this.loading()) return;
    this.downloading.set(kind + ':' + uuid); this.downloadError.set('');
    this.api.download(kind, uuid).pipe(timeout(45_000), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob); const link = this.document.createElement('a');
        link.href = url; link.download = (name || 'document').replace(/[\\/\u0000-\u001f\u007f]/g, '_').slice(0, 180);
        link.click(); URL.revokeObjectURL(url); this.downloading.set('');
      },
      error: () => { this.downloading.set(''); this.downloadError.set(this.copy().downloadFailed); },
    });
  }
}
type AwaitedDocumentPage = ReturnType<ApiShipperDocumentService['list']> extends import('rxjs').Observable<infer T> ? T : never;
