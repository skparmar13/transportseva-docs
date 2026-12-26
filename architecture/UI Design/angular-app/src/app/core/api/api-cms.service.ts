import { DestroyRef, Injectable, inject, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, expand, map, reduce, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
import { LanguageService } from '../i18n';

import type { CmsContent, CmsLanguage } from '../services/cms-mock.service';
export type CmsForm = Omit<CmsContent,'id'|'version'|'status'|'updated'>;
type Action = 'edit'|'publish'|'unpublish'|'remove';
interface CmsPage {rows:CmsContent[];page:number;last_page:number}

// Component-scoped so draft records never share a cache with the public page.
@Injectable()
export class ApiCmsService {
  private readonly api = inject(ApiClientService);
  private readonly destroy = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  readonly content = signal<CmsContent[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly denied = signal(false);
  tr(en:string,hi:string) { return this.language.lang()==='hi' ? hi : en; }

  readonly publishedTestimonials = computed(() => this.content().filter((item) => item.type === 'Testimonial' && item.status === 'Published'));
  readonly publishedBlogPosts = computed(() => this.content().filter((item) => item.type === 'Blog Post' && item.status === 'Published'));
  readonly publishedHelpArticles = computed(() => this.content().filter((item) => item.type === 'Help Article' && item.status === 'Published'));
  readonly publishedAnnouncements = computed(() => this.content().filter((item) => item.type === 'Announcement' && item.status === 'Published'));
  readonly publishedAboutPage = computed(() => this.content().find((item) => item.type === 'Public Page' && item.section === 'About page' && item.status === 'Published'));

  publishedPage(section: string, language: CmsLanguage): CmsContent | undefined {
    return this.content().find((item) => item.type === 'Public Page' && item.section === section && item.status === 'Published' && item.language === language);
  }

  load(staff = false) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.content.set([]);
    const fetchPage = (page:number) => this.api.get<CmsPage>(staff?'admin/cms':'public/cms',{page}).pipe(
      timeout(25000), map(r => {
        if (!r.success || !Array.isArray(r.data?.rows) || r.data.page!==page || !Number.isInteger(r.data.last_page)
          || (!staff && r.data.rows.some(entry => entry.status!=='Published'))) throw new Error('Invalid cms page');
        return r.data;
      }));
    fetchPage(1).pipe(
      expand(result => result.page < result.last_page ? fetchPage(result.page+1) : EMPTY),
      reduce((content,result) => content.concat(result.rows), [] as CmsContent[]),
      takeUntilDestroyed(this.destroy)
    ).subscribe({
      next: content => { this.content.set(content); this.busy.set(false); },
      error: err => this.fail(err.status)
    });
  }

  save(entry: CmsContent | undefined, action: Action, fields?: CmsForm, done?:()=>void) {
    if (this.busy() || this.denied()) return;
    this.busy.set(true);
    this.error.set('');
    const request = entry ? this.api.patch('admin/cms/'+entry.id,{...fields,action,version:entry.version})
      : this.api.post('admin/cms',fields);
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
      this.content.set([]);
      this.denied.set(true);
      this.error.set(this.tr('Access denied.', 'अनुमति नहीं है।'));
    } else if (status===422) {
      this.error.set(this.tr('Check the content, HTTPS image URL and alternative text.', 'सामग्री, HTTPS चित्र लिंक और वैकल्पिक पाठ जाँचें।'));
    } else if (status===409 || status===404) {
      this.error.set(this.tr('Refresh and check for a newer version or an existing published page.', 'रीफ़्रेश करके प्रकाशित पृष्ठ और संस्करण जाँचें।'));
    } else this.error.set(this.tr('Request failed. Refresh to check current content.', 'अनुरोध विफल हुआ। रीफ़्रेश करें।'));
  }
}

@Injectable()
export class PublicCmsService extends ApiCmsService {
  constructor() { super(); this.load(); }
}
