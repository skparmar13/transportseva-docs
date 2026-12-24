import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../../core/i18n';
import { ApiCareersService, CareerJob, CareerStatus, CareerForm } from '../../../core/api/api-careers.service';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { formatDate } from '../../../core/utils/date-format';

const emptyForm = (): CareerForm => ({ title: { en: '', hi: '' }, department: '', location: '', employmentType: 'Full-time', summary: { en: '', hi: '' }, description: { en: '', hi: '' }, requirements: { en: '', hi: '' }, applicationUrl: '', closingDate: '' });

@Component({
  selector: 'app-careers-management',
  standalone: true, providers: [ApiCareersService],
  imports: [FormsModule, ModalComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './careers-management.component.html',
})
export class CareersManagementComponent {
  protected readonly careers = inject(ApiCareersService);
  constructor() { this.careers.load(true); }
  protected readonly jobs = computed(() => this.careers.jobs().map((job) => ({ ...job, updatedAt: formatDate(job.updatedAt) })));
  protected readonly editingId = signal<string | null>(null);
  protected readonly form = signal<CareerForm>(emptyForm());
  protected readonly formError = signal('');
  protected readonly statusFilter = signal<'All' | CareerStatus>('All');
  protected readonly query = signal('');
  protected readonly publishedCount = computed(() => this.jobs().filter((job) => job.status === 'Published').length);
  protected readonly filteredJobs = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.jobs().filter((job) => (this.statusFilter() === 'All' || job.status === this.statusFilter())
      && (!query || `${job.title.en} ${job.title.hi} ${job.department} ${job.location}`.toLowerCase().includes(query)));
  });

  protected update<K extends keyof CareerForm>(key: K, value: CareerForm[K]): void { this.form.update((form) => ({ ...form, [key]: value })); }
  protected updateLocalized(key: 'title' | 'summary' | 'description' | 'requirements', language: 'en' | 'hi', value: string): void {
    this.form.update((form) => ({ ...form, [key]: { ...form[key], [language]: value } }));
  }
  protected create(): void { this.form.set(emptyForm()); this.formError.set(''); this.editingId.set(''); }
  protected edit(job: CareerJob): void {
    const { id, version: _version, status: _status, updatedAt: _updatedAt, ...form } = job;
    this.form.set(structuredClone(form)); this.formError.set(''); this.editingId.set(id);
  }
  protected cancel(): void { if (this.careers.busy()) return; this.editingId.set(null); this.formError.set(''); }
  protected save(): void {
    const form = this.form();
    if (!form.title.en.trim() || !form.department.trim() || !form.location.trim() || !form.summary.en.trim() || !form.description.en.trim()) {
      this.formError.set('admin.careers.validationRequired'); return;
    }
    const current = this.jobs().find((job) => job.id === this.editingId());
    if (this.editingId() && !current) return;
    this.careers.save(current, 'edit', form, () => this.cancel());
  }
  protected publish(job: CareerJob): void {
    if (!/^https:\/\//i.test(job.applicationUrl)) { this.edit(job); this.formError.set('admin.careers.publishRequiresUrl'); return; }
    if (globalThis.confirm(this.careers.tr('Publish this role on the public careers page?', 'इस पद को सार्वजनिक करियर पेज पर प्रकाशित करें?'))) this.careers.save(job,'publish');
  }
  protected unpublish(job: CareerJob): void { this.careers.save(job,'unpublish'); }
  protected closeJob(job: CareerJob): void { this.careers.save(job,'close'); }
  protected reopen(job: CareerJob): void { this.careers.save(job,'reopen'); }
  protected remove(job: CareerJob): void {
    if (globalThis.confirm(this.careers.tr('Remove this job opening?', 'इस पद को हटाएँ?'))) this.careers.save(job,'remove');
  }
}
