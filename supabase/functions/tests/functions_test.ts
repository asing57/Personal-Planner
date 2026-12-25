// Runs the real functions, wrapper included, against a stand-in for Supabase and Razorpay.
// Nothing leaves this laptop: every request is answered below.
import { sign } from '../_shared/payments.ts';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const URL_BASE = 'https://test-project.supabase.co';
const keys = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
  'verify',
])) as CryptoKeyPair;
const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
const settings: Record<string, string> = {
  SUPABASE_URL: URL_BASE,
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_test' }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_test' }),
  SUPABASE_JWKS: JSON.stringify({ keys: [{ ...jwk, kid: 'k1', alg: 'ES256', use: 'sig' }] }),
  RAZORPAY_KEY_ID: 'rzp_test_abc',
  RAZORPAY_KEY_SECRET: 'key-secret-for-tests',
  RAZORPAY_WEBHOOK_SECRET: 'webhook-secret-for-tests',
};
for (const [name, value] of Object.entries(settings)) Deno.env.set(name, value);

type Row = Record<string, unknown>;
let rows: Row[] = [];
let deleted: string[] = [];
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const json = (body: unknown, status = 200, headers = {}) =>
    Response.json(body, { status, headers });
  if (url.origin === 'https://api.razorpay.com') {
    if (url.pathname === '/v1/orders') return json({ id: 'order_New1', ...(await request.json()) });
    return json({
      id: 'pay_One1',
      order_id: 'order_New1',
      amount: 29900,
      currency: 'INR',
      status: 'captured',
    });
  }
  if (url.pathname.startsWith('/auth/v1/admin/users/')) {
    if (request.headers.get('apikey') !== 'sb_secret_test') return json({}, 401);
    // The library looks the account up before it deletes it.
    if (request.method === 'DELETE') deleted.push(url.pathname.split('/').pop()!);
    return json({});
  }
  if (url.pathname === '/rest/v1/purchases') {
    if (request.headers.get('apikey') !== 'sb_secret_test') return json({}, 401);
    const matches = rows.filter((row) =>
      [...url.searchParams].every(([name, value]) => {
        if (value.startsWith('eq.')) return row[name] === value.slice(3);
        if (value.startsWith('in.'))
          return value.slice(4, -1).split(',').includes(String(row[name]));
        return true;
      }),
    );
    if (request.method === 'POST') {
      rows.push({ status: 'created', expires_at: null, ...(await request.json()) });
      return new Response(null, { status: 201 });
    }
    if (request.method === 'PATCH') {
      const change = await request.json();
      matches.forEach((row) => Object.assign(row, change));
      return new Response(null, { status: 204 });
    }
    if (request.method === 'HEAD')
      return new Response(null, { headers: { 'content-range': `*/${matches.length}` } });
    const single = request.headers.get('accept')?.includes('vnd.pgrst.object');
    return json(single ? matches[0] : matches);
  }
  throw new Error(`Unexpected request to ${url.origin}${url.pathname}`);
};

const load = async (name: string) =>
  (await import(`../${name}/index.ts`)).default.fetch as (request: Request) => Promise<Response>;
const [createOrder, verifyPayment, webhook, deleteAccount] = (await Promise.all(
  ['create-order', 'verify-payment', 'razorpay-webhook', 'delete-account'].map(load),
)) as [typeof fetch, typeof fetch, typeof fetch, typeof fetch];

const code = (data: string | Uint8Array) =>
  btoa(typeof data === 'string' ? data : String.fromCharCode(...data))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
async function token(user: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const head = code(JSON.stringify({ alg: 'ES256', kid: 'k1', typ: 'JWT' }));
  const body = code(
    JSON.stringify({
      sub: user,
      role: 'authenticated',
      aud: 'authenticated',
      iss: `${URL_BASE}/auth/v1`,
      iat: now,
      exp: now + 600,
    }),
  );
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keys.privateKey,
    new TextEncoder().encode(`${head}.${body}`),
  );
  return `${head}.${body}.${code(new Uint8Array(signature))}`;
}
async function call(handler: typeof fetch, body: unknown, user?: string): Promise<[number, Row]> {
  const response = await handler(
    new Request('https://functions.test/x', {
      method: 'POST',
      headers: {
        apikey: 'sb_publishable_test',
        ...(user && { authorization: `Bearer ${await token(user)}` }),
      },
      body: JSON.stringify(body),
    }),
  );
  return [response.status, await response.json().catch(() => ({}))];
}
function equal(actual: unknown, expected: unknown): void {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== b) throw new Error(`Expected ${b} but got ${a}`);
}
const reset = () => {
  rows = [];
  deleted = [];
  Deno.env.set('PAID_PLAN_ENABLED', 'true');
};

Deno.test('nobody gets in without a valid sign-in', async () => {
  reset();
  for (const handler of [createOrder, verifyPayment, deleteAccount]) {
    equal((await call(handler, { offer: 'year', confirm: 'delete' }))[0], 401);
    const forged = await handler(
      new Request('https://functions.test/x', {
        method: 'POST',
        headers: { authorization: `Bearer ${(await token(USER_A)).slice(0, -6)}AAAAAA` },
        body: '{"confirm":"delete"}',
      }),
    );
    equal(forged.status, 401);
  }
  equal([rows, deleted], [[], []]);
});

Deno.test('payments are off unless the switch says true', async () => {
  reset();
  Deno.env.delete('PAID_PLAN_ENABLED');
  equal((await call(createOrder, { offer: 'year' }, USER_A))[0], 403);
  equal(rows, []);
});

Deno.test('order, payment and webhook: the server sets the price and pays out once', async () => {
  reset();
  const [status, order] = await call(createOrder, { offer: 'lifetime', amount: 1 }, USER_A);
  equal([status, order['amount'], order['keyId']], [200, 29900, 'rzp_test_abc']);
  if (JSON.stringify(order).includes('secret')) throw new Error('A secret was sent to the browser');

  const payment = {
    razorpay_order_id: 'order_New1',
    razorpay_payment_id: 'pay_One1',
    razorpay_signature: await sign('order_New1|pay_One1', 'key-secret-for-tests'),
  };
  equal((await call(verifyPayment, payment, USER_B))[0], 404);
  equal((await call(verifyPayment, { ...payment, razorpay_signature: 'x' }, USER_A))[0], 400);
  equal(rows[0]!['status'], 'created');
  equal(await call(verifyPayment, payment, USER_A), [200, { status: 'paid' }]);
  equal([rows[0]!['status'], rows[0]!['razorpay_payment_id']], ['paid', 'pay_One1']);

  const body = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_One1',
          order_id: 'order_New1',
          amount: 29900,
          currency: 'INR',
          status: 'captured',
        },
      },
    },
  });
  const send = async (signature: string) => {
    const response = await webhook(
      new Request('https://functions.test/x', {
        method: 'POST',
        headers: { 'x-razorpay-signature': signature },
        body,
      }),
    );
    return [response.status, await response.json()];
  };
  equal((await send('0'.repeat(64)))[0], 400);
  equal(await send(await sign(body, 'webhook-secret-for-tests')), [200, { result: 'ignored' }]);
});

Deno.test('deleting needs the word and deletes only the person asking', async () => {
  reset();
  equal((await call(deleteAccount, { confirm: 'yes' }, USER_A))[0], 400);
  equal(await call(deleteAccount, { confirm: 'delete', userId: USER_B }, USER_A), [
    200,
    { deleted: true },
  ]);
  equal(deleted, [USER_A]);
});
