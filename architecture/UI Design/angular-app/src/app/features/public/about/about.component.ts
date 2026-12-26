import { ChangeDetectionStrategy, Component, effect, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { SeoService } from '../../../core/seo/seo.service';
import { PublicCmsService } from '../../../core/api/api-cms.service';
import { LanguageService } from '../../../core/i18n/language.service';

@Component({
  providers: [PublicCmsService],
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
})
export class AboutComponent {
  private readonly seo = inject(SeoService);
  protected readonly cms = inject(PublicCmsService);
  private readonly language = inject(LanguageService);
  protected readonly managedPage = computed(() => this.cms.publishedPage('About page', this.language.lang() === 'hi' ? 'Hindi' : 'English'));

  constructor() {
    effect(() => {
      const page = this.managedPage();
      this.seo.update({
        title: page?.seoTitle || page?.title || this.cms.tr('About TransportSeva', 'TransportSeva के बारे में'),
        description: page?.seoDescription || page?.summary || this.cms.tr('Find loads and manage freight bookings on TransportSeva.', 'TransportSeva पर लोड खोजें और माल ढुलाई की बुकिंग संभालें।'),
        url: '/about',
      });
    });
  }

  protected readonly values = signal([
    { icon: 'i-target', titleKey: 'about.value1.title', descKey: 'about.value1.desc' },
    { icon: 'i-shield', titleKey: 'about.value2.title', descKey: 'about.value2.desc' },
    { icon: 'i-users', titleKey: 'about.value3.title', descKey: 'about.value3.desc' },
    { icon: 'i-trending-up', titleKey: 'about.value4.title', descKey: 'about.value4.desc' },
  ]);

}
