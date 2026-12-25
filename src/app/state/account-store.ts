import { computed, inject, Injectable, signal } from '@angular/core';
import { PATIENCE_MS } from './offline-copy';
import { Account, AccountRepository } from '../data/account-repository';

/** Change this whenever the notice changes, so that people are asked again. */
export const CONSENT_VERSION = '2026-12-26-draft-4';

/** Lets someone who already agreed open their plan without a connection. */
const REMEMBERED_KEY = 'payday-account';

@Injectable({ providedIn: 'root' })
export class AccountStore {
  private readonly repository = inject(AccountRepository);

  readonly available = this.repository.available;
  readonly status = signal<'loading' | 'ready' | 'error'>(this.available ? 'loading' : 'ready');
  readonly account = signal<Account | null>(null);
  readonly consent = signal<'unknown' | 'checking' | 'needed' | 'given' | 'error'>('unknown');
  readonly busy = signal(false);
  /** What went wrong with the last thing the person tried. */
  readonly problem = signal(returnProblem());

  /** Nothing else is shown until the person agrees, signs out, or the check is repeated. */
  readonly blocked = computed(
    () => !!this.account() && ['checking', 'needed', 'error'].includes(this.consent()),
  );

  constructor() {
    void this.start();
  }

  async start(): Promise<void> {
    if (!this.available) return;
    const remembered = readRemembered();
    if (!navigator.onLine && remembered) {
      this.account.set(remembered);
      this.consent.set('given');
      this.status.set('ready');
      addEventListener('online', () => void this.start(), { once: true });
      return;
    }
    this.status.set('loading');
    try {
      await this.repository.watch((account) => {
        // Without a connection Supabase cannot renew a sign-in. That does not mean it has ended.
        if (!account && !navigator.onLine && this.account()) return;
        this.status.set('ready');
        if (!account) localStorage.removeItem(REMEMBERED_KEY);
        // Supabase repeats this news, for example when the browser tab is opened again.
        if (account?.id === this.account()?.id) return;
        this.account.set(account);
        this.consent.set('unknown');
        if (account) void this.checkConsent();
      });
    } catch {
      this.status.set('error');
    }
  }

  async checkConsent(): Promise<void> {
    const account = this.account();
    this.consent.set('checking');
    // Already agreed on this device to this same notice: show the copy kept here, read-only.
    const agreed = readRemembered()?.id === account?.id;
    const slow = setTimeout(
      () => agreed && this.account() === account && this.consent.set('given'),
      PATIENCE_MS,
    );
    let result: 'given' | 'needed' | 'error';
    try {
      const version = await this.repository.consentVersion();
      result = version === CONSENT_VERSION ? 'given' : 'needed';
    } catch {
      result = 'error';
    } finally {
      clearTimeout(slow);
    }
    // The person may have signed out while waiting.
    if (this.account() !== account) return;
    if (result === 'error' && agreed) result = 'given';
    this.consent.set(result);
    if (result === 'given') this.remember();
  }

  signInWithGoogle(): Promise<void> {
    return this.attempt(
      () => this.repository.signInWithGoogle(),
      'Google sign-in did not open. Check your connection, then try again.',
    );
  }

  signInWithPassword(email: string, password: string): Promise<void> {
    return this.attempt(
      () => this.repository.signInWithPassword(email, password),
      'That did not work. Check the email, password and your connection.',
    );
  }

  signOut(): Promise<void> {
    return this.attempt(
      () => this.repository.signOut(),
      'You are still signed in. Check your connection, then try again.',
    );
  }

  agree(): Promise<void> {
    return this.attempt(async () => {
      await this.repository.giveConsent(CONSENT_VERSION);
      this.consent.set('given');
      this.remember();
    }, 'Your answer was not saved. Check your connection, then try again.');
  }

  private remember(): void {
    localStorage.setItem(
      REMEMBERED_KEY,
      JSON.stringify({ ...this.account(), agreed: CONSENT_VERSION }),
    );
  }

  /** Error details are not logged, because they can hold personal data. */
  private async attempt(action: () => Promise<void>, problem: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      await action();
    } catch {
      this.problem.set(problem);
    } finally {
      this.busy.set(false);
    }
  }
}

function readRemembered(): Account | null {
  try {
    const { id, email, agreed } = JSON.parse(localStorage.getItem(REMEMBERED_KEY) ?? '{}');
    return agreed === CONSENT_VERSION ? { id, email } : null;
  } catch {
    return null;
  }
}

/** Google or Supabase sends people back with "error" in the address when sign-in stops half way. */
function returnProblem(): string {
  const inAddress = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  if (!inAddress.has('error')) return '';
  return inAddress.get('error') === 'access_denied'
    ? 'Sign-in was cancelled. Nothing has changed.'
    : 'Google sign-in did not finish. Please try again.';
}
