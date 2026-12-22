import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { timeout } from 'rxjs';
import { ApiClientService } from '../../../core/api/api-client.service';
import { LanguageService } from '../../../core/i18n';
import { formatDate } from '../../../core/utils/date-format';

type Source = 'accounts' | 'fleet';

interface Driver {
  uuid: string;
  name: string;
  email?: string | null;
  phone: string | null;
  status: string;
  owner?: string | null;
  license_expiry?: string | null;
  created_at: string | null;
}

interface DriverPage { source: Source; rows: Driver[]; page: number; last_page: number; total: number }

@Component({
  selector: 'app-driver-management', standalone: true, imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './driver-management.component.html',
  styles: [`
    form, .paging { display:flex; align-items:end; flex-wrap:wrap; gap:12px }
    label { display:grid; gap:6px; flex:1 1 240px }
    input { padding:10px; border:1px solid #bac6d4; border-radius:8px; min-width:0 }
    .directory { margin-top:18px; padding:18px; overflow:auto }
    table { width:100%; border-collapse:collapse; text-align:left }
    th, td { padding:12px 8px; border-bottom:1px solid #dfe5ec; overflow-wrap:anywhere }
    .paging { align-items:center; justify-content:space-between; margin-top:16px }
    @media(max-width:680px) {
      thead { position:absolute; clip-path:inset(100%) }
      tr { display:block; padding:12px 0; border-bottom:1px solid #dfe5ec }
      td { display:grid; grid-template-columns:32% 1fr; padding:5px 0; border:0 }
      td::before { content:attr(data-label); font-weight:600 }
    }
  `]
})
export class DriverManagementComponent {
  source: Source = 'accounts';
  switchSource(source: Source) {
    if (this.busy() || source === this.source) return;
    this.source = source;
    this.submit('');
  }
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  readonly result = signal<DriverPage | null>(null);
  readonly busy = signal(false);
  readonly error = signal<'' | 'denied' | 'failed'>('');
  readonly date = formatDate;
  draft = '';
  private search = '';
  private page = 1;

  constructor() { this.load(1); }
  tr(en: string, hi: string) { return this.language.lang() === 'hi' ? hi : en; }
  status(value: string) {
    const labels: Record<string, string> = {
      available: this.tr('Available','उपलब्ध'), unavailable: this.tr('Unavailable','अनुपलब्ध'),
      active: this.tr('Active', 'सक्रिय'), inactive: this.tr('Inactive', 'निष्क्रिय'),
      suspended: this.tr('Suspended', 'निलंबित'), deactivated: this.tr('Deactivated', 'बंद')
    };
    return labels[value] ?? value;
  }
  submit(term: string) {
    if (this.busy()) return;
    this.search = this.draft = term.trim();
    this.load(1);
  }
  load(page = this.page) {
    if (this.busy()) return;
    this.page = page;
    this.busy.set(true);
    this.result.set(null);
    this.error.set('');
    this.api.get<DriverPage>('admin/drivers', {source: this.source, page, ...(this.search ? {search: this.search} : {})})
      .pipe(timeout(30000), takeUntilDestroyed(this.destroy)).subscribe({
        next: ({success, data}) => {
          this.busy.set(false);
          if (!success || !Array.isArray(data?.rows) || data.source !== this.source || data.page !== page || !Number.isInteger(data.last_page)
            || data.last_page < 1 || !Number.isInteger(data.total) || data.total < 0) {
            this.error.set('failed');
          } else if (page > data.last_page) this.load(data.last_page);
          else this.result.set(data);
        },
        error: err => {
          this.busy.set(false);
          if (err.status === 403) this.draft = this.search = '';
          this.error.set(err.status === 403 ? 'denied' : 'failed');
        }
      });
  }
}
