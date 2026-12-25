import { describe, expect, it, vi } from 'vitest';
import {
  createOrder,
  handleWebhook,
  Offer,
  Purchase,
  PurchaseStore,
  readSettings,
  sign,
  verifyPayment,
} from '../../supabase/functions/_shared/payments';

const now = new Date('2026-12-25T10:00:00Z');
const env = {
  PAID_PLAN_ENABLED: 'true',
  RAZORPAY_KEY_ID: 'rzp_test_1',
  RAZORPAY_KEY_SECRET: 'key',
  RAZORPAY_WEBHOOK_SECRET: 'hook',
};
const settings = (change: Record<string, string> = {}) =>
  readSettings((name) => ({ ...env, ...change })[name as keyof typeof env]);

function shop(change: Partial<Purchase> = {}, recentOrders = 0) {
  const row: Purchase = {
    user_id: 'a',
    offer: 'year',
    amount: 49_900,
    status: 'created',
    razorpay_order_id: 'order_1',
    expires_at: null,
    ...change,
  };
  const store = {
    paidBy: async () => (row.status === 'paid' ? [row] : []),
    countSince: async () => recentOrders,
    add: vi.fn(async () => undefined),
    find: async (id: string) => (id === row.razorpay_order_id ? row : null),
    markPaid: vi.fn(async (_o: string, _p: string, _at: string, expires: string | null) => {
      Object.assign(row, { status: 'paid', expires_at: expires });
    }),
    markRefunded: vi.fn(async () => {
      row.status = 'refunded';
    }),
  } satisfies PurchaseStore;
  return { row, store };
}
const payment = (change = {}) => ({
  id: 'pay_One1',
  order_id: 'order_1',
  amount: 49_900,
  currency: 'INR',
  status: 'captured',
  ...change,
});
const razorpay = (body: unknown, status = 200) =>
  vi.fn(async () => Response.json(body, { status })) as unknown as typeof fetch;

describe('create-order', () => {
  const order = (offer: unknown, change = {}, stock = shop({ status: 'failed' })) =>
    createOrder(
      { offer, amount: 100 },
      'a',
      settings(change),
      stock.store,
      now,
      razorpay({ id: 'order_9' }),
    );

  it.each<[Offer, number]>([
    ['lifetime', 29_900],
    ['year', 49_900],
  ])('charges the server price for %s, whatever the browser sends', async (offer, amount) => {
    const stock = shop();
    expect((await order(offer, {}, stock)).body['amount']).toBe(amount);
    expect(stock.store.add).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'a', amount }));
  });
  it('is off by default, and for anything other than "true"', async () => {
    expect((await order('year', { PAID_PLAN_ENABLED: '' })).status).toBe(403);
    expect((await order('year', { PAID_PLAN_ENABLED: 'yes' })).status).toBe(403);
  });
  it('refuses live keys', async () =>
    expect((await order('year', { RAZORPAY_KEY_ID: 'rzp_live_1' })).status).toBe(503));
  it('refuses unknown offers and offers that are switched off', async () => {
    expect((await order('free')).status).toBe(400);
    expect((await order('year', { PAID_OFFERS: 'lifetime' })).status).toBe(400);
  });
  it('does not sell the same thing twice, but lets a year become lifetime', async () => {
    const year = shop({ status: 'paid', expires_at: '2027-06-01T00:00:00Z' });
    expect((await order('year', {}, year)).status).toBe(409);
    expect((await order('lifetime', {}, year)).status).toBe(200);
    expect((await order('year', {}, shop({ status: 'paid', offer: 'lifetime' }))).status).toBe(409);
    const over = shop({ status: 'paid', expires_at: '2026-12-01T00:00:00Z' });
    expect((await order('year', {}, over)).status).toBe(200);
  });
  it('limits how many orders one person can make', async () =>
    expect((await order('year', {}, shop({}, 10))).status).toBe(429));
});

describe('verify-payment', () => {
  const verify = async (
    stock: ReturnType<typeof shop>,
    answer: unknown,
    user = 'a',
    signature?: string,
  ) =>
    verifyPayment(
      {
        razorpay_order_id: 'order_1',
        razorpay_payment_id: 'pay_One1',
        razorpay_signature: signature ?? (await sign('order_1|pay_One1', 'key')),
      },
      user,
      settings(),
      stock.store,
      now,
      razorpay(answer),
    );

  it('unlocks a year for exactly 12 months', async () => {
    const stock = shop();
    expect((await verify(stock, payment())).body).toEqual({ status: 'paid' });
    expect(stock.row.expires_at).toBe('2027-12-25T10:00:00.000Z');
  });
  it('never unlocks for a wrong signature, another person or a smaller amount', async () => {
    const stock = shop();
    expect((await verify(stock, payment(), 'a', 'f'.repeat(64))).status).toBe(400);
    expect((await verify(stock, payment(), 'b')).status).toBe(404);
    expect((await verify(stock, payment({ amount: 100 }))).status).toBe(400);
    expect(stock.store.markPaid).not.toHaveBeenCalled();
  });
  it('waits when the money is not captured yet', async () => {
    const stock = shop();
    expect((await verify(stock, payment({ status: 'authorized' }))).body).toEqual({
      status: 'pending',
    });
    expect(stock.row.status).toBe('created');
  });
});

describe('razorpay-webhook', () => {
  const send = async (
    stock: ReturnType<typeof shop>,
    event: string,
    entity: unknown,
    signature?: string,
  ) => {
    const body = JSON.stringify({ event, payload: { payment: { entity } } });
    return handleWebhook(
      body,
      signature ?? (await sign(body, 'hook')),
      settings(),
      stock.store,
      now,
    );
  };

  it('pays once, and ignores the same message sent again', async () => {
    const stock = shop();
    expect((await send(stock, 'payment.captured', payment())).body).toEqual({ result: 'paid' });
    expect((await send(stock, 'payment.captured', payment())).body).toEqual({ result: 'ignored' });
    expect(stock.store.markPaid).toHaveBeenCalledTimes(1);
  });
  it('refuses a forged message and a missing secret', async () => {
    const stock = shop();
    expect((await send(stock, 'payment.captured', payment(), 'x')).status).toBe(400);
    const open = readSettings((name) =>
      name === 'RAZORPAY_WEBHOOK_SECRET' ? '' : env[name as keyof typeof env],
    );
    expect((await handleWebhook('{}', await sign('{}', 'x'), open, stock.store, now)).status).toBe(
      503,
    );
    expect(stock.row.status).toBe('created');
  });
  it('ends the plan on a full refund, not on a part refund, and a late message does not revive it', async () => {
    const stock = shop({ status: 'paid' });
    await send(stock, 'refund.processed', payment({ status: 'captured' }));
    expect(stock.row.status).toBe('paid');
    await send(stock, 'refund.processed', payment({ status: 'refunded' }));
    expect(stock.row.status).toBe('refunded');
    await send(stock, 'payment.captured', payment());
    expect(stock.row.status).toBe('refunded');
  });
  it('ignores a wrong amount, an unknown order and other events', async () => {
    const stock = shop();
    await send(stock, 'payment.captured', payment({ amount: 1 }));
    await send(stock, 'payment.captured', payment({ order_id: 'order_2' }));
    await send(stock, 'payment.failed', payment({ status: 'failed' }));
    expect(stock.row.status).toBe('created');
  });
});
