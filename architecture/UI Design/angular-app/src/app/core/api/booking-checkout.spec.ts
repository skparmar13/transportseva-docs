import { firstValueFrom, of, throwError } from 'rxjs';
import { API_CONFIG } from './api-config';
import { payBookingToken } from './booking-checkout';
import { ApiMarketplaceService, ApiTokenOrder } from './api-marketplace.service';
import { CashfreeCheckoutService } from './cashfree-checkout.service';
import { bookingReturn, expiredBookingReturn } from '../guards/booking-return';

describe('Interrupted booking checkout', () => {
  const id = '12345678-1234-1234-1234-123456789012';
  const order: ApiTokenOrder = { booking_uuid: id, party_role: 'provider', uuid: 'token',
    provider_order_id: 'provider-order', amount: 1000, currency: 'INR', status: 'awaiting_payment' };
  const config = API_CONFIG as { paymentProvider: string };
  const original = config.paymentProvider;
  const checkout = { order, payment_session_id: 'qa-session', provider_order_id: 'provider-order' };
  let api: jasmine.SpyObj<ApiMarketplaceService>;
  let sdk: jasmine.SpyObj<CashfreeCheckoutService>;
  const run = () => firstValueFrom(payBookingToken(api, sdk, id, 'provider'));
  beforeEach(() => {
    config.paymentProvider = 'cashfree';
    api = jasmine.createSpyObj('api', ['createTokenOrder', 'createTokenCheckout', 'verifyTokenPayment']);
    sdk = jasmine.createSpyObj('sdk', ['open']);
    api.createTokenOrder.and.returnValue(of(order));
    api.createTokenCheckout.and.returnValue(of(checkout));
    api.verifyTokenPayment.and.returnValue(of({order: {...order, status:'paid'}, payments: []}));
  });
  afterEach(() => { config.paymentProvider = original; });

  it('resumes the same order after an interrupted window and checks server status', async () => {
    sdk.open.and.returnValues(throwError(() => new Error('closed')), of({}));
    await expectAsync(run()).toBeRejected();
    expect((await run()).status).toBe('paid');
    expect(api.createTokenCheckout.calls.allArgs()).toEqual([[id,'token'],[id,'token']]);
    expect(api.verifyTokenPayment).toHaveBeenCalledOnceWith(id,'token');
  });

  it('does not reopen the payment window when the provider already reports paid', async () => {
    api.createTokenCheckout.and.returnValue(of({...checkout, payment_session_id:null}));
    expect((await run()).status).toBe('paid');
    expect(sdk.open).not.toHaveBeenCalled();
    expect(api.verifyTokenPayment).toHaveBeenCalledOnceWith(id,'token');
  });

  it('uses an already settled order without starting checkout again', async () => {
    api.createTokenOrder.and.returnValue(of({...order,status:'paid'}));
    expect((await run()).status).toBe('paid');
    expect(api.createTokenCheckout).not.toHaveBeenCalled();
  });

  it('rejects a different party, booking or checkout reference', async () => {
    for (const changed of [{party_role:'owner'}, {booking_uuid:'different'}]) {
      api.createTokenOrder.and.returnValue(of({...order,...changed}));
      await expectAsync(run()).toBeRejected();
    }
    api.createTokenOrder.and.returnValue(of(order));
    api.createTokenCheckout.and.returnValue(of({...checkout,provider_order_id:'wrong'}));
    await expectAsync(run()).toBeRejected();
    expect(sdk.open).not.toHaveBeenCalled();
  });

  it('restores only a matching portal and drops unrelated parameters', () => {
    for (const portal of ['shipper','truck-owner','transporter']) {
      const target = '/' + portal + (portal === 'transporter' ? '/requests' : '/bookings') + '?booking=' + id;
      expect(expiredBookingReturn('/'+portal+'/loads/qa','/api/marketplace-bookings/'+id+'/token-orders/t/checkout')).toBe(target);
      expect(bookingReturn(target+'&session=private',portal)).toBe(target);
      expect(bookingReturn(target,'driver')).toBeNull();
    }
    for (const url of ['//other.test','/shipper/bookings?booking=bad','/transporter/bookings','/shipper/../admin']) {
      expect(bookingReturn(url)).toBeNull();
    }
  });
});
