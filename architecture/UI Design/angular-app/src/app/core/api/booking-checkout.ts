import { map, of, switchMap, timeout } from 'rxjs';
import { API_CONFIG } from './api-config';
import { ApiMarketplaceService, ApiTokenOrder } from './api-marketplace.service';
import { CashfreeCheckoutService } from './cashfree-checkout.service';

// Recover from the authenticated order. Never persist SDK sessions or browser payment details.
export function payBookingToken(api: ApiMarketplaceService, sdk: CashfreeCheckoutService,
  booking: string, party: 'owner' | 'provider') {
  const validate = (order: ApiTokenOrder, expected?: string) => {
    if (!order.uuid || order.booking_uuid !== booking || order.party_role !== party
      || (expected && order.uuid !== expected)) throw new Error('Token order changed. Refresh this booking.');
    return order;
  };
  return api.createTokenOrder(booking).pipe(
    timeout(30000),
    switchMap(order => {
      validate(order);
      if (order.status === 'paid') return of(order);
      if (order.status !== 'awaiting_payment') throw new Error('Token is no longer payable.');
      return api.createTokenCheckout(booking, order.uuid).pipe(
        timeout(30000),
        switchMap(checkout => {
          const current = validate(checkout.order, order.uuid);
          if (current.status === 'paid') return of(current);
          if (current.status !== 'awaiting_payment' || !checkout.provider_order_id
            || current.provider_order_id !== checkout.provider_order_id
            || (order.provider_order_id && order.provider_order_id !== checkout.provider_order_id)) {
            throw new Error('Checkout reference changed.');
          }
          const verify = () => api.verifyTokenPayment(booking, order.uuid).pipe(
            timeout(30000), map(result => validate(result.order, order.uuid)));
          if (checkout.payment_session_id === null || API_CONFIG.paymentProvider === 'mock') return verify();
          return sdk.open(checkout.payment_session_id).pipe(switchMap(verify));
        }),
      );
    }),
  );
}
