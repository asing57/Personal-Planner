import type { SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

let client: Promise<SupabaseClient> | null = null;

/** One client for the whole app, downloaded only when a project is connected. */
export function supabase(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js')
    .then(({ createClient }) =>
      createClient(environment.supabaseUrl, environment.supabaseKey, {
        auth: { flowType: 'pkce' },
      }),
    )
    .catch((error: unknown) => {
      client = null; // Lets a later attempt download it again.
      throw error;
    });
  return client;
}

/** Supabase returns errors instead of throwing them. This throws them, and hands back the data. */
export function check<R extends { data?: unknown; error: unknown }>(result: R): R['data'] {
  if (result.error) throw result.error;
  return result.data;
}
