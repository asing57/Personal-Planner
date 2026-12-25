import { withSupabase } from 'npm:@supabase/server@1';
import { answer } from '../_shared/answer.ts';
import { handleWebhook, readSettings } from '../_shared/payments.ts';
import { purchaseStore } from '../_shared/purchase-store.ts';

const LONGEST = 200_000;

// Razorpay cannot sign in, so anyone may call this. Its signature is what proves who is calling.
export default {
  fetch: withSupabase({ auth: 'none' }, (request, ctx) =>
    answer('razorpay-webhook', async () => {
      if (request.method !== 'POST') return { status: 405, body: { error: 'POST only' } };
      const body = await request.text();
      if (body.length > LONGEST) return { status: 413, body: { error: 'Too long' } };
      return handleWebhook(
        body,
        request.headers.get('x-razorpay-signature') ?? '',
        readSettings((name) => Deno.env.get(name)),
        purchaseStore(ctx.supabaseAdmin),
        new Date(),
      );
    }),
  ),
};
