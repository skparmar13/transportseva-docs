import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ApiFleetComplianceService, FleetReadiness, ReadinessRow } from '../../../core/api/api-fleet-compliance.service';
import { LanguageService } from '../../../core/i18n';
import { SessionService } from '../../../core/services/session.service';

const labels: Record<string, [string,string]> = {
  vehicle:['Vehicle','वाहन'], driver:['Driver','ड्राइवर'], assigned:['Assigned','आवंटित'],
  inactive:['Inactive','निष्क्रिय'], available:['Available','उपलब्ध'], maintenance:['Maintenance','रखरखाव'],
  on_trip:['On trip','यात्रा पर'], missing:['Not submitted','जमा नहीं किया'], pending:['Under review','समीक्षाधीन'],
  rejected:['Rejected','अस्वीकृत'], revoked:['Revoked','निरस्त'], expired:['Expired','समाप्त'],
  blocked:['Review required','समीक्षा आवश्यक'], expiring:['Expires within 30 days','30 दिनों में समाप्त'],
  valid:['Valid','मान्य'], licence:['Driving licence','ड्राइविंग लाइसेंस'], rc:['Registration','पंजीकरण'],
  insurance:['Insurance','बीमा'], permit:['Permit','परमिट'], fitness:['Fitness','फिटनेस'], puc:['PUC','पीयूसी'],
  all:['All assets','सभी वाहन और ड्राइवर'], ready:['Ready for assignment','आवंटन के लिए तैयार'],
  attention:['Documents blocking readiness','दस्तावेज़ों में बाधा']
};

@Component({
  standalone:true, imports:[RouterLink], changeDetection:ChangeDetectionStrategy.OnPush,
  templateUrl:'./fleet-readiness.component.html',
  styles:[`
    .kpi-card { text-align:left; cursor:pointer; color:inherit; font:inherit }
    .kpi-card[aria-pressed=true] { outline:2px solid var(--color-primary,#1559af); outline-offset:-2px }
    .filters { display:flex; gap:12px; margin:18px 0; flex-wrap:wrap }
    .filters input { flex:1 1 220px } .filters select { width:auto }
    .assets { display:grid; gap:12px; grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr)) }
    article { padding:18px; overflow-wrap:anywhere } h2 { font-size:1.05rem; margin:6px 0 }
    .warn { color:#a34210 } .ok { color:#08704b }
    ul { padding-left:18px; margin:8px 0 } li { margin:4px 0 }
    summary { cursor:pointer } details { margin-top:12px }
  `]
})
export class FleetReadinessComponent {
  private readonly api = inject(ApiFleetComplianceService);
  private readonly session = inject(SessionService);
  private readonly lang = inject(LanguageService);
  private readonly destroy = inject(DestroyRef);
  readonly data = signal<FleetReadiness|null>(null);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly filter = signal('all');
  readonly kind = signal('');
  readonly search = signal('');
  readonly groups = ['all','ready','expiring','attention'];
  readonly rows = computed(() => [...(this.data()?.rows ?? [])].sort((a,b) =>
    (a.next_expiry ?? '9999').localeCompare(b.next_expiry ?? '9999') || a.label.localeCompare(b.label)));
  readonly counts = computed(() => Object.fromEntries(this.groups.map(g => [g,this.rows().filter(r => this.matches(r,g)).length])));
  readonly visible = computed(() => this.rows().filter(r => this.matches(r,this.filter()) &&
    (!this.kind() || r.kind === this.kind()) && r.label.toLowerCase().includes(this.search().trim().toLowerCase())));
  constructor() { this.load(); }
  tr(en:string,hi:string) { return this.lang.lang()==='hi' ? hi : en; }
  label(key:string) { return labels[key]?.[this.lang.lang()==='hi'?1:0] ?? key; }
  date(value:string) { return value.split('-').reverse().join('/'); }
  dates(row:ReadinessRow) { return Object.entries(row.expiries).sort((a,b) => a[1].localeCompare(b[1])); }
  link(row:ReadinessRow) {
    const owner = this.session.role()==='truck-owner';
    const path = row.kind==='driver' ? (owner?'drivers':'fleet/drivers') : (owner?'vehicles':'fleet');
    return this.session.portal().basePath + '/' + path + '/' + row.uuid;
  }
  private matches(row:ReadinessRow, group:string) {
    if (group==='ready') return row.ready;
    if (group==='attention') return !['valid','expiring'].includes(row.state);
    return group==='all' || row.state===group;
  }
  load() {
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    this.data.set(null);
    this.api.readiness().pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => {this.data.set(data); this.busy.set(false);},
      error: () => {this.failed.set(true); this.busy.set(false);}
    });
  }
}
