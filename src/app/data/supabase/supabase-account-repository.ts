import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Account, AccountRepository } from '../account-repository';
import { check, supabase } from './client';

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
    const row = check(await db.from('profiles').select('consent_version').maybeSingle()) as {
      consent_version: string;
    } | null;
    return row?.consent_version ?? null;
  }

  override async giveConsent(version: string): Promise<void> {
    const db = await supabase();
    // The database fills in the user and the time.
    check(
      await db.from('profiles').upsert({ consent_version: version }, { onConflict: 'user_id' }),
    );
  }
}
