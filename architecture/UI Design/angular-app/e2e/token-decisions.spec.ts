import { test, expect } from '@playwright/test';

for (const [role, side, decision] of [['shipper','owner','refund'],['truck-owner','provider','retain']]) {
  test(role+' sees a recorded token decision separately from payment status', async ({page,baseURL}) => {
    test.skip(baseURL !== 'http://localhost:4311','Local production build only');
    await page.addInitScript(() => localStorage.setItem('transportseva.access_token','fixture-only'));
    const now = new Date().toISOString();
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      const reply = (data:unknown) => route.fulfill({json:{success:true,data}});
      if (path === '/api/auth/me') return reply({uuid:'qa-'+role,role,status:'active',
        email:'qa@example.test',full_name:'QA User',profile_completed_at:now,email_verified_at:now});
      if (path === '/api/account/booking-tokens') return reply({page:1,last_page:1,total:1,rows:[{
        uuid:'token-'+side,booking_uuid:'booking',booking_reference:'QA-CANCEL',party_role:side,
        amount:'1000.00',currency:'INR',status:'paid',refund_status:null,refund_amount:null,
        admin_decision:decision,decision_at:now,created_at:now,updated_at:now
      }]});
      return reply([]);
    });
    await page.goto('/'+role+'/payments/tokens');
    const card = page.locator('[data-token-order]').filter({hasText:'QA-CANCEL'});
    await expect(card.locator('.status-pill')).toHaveText('Paid');
    await expect(card.locator('[data-token-decision]')).toContainText(side==='owner'?'Refund':'Retain');
    await expect(card.locator('[data-refund]')).toHaveCount(0);
  });
}
