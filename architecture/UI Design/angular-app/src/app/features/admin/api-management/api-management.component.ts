import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, timeout } from 'rxjs';
import { ApiClientService, ApiEnvelope } from '../../../core/api/api-client.service';
import { formatDateTime } from '../../../core/utils/date-format';
import { LanguageService, TranslatePipe } from '../../../core/i18n';

interface ApiCredential { id: string; name: string; prefix: string; environment: 'Sandbox' | 'Production'; version: number; created_at: string; last_used_at: string | null; status: 'Active' | 'Revoked'; }

@Component({ selector: 'app-api-management', standalone: true, imports: [FormsModule, ModalComponent, TranslatePipe], changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './api-management.component.html' })
export class ApiManagementComponent {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly lang = inject(LanguageService);
  private readonly path = 'admin/api-credentials';
  readonly date = formatDateTime;
  readonly data = signal<{rows:ApiCredential[]; total:number; active:number; page:number; last_page:number} | null>(null);
  readonly creating = signal(false);
  readonly name = signal('');
  readonly environment = signal<'Sandbox' | 'Production'>('Sandbox');
  readonly issuedSecret = signal<string | null>(null);
  readonly pending = signal<{key:ApiCredential; action:'rotate'|'revoke'} | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly denied = signal(false);
  constructor() { this.load(); }
  tr(en:string, hi:string) { return this.lang.lang() === 'hi' ? hi : en; }
  private run<T>(request:Observable<ApiEnvelope<T>>, done:(data:T)=>void) {
    if (this.busy() || this.denied()) return;
    this.busy.set(true);
    this.error.set('');
    const fail = (code:number) => {
      this.busy.set(false);
      this.creating.set(false);
      this.pending.set(null);
      this.issuedSecret.set(null);
      this.data.set(null);
      this.denied.set(code === 401 || code === 403);
      this.error.set(this.denied() ? this.tr('Access denied.', 'अनुमति नहीं है।') : this.tr(
        'Refresh to check the latest key status before trying again. Rotate any key whose secret was lost.',
        'फिर से प्रयास करने से पहले स्थिति रीफ़्रेश करें। यदि कुंजी खो गई है तो उसे बदलें।'));
    };
    request.pipe(timeout(30000),takeUntilDestroyed(this.destroy)).subscribe({
      next: r => {
        if (!r.success || !r.data) return fail(0);
        this.busy.set(false);
        done(r.data);
      }, error: e => fail(e.status)
    });
  }
  load(page = 1) {
    this.run(this.api.get<NonNullable<ReturnType<typeof this.data>>>(this.path,{page}), data => this.data.set(data));
  }
  openCreate() {
    this.name.set('');
    this.environment.set('Sandbox');
    this.creating.set(true);
  }
  create() {
    const name = this.name().trim();
    if (!name || !this.creating()) return;
    this.run(this.api.post<{secret:string}>(this.path,{name,environment:this.environment()}), result => {
      this.creating.set(false);
      this.data.set(null);
      this.issuedSecret.set(result.secret);
    });
  }
  confirm() {
    const pending = this.pending();
    if (!pending) return;
    const {key,action} = pending;
    const page = this.data()?.page;
    this.run(this.api.patch<{secret?:string}>(this.path+'/'+key.id,{action,version:key.version}), result => {
      this.pending.set(null);
      this.data.set(null);
      if (result.secret) this.issuedSecret.set(result.secret);
      else this.load(page);
    });
  }
  dismiss() {
    this.issuedSecret.set(null);
    this.load();
  }
}
