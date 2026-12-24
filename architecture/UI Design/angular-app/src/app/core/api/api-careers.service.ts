import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, expand, map, reduce, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
import { LanguageService } from '../i18n';

export type CareerStatus = 'Draft' | 'Published' | 'Closed';
export interface CareerJob {
  id: string;
  version?: number;
  title: { en: string; hi: string };
  department: string;
  location: string;
  employmentType: string;
  summary: { en: string; hi: string };
  description: { en: string; hi: string };
  requirements: { en: string; hi: string };
  applicationUrl: string;
  closingDate: string;
  status: CareerStatus;
  updatedAt: string;
}

export type CareerForm = Omit<CareerJob,'id'|'version'|'status'|'updatedAt'>;
type Action = 'edit'|'publish'|'unpublish'|'close'|'reopen'|'remove';
interface JobPage {rows:CareerJob[];page:number;last_page:number}

// Component-scoped so draft records never share a cache with the public page.
@Injectable()
export class ApiCareersService {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  readonly jobs = signal<CareerJob[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly denied = signal(false);
  tr(en:string,hi:string) { return this.language.lang()==='hi' ? hi : en; }

  load(staff = false) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.jobs.set([]);
    const fetchPage = (page:number) => this.api.get<JobPage>(staff?'admin/careers':'public/careers',{page}).pipe(
      timeout(25000), map(r => {
        if (!r.success || !Array.isArray(r.data?.rows) || r.data.page!==page || !Number.isInteger(r.data.last_page)
          || (!staff && r.data.rows.some(job => job.status!=='Published'))) throw new Error('Invalid careers page');
        return r.data;
      }));
    fetchPage(1).pipe(
      expand(result => result.page < result.last_page ? fetchPage(result.page+1) : EMPTY),
      reduce((jobs,result) => jobs.concat(result.rows), [] as CareerJob[]),
      takeUntilDestroyed(this.destroy)
    ).subscribe({
      next: jobs => { this.jobs.set(jobs); this.busy.set(false); },
      error: err => this.fail(err.status)
    });
  }

  save(job: CareerJob | undefined, action: Action, fields?: CareerForm, done?:()=>void) {
    if (this.busy() || this.denied()) return;
    this.busy.set(true);
    this.error.set('');
    const request = job ? this.api.patch('admin/careers/'+job.id,{...fields,action,version:job.version})
      : this.api.post('admin/careers',fields);
    request.pipe(timeout(25000),takeUntilDestroyed(this.destroy)).subscribe({
      next: r => {
        if (!r.success) return this.fail(0);
        this.busy.set(false);
        done?.();
        this.load(true);
      },
      error: err => this.fail(err.status)
    });
  }

  private fail(status:number) {
    this.busy.set(false);
    if (status===403 || status===401) {
      this.jobs.set([]);
      this.denied.set(true);
      this.error.set(this.tr('Access denied.', 'अनुमति नहीं है।'));
    } else if (status===422) {
      this.error.set(this.tr('Check the required fields, HTTPS link and closing date.', 'आवश्यक जानकारी, HTTPS लिंक और अंतिम तिथि जाँचें।'));
    } else if (status===409 || status===404) {
      this.error.set(this.tr('This opening changed. Refresh before editing again.', 'पद की जानकारी बदली है। फिर से संपादित करने से पहले रीफ़्रेश करें।'));
    } else this.error.set(this.tr('Request failed. Refresh to check current openings.', 'अनुरोध विफल हुआ। वर्तमान पद देखने के लिए रीफ़्रेश करें।'));
  }
}
