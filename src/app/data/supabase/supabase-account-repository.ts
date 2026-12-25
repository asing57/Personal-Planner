import { Injectable } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { Account, AccountRepository } from '../account-repository';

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

/** Supabase returns errors instead of throwing them. */
function check({ error }: { error: unknown }): void {
  if (error) throw error;
}

@Injectable()
export class SupabaseAccountRepository extends AccountRepository {
  override readonly available = !!environment.supabaseUrl;

  override async watch(changed: (account: Account | null) => void): Promise<void> {
    const { auth } = await supabase();
    auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      // Supabase warns against calling it again from inside this callback, so the news waits a moment.
      setTimeout(() => changed(user ? { id: user.id, email: user.email ?? '' } : null));
    });
  }

  override async signInWithGoogle(): Promise<void> {
    const { auth } = await supabase();
    check(
      await auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${location.origin}/sign-in` },
      }),
    );
  }

  override async signInWithPassword(email: string, password: string): Promise<void> {
    const { auth } = await supabase();
    check(await auth.signInWithPassword({ email, password }));
  }

  override async signOut(): Promise<void> {
    const { auth } = await supabase();
    check(await auth.signOut({ scope: 'local' }));
  }

  override async consentVersion(): Promise<string | null> {
    const db = await supabase();
    const result = await db.from('profiles').select('consent_version').maybeSingle();
    check(result);
    return (result.data?.consent_version as string | undefined) ?? null;
  }

  override async giveConsent(version: string): Promise<void> {
    const db = await supabase();
    // The database fills in the user and the time.
    check(
      await db.from('profiles').upsert({ consent_version: version }, { onConflict: 'user_id' }),
    );
  }
}
