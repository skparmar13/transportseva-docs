import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { SeoService } from '../../../core/seo/seo.service';
import { PublicCmsService } from '../../../core/api/api-cms.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { formatDate } from '../../../core/utils/date-format';

interface BlogPostView {
  id?: string;
  tagKey: string;
  date: string;
  authorKey: string;
  readKey: string;
  titleKey: string;
  descKey: string;
  imageUrl?: string;
  imageAlt?: string;
}

@Component({
  providers: [PublicCmsService],
  selector: 'app-blog',
  standalone: true,
  imports: [RouterLink, IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './blog.component.html',
  styleUrl: './blog.component.scss',
})
export class BlogComponent implements OnInit {
  private readonly seo = inject(SeoService);
  protected readonly cms = inject(PublicCmsService);
  private readonly language = inject(LanguageService);
  protected readonly categories = [
    { value: 'All', labelKey: 'blog.filterAll' },
    { value: 'Industry', labelKey: 'blog.filterIndustry' },
    { value: 'Guides', labelKey: 'blog.filterGuides' },
    { value: 'Product', labelKey: 'blog.filterProduct' },
    { value: 'Company News', labelKey: 'blog.filterCompanyNews' },
  ];
  protected readonly activeCategory = signal('All');
  protected readonly currentPage = signal(1);

  ngOnInit(): void {
    this.seo.update({
      title: 'TransportSeva Blog | Logistics, Freight & Technology Insights',
      description:
        'News, guides and stories on Indian road freight, GST invoicing, GPS tracking, AI route optimization and product updates from the TransportSeva team.',
      url: '/blog',
    });
  }

  protected readonly posts = computed<BlogPostView[]>(() => {
    const selectedLanguage = this.language.lang() === 'hi' ? 'Hindi' : 'English';
    const managed = this.cms.publishedBlogPosts().filter((post) => post.language === selectedLanguage);
    return managed.map((post) => ({ id: post.id, tagKey: post.section, date: post.updated, authorKey: post.author, readKey: Math.max(1, Math.ceil(post.body.split(/\s+/).length / 200)) + (selectedLanguage === 'Hindi' ? ' मिनट' : ' min read'), titleKey: post.title, descKey: post.summary, imageUrl: post.featuredImageUrl, imageAlt: post.imageAlt }));
  });
  protected readonly filteredPosts = computed(() => {
    const category = this.activeCategory();
    return category === 'All' ? this.posts() : this.posts().filter((post) => post.tagKey.toLowerCase() === category.toLowerCase());
  });
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredPosts().length / 6)));
  protected readonly pageNumbers = computed(() => Array.from({ length: this.pageCount() }, (_, index) => index + 1));
  protected readonly visiblePosts = computed(() => this.filteredPosts().slice((this.currentPage() - 1) * 6, this.currentPage() * 6));

  protected date(value: string): string { return formatDate(value); }

  protected setCategory(category: string): void { this.activeCategory.set(category); this.currentPage.set(1); }
  protected setPage(page: number): void { if (page >= 1 && page <= this.pageCount()) this.currentPage.set(page); }
}
