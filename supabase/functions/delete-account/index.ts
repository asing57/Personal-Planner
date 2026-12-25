import { withSupabase } from 'npm:@supabase/server@1';
import { answer, readJson } from '../_shared/answer.ts';

/** Deletes the person who is asking, and nobody else. Every table empties itself with the account. */
export default {
  fetch: withSupabase({ auth: 'user' }, (request, ctx) =>
    answer('delete-account', async () => {
      const userId = ctx.userClaims?.id;
      if (!userId) return { status: 401, body: { error: 'Sign in first' } };
      const input = (await readJson(request)) as { confirm?: unknown } | null;
      if (input?.confirm !== 'delete')
        return { status: 400, body: { error: 'Deletion was not confirmed' } };
      const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(userId);
      if (error) throw error;
      return { status: 200, body: { deleted: true } };
    }),
  ),
};
