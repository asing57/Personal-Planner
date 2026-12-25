export interface Account {
  id: string;
  email: string;
}

/** Who is signed in, and what they agreed to. */
export abstract class AccountRepository {
  /** False until the app is connected to a Supabase project. */
  abstract readonly available: boolean;
  /** Reports the current account now, and again whenever it changes. Rejects when sign-in cannot start. */
  abstract watch(changed: (account: Account | null) => void): Promise<void>;
  /** Leaves the app for Google's page. */
  abstract signInWithGoogle(): Promise<void>;
  /** Test accounts only. */
  abstract signInWithPassword(email: string, password: string): Promise<void>;
  /** Signs out on this device. */
  abstract signOut(): Promise<void>;
  /** The version of the notice this account agreed to, or null. */
  abstract consentVersion(): Promise<string | null>;
  abstract giveConsent(version: string): Promise<void>;
}
