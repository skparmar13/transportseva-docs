import { toSignal } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { LanguageService } from '../../../core/i18n/language.service';
import { SeoService } from '../../../core/seo/seo.service';
import { PublicCmsService } from '../../../core/api/api-cms.service';
import { formatDate } from '../../../core/utils/date-format';

@Component({
  providers: [PublicCmsService],
  selector: 'app-blog-post',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './blog-post.component.html',
  styleUrl: './blog-post.component.scss',
})
export class BlogPostComponent {
  private readonly seo = inject(SeoService);
  private readonly language = inject(LanguageService);
  protected readonly cms = inject(PublicCmsService);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly articleId = computed(() => this.params()?.get('id'));
  protected readonly managedPost = computed(() => this.cms.publishedBlogPosts().find(post =>
    post.id === this.articleId() && post.language === (this.language.lang() === 'hi' ? 'Hindi' : 'English')));
  protected readonly date = formatDate;

  constructor() {
    effect(() => {
      const post = this.managedPost();
      this.seo.update(post ? { title: post.seoTitle || post.title, description: post.seoDescription || post.summary,
        url: '/blog-post?id=' + post.id, type: 'article' } :
        { title: 'TransportSeva Blog', description: '', url: '/blog' });
    });
  }
}
