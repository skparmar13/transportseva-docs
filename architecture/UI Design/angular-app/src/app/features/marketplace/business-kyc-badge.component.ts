import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n';

@Component({
  selector: 'app-business-kyc-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="status-pill status-delivered" data-business-kyc
      [title]="language.lang() === 'hi' ? 'केवल खाते की व्यावसायिक पहचान की जाँच हुई है। वाहन, माल या भुगतान की गारंटी नहीं है।' :
        'Business identity was reviewed for this account. This does not guarantee a vehicle, load or payment.'">
      {{ language.lang() === 'hi' ? 'व्यावसायिक KYC स्वीकृत' : 'Business KYC approved' }}
    </span>
  `,
  styles: [':host { display:inline-block; margin:3px 6px; vertical-align:middle }'],
})
export class BusinessKycBadgeComponent {
  readonly language = inject(LanguageService);
}
