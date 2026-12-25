/**
 * All payment rules, without any Supabase or Deno code, so they can be tested on their own.
 * The browser only ever sends the name of an offer. The price is set here.
 */
export type Offer = 'lifetime' | 'year';

/** In paise. The app shows the same prices, but what counts is this list. */
export const PRICES: Record<Offer, number> = { lifetime: 29_900, year: 49_900 };
const CURRENCY = 'INR';
const ORDERS_PER_HOUR = 10;
const RAZORPAY = 'https://api.razorpay.com/v1';

export interface Purchase {
  user_id: string;
  offer: Offer;
  amount: number;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  razorpay_order_id: string;
  expires_at: string | null;
}

/** What the rules need from the database. */
export interface PurchaseStore {
  paidBy(userId: string): Promise<Pick<Purchase, 'offer' | 'expires_at'>[]>;
  countSince(userId: string, since: string): Promise<number>;
  add(row: Omit<Purchase, 'status' | 'expires_at'>): Promise<void>;
  find(orderId: string): Promise<Purchase | null>;
  /** Changes only an order that is not paid or refunded yet, so a repeat changes nothing. */
  markPaid(
    orderId: string,
    paymentId: string,
    paidAt: string,
    expiresAt: string | null,
  ): Promise<void>;
  markRefunded(orderId: string): Promise<void>;
}

export interface Settings {
  enabled: boolean;
  offers: Offer[];
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}
const reply = (status: number, body: Record<string, unknown>): Reply => ({ status, body });
const refuse = (status: number, error: string): Reply => reply(status, { error });

export function readSettings(get: (name: string) => string | undefined): Settings {
  const offers = (get('PAID_OFFERS') ?? 'lifetime,year')
    .split(',')
    .map((offer) => offer.trim())
    .filter(isOffer);
  return {
    enabled: get('PAID_PLAN_ENABLED') === 'true',
    offers,
    keyId: get('RAZORPAY_KEY_ID') ?? '',
    keySecret: get('RAZORPAY_KEY_SECRET') ?? '',
    webhookSecret: get('RAZORPAY_WEBHOOK_SECRET') ?? '',
  };
}

/** Live keys are refused on purpose. Going live is a decision for the owner, made in the code. */
const usable = ({ keyId, keySecret }: Settings): boolean =>
  keyId.startsWith('rzp_test_') && keySecret.length > 0;

export async function createOrder(
  input: unknown,
  userId: string,
  settings: Settings,
  store: PurchaseStore,
  now: Date,
  request: typeof fetch,
): Promise<Reply> {
  if (!settings.enabled) return refuse(403, 'Payments are switched off');
  if (!usable(settings)) return refuse(503, 'Payments are not set up');
  const offer = isObject(input) ? input['offer'] : null;
  if (!isOffer(offer) || !settings.offers.includes(offer)) return refuse(400, 'Unknown offer');

  const active = (await store.paidBy(userId)).filter(
    ({ expires_at }) => !expires_at || new Date(expires_at) > now,
  );
  if (active.some((item) => !item.expires_at || offer === 'year'))
    return refuse(409, 'This plan is already active');
  const hourAgo = new Date(now.getTime() - 3_600_000).toISOString();
  if ((await store.countSince(userId, hourAgo)) >= ORDERS_PER_HOUR)
    return refuse(429, 'Too many orders. Try again in an hour');

  const amount = PRICES[offer];
  const response = await request(`${RAZORPAY}/orders`, {
    method: 'POST',
    headers: { ...login(settings), 'content-type': 'application/json' },
    body: JSON.stringify({
      amount,
      currency: CURRENCY,
      receipt: crypto.randomUUID(),
      notes: { offer },
    }),
  });
  if (!response.ok) return refuse(502, 'Razorpay did not create the order');
  const order: unknown = await response.json();
  const orderId = isObject(order) ? order['id'] : null;
  if (typeof orderId !== 'string') return refuse(502, 'Razorpay did not create the order');
  await store.add({ user_id: userId, offer, amount, razorpay_order_id: orderId });
  return reply(200, { orderId, keyId: settings.keyId, amount, currency: CURRENCY });
}

