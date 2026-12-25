import { withSupabase } from 'npm:@supabase/server@1';
import { answer, readJson } from '../_shared/answer.ts';
import { verifyPayment, readSettings } from '../_shared/payments.ts';
import { purchaseStore } from '../_shared/purchase-store.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, (request, ctx) =>
    answer('verify-payment', async () => {
      const userId = ctx.userClaims?.id;
      if (!userId) return { status: 401, body: { error: 'Sign in first' } };
      return verifyPayment(
        await readJson(request),
        userId,
        readSettings((name) => Deno.env.get(name)),
        purchaseStore(ctx.supabaseAdmin),
        new Date(),
        fetch,
      );
    }),
  ),
};
