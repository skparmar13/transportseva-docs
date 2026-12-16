import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ApiDriverDocumentService, DriverDocuments } from '../../../core/api/api-driver-document.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { formatDate } from '../../../core/utils/date-format';

@Component({ selector: 'app-driver-documents', standalone: true, imports: [RouterLink], templateUrl: './driver-documents.component.html', styleUrl: '../../shipper/documents/shipper-documents.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class DriverDocumentsComponent {
  private readonly api = inject(ApiDriverDocumentService);
  private readonly destroy = inject(DestroyRef);
  readonly data = signal<DriverDocuments | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly date = formatDate;
  constructor() { this.load(); }
  load(): void {
    if (this.loading() && this.data()) return;
    this.loading.set(true); this.error.set('');
    this.api.list().pipe(takeUntilDestroyed(this.destroy), finalize(() => this.loading.set(false))).subscribe({
      next: (data: DriverDocuments) => this.data.set(data),
      error: (error: unknown) => { this.data.set(null); this.error.set(apiErrorMessage(error, 'Your driver records could not be loaded.')); },
    });
  }
}
