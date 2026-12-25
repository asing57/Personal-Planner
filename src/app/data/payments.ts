import { Injectable } from '@angular/core';
import type { OfferId, Purchase } from '../core/plan/plan';
import { check, supabase } from './supabase/client';

export interface Order {
  orderId: string;
  /** Razorpay's public test key id. */
  keyId: string;
  amount: number;
  currency: string;
}
interface PaymentResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}
interface Checkout {
  open(): void;
}
type CheckoutMaker = new (options: Record<string, unknown>) => Checkout;

const CHECKOUT = 'https://checkout.razorpay.com/v1/checkout.js';

/** Orders are made and checked by Edge Functions. This only opens Razorpay's own payment window. */
@Injectable({ providedIn: 'root' })
export class Payments {
  async purchases(): Promise<Purchase[]> {
    const db = await supabase();
    const rows = check(await db.from('purchases').select('offer, status, paid_at, expires_at')) as {
      offer: OfferId;
      status: Purchase['status'];
      paid_at: string;
      expires_at: string;
    }[];
    return rows.map((row) => ({
      offer: row.offer,
      status: row.status,
      paidAt: row.paid_at,
      expiresAt: row.expires_at,
    }));
  }

  /** "pending" means Razorpay has not finished yet. Its own message to the server completes it. */
  async buy(offer: OfferId, email: string): Promise<'paid' | 'pending' | 'closed'> {
    const db = await supabase();
    const [order] = await Promise.all([
      db.functions.invoke('create-order', { body: { offer } }).then(check) as Promise<Order>,
      loadCheckout(),
    ]);
    const result = await new Promise<PaymentResult | null>((resolve) => {
      const Razorpay = (window as unknown as { Razorpay: CheckoutMaker }).Razorpay;
      new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'Personal Planner',
        prefill: { email },
        handler: resolve,
        modal: { ondismiss: () => resolve(null) },
      }).open();
    });
    if (!result) return 'closed';
    const answer = check(await db.functions.invoke('verify-payment', { body: result }));
    return (answer as { status: 'paid' | 'pending' }).status;
  }
}

function loadCheckout(): Promise<void> {
  if ('Razorpay' in window) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('Checkout did not load'));
    };
    document.head.append(script);
  });
}