/** After the payment window closes: checks Razorpay's signature, then asks Razorpay itself. */
export async function verifyPayment(
  input: unknown,
  userId: string,
  settings: Settings,
  store: PurchaseStore,
  now: Date,
  request: typeof fetch,
): Promise<Reply> {
  if (!usable(settings)) return refuse(503, 'Payments are not set up');
  const fields = isObject(input) ? input : {};
  const orderId = fields['razorpay_order_id'];
  const paymentId = fields['razorpay_payment_id'];
  const signature = fields['razorpay_signature'];
  if (!isId(orderId, 'order_') || !isId(paymentId, 'pay_') || typeof signature !== 'string')
    return refuse(400, 'Incomplete payment details');

  const purchase = await store.find(orderId);
  // The same answer for a missing order and someone else's, so nothing can be learned from it.
  if (purchase?.user_id !== userId) return refuse(404, 'Order not found');
  if (!(await isSigned(`${orderId}|${paymentId}`, signature, settings.keySecret)))
    return refuse(400, 'The signature does not match');
  if (purchase.status === 'paid') return reply(200, { status: 'paid' });

  const response = await request(`${RAZORPAY}/payments/${paymentId}`, { headers: login(settings) });
  if (!response.ok) return refuse(502, 'Razorpay could not be reached');
  const payment: unknown = await response.json();
  if (!isPaymentFor(payment, purchase)) return refuse(400, 'The payment does not match the order');
  // Not captured yet: the webhook finishes this later.
  if (payment['status'] !== 'captured') return reply(202, { status: 'pending' });
  await store.markPaid(orderId, paymentId, now.toISOString(), expiry(purchase.offer, now));
  return reply(200, { status: 'paid' });
}

/** Razorpay calls this by itself, sometimes more than once and in any order. */
export async function handleWebhook(
  rawBody: string,
  signature: string,
  settings: Settings,
  store: PurchaseStore,
  now: Date,
): Promise<Reply> {
  if (!settings.webhookSecret || !usable(settings)) return refuse(503, 'Payments are not set up');
  if (!(await isSigned(rawBody, signature, settings.webhookSecret)))
    return refuse(400, 'The signature does not match');

  const ignored = reply(200, { result: 'ignored' });
  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return ignored;
  }
  const payment = dig(event, 'payload', 'payment', 'entity');
  const orderId = dig(payment, 'order_id');
  const paymentId = dig(payment, 'id');
  if (!isId(orderId, 'order_') || !isId(paymentId, 'pay_')) return ignored;
  const purchase = await store.find(orderId);
  if (!purchase || !isPaymentFor(payment, purchase)) return ignored;

  const name = dig(event, 'event');
  if (name === 'payment.captured' && payment['status'] === 'captured') {
    if (purchase.status === 'paid' || purchase.status === 'refunded') return ignored;
    await store.markPaid(orderId, paymentId, now.toISOString(), expiry(purchase.offer, now));
    return reply(200, { result: 'paid' });
  }
  // A part refund keeps the plan. Razorpay marks the payment "refunded" once all of it is back.
  if (name === 'refund.processed' && payment['status'] === 'refunded') {
    if (purchase.status === 'refunded') return ignored;
    await store.markRefunded(orderId);
    return reply(200, { result: 'refunded' });
  }
  return ignored;
}

/** HMAC-SHA256 as hexadecimal text. */
export async function sign(message: string, secret: string): Promise<string> {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    text.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(message)));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Compares every character, so the time taken does not tell how much of a guess was right. */
async function isSigned(message: string, signature: string, secret: string): Promise<boolean> {
  const expected = await sign(message, secret);
  if (signature.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++)
    difference |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return difference === 0;
}

function expiry(offer: Offer, from: Date): string | null {
  if (offer === 'lifetime') return null;
  const end = new Date(from);
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  return end.toISOString();
}

function isPaymentFor(payment: unknown, purchase: Purchase): payment is Record<string, unknown> {
  return (
    isObject(payment) &&
    payment['order_id'] === purchase.razorpay_order_id &&
    payment['amount'] === purchase.amount &&
    payment['currency'] === CURRENCY
  );
}

const login = ({ keyId, keySecret }: Settings) => ({
  authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
});
const isOffer = (value: unknown): value is Offer => value === 'lifetime' || value === 'year';
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isId = (value: unknown, start: string): value is string =>
  typeof value === 'string' && value.startsWith(start) && /^[a-zA-Z0-9_]{6,64}$/.test(value);
function dig(value: unknown, ...path: string[]): unknown {
  return path.reduce<unknown>((at, name) => (isObject(at) ? at[name] : undefined), value);
}
