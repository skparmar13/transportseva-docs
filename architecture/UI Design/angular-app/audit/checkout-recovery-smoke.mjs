// Run after ng build --configuration production --output-path dist/checkout-qa.
import { chromium, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve('dist/checkout-qa/browser');
const origin = 'http://localhost:4317';
const id = '12345678-1234-1234-1234-123456789012';
const browser = await chromium.launch({channel:'chrome', headless:true});
try {
  for (const role of ['shipper','truck-owner','transporter']) {
    const context = await browser.newContext({serviceWorkers:'block'});
    const user = {uuid:'qa-user', email:'qa@example.test', full_name:'QA User',
      role:role === 'shipper' ? 'customer' : role, portal_access_ready:true};
    const target = origin + '/' + role + (role === 'transporter' ? '/requests' : '/bookings') + '?booking=' + id;
    const owner = role === 'shipper';
    const order = {uuid:'qa-token',booking_uuid:id,party_role:owner?'owner':'provider',
      amount:1000,currency:'INR',status:'awaiting_payment',provider_order_id:'qa-provider'};
    const booking = {uuid:id,booking_reference:'TS-QA-RECOVERY',load_uuid:'qa-load',application_uuid:'qa-application',
      viewer_side:order.party_role,gross_freight:19000,status:'awaiting_tokens',workflow:{},
      owner_token_status:'awaiting_payment',provider_token_status:'awaiting_payment',owner_token_amount:1000,provider_token_amount:1000};
    const path = '/api/marketplace-bookings/'+id;
    let reads=0, checkouts=0, verifications=0;
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => {
      if (msg.type()==='error' && !msg.text().startsWith('Failed to load resource')) errors.push(msg.text().slice(0,240));
    });
    await page.addInitScript(() => {
      window.TRANSPORTSEVA_CONFIG = {apiBaseUrl:location.origin+'/api',useBackend:true,paymentProvider:'mock'};
      localStorage.setItem('ts_lang','en');
    });
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const p = url.pathname;
      if (!p.startsWith('/api/')) {
        const file = route.request().isNavigationRequest() ? 'index.csr.html' : p.slice(1);
        if (!/^[\w.-]+$/.test(file) || !existsSync(join(root,file))) return route.fulfill({status:404});
        return route.fulfill({path:join(root,file)});
      }
      const ok = data => route.fulfill({json:{success:true,data}});
      if (p === '/api/auth/login') return ok({user,access_token:'qa-session',refresh_token:'qa-refresh'});
      if (p === '/api/auth/me') return ok(user);
      if (p === path) {
        if (++reads === 1) return route.fulfill({status:503,json:{success:false}});
        return ok(booking);
      }
      if (p === path+'/token-orders') return ok(order);
      if (p === path+'/token-orders/qa-token/checkout') {
        if (++checkouts === 1) return route.abort();
        return ok({order,provider_order_id:order.provider_order_id,payment_session_id:null});
      }
      if (p === path+'/token-orders/qa-token/status') {
        verifications++;
        order.status='paid';
        booking[owner?'owner_token_status':'provider_token_status']='paid';
        return ok({order,payments:[]});
      }
      if (p.startsWith(path+'/')) return route.fulfill({status:404,json:{success:false,message:'Outside checkout fixture'}});
      return ok([]);
    });
    const signIn = async () => {
      await page.locator('input[name=identifier]').fill(user.email,{timeout:8000});
      await page.locator('input[name=password]').fill('SyntheticOnly@123');
      await page.locator('button[type=submit]').click();
      await expect(page).toHaveURL(target);
      await expect(page.getByText('TS-QA-RECOVERY',{exact:false}).first()).toBeVisible();
    };
    const pay = async () => {
      const button = page.getByRole('button',{name:/Pay Booking Token/i}).first();
      await button.scrollIntoViewIfNeeded({timeout:5000});
      await button.click({timeout:5000});
      await page.locator('app-modal button.btn-primary').last().click({timeout:5000});
    };
    try {
      await page.goto(target);
      await signIn();
      expect(reads).toBe(2);
      await pay();
      await expect(page.locator('app-modal [role=alert]')).toBeVisible();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await signIn();
      await pay();
      await expect.poll(()=>verifications).toBe(1);
      await expect(page.locator('app-modal')).toHaveCount(0);
      await page.reload();
      await expect(page.getByText('TS-QA-RECOVERY',{exact:false}).first()).toBeVisible();
      await expect(page.getByRole('button',{name:/Pay Booking Token/i})).toHaveCount(0);
      expect(checkouts).toBe(2);
      expect(verifications).toBe(1);
      expect(errors).toEqual([]);
      console.log(role,'recovered');
    } catch (error) {
      console.error(role,page.url(),await page.locator('app-modal').allTextContents(),(await page.locator('body').innerText()).slice(-350));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
