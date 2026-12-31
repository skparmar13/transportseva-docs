import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiMarketplaceService } from '../../../core/api/api-marketplace.service';
import { MyKycComponent } from './my-kyc.component';

describe('Business KYC corrections', () => {
  const profile = {
    business_name: 'QA Logistics', business_type: 'company', pan_last_four: '******234F',
    status: 'rejected', document_name: 'original.pdf', review_note: 'Replace the blurred PAN scan.'
  };

  function render(status: string) {
    const api = jasmine.createSpyObj('marketplace', ['getMarketplaceKyc', 'submitMarketplaceKyc']);
    api.getMarketplaceKyc.and.returnValue(of({ ...profile, status }));
    TestBed.configureTestingModule({ providers: [{ provide: ApiMarketplaceService, useValue: api }] });
    const fixture = TestBed.createComponent(MyKycComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    return { api, fixture, root };
  }

  it('preserves the correction on failure and removes the rejection and form after retry', async () => {
    const { api, fixture, root } = render('rejected');
    await fixture.whenStable();
    expect(root.textContent).toContain(profile.review_note);
    const pan = root.querySelector<HTMLInputElement>('#kyc-pan')!;
    expect(pan.value).toBe('');
    pan.value = 'abcde1234f';
    pan.dispatchEvent(new Event('input'));
    const file = root.querySelector<HTMLInputElement>('#kyc-document')!;
    const transfer = new DataTransfer();
    transfer.items.add(new File(['QA'], 'corrected.pdf', { type: 'application/pdf' }));
    file.files = transfer.files;
    file.dispatchEvent(new Event('change'));
    api.submitMarketplaceKyc.and.returnValues(
      throwError(() => ({ status: 503 })),
      of({ ...profile, status: 'pending', review_note: null, document_name: 'corrected.pdf' })
    );
    const submit = root.querySelector<HTMLButtonElement>('.kyc-form button')!;
    submit.click();
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')).toBeTruthy();
    expect(root.textContent).toContain(profile.review_note);
    submit.click();
    fixture.detectChanges();
    expect(api.submitMarketplaceKyc).toHaveBeenCalledTimes(2);
    const body: FormData = api.submitMarketplaceKyc.calls.mostRecent().args[0];
    expect(body.get('pan_number')).toBe('ABCDE1234F');
    expect((body.get('document') as File).name).toBe('corrected.pdf');
    expect(root.querySelector('.kyc-form')).toBeNull();
    expect(root.textContent).not.toContain(profile.review_note);
    expect(root.textContent).toContain('corrected.pdf');
    expect(root.querySelector('.status-pill')?.textContent).toContain('pending');
  });

  it('does not offer resubmission after approval', () => {
    const { root } = render('approved');
    expect(root.querySelector('.kyc-form')).toBeNull();
    expect(root.textContent).toContain('Your KYC is verified');
    expect(root.textContent).not.toContain(profile.review_note);
  });
});
